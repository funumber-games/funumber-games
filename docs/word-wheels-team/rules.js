(function (root, factory) {
    if (typeof module === "object" && module.exports) module.exports = factory(require("../word-wheels/game-logic.js"));
    else root.WordWheelsTeamRules = factory(root.WordWheelsRules);
})(globalThis, function ({ WORDS, TOTAL_ROUNDS }) {
    function createGame(names) {
        return {
            teams: names.map(name => ({ name, score: 0, words: new Set() })),
            turn: 0,
            round: 1,
            usedWords: new Set()
        };
    }

    function chooseWord(game, random = Math.random) {
        const team = game.teams[game.turn];
        const unused = WORDS.filter(word => !team.words.has(word));
        const fresh = unused.filter(word => !game.usedWords.has(word));
        const choices = fresh.length ? fresh : unused;
        return choices[Math.floor(random() * choices.length)];
    }

    function finishTurn(game, word, score) {
        const team = game.teams[game.turn];
        team.words.add(word);
        game.usedWords.add(word);
        team.score += score;
        game.turn++;
        if (game.turn === game.teams.length) {
            game.turn = 0;
            game.round++;
        }
        return game.round > TOTAL_ROUNDS;
    }

    function winners(game) {
        const highest = Math.max(...game.teams.map(team => team.score));
        return game.teams.filter(team => team.score === highest);
    }

    return { createGame, chooseWord, finishTurn, winners };
});
