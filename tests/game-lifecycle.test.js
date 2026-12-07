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
