(function (root, factory) {
    const rules = factory();
    if (typeof module === "object" && module.exports) module.exports = rules;
    if (root) root.MemoryBoxRules = rules;
})(globalThis, function () {
    const MODES = { easy: 4, moderate: 6, difficult: 9 };
    const EMOJIS = ["🐶", "🚀", "🎨", "🦋", "🍎", "🐢", "⚽", "🐱", "🌈"];
    const PALETTE = ["#ed2d2d", "#eab127", "#838007", "#0ec50e", "#36abf6", "#7344ea", "#ec61e3", "#56eaa9", "#f1ab57"];

    function getSegmentGeometry(index, count) {
        if (!Number.isInteger(index) || !Number.isInteger(count) || count < 1 || index < 0 || index >= count) return null;
        const angle = (index + .5) * 360 / count;
        const radians = angle * Math.PI / 180;
        return { angle, x: Math.sin(radians), y: -Math.cos(radians), rotation: 1800 - angle };
    }

    function shuffle(items, random) {
        const result = [...items];
        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }
        return result;
    }

    function createRound(mode, random = Math.random) {
        const count = MODES[mode];
        if (!count) return null;
        const combinations = shuffle(EMOJIS.map((emoji, index) => ({ id: `pair-${index + 1}`, number: index + 1, emoji })), random).slice(0, count);
        return shuffle(combinations, random).map((pair, originalIndex) => ({ ...pair, originalIndex }));
    }

    function chooseTarget(pieces, removedIds, random = Math.random) {
        const available = pieces.filter(piece => !removedIds.has(piece.id));
        if (!available.length) return null;
        return available[Math.floor(random() * available.length)];
    }

    function checkGuess(pieces, targetId, clickedIndex, misses) {
        const target = pieces.find(piece => piece.id === targetId);
        if (!target || !Number.isInteger(clickedIndex) || clickedIndex < 0 || clickedIndex >= pieces.length) {
            return { correct: false, misses: misses + 1, lost: misses + 1 >= pieces.length, reminderIndex: target?.originalIndex ?? -1 };
        }
        if (target.originalIndex === clickedIndex) {
            return { correct: true, misses, lost: false, reminderIndex: clickedIndex, removedId: target.id };
        }
        const nextMisses = misses + 1;
        return { correct: false, misses: nextMisses, lost: nextMisses >= pieces.length, reminderIndex: target.originalIndex };
    }

    function getOutcome(remainingCount, misses, pieceCount) {
        if (misses >= pieceCount) return "loss";
        return remainingCount === 0 ? "win" : "continue";
    }

    return { MODES, EMOJIS, PALETTE, getSegmentGeometry, shuffle, createRound, chooseTarget, checkGuess, getOutcome };
});
