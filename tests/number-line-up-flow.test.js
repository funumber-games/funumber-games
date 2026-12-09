import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { afterEach, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const rules = require('../docs/number-line-up/game-logic.js');
const script = readFileSync(new URL('../docs/number-line-up/number-line-up.js', import.meta.url), 'utf8');

class Element {
    children = [];
    dataset = {};
    attributes = {};
    listeners = {};
    hidden = false;
    disabled = false;
    textContent = '';
    className = '';
    clientWidth = 1000;
    clientHeight = 700;
    offsetTop = 600;
    style = { setProperty(name, value) { this[name] = value; } };
    classes = new Set();
    classList = {
        add: name => this.classes.add(name),
        remove: name => this.classes.delete(name),
        contains: name => this.classes.has(name),
        toggle: (name, enabled) => enabled ? this.classes.add(name) : this.classes.delete(name)
    };
    addEventListener(name, listener) { this.listeners[name] = listener; }
    click() { if (!this.disabled) this.listeners.click?.({ target: this, stopPropagation() {} }); }
    setAttribute(name, value) { this.attributes[name] = value; }
    append(...children) {
        for (const child of children) {
            child.remove(); this.children.push(child); child.parentElement = this;
        }
    }
    replaceChildren(...children) {
        for (const child of [...this.children]) child.remove();
        this.append(...children);
    }
    remove() {
        if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this);
        this.parentElement = null;
    }
    focus() {}
    showModal() { this.open = true; }
    close() { this.open = false; }
    querySelector() { return new Element(); }
}

function loadGame({ audio = true, reducedMotion = false, compactLandscape = false } = {}) {
    vi.useFakeTimers();
    const elements = new Map(), windowEvents = {}, documentEvents = {};
    const get = id => {
        if (!elements.has(id)) elements.set(id, new Element());
        return elements.get(id);
    };
    get('gamePanel').hidden = true;
    const modes = ['simple','moderate','difficult'].map(mode => {
        const button = new Element(); button.dataset.mode = mode; return button;
    });
    const spoken = [], queue = [];
    const synth = {
        cancel: vi.fn(() => { queue.length = 0; }),
        speak: vi.fn(utterance => { spoken.push(utterance); queue.push(utterance); })
    };
    const document = {
        hidden: false, body: new Element(), getElementById: get,
        createElement: () => new Element(), createElementNS: () => new Element(),
        querySelectorAll: () => modes,
        querySelector: selector => modes.find(button => selector.includes(button.dataset.mode)),
        addEventListener: (name, listener) => { documentEvents[name] = listener; }
    };
    runInNewContext(script, {
        RayStars: () => ({
            reset() {},
            intro: resume => resume(),
            willAward: () => false,
            advance: resume => resume?.(),
            finish: resume => resume()
        }),
        LineUpRules: rules, document,
        window: { ...(audio ? { speechSynthesis: synth } : {}), addEventListener: (name, listener) => { windowEvents[name] = listener; } },
        SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
        ResizeObserver: class { observe() {} }, Image: class {},
        matchMedia: query => ({ matches: query.includes('prefers-reduced-motion') ? reducedMotion : compactLandscape && query.includes('max-width: 700px') }), performance: { now: () => 0 },
        setTimeout, clearTimeout
    });
    function placeAll(reverse = false) {
        const heads = get('animals').children.filter(child => child.className === 'head-drop').sort((a,b) => parseFloat(b.style.top)-parseFloat(a.style.top));
        const cards = [...get('tray').children].sort((a,b) => Number(a.textContent)-Number(b.textContent));
        if (reverse) cards.reverse();
        cards.forEach((card,index) => { card.click(); heads[index].click(); });
    }
    return {
        get, spoken, queue, synth, placeAll,
        start: (mode = 'simple') => modes.find(button => button.dataset.mode === mode).click(),
        solve() { placeAll(); get('checkButton').click(); },
        returnNumber() {
            get('animals').children.find(child => child.className === 'head-drop').click();
            documentEvents.keydown({key:'Delete',preventDefault(){}});
        },
        finish(utterance = queue[0]) {
            const index = queue.indexOf(utterance); if (index !== -1) queue.splice(index,1);
            utterance?.onend?.();
        },
        pageHide: () => windowEvents.pagehide(),
        hide: () => { document.hidden = true; documentEvents.visibilitychange(); }
    };
}

