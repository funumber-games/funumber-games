import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";

const script = readFileSync(new URL("../docs/game-progress.js", import.meta.url), "utf8");

function page(game, localStorage) {
    const context = { document: { currentScript: { dataset: { game } } }, localStorage };
    runInNewContext(script, context);
    return context.FuNumberProgress;
}

it("restores a visit across pages and awards a star only on successful completion", () => {
    const values = new Map();
    const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
    const bridge = page("build-a-bridge", storage);
    expect(page(undefined, storage).last()).toBe("build-a-bridge");
    expect(bridge.hasStar("build-a-bridge")).toBe(false);
    bridge.complete();
    page("program", storage);
    expect(page(undefined, storage).last()).toBe("program");
    expect(bridge.hasStar("build-a-bridge")).toBe(true);
    expect(bridge.hasStar("program")).toBe(false);
});

it("keeps the game usable when browser storage is blocked", () => {
    function blocked() { throw new Error("storage blocked"); }
    const progress = page("program", { getItem: blocked, setItem: blocked });
    expect(progress.last()).toBeNull();
    expect(progress.hasStar("program")).toBe(false);
    expect(() => progress.complete()).not.toThrow();
});
