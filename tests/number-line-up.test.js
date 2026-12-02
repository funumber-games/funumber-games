import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const require = createRequire(import.meta.url);
const R = require('../docs/number-line-up/game-logic.js');
function random(seed) { return () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; }; }
describe('Number Line-Up rounds', () => {
    it.each(['simple', 'moderate', 'difficult'])('creates unique shuffled numbers within %s limits', mode => {
        for (let seed = 1; seed <= 40; seed++) for (const direction of ['ascending', 'descending']) {
            const round = R.createRound(mode, direction, random(seed)); const config = R.MODES[mode];
            expect(round.cards).toHaveLength(config.count); expect(new Set(round.cards).size).toBe(config.count);
            round.cards.forEach(n => { expect(n).toBeGreaterThanOrEqual(1); expect(n).toBeLessThanOrEqual(config.max); });
            expect(round.cards).not.toEqual(round.expected); expect(round.placed.every(n => n === null)).toBe(true);
            expect(round.expected).toEqual([...round.cards].sort((a,b) => direction === 'ascending' ? a-b : b-a));
            expect(round.animals).toEqual(direction === 'ascending' ? config.animals : [...config.animals].reverse());
        }
    });
    it('uses numeric rather than alphabetic ordering for 2, 11 and 100', () => {
        const round = { cards: [100, 2, 11], expected: [2, 11, 100], placed: [null, null, null] };
        const placed = R.place(R.place(R.place(round, 2, 0), 11, 1), 100, 2);
        expect(R.check(placed).correct).toBe(true);
    });
    it('swaps placed cards without duplicates or lost numbers', () => {
        let round = R.createRound('simple', 'ascending', () => 0);
        const [a,b] = round.cards; round = R.place(round, a, 0); round = R.place(round, b, 1); round = R.place(round, a, 1);
        expect(round.placed).toEqual([b,a,null]); expect(new Set(round.placed.filter(n => n !== null)).size).toBe(2);
    });
    it('returns displaced cards to the tray and allows removing a placed card', () => {
        const round = R.createRound('simple', 'descending', () => 0), [a,b] = round.cards;
        const replaced = R.place(R.place(round, a, 0), b, 0); expect(replaced.placed).toEqual([b,null,null]);
        expect(R.returnToTray(replaced,b).placed).toEqual([null,null,null]); expect(round.placed).toEqual([null,null,null]);
    });
    it('rejects incomplete and incorrect orders, then accepts a corrected order', () => {
        let round = R.createRound('moderate', 'descending', () => 0);
        expect(R.check(round).complete).toBe(false);
        round.placed = [...round.expected].reverse(); expect(R.check(round).correct).toBe(false); expect(R.check(round).incorrect.length).toBeGreaterThan(0);
        round.placed = [...round.expected]; expect(R.check(round)).toEqual({ complete: true, correct: true, missing: [], incorrect: [] });
    });
    it('ignores invalid drops without changing the board', () => {
        const round = R.createRound('simple'); expect(R.place(round, -1, 0)).toBe(round); expect(R.place(round, round.cards[0], -1)).toBe(round);
        expect(R.place(round, round.cards[0], 9)).toBe(round); expect(R.place(round, round.cards[0], .5)).toBe(round);
    });
    it('practises each direction three times in a six-round game', () => {
        for (const first of ['ascending', 'descending']) {
            const directions = Array.from({length:6},(_,i)=>R.directionForRound(first,i));
            expect(directions.filter(d=>d==='ascending')).toHaveLength(3); expect(directions.filter(d=>d==='descending')).toHaveLength(3);
            directions.slice(1).forEach((d,i)=>expect(d).not.toBe(directions[i]));
        }
    });
    it.each([[1040,610],[366,295],[340,274],[300,242],[472,255],[256,197]])('keeps targets in the scene and animal heads in the correct order at %i×%i', (width,height) => {
        for (const mode of Object.keys(R.MODES)) for (const direction of ['ascending','descending']) {
            const round = R.createRound(mode,direction), layout=R.layout(width,height,round.animals);
            expect(layout.badge).toBeGreaterThanOrEqual(44); expect(layout.card).toBeGreaterThanOrEqual(44);expect(layout.baseline).toBeCloseTo(height*.79);
            const byHeight=[...layout.positions].sort((a,b)=>a.id-b.id);
            byHeight.slice(1).forEach((p,i)=>expect(p.headTop).toBeLessThan(byHeight[i].headTop));
            layout.positions.slice(1).forEach((p,i)=>expect(p.x-layout.positions[i].x).toBeGreaterThanOrEqual(layout.badge+3));
            layout.positions.forEach(p=>{expect(p.headTop).toBeGreaterThanOrEqual(0);expect(p.x-layout.badge/2).toBeGreaterThanOrEqual(0);expect(p.x+layout.badge/2).toBeLessThanOrEqual(width);expect(p.x-p.width/2).toBeGreaterThanOrEqual(0);expect(p.x+p.width/2).toBeLessThanOrEqual(width);expect(p.top+p.height).toBeLessThanOrEqual(height*.80);});
        }
    });
    it('centres shorter line-ups away from the stage edges on desktop and phones', () => {
        for (const [width,height] of [[1100,733],[366,406],[300,333],[552,274],[392,217]]) {
            for (const mode of ['simple','moderate']) for (const direction of ['ascending','descending']) {
                const round=R.createRound(mode,direction), layout=R.layout(width,height,round.animals);
                const first=layout.positions[0], last=layout.positions.at(-1);
                const left=first.x-Math.max(layout.badge,first.width)/2;
                const right=last.x+Math.max(layout.badge,last.width)/2;
                expect((left+right)/2).toBeCloseTo(width/2);
                expect(left).toBeGreaterThan(width*.08);
                expect(right).toBeLessThan(width*.92);
                if(mode==='simple') expect(right-left).toBeLessThan(width*.75);
            }
        }
    });
    it('mirrors the centred group when the animals reverse order', () => {
        for (const mode of Object.keys(R.MODES)) for (const [width,height] of [[1100,733],[300,333]]) {
            const ids=R.MODES[mode].animals;
            const ascending=R.layout(width,height,ids), descending=R.layout(width,height,[...ids].reverse());
            ascending.positions.forEach(p=>expect(p.x+descending.positions.find(other=>other.id===p.id).x).toBeCloseTo(width));
        }
    });
    it('keeps the animals fixed when only the number tray changes width', () => {
        for (const mode of Object.keys(R.MODES)) for (const [width,height] of [[1040,610],[366,295],[256,197]]) {
            const ids=R.MODES[mode].animals;
            const wide=R.layout(width,height,ids,600), narrow=R.layout(width,height,ids,120);
            expect(narrow.positions).toEqual(wide.positions);
            expect(narrow.baseline).toBe(wide.baseline);
        }
    });
    it('fits cards to the real tray width without changing their size as cards are placed', () => {
        for (const trayWidth of [250,274.5078125,278,326,480]) {
            const layout=R.layout(366,295,[0,1,3,5,6],trayWidth);
            expect(layout.card).toBeGreaterThanOrEqual(44);
            expect(layout.card*5+layout.gap*4+8).toBeLessThanOrEqual(trayWidth+.01);
        }
    });
    it('ships clean art, a transparent animal strip and no direction banner', () => {
        const folder=new URL('../docs/number-line-up/',import.meta.url), html=readFileSync(new URL('index.html',folder),'utf8');
        for(const file of ['circus-stage.png','circus-animals.png','number-line-up.css','number-line-up.js']) expect(existsSync(new URL(file,folder))).toBe(true);
        const png=readFileSync(new URL('circus-animals.png',folder)); expect(png[25]).toBe(6);
        expect(html).not.toContain('Smallest to Biggest'); expect(html).not.toContain('Biggest to Smallest');
        expect(html).toContain('id="helpDialog"'); expect(html).toContain('id="tray"');expect(html).toContain('id="stageCabinet"');
    });
});