const tick = () => vi.advanceTimersByTimeAsync(0);
afterEach(() => vi.useRealTimers());

it('introduces the game once, then uses short prompts on new rounds and restarts', async () => {
    const game=loadGame(); game.start(); await tick();
    expect(game.spoken[0].text).toMatch(/^Welcome to Number Line-Up!/);
    game.solve(); game.get('nextButton').click(); await tick();
    expect(game.get('roundStatus').textContent).toBe('Round 2 of 6');
    expect(game.spoken.at(-1).text).toBe('Look at the new line-up. Arrange the numbers in the same order as the animals’ heights.');
    game.get('resetButton').click(); await tick();
    game.get('changeModeButton').click(); game.start('moderate'); await tick();
    expect(game.spoken.filter(line=>line.text.includes('Welcome to Number Line-Up'))).toHaveLength(1);
    expect(game.spoken.filter(line=>line.text.includes('Place each number in the box above an animal.'))).toHaveLength(1);
});

it('replaces an unfinished introduction when the player completes the round', async () => {
    const game=loadGame(); game.start(); await tick();
    const intro=game.queue[0]; game.solve(); await tick();
    expect(game.queue.map(line=>line.text)).toEqual(['Fantastic!']);
    expect(game.queue).not.toContain(intro);
    expect(game.get('nextButton').hidden).toBe(false);
});

it('pauses for 900 milliseconds after Fantastic finishes before reading the numbers', async () => {
    const game=loadGame(); game.start(); game.solve(); await tick();
    expect(game.spoken.map(line=>line.text)).toEqual(['Fantastic!']);
    game.finish(); await vi.advanceTimersByTimeAsync(899);
    expect(game.spoken).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(game.spoken).toHaveLength(2);
    expect(game.spoken[1].text).toMatch(/^\d+, \d+, \d+\. You arranged the numbers in (ascending|descending) order!$/);
    expect(game.queue).toHaveLength(1);
});

it('cancels the delayed success line when the player starts the next round during the pause', async () => {
    const game=loadGame(); game.start(); game.solve(); await tick(); game.finish();
    await vi.advanceTimersByTimeAsync(400); game.get('nextButton').click(); await tick();
    await vi.advanceTimersByTimeAsync(1000);
    expect(game.spoken.map(line=>line.text)).toEqual(['Fantastic!', 'Look at the new line-up. Arrange the numbers in the same order as the animals’ heights.']);
    expect(game.queue).toHaveLength(1);
});

it('does not queue duplicate retry prompts and ignores late callbacks from cancelled speech', async () => {
    const game=loadGame(); game.start(); await tick(); const intro=game.queue[0];
    game.get('checkButton').click(); await tick();
    const calls=game.synth.speak.mock.calls.length;
    intro.onend(); intro.onerror();
    game.get('checkButton').click(); game.get('checkButton').click(); await tick();
    expect(game.synth.speak).toHaveBeenCalledTimes(calls);
    expect(game.queue.map(line=>line.text)).toEqual(['Place every number in an animal’s box first.']);
});

it('keeps only the latest prompt after rapid completion, next round and reset', async () => {
    const game=loadGame(); game.start(); game.solve(); game.get('nextButton').click(); game.get('resetButton').click();
    await tick(); await vi.advanceTimersByTimeAsync(3000);
    expect(game.spoken.map(line=>line.text)).toEqual(['Look at the new line-up. Arrange the numbers in the same order as the animals’ heights.']);
    expect(game.queue).toHaveLength(1);
});

it('lets Hear Again restart the success sequence with its pause and no overlapping queue', async () => {
    const game=loadGame(); game.start(); game.solve(); await tick();
    const oldSuccess=game.queue[0]; game.get('hearButton').click(); await tick();
    oldSuccess.onend(); await vi.advanceTimersByTimeAsync(900);
    expect(game.spoken.map(line=>line.text)).toEqual(['Fantastic!', 'Fantastic!']);
    expect(game.queue).toHaveLength(1);
    game.finish(); await vi.advanceTimersByTimeAsync(900);
    expect(game.spoken.at(-1).text).toContain('You arranged the numbers in');
    expect(game.queue).toHaveLength(1);
});

it.each(['changeModeButton','openHelp','pageHide','hide'])('clears pending and active speech on %s', async action => {
    const game=loadGame();
    const leave=()=>action==='pageHide'||action==='hide' ? game[action]() : game.get(action).click();
    game.start(); leave(); await tick();
    expect(game.spoken).toHaveLength(0);
    game.start(); await tick(); expect(game.queue).toHaveLength(1);
    leave(); await vi.advanceTimersByTimeAsync(3000);
    expect(game.queue).toHaveLength(0);
});

