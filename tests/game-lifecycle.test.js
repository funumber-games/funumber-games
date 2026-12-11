import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";

function gameFunction(file, name) {
    const source = readFileSync(new URL(`../docs/${file}`, import.meta.url), "utf8");
    const start = source.indexOf(`    function ${name}(`);
    const end = source.indexOf("\n    }", start);
    if (start < 0 || end < 0) throw new Error(`Missing function ${name}`);
    return source.slice(start, end + "\n    }".length);
}

it("ignores a Spell the Number celebration timer after reset", () => {
    const file = "spell-the-number/index.html";
    const state = { round: 0, targets: [1, 2], mode: "easy", word: "ONE" };
    const timers = [];
    const startRound = vi.fn();
    const context = {
        state,
        lifecycle: 0,
        window: { setTimeout: callback => timers.push(callback) },
        elements: { hint: {}, celebrationText: {}, celebration: { classList: { add() {}, remove() {} } } },
        clearEasyHint() {},
        fillConfetti() {},
        playSuccessSound() {},
        byId() {},
        startRound,
    };
    runInNewContext(`${gameFunction(file, "later")}\n${gameFunction(file, "completeRound")}\ncompleteRound(false)`, context);
    expect(timers).toHaveLength(1);
    context.lifecycle++;
    timers[0]();
    expect(state.round).toBe(0);
    expect(startRound).not.toHaveBeenCalled();
});

it("ignores queued Kitten clues after a correct answer or after leaving the game", () => {
    const file = "find-the-kitten/index.html";
    const game = { turn: { clues: ["Look by the stool"] }, step: 0, locked: false };
    const speak = vi.fn();
    let callback;
    const context = {
        state: game,
        clueTimer: 0,
        window: { setTimeout: fn => { callback = fn; } },
        clearTimeout() {},
        clueCaption: {},
        speak,
    };
    runInNewContext(`${gameFunction(file, "queueClue")}\nqueueClue(520)`, context);
    game.locked = true;
    callback();
    game.locked = false;
    context.state = null;
    callback();
    expect(speak).not.toHaveBeenCalled();
    context.state = game;
    callback();
    expect(speak).toHaveBeenCalledExactlyOnceWith("Look by the stool");
});

it("rejects a Word Wheels drag released after the deadline", () => {
    const finishSelection = vi.fn();
    const handleTimeout = vi.fn();
    const resetSelection = vi.fn();
    const context = {
        activePointerId: 1,
        pointerStartIndex: 0,
        pointerDidMove: true,
        pointerFoundWord: true,
        letterBoard: { classList: { remove() {} }, querySelectorAll: () => [] },
        phase: "active",
        DIFFICULTIES: { simple: { seconds: 30 } },
        difficulty: "simple",
        currentElapsedSeconds: () => 30,
        finishSelection,
        handleTimeout,
        resetSelection,
        selection: [0, 1, 2],
        currentWord: "CAT",
        boardSize: 6,
        rules: { isStraightLinePath: () => true },
    };
    runInNewContext(`${gameFunction("word-wheels/word-wheels.js", "finishDrag")}\nfinishDrag({ pointerId: 1 })`, context);
    expect(handleTimeout).toHaveBeenCalledTimes(1);
    expect(resetSelection).toHaveBeenCalledTimes(1);
    expect(finishSelection).not.toHaveBeenCalled();
});

it("coalesces Frog draws and cancels abandoned motion", () => {
    const file = "skipping-frog/index.html";
    const render = vi.fn();
    const cancelAnimationFrame = vi.fn();
    const requestAnimationFrame = vi.fn(() => 42);
    const state = { jump: {}, sink: {} };
    runInNewContext(`let renderFrame = null;
      ${gameFunction(file, "scheduleRender")}
      ${gameFunction(file, "cancelMotion")}
      scheduleRender(); scheduleRender(); cancelMotion();`,
    { render, cancelAnimationFrame, requestAnimationFrame, state });
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
    expect(cancelAnimationFrame).toHaveBeenCalledExactlyOnceWith(42);
    expect(state).toEqual({ jump: null, sink: null });

    const source = readFileSync(new URL(`../docs/${file}`, import.meta.url), "utf8");
    const completion = source.slice(source.indexOf("    function completeJump("), source.indexOf("    function chooseStone("));
    for (const correct of [true, false]) {
        const abandoned = { phase: "paused", jump: { correct }, jumps: 3, errors: 0 };
        runInNewContext(completion + "\ncompleteJump()", { state: abandoned });
        expect(abandoned).toEqual({ phase: "paused", jump: { correct }, jumps: 3, errors: 0 });
    }
});

it("accepts Spell the Number shortcuts only during active play", () => {
    const chooseLetter = vi.fn();
    const state = { mode: "difficult", locked: false };
    let setup = false, help = false, modal = false;
    const context = {
        state, LETTERS: "ABCDEFGHIJKLMNOPQRSTUVWXYZ", chooseLetter,
        byId: () => ({ classList: { contains: () => !help } }),
        elements: {
            gamePanel: { classList: { contains: () => setup } },
            circus: { querySelector: () => null },
        },
        document: { querySelector: () => modal },
    };
    const handler = runInNewContext(gameFunction("spell-the-number/index.html", "handleLetterKey") + "\nhandleLetterKey", context);
    setup = true; handler({ key: "B" }); setup = false;
    help = true; handler({ key: "B" }); help = false;
    modal = true; handler({ key: "B" }); modal = false;
    handler({ key: "B", ctrlKey: true });
    handler({ key: "B", target: { isContentEditable: true } });
    expect(chooseLetter).not.toHaveBeenCalled();
    handler({ key: "B" });
    expect(chooseLetter).toHaveBeenCalledExactlyOnceWith("B", null);
});

it.each(["click", "drag"])("refreshes Word Wheels points before accepting a %s match", method => {
    const cells = [..."CAT"].map(letter => ({ letter, value: 10 }));
    const markFound = vi.fn(path => {
        expect(path.reduce((score, index) => score + cells[index].value, 0)).toBe(27);
        return true;
    });
    const context = {
        method, phase: "active", selection: [0, 1, 2], currentWord: "CAT", boardSize: 6, cells, markFound,
        rules: { isStraightLinePath: () => true },
        tickTimer: () => cells.forEach(cell => { cell.value = 9; }),
    };
    runInNewContext(gameFunction("word-wheels/word-wheels.js", "finishSelection") + "\nfinishSelection(method)", context);
    expect(markFound).toHaveBeenCalledTimes(1);
});
