(function (root) {
    "use strict";
    // Each list is a session. The first three rounds use introductory targets.
    const targets = {
        simple: [2, 1, 3, 4, 5, 6],
        moderate: [4, 2, 3, 5, 1, 6],
        difficult: [6, 3, 5, 7, 8, 10]
    };
    const sum = weights => weights.reduce((total, kg) => total + kg, 0);
    function create(mode, index) {
        const target = targets[mode][index];
        const fixed = mode === "simple" ? null : index % 2 ? "right" : "left";
        const state = { mode, target, fixed, left: [], right: [], tray: [1] };
        if (mode === "moderate") {
            state[fixed] = Array(target).fill(1);
            const count = [0, target + 1, Math.max(0, target - 1)][index % 3];
            state[fixed === "left" ? "right" : "left"] = Array(count).fill(1);
        }
        if (mode === "difficult") {
            state[fixed] = [target];
            state.tray = [1, 2, 5].filter(kg => kg !== target || kg === 1);
        }
        return state;
    }
    function solved(state) {
        return sum(state.left) === state.target && sum(state.right) === state.target;
    }
    // Tray buttons supply another copy. Pan pieces are identified by position.
    function move(state, source, index, destination) {
        const zones = ["left", "right", "tray"];
        if (!zones.includes(source) || !zones.includes(destination) ||
            source === destination || source === state.fixed || destination === state.fixed ||
            !Number.isInteger(index) || !state[source][index]) return null;
        if (destination !== "tray" && state[destination].length >= Math.max(10, state.target)) return null;
        const next = { ...state, left: [...state.left], right: [...state.right] };
        if (source !== "tray") next[source].splice(index, 1);
        if (destination !== "tray") next[destination].push(state[source][index]);
        return next;
    }
    function hint(state) {
        const side = ["left", "right"].find(key => sum(state[key]) !== state.target);
        if (!side) return "Both sides weigh the same!";
        const difference = state.target - sum(state[side]);
        if (difference > 0) {
            const kg = Math.max(...state.tray.filter(n => n <= difference));
            return "Try adding a " + kg + " kilogram weight to the " + side + " pan.";
        }
        const amount = state[side].find(n => n === -difference) || Math.min(...state[side]);
        return "Try taking a " + amount + " kilogram weight off the " + side + " pan.";
    }
    const rules = { targets, sum, create, solved, move, hint };
    if (typeof module === "object" && module.exports) module.exports = rules;
    else root.ScaleRules = rules;
})(globalThis);
