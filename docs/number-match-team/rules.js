(function (root, factory) {
    if (typeof module === "object" && module.exports) module.exports = factory(require("../game-logic.js"));
    else root.TeamNumberMatch = factory(root.GameRules);
})(globalThis, function (rules) {
    const modes = {
        simple: { size: 6, numbers: 6, limit: 6 },
        moderate: { size: 9, numbers: 6, limit: 10 },
        difficult: { size: 9, numbers: 9, limit: 10 }
    };

    function createGame(names, mode, random = Math.random, maths = false) {
        const { size, numbers, limit } = modes[mode];
        const teams = names.map(name => ({
            name, board: rules.createNumberMatchBoard(size, numbers, random),
            spins: 0, out: false, round: "ready", streak: 0, guided: false
        }));
        return { teams, numbers, limit, answerLimit: maths ? rules.getMathSpinAnswerLimit(mode) : numbers, recentNumbers: [], pendingMatch: null, roundHadMoves: false, number: null, turn: null, queue: [], winner: null };
    }

    function closeTurn(game, index, result) {
        const team = game.teams[index];
        team.round = result;
        team.out = rules.hasReachedSpinLimit(team.spins, game.limit);
    }

    function isOver(game) {
        return game.winner !== null || game.teams.every(team => team.out);
    }

    function canPlay(board, number) {
        return board.some((row, r) => row.some((_, c) => rules.canPlaceNumber(board, r, c, number)));
    }

    function advance(game) {
        game.turn = game.queue.shift() ?? null;
    }

    function startSpin(game, number) {
        if (game.turn !== null || isOver(game) || !Number.isInteger(number) || number < 1 || number > game.answerLimit) return false;
        game.number = number;
        rules.rememberSpinResult(game.recentNumbers, number);
        game.queue = [];
        for (let index = 0; index < game.teams.length; index++) {
            const team = game.teams[index];
            if (team.out) continue;
            team.spins++;
            team.streak = rules.updateMatchStreak(team.streak, "spin").count;
            if (canPlay(team.board, number)) {
                team.round = "waiting";
                game.queue.push(index);
            } else {
                closeTurn(game, index, "skipped");
            }
        }
        game.roundHadMoves = game.queue.length > 0;
        advance(game);
        return true;
    }

    function place(game, row, column) {
        if (game.turn === null || game.pendingMatch || game.winner !== null) return false;
        const team = game.teams[game.turn];
        const board = team.board;
        const number = game.number;
        if (!rules.canPlaceNumber(board, row, column, number)) return false;

        board[row][column] = number;
        for (const cell of rules.getAutoFillCells(board, row, column, number) ?? []) {
            board[cell.row][cell.column] = number;
        }
        const group = rules.findConnectedGroup(board, row, column, number);
        if (!rules.shouldClearGroup(group.length, number)) {
            if (!canPlay(board, number)) finishTurn(game);
            return { group: null };
        }
        const startRow = Math.floor(row / 3) * 3;
        const startColumn = Math.floor(column / 3) * 3;
        const occupiedInBlock = board.slice(startRow, startRow + 3)
            .flatMap(line => line.slice(startColumn, startColumn + 3)).filter(value => value !== null).length;
        const streak = rules.updateMatchStreak(team.streak, "match");
        team.streak = streak.count;
        game.pendingMatch = {
            group, emptiedBlock: occupiedInBlock === group.length,
            anchor: { row: startRow + 1, column: startColumn + 1 },
            announcement: streak.announcement
        };
        return game.pendingMatch;
    }

    function clearMatch(game) {
        if (!game.pendingMatch) return false;
        const team = game.teams[game.turn];
        const { board } = team;
        const { group } = game.pendingMatch;
        game.pendingMatch = null;
        group.forEach(({ row, column }) => { board[row][column] = null; });
        team.spins = rules.getNextSpinStreak(team.spins, group.length);
        team.guided = false;
        if (board.every(line => line.every(value => value === null))) {
            game.winner = game.turn;
            game.turn = null;
            game.queue = [];
        } else if (!canPlay(board, game.number)) {
            finishTurn(game);
        }
        return true;
    }

    function finishTurn(game) {
        if (game.turn === null || game.pendingMatch) return false;
        closeTurn(game, game.turn, "done");
        advance(game);
        return true;
    }

    return { modes, createGame, startSpin, place, clearMatch, finishTurn, isOver };
});
