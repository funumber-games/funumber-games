import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const load = createRequire(import.meta.url);
const rules = load("../docs/jumbled-words/rules.js");
const words = load("../docs/jumbled-words/words.js");
const find = word => words.find(entry => entry.word === word);
const file = path => readFileSync(new URL("../docs/" + path, import.meta.url));
function fill(p, text) {
    let result;
    for (const char of text) {
        const id = p.tiles.findIndex((letter, i) => letter === char && !p.slots.includes(i));
        result = p.move(id, p.slots.indexOf(null));
    }
    return result;
}

describe("Jumbled Words", () => {
    it("ships all 40 clues, speech references and valid shuffles even on repeated random draws", () => {
        expect(new Set(words.map(w => w.word)).size).toBe(40);
        for (const { word, audio, asset, clue } of words) {
            expect(audio).toBe(word.toLowerCase());
            expect(clue).toBeTruthy();
            expect(file("jumbled-words/" + asset).toString("ascii", 8, 12)).toBe("WEBP");
            for (const random of [Math.random, () => .9999]) {
                const mixed = rules.mix(word, random);
                expect(mixed).not.toBe(word);
                expect([...mixed].sort()).toEqual([...word].sort());
            }
        }
    });
    it("keeps each session unique with the right lengths", () => {
        for (const [mode, count, short] of [["simple",5,5],["moderate",8,4],["difficult",10,0]]) {
            const list = rules.session(words, mode, true);
            expect(list.length).toBe(count);
            expect(new Set(list.map(item => item.word)).size).toBe(count);
            expect(list.filter(item => item.word.length === 3)).toHaveLength(short);
            if (mode === "simple") expect(list[0].word).toBe("CAT");
            if (mode === "difficult") expect(list.filter(item => new Set(item.word).size < 4).length).toBeGreaterThanOrEqual(2);
        }
    });
    it("uses each spelling only once even when different clues share a word", () => {
        const library = words.flatMap(item => [item, { ...item, clue: "another clue" }]);
        // Keep identical spellings next to each other so a missing safeguard fails reliably.
        const random = vi.spyOn(Math, "random").mockReturnValue(0.9999);
        try {
            for (const [mode, count] of [["simple", 5], ["moderate", 8], ["difficult", 10]]) {
                for (const tutorial of [true, false]) {
                    const targets = rules.session(library, mode, tutorial).map(item => item.word);
                    expect(targets).toHaveLength(count);
                    expect(new Set(targets).size).toBe(count);
                }
            }
        } finally {
            random.mockRestore();
        }
    });
    it("guides Simple and locks completion", () => {
        const p = rules.puzzle(find("CAT"), "simple", true);
        expect(p.tiles.join("")).toBe("TAC");
        p.move(0, 2);
        expect(p.attempts).toBe(0);
        p.move(0, 0);
        p.move(1, 0);
        expect(p.attempts).toBe(2);
        expect(p.hint()).toEqual({index:0,id:2});
        expect(fill(p, "CAT")).toBe("solved");
        expect(p.check()).toBeUndefined();
        p.reset();
        expect(p.full()).toBe(true);
    });
    it("recognises alternate spellings and retains only correct Moderate letters", () => {
        const p = rules.puzzle(find("CAT"), "moderate");
        expect(fill(p, "ACT")).toBe("ACT");
        expect(p.fixed(2)).toBe(true);
        expect(p.slots.slice(0,2)).toEqual([null,null]);
        expect(p.move(p.slots[2],0)).toBeUndefined();
        expect(fill(p,"CA")).toBe("solved");
    });
    it("supports two identical Os, swaps, undo, reset and deliberate checks", () => {
        const p = rules.puzzle(find("BOOK"), "difficult");
        fill(p,"BO");
        expect(p.check()).toBeUndefined();
        p.reset();
        expect(p.canUndo).toBe(false);
        fill(p,"KOOB");
        expect(p.attempts).toBe(0);
        expect(p.check()).toBe("wrong");
        expect(p.hint().index).toBe(0);
        p.move(p.slots[1],2);
        p.undo();
        p.move(p.slots[1],2);
        p.move(p.slots[3],0);
        expect(new Set(p.slots).size).toBe(4);
        expect(p.check()).toBe("solved");
    });
    it("uses the canonical route, working local assets and forward links", () => {
        const url = "https://www.funumbergames.com/jumbled-words/";
        const html = file("jumbled-words/index.html").toString();
        expect(html).toContain('rel="canonical" href="' + url + '"');
        expect(html).not.toMatch(/noindex/i);
        expect(html).toContain('data-src="how-to-play.mp4?v=ray"');
        expect(file("jumbled-words/how-to-play.mp4").toString("ascii", 4, 8)).toBe("ftyp");
        expect(file("jumbled-words/how-to-play.vtt").toString()).toMatch(/WEBVTT[\s\S]*Simple[\s\S]*Moderate[\s\S]*Difficult/);
        expect(file("sitemap.xml").toString()).toContain("<loc>" + url + "</loc>");
        for (const [,src] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
            if (!src.startsWith("https") && !src.endsWith("/")) expect(file("jumbled-words/" + src).length).toBeGreaterThan(0);
        }
        for (const asset of ["cover.jpg","stage.webp"]) expect(file("jumbled-words/" + asset).length).toBeGreaterThan(0);
        expect(file("word-wheels/word-wheels.js").toString()).toContain('nextGame: "../jumbled-words/"');
    });
});
