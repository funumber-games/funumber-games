import { expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createRequire } from "node:module";

const read = file => readFileSync(new URL("../docs/" + file, import.meta.url), "utf8");
const logic = createRequire(import.meta.url)("../docs/vegetable-stall/game-logic.js");

function stall() {
    const source = read("vegetable-stall/vegetable-stall.js");
    const state = {
        order: { mode: "simple", parts: [{ vegetableId: "carrot", quantity: 1 }], total: 1 },
        stock: { carrot: 3 }, packedItems: [], packedCounts: {}
    };
    const button = { classList: { add: vi.fn(), remove: vi.fn() }, focus: vi.fn() };
    const context = {
        state, logic, gameRun: 0, answerQuestion: { textContent: "How many?" },
        basketLayer: { querySelectorAll: () => [button, button] },
        animateHop: vi.fn(), renderPacked: vi.fn(), updateStockButton: vi.fn(),
        renderStock: vi.fn(), updateStatus: vi.fn(), speak: vi.fn(), setFeedback: vi.fn(),
        wait: vi.fn(), countWords: ["zero", "one", "two"]
    };
    runInNewContext(source.slice(source.indexOf("    function trackOrder"), source.indexOf("    function createCelebration")), context);
    context.showAnswers = vi.fn();
    return { context, button, state };
}

it("does not transfer an abandoned vegetable or unlock the next hop", async () => {
    const { context, button, state } = stall();
    const first = Promise.withResolvers(), second = Promise.withResolvers();
    context.animateHop.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const old = context.chooseVegetable(button, "carrot");
    state.order = { mode: "simple", parts: [{ vegetableId: "tomato", quantity: 2 }], total: 2 };
    state.stock.tomato = 3;
    state.busy = false;
    const current = context.chooseVegetable(button, "tomato");
    first.resolve();
    await old;
    expect(state.packedItems).toEqual([]);
    expect(state.busy).toBe(true);
    second.resolve();
    await current;
    expect(state.packedItems).toEqual(["tomato"]);
    expect(state.busy).toBe(false);
});

it.each([550, 650])("rejects an outdated prompt after the %i ms delay", async delay => {
    const { context, button, state } = stall();
    if (delay === 650) state.order.parts.push({ vegetableId: "tomato", quantity: 1 });
    context.wait.mockImplementation(() => { context.gameRun++; });
    await context.chooseVegetable(button, "carrot");
    expect(context.wait).toHaveBeenCalledWith(delay);
    expect(context.speak).toHaveBeenCalledTimes(1);
    expect(context.showAnswers).not.toHaveBeenCalled();
});

it.each([true, false])("stops an obsolete recount (wrong answer %s)", async wrong => {
    const { context, button, state } = stall();
    state.packedItems = ["carrot", "carrot"];
    context.wait.mockImplementation(() => {
        context.gameRun++;
        context.answerQuestion.textContent = "New question";
    });
    if (wrong) await context.checkAnswer(button, 3);
    else await context.recount();
    expect(context.wait).toHaveBeenCalledTimes(1);
    expect(context.answerQuestion.textContent).toBe("New question");
    expect(button.focus).not.toHaveBeenCalled();
    expect(state.busy).toBe(true);
});

it.each([[3, 1], [6, 2], [10, 3]])("saves number %i before the ceremony can be cancelled", async (number, rating) => {
    const source = read("build-a-number/build-a-number.js");
    const state = { mode: "moderate", number, roundId: 1 };
    const saved = new Map();
    const context = {
        state, solved: new Set(Array.from({ length: number - 1 }, (_, i) => i)),
        starTargets: [3, 6, 10], render: vi.fn(), pendingStar: false,
        localStorage: { getItem: key => saved.get(key), setItem: (k, v) => saved.set(k, v) },
        setTimeout: resolve => resolve()
    };
    runInNewContext(source.slice(source.indexOf("  async function finish("), source.indexOf("  function next(")), context);
    const operation = context.finish();
    state.roundId++;
    state.mode = "simple";
    await operation;
    expect([...saved]).toEqual([["funumber:challenge:build-a-number:moderate", String(rating)]]);
});

it("opens Maths Spin Team text instructions without a video", () => {
    class Dialog { showModal = vi.fn(); }
    const dialog = new Dialog();
    const opener = new EventTarget();
    runInNewContext(read("how-to-play-clip.js"), {
        HTMLDialogElement: Dialog,
        document: { getElementById: () => dialog, querySelector: s => s === "[data-open-tutorial-dialog]" ? opener : null }
    });
    opener.dispatchEvent(new Event("click"));
    expect(dialog.showModal).toHaveBeenCalledOnce();
});