it('keeps the game playable when speech synthesis is unavailable', async () => {
    const game=loadGame({audio:false}); game.start(); game.solve(); await tick();
    expect(game.get('nextButton').hidden).toBe(false);
    game.get('nextButton').click(); expect(game.get('roundStatus').textContent).toBe('Round 2 of 6');
    expect(game.spoken).toHaveLength(0);
});

it('bursts confetti with the success banner only after the order is correct', async () => {
    const game=loadGame(); game.start(); game.get('checkButton').click();
    expect(game.get('confetti').children).toHaveLength(0);
    game.solve();
    expect(game.get('celebration').hidden).toBe(false);
    expect(game.get('confetti').children.length).toBeGreaterThan(0);
    const count=game.get('confetti').children.length;
    game.get('checkButton').click();
    expect(game.get('confetti').children).toHaveLength(count);
    await vi.advanceTimersByTimeAsync(2200);
    expect(game.get('celebration').hidden).toBe(true);
    expect(game.get('confetti').children).toHaveLength(0);
});

it.each(['nextButton','resetButton','changeModeButton'])('clears confetti immediately on %s', action => {
    const game=loadGame(); game.start(); game.solve();
    expect(game.get('confetti').children.length).toBeGreaterThan(0);
    game.get(action).click();
    expect(game.get('confetti').children).toHaveLength(0);
    expect(game.get('celebration').hidden).toBe(true);
});

it('does not let an old celebration timer clear the next round’s confetti', async () => {
    const game=loadGame(); game.start(); game.solve(); await vi.advanceTimersByTimeAsync(1000);
    game.get('nextButton').click(); game.solve(); await vi.advanceTimersByTimeAsync(1200);
    expect(game.get('celebration').hidden).toBe(false);
    expect(game.get('confetti').children.length).toBeGreaterThan(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(game.get('confetti').children).toHaveLength(0);
});

it('keeps the success banner without confetti when reduced motion is requested', () => {
    const game=loadGame({reducedMotion:true}); game.start(); game.solve();
    expect(game.get('celebration').hidden).toBe(false);
    expect(game.get('confetti').children).toHaveLength(0);
});

it('collapses the tray as soon as all cards are placed, and restores it when a card is returned', () => {
    const game=loadGame(); game.start('moderate');
    const positions=()=>game.get('animals').children.map(child=>({...child.style}));
    const initial=positions();
    expect(game.get('tray').hidden).toBe(false);
    game.placeAll(true);
    expect(game.get('tray').hidden).toBe(true);
    expect(game.get('boardDock').classList.contains('empty-tray')).toBe(true);
    expect(positions()).toEqual(initial);
    game.get('checkButton').click();
    expect(game.get('feedback').textContent).toContain('Not quite.');
    game.returnNumber();
    expect(game.get('tray').hidden).toBe(false);
    expect(game.get('boardDock').classList.contains('empty-tray')).toBe(false);
    expect(positions()).toEqual(initial);
});

it('restores the expanded number tray for the next round and after resetting', () => {
    const game=loadGame(); game.start('difficult'); game.solve();
    expect(game.get('tray').hidden).toBe(true);
    game.get('nextButton').click();
    expect(game.get('tray').hidden).toBe(false);
    expect(game.get('tray').children.filter(card=>!card.hidden)).toHaveLength(5);
    game.solve(); game.get('resetButton').click();
    expect(game.get('tray').hidden).toBe(false);
    expect(game.get('boardDock').classList.contains('empty-tray')).toBe(false);
});

it('keeps the compact landscape panel useful when its number tray is empty', () => {
    const game=loadGame({compactLandscape:true}); game.start();
    expect(game.get('hearButton').parentElement).toBe(game.get('compactBoardActions'));
    game.solve();
    expect(game.get('tray').hidden).toBe(true);
    expect(game.get('hearButton').parentElement).toBe(game.get('boardDock'));
    expect(game.get('nextButton').parentElement).toBe(game.get('boardDock'));
    game.get('nextButton').click();
    expect(game.get('tray').hidden).toBe(false);
    expect(game.get('hearButton').parentElement).toBe(game.get('compactBoardActions'));
});
