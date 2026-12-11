import { createRequire } from "node:module";
import { expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { createGame, startSpin, place, clearMatch, finishTurn, isOver } = require("../docs/number-match-team/rules.js");

it.each(["simple", "moderate", "difficult"])("deals separate boards using the solo distribution in %s", mode => {
    let seed = 10;
    const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 2 ** 32;
    };
    const { teams } = createGame(["A", "B", "C", "D", "E"], mode, random);
    const digits = team => team.board.flat().filter(Number.isInteger).sort();
    const size = mode === "simple" ? 6 : 9;
    expect(teams.map(team => team.board.length)).toEqual(Array(5).fill(size));
    expect(digits(teams[0])).toHaveLength((size / 3) ** 2 * 4);
    expect(new Set(teams.map(team => JSON.stringify(team.board))).size).toBe(5);
    for (const team of teams) {
        expect(digits(team)).toHaveLength((size / 3) ** 2 * 4);
        expect(digits(team).every(digit => digit >= 1 && digit <= (mode === "difficult" ? 9 : 6))).toBe(true);
        for (let row = 0; row < size; row += 3) {
            for (let col = 0; col < size; col += 3) {
                const block = team.board.slice(row, row + 3).flatMap(line => line.slice(col, col + 3)).filter(Number.isInteger);
                expect(block).toHaveLength(4);
            }
        }
    }
    expect(new Set(teams[0].board.slice(0, 3).flatMap(row => row.slice(0, 3)).filter(Number.isInteger)).size).toBeGreaterThan(1);
});

function gameWithDigits(digits) {
    const game = createGame(digits.map((_, index) => `Team ${index + 1}`), "simple");
    game.teams.forEach((team, index) => {
        team.board = [[digits[index], null, null], [null, null, null], [null, null, null]];
    });
    return game;
}

it("shares one spin, skips teams with no move, and starts every spin in setup order", () => {
    const game = gameWithDigits([2, 2, 4, 2]);
    expect(startSpin(game, 2)).toBe(true);
    expect(game.turn).toBe(0);
    expect(startSpin(game, 4)).toBe(false);
    finishTurn(game);
    expect(game.turn).toBe(1);
    finishTurn(game);
    expect(game.turn).toBe(3);
    finishTurn(game);
    expect(game.turn).toBeNull();
    startSpin(game, 2);
    expect(game.turn).toBe(0);
});

it("starts with the next eligible team when the first team cannot play", () => {
    const game = gameWithDigits([3, 2, 2]);
    startSpin(game, 2);
    expect(game.turn).toBe(1);
    expect(game.teams[0].round).toBe("skipped");
});

it("applies the existing connected match rule to the active board and ends on the first clear", () => {
    const game = gameWithDigits([3, 3]);
    startSpin(game, 3);
    const otherBoard = game.teams[1].board.map(row => [...row]);
    expect(place(game, 2, 2)).toBe(false);
    expect(place(game, 0, 1).group).toBeTruthy();
    expect(clearMatch(game)).toBe(true);
    expect(game.teams[0].board.flat().every(value => value === null)).toBe(true);
    expect(game.teams[1].board).toEqual(otherBoard);
    expect(game.winner).toBe(0);
    expect(game.turn).toBeNull();
    expect(startSpin(game, 3)).toBe(false);
});

it("counts a skipped spin and resets only the team that clears a group", () => {
    const game = gameWithDigits([2, 3]);
    game.teams[0].board[2][2] = 5;
    startSpin(game, 2);
    expect(game.teams.map(team => team.spins)).toEqual([1, 1]);
    expect(game.teams[1].round).toBe("skipped");
    expect(place(game, 0, 1).group).toBeTruthy();
    expect(clearMatch(game)).toBe(true);
    expect(game.teams.map(team => team.spins)).toEqual([0, 1]);
    expect(game.turn).toBeNull();
});

