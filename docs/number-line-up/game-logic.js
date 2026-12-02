(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.LineUpRules = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    const MODES = Object.freeze({ simple: { count: 3, max: 10, animals: [0, 3, 6] }, moderate: { count: 4, max: 50, animals: [0, 2, 4, 6] }, difficult: { count: 5, max: 100, animals: [0, 1, 3, 5, 6] } });
    const ANIMALS = [
        { name: 'mouse', x: 24, y: 456, w: 224, h: 226, headOffset: 0 },
        { name: 'rabbit', x: 260, y: 354, w: 246, h: 328, headOffset: 0 },
        { name: 'dog', x: 502, y: 365, w: 284, h: 317, headOffset: .015 },
        { name: 'lion', x: 784, y: 282, w: 338, h: 400, headOffset: .015 },
        { name: 'pony', x: 1090, y: 241, w: 306, h: 441, headOffset: .015 },
        { name: 'elephant', x: 1394, y: 208, w: 468, h: 474, headOffset: .09 },
        { name: 'giraffe', x: 1858, y: 42, w: 310, h: 640, headOffset: .01 }
    ];
    function shuffle(values, random = Math.random) {
        const result = [...values];
        for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
        return result;
    }
    function createRound(mode, direction = 'ascending', random = Math.random) {
        const config = MODES[mode];
        if (!config || !['ascending', 'descending'].includes(direction)) throw new Error('Choose a valid mode and direction');
        const values = shuffle(Array.from({ length: config.max }, (_, i) => i + 1), random).slice(0, config.count);
        const expected = [...values].sort((a, b) => direction === 'ascending' ? a - b : b - a);
        let cards = shuffle(values, random);
        if (cards.every((n, i) => n === expected[i])) cards = [...cards.slice(1), cards[0]];
        const animals = direction === 'ascending' ? [...config.animals] : [...config.animals].reverse();
        return { mode, direction, cards, expected, animals, placed: Array(config.count).fill(null) };
    }
    function place(round, number, index) {
        if (!Number.isInteger(index) || index < 0 || index >= round.placed.length || !round.cards.includes(number)) return round;
        const placed = [...round.placed], from = placed.indexOf(number), displaced = placed[index];
        if (from === index) return round;
        if (from !== -1) placed[from] = displaced;
        placed[index] = number;
        return { ...round, placed };
    }
    function returnToTray(round, number) { return { ...round, placed: round.placed.map(n => n === number ? null : n) }; }
    function check(round) {
        const missing = round.placed.map((n, i) => n === null ? i : -1).filter(i => i !== -1);
        const incorrect = round.placed.map((n, i) => n !== null && n !== round.expected[i] ? i : -1).filter(i => i !== -1);
        return { complete: missing.length === 0, correct: missing.length === 0 && incorrect.length === 0, missing, incorrect };
    }
    function directionForRound(first, roundIndex) { return roundIndex % 2 === 0 ? first : first === 'ascending' ? 'descending' : 'ascending'; }
    // All animal sizes and head targets are computed from the actual scene size.
    function layout(width, height, animalIds, measuredTrayWidth) {
        const count = animalIds.length, badge = Math.max(44, Math.min(66, width * .06));
        const gap = width < 760 ? 4 : 10;
        // Leave a pixel for browser rounding so the last card stays on its row.
        const card = Math.max(44, Math.floor(Math.min(66, height * .16, ((measuredTrayWidth ?? width * .96 - 32) - 9 - gap * (count - 1)) / count)));
        // The cropped artwork shows the full floor and lights. Keep the animal
        // baseline fixed within that stage, independently of the tray below it.
        const baseline = height * .79;
        const maxHeight = Math.max(36, baseline - height * .25 - badge - 8);
        const slotWidth = width * .9 / count;
        const heights = new Map(); let taller = Infinity;
        for (const id of [...animalIds].sort((a, b) => b - a)) {
            const a = ANIMALS[id], maxByWidth = slotWidth * 1.65 * a.h / a.w * (1 - a.headOffset);
            const preferred = maxHeight * (.25 + .75 * id / 6);
            const headHeight = Math.min(preferred, maxByWidth, taller - Math.max(4, width * .009));
            heights.set(id, Math.max(10, headHeight)); taller = headHeight;
        }
        const bodyWidths = animalIds.map(id => heights.get(id) / (1 - ANIMALS[id].headOffset) * ANIMALS[id].w / ANIMALS[id].h);
        // Allow the parade to stand close together while keeping the complete
        // first and last animals inside the stage in either direction.
        const left = Math.max(badge / 2, bodyWidths[0] / 2) + 6;
        const right = Math.max(badge / 2, bodyWidths[count - 1] / 2) + 6;
        // Keep shorter line-ups together instead of stretching them to the curtains.
        // Centre the complete group, including the wider animal at either end.
        const step = Math.min((width - left - right) / (count - 1), width * .22);
        const start = (width - left - right - step * (count - 1)) / 2 + left;
        return { badge, card, gap, baseline, positions: animalIds.map((id, i) => {
            const a = ANIMALS[id], headHeight = heights.get(id), bodyHeight = headHeight / (1 - a.headOffset);
            return { id, x: start + step * i, top: baseline - bodyHeight, width: bodyHeight * a.w / a.h, height: bodyHeight, headTop: baseline - headHeight - badge };
        }) };
    }
    return { MODES, ANIMALS, shuffle, createRound, place, returnToTray, check, directionForRound, layout };
});
