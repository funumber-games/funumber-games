import { createRequire } from "node:module";
import { it, expect } from "vitest";
const require = createRequire(import.meta.url);
const R = require("../docs/balance-the-scale/rules.js");

it.each(Object.keys(R.targets))("gives six distinct targets on the way to three stars in %s", mode => {
    const totals = R.targets[mode].map((_, index) => R.create(mode, index).target);
    expect(totals).toHaveLength(6);
    expect(new Set(totals).size).toBe(totals.length);
});

it("requires the requested count on both pans even when the beam is level", () => {
    let state = R.create("simple", 0);
    for (let i = 0; i < 3; i++) {
        expect(R.solved(state)).toBe(i === 2);
        state = R.move(state, "tray", 0, "left");
        state = R.move(state, "tray", 0, "right");
    }
    expect(R.solved(state)).toBe(false);
});

it("transfers and returns a weight without changing the earlier state", () => {
    const first = R.move(R.create("simple", 0), "tray", 0, "right");
    const next = R.move(first, "right", 0, "left");
    expect(first.right).toEqual([1]);
    expect(next.left).toEqual([1]);
    expect(next.right).toEqual([]);
    expect(R.move(next, "left", 0, "tray").left).toEqual([]);
    expect(R.move(next, "right", 0, "tray")).toBeNull();
});

it.each(["moderate", "difficult"])("alternates and protects the fixed pan in %s", mode => {
    R.targets[mode].forEach((target, index) => {
        const state = R.create(mode, index);
        const side = index % 2 ? "left" : "right";
        expect(state.fixed).not.toBe(side);
        expect(R.sum(state[state.fixed])).toBe(target);
        expect(R.solved(state)).toBe(false);
        expect(R.move(state, state.fixed, 0, "tray")).toBeNull();
        expect(R.move(state, state.fixed, 0, side)).toBeNull();
        expect(R.move(state, "tray", 0, state.fixed)).toBeNull();
        expect(R.hint(state)).toContain(side);
    });
});

it("offers empty, underweight and overweight Moderate rounds", () => {
    const starts = R.targets.moderate.map((target, i) => {
        const state = R.create("moderate", i);
        const total = R.sum(state[i % 2 ? "left" : "right"]);
        return total === 0 ? "empty" : total < target ? "light" : "heavy";
    });
    expect(new Set(starts)).toEqual(new Set(["empty", "light", "heavy"]));
});

it.each(R.targets.difficult)("accepts every available combination for %i kg", target => {
    const i = R.targets.difficult.indexOf(target);
    const state = R.create("difficult", i);
    const side = i % 2 ? "left" : "right";
    if (target === 5) expect(state.tray).not.toContain(5);
    function solve(current, remaining) {
        expect(R.solved(current)).toBe(remaining === 0);
        if (!remaining) return 1;
        return state.tray.reduce((count, kg, index) => kg > remaining ? count :
            count + solve(R.move(current, "tray", index, side), remaining - kg), 0);
    }
    expect(solve(state, target)).toBeGreaterThan(1);
});
