const Jumble = (() => {
    function shuffle(items, random = Math.random) {
        const copy = [...items];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }

    function mix(word, random) {
        for (let n = 0; n < 8; n++) {
            const result = shuffle(word, random).join("");
            if (result !== word) return result;
        }
        const letters = [...word];
        const index = letters.findIndex(letter => letter !== letters[0]);
        [letters[0], letters[index]] = [letters[index], letters[0]];
        return letters.join("");
    }

    function session(library, mode, tutorial) {
        // Draw from one pool per three-star challenge, even if a word has several clues.
        const unique = [...new Map(library.map(item => [item.word.toUpperCase(), item])).values()];
        const short = shuffle(unique.filter(item => item.word.length === 3));
        const long = shuffle(unique.filter(item => item.word.length === 4));
        if (mode === "simple") {
            if (tutorial) short.unshift(...short.splice(short.findIndex(item => item.word === "CAT"), 1));
            return short.slice(0, 5);
        }
        if (mode === "moderate") return shuffle([...short.slice(0, 4), ...long.slice(0, 4)]);
        const repeats = long.filter(item => new Set(item.word).size < 4).slice(0, 2);
        return shuffle([...repeats, ...long.filter(item => !repeats.includes(item)).slice(0, 8)]);
    }

    function puzzle(item, mode, tutorial = false) {
        const { word, alternates } = item;
        const tiles = [...(tutorial ? "TAC" : mix(word))];
        const history = [];
        let slots = tiles.map(() => null);
        let locked = new Set();
        let attempts = 0;
        let solved = false;
        const mismatch = () => slots.findIndex((id, i) => tiles[id] !== word[i]);
        const full = () => !slots.includes(null);
        function check() {
            if (solved || !full()) return;
            if (mismatch() === -1) {
                solved = true;
                return "solved";
            }
            attempts++;
            const answer = slots.map(id => tiles[id]).join("");
            if (mode === "moderate") {
                slots.forEach((id, i) => {
                    if (tiles[id] === word[i]) locked.add(i);
                    else slots[i] = null;
                });
                history.length = 0;
            }
            return alternates.includes(answer) ? answer : "wrong";
        }

        // IDs point into the tray. Only the characters determine correctness.
        function move(id, target) {
            const from = slots.indexOf(id);
            if (solved || !tiles[id] || locked.has(from) || locked.has(target) ||
                from === target || target < -1 || target >= slots.length) return;
            if (mode === "simple") {
                if (target >= 0 && (from >= 0 || target !== mismatch())) return;
                if (target >= 0 && tiles[id] !== word[target]) {
                    attempts++;
                    return "wrong";
                }
                attempts = 0;
            }
            history.push(slots.slice());
            if (from >= 0) slots[from] = target < 0 ? null : slots[target];
            if (target >= 0) slots[target] = id;
            if (full() && mode !== "difficult") return check();
            return "moved";
        }

        return {
            tiles, move, check, full, mismatch,
            get slots() { return slots; },
            get attempts() { return attempts; },
            get canUndo() { return history.length > 0; },
            fixed: i => locked.has(i),
            hint() {
                const index = mismatch();
                return { index, id: tiles.findIndex((letter, id) => {
                    const at = slots.indexOf(id);
                    return letter === word[index] && (at < 0 || word[at] !== letter);
                }) };
            },
            undo() { if (!solved && history.length) slots = history.pop(); },
            reset() {
                if (solved) return;
                slots.fill(null);
                attempts = history.length = 0;
                locked.clear();
            }
        };
    }
    return { shuffle, mix, session, puzzle };
})();
if (typeof module !== "undefined") module.exports = Jumble;
