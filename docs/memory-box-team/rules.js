(function (root, factory) {
    if (typeof module === "object" && module.exports) module.exports = factory(require("../memory-box/rules.js"));
    else root.MemoryBoxTeamRules = factory(root.MemoryBoxRules);
})(globalThis, function (memory) {
    function createGame(names, mode, random = Math.random) {
        const superMode = mode === "super";
        const cards = superMode ? memory.createRound("difficult", random) : [];
        return {
            mode,
            superMode,
            teams: names.map((name, i) => ({ name, card: cards[i], rows: new Set(), bonus: 0, matches: 0, misses: 0 })),
            grid: cards.map(() => memory.shuffle(cards, random)),
            turn: 0,
            round: 0,
            row: null,
            remainingTurns: 0,
            queue: [],
            tried: new Set(),
            rowDeck: [],
            finished: false
        };
    }

    function availableRows(game) {
        return game.grid.map((_, index) => index).filter(row => game.teams.some(team => !team.rows.has(row)));
    }

    function startRow(game, random = Math.random) {
        if (!game.superMode || game.finished || game.remainingTurns) return null;
        const available = availableRows(game);
        if (!available.length) return null;
        game.rowDeck = game.rowDeck.filter(row => available.includes(row));
        if (!game.rowDeck.length) game.rowDeck = memory.shuffle(available, random);
        if (game.rowDeck.length > 1 && game.rowDeck[0] === game.row) {
            [game.rowDeck[0], game.rowDeck[1]] = [game.rowDeck[1], game.rowDeck[0]];
        }
        game.row = game.rowDeck.shift();
        const first = game.round % game.teams.length;
        game.round++;
        game.queue = [];
        for (let offset = 0; offset < game.teams.length; offset++) {
            const index = (first + offset) % game.teams.length;
            const team = game.teams[index];
            if (team.rows.has(game.row)) team.bonus++;
            else game.queue.push(index);
        }
        game.turn = game.queue[0];
        game.remainingTurns = game.queue.length;
        game.tried.clear();
        return game.row;
    }

    function pickCard(game, row, column) {
        if (!game.remainingTurns || row !== game.row || !game.grid[row]?.[column] || game.tried.has(column)) return null;
        const card = game.grid[row][column];
        if (game.teams.some(team => team.card.id === card.id && team.rows.has(row))) return null;
        const team = game.teams[game.turn];
        const correct = card.id === team.card.id;
        if (correct) team.rows.add(row);
        else if (team.bonus > 0) {
            team.bonus--;
            game.tried.add(column);
            return { team, correct, retry: true };
        }
        const hint = correct ? null : game.grid[row].findIndex(candidate => candidate.id === team.card.id);
        game.queue.shift();
        game.remainingTurns = game.queue.length;
        game.tried.clear();
        if (game.remainingTurns) game.turn = game.queue[0];
        else game.finished = game.teams.some(entry => entry.rows.size === game.grid.length);
        return { team, correct, hint };
    }

    function saveStandardTurn(game, matches, misses) {
        Object.assign(game.teams[game.turn], { matches, misses });
        game.turn++;
        game.finished = game.turn === game.teams.length;
    }

    function winners(game) {
        if (!game.finished) return [];
        if (game.superMode) return game.teams.filter(team => team.rows.size === game.grid.length);
        const best = [...game.teams].sort((a, b) => b.matches - a.matches || a.misses - b.misses)[0];
        return game.teams.filter(team => team.matches === best.matches && team.misses === best.misses);
    }

    return { createGame, availableRows, startRow, pickCard, saveStandardTurn, winners };
});
