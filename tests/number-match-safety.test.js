import { createRequire } from "node:module";
import { expect, it } from "vitest";

const require = createRequire(import.meta.url);
const rules = require("../docs/game-logic.js");
const team = require("../docs/number-match-team/rules.js");

const fork = [[null, 5, null], [6, null, 4], [null, 5, null]];

it("rejects every arrangement of two 9s and one 8", () => {
    for (let i = 0; i < 9; i++) {
        for (let j = i + 1; j < 9; j++) {
            for (let k = 0; k < 9; k++) {
                if (k === i || k === j) continue;
                const cells = Array(9).fill(null);
                cells[i] = cells[j] = 9;
                cells[k] = 8;
                expect(rules.getSafeNumbers([cells.slice(0, 3), cells.slice(3, 6), cells.slice(6)])).toEqual([]);
            }
        }
    }
});

it("retries an impossible deal and terminates even with a repeating random source", () => {
    let calls = 0;
    const badDeal = [0.99, 0.99, 0.85, 0];
    const board = rules.createNumberMatchBoard(3, 9, () => badDeal[calls++ % 4]);
    expect(calls).toBeGreaterThan(12);
    expect(calls).toBeLessThan(100);
    expect(board.flat().filter(Boolean)).toHaveLength(4);
    expect(rules.getSafeNumbers(board).length).toBeGreaterThan(0);
});

it("checks solo text cells, including partial placements, without touching neighbouring blocks", () => {
    const board = Array.from({ length: 6 }, () => Array(6).fill(null));
    fork.forEach((line, i) => line.forEach((n, j) => { board[i+3][j+3] = n ? String(n) : null; }));
    const before = structuredClone(board);
    expect(rules.canPlaceNumber(board, 4, 4, 6)).toBe(true);
    expect(rules.canSafelyPlaceNumber(board, 4, 4, 6)).toBe(false);
    expect(rules.canSafelyPlaceNumber(board, 3, 3, 6)).toBe(true);
    expect(rules.canSafelyPlaceNumber(board, 5, 3, 6)).toBe(true);
    expect(board).toEqual(before);
});

for (const maths of [false, true]) {
    const name = maths ? "Maths Spin" : "Number Match";
    it.each(["simple", "moderate", "difficult"])(name + " Team protects the turn in %s", mode => {
        const game = team.createGame(["A", "B"], mode, Math.random, maths);
        game.teams[0].board = structuredClone(fork);
        game.teams[1].board = structuredClone(fork);
        team.startSpin(game, 6);
        const before = structuredClone(game);
        expect(team.place(game, 1, 1)).toBe(false);
        expect(game).toEqual(before);
        expect(team.place(game, 0, 0)).toEqual({ group: null });
        expect(game.teams[0].board[0][0]).toBe(6);
    });
}

it("skips a team with only unsafe moves and keeps its board intact", () => {
    const game = team.createGame(["A", "B"], "difficult");
    game.teams[0].board = [[9, 8, null], [null, null, null], [null, null, null]];
    game.teams[1].board = [[9, null, null], [null, null, null], [null, null, null]];
    const before = structuredClone(game.teams[0].board);
    expect(rules.getSafeNumbers(before)).toEqual([8]);
    team.startSpin(game, 9);
    expect(game.turn).toBe(1);
    expect(game.teams[0].board).toEqual(before);
    expect(game.teams[0].round).toBe("skipped");
    expect(team.place(game, 0, 1).group).toHaveLength(9);
    team.clearMatch(game);
    expect(game.winner).toBe(1);
});

// Replay legal moves through the actual team engine, without spin randomness.
it.each(["simple", "moderate", "difficult"])("can clear every dealt block in %s", mode => {
    let seed = 244;
    const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 32);
    const game = team.createGame(["A", "B"], mode, random);
    const board = game.teams[0].board;
    for (let i = 0; i < 200 && game.winner === null; i++) {
        const [number] = rules.getSafeNumbers(board);
        expect(number).toBeDefined();
        game.turn = 0;
        game.number = number;
        const moved = board.some((line, row) => line.some((_, column) => team.place(game, row, column)));
        expect(moved).toBe(true);
        if (game.pendingMatch) team.clearMatch(game);
    }
    expect(game.winner).toBe(0);
    expect(board.flat().every(cell => cell === null)).toBe(true);
});