it("allows the last spin to clear a group, eliminates teams independently, and stops when all are out", () => {
    const game = gameWithDigits([2, 3]);
    game.teams[0].board[2][2] = 5;
    game.teams.forEach(team => { team.spins = game.limit - 1; });
    startSpin(game, 2);
    expect(game.teams.map(team => team.out)).toEqual([false, true]);
    expect(place(game, 0, 1).group).toBeTruthy();
    expect(clearMatch(game)).toBe(true);
    expect(game.teams.map(team => team.spins)).toEqual([0, game.limit]);
    expect(isOver(game)).toBe(false);
    for (let spin = 0; spin < game.limit; spin++) expect(startSpin(game, 6)).toBe(true);
    expect(game.teams.map(team => team.out)).toEqual([true, true]);
    expect(isOver(game)).toBe(true);
    expect(startSpin(game, 5)).toBe(false);
});

it("eliminates a team that ends its last turn without clearing", () => {
    const game = gameWithDigits([2, 2]);
    game.teams[0].spins = game.limit - 1;
    startSpin(game, 2);
    finishTurn(game);
    expect(game.teams[0].out).toBe(true);
    expect(game.turn).toBe(1);
});

it("shows the placed and autofilled numbers before clearing, and holds the turn until then", () => {
    const game = gameWithDigits([3, 3]);
    startSpin(game, 3);
    const match = place(game, 0, 1);
    expect(match.emptiedBlock).toBe(true);
    expect(match.group).toHaveLength(3);
    expect(game.teams[0].board.flat().filter(value => value === 3)).toHaveLength(3);
    expect(game.teams[0].spins).toBe(1);
    expect(game.turn).toBe(0);
    expect(finishTurn(game)).toBe(false);
    expect(place(game, 2, 2)).toBe(false);
    expect(clearMatch(game)).toBe(true);
    expect(game.teams[0].spins).toBe(0);
    expect(game.winner).toBe(0);
});

it("keeps the last four shared results while each team tracks its own spins", () => {
    const wheel = require("../docs/game-logic.js");
    const game = gameWithDigits([1, 6]);
    game.teams[0].board[2][2] = 6;
    const results = [];
    let rotation = 0;
    for (let i = 0; i < 6; i++) {
        rotation = wheel.getNumberMatchSpinRotation(rotation, game.numbers, game.recentNumbers, () => 0);
        const number = wheel.getWheelNumber(rotation, game.numbers);
        expect(startSpin(game, number)).toBe(true);
        results.push(number);
        if (i === 0) {
            expect(place(game, 0, 1).group).toBeTruthy();
            expect(clearMatch(game)).toBe(true);
            expect(game.teams.map(team => team.spins)).toEqual([0, 1]);
        }
        expect(game.turn).toBeNull();
    }
    expect(results).toEqual([1, 2, 3, 4, 5, 1]);
    expect(game.teams.map(team => team.spins)).toEqual([5, 6]);
    expect(game.teams.map(team => team.out)).toEqual([false, true]);
    expect(gameWithDigits([1, 6]).recentNumbers).toEqual([]);
});

it.each(["simple", "moderate", "difficult"])("uses one Maths Spin answer for five teams in %s", (mode) => {
  const rules = require("../docs/game-logic.js");
  const game = createGame(["A", "B", "C", "D", "E"], mode, () => 0, true);
  const operations = rules.getMathSpinOperations(mode);
  const history = [];
  for (let roll = 0; roll < 12; roll++) {
    const puzzle = rules.chooseMathSpinPuzzle(operations, game.answerLimit, history, () => 0);
    expect(history).not.toContain(puzzle.solution);
    expect(rules.calculateOperationResult(puzzle.operator, puzzle.first, puzzle.second)).toBe(puzzle.solution);
    rules.rememberSpinResult(history, puzzle.solution);
  }

  const puzzle = rules.chooseMathSpinPuzzle(operations, game.answerLimit, [], () => 0);
  for (const team of game.teams) {
    team.board = team.board.map(row => row.map(() => null));
    team.board[0][0] = puzzle.solution;
  }
  game.teams[1].board[0][0] = puzzle.solution === 1 ? 2 : 1;
  expect(startSpin(game, puzzle.solution)).toBe(true);
  const visited = [];
  while (game.turn !== null) {
    visited.push(game.turn);
    finishTurn(game);
  }
  expect(visited).toEqual([0, 2, 3, 4]);
  expect(game.teams.map(team => team.spins)).toEqual([1, 1, 1, 1, 1]);
});
