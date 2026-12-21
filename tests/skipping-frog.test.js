import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const require = createRequire(import.meta.url);
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const gameDir = resolve(projectRoot, "docs/skipping-frog");
const logic = require("../docs/skipping-frog/game-logic.js");
const html = readFileSync(resolve(gameDir, "index.html"), "utf8");

describe("Skipping Frog rules", () => {
  it("defines the intended progression for every mode", () => {
    expect(logic.MODES.simple).toMatchObject({ jumps: 12, skips: [2, 3, 4] });
    expect(logic.MODES.moderate).toMatchObject({ jumps: 15, skips: [2, 3, 4, 5, 10] });
    expect(logic.MODES.difficult).toMatchObject({ jumps: 20, skips: [2, 3, 4, 5, 7, 9, 10, 11] });
  });

  it("rejects unknown modes instead of silently using invalid rules", () => {
    expect(() => logic.getMode("expert")).toThrow(RangeError);
  });

  it("accepts only the next skip-counting stone", () => {
    expect(logic.expectedStone(18, 3)).toBe(21);
    expect(logic.isCorrectStone(18, 3, 21)).toBe(true);
    expect(logic.isCorrectStone(18, 3, 20)).toBe(false);
  });

  it("finishes at the mode jump target or before exceeding the final stone", () => {
    expect(logic.isRoundComplete("simple", 12, 24)).toBe(true);
    expect(logic.isRoundComplete("simple", 11, 24)).toBe(false);
    expect(logic.isRoundComplete("difficult", 5, 221)).toBe(true);
  });

  it("never reports a negative number of remaining mistakes", () => {
    expect(logic.mistakesRemaining(0)).toBe(3);
    expect(logic.mistakesRemaining(2)).toBe(1);
    expect(logic.mistakesRemaining(4)).toBe(0);
  });
});

describe("Skipping Frog page integration", () => {
  it("loads game logic and artwork from local project files", () => {
    const scriptSource = html.match(/<script src="([^"]+)"><\/script>/)?.[1];
    expect(resolve(gameDir, scriptSource)).toBe(require.resolve("../docs/skipping-frog/game-logic.js"));
    expect(html).toContain('loadImage("woodland-creek.jpg")');
    expect(readFileSync(resolve(gameDir, "woodland-creek.jpg")).readUInt16BE(0)).toBe(0xffd8);
    expect(html).toContain('loadImage("river-hop-frog.png")');
    const canonical = `<link rel="canonical" href="https://www.funumbergames.com/skipping-frog/">`;
    expect(html.replace(canonical, "")).not.toMatch(/https?:\/\//);
  });

  it("hides the wheel and shows the selected skip on every viewport", () => {
    expect(html).toContain('id="riverWheel"');
    expect(html).toContain('id="riverSkipBadge"');
    expect(html).toContain('byId("riverWheel").classList.toggle("hidden", hasSkip)');
    expect(html).toContain('byId("riverSkipBadge").classList.toggle("hidden", !hasSkip)');
    expect(html).toContain('width < 520 ? 1120 : fullRiverWidth');
  });

  it("exposes touch-friendly canvas interaction and accessible controls", () => {
    expect(html).toContain("touch-action:manipulation");
    expect(html).toContain('aria-label="A river path with stepping stones numbered from 0 to 220"');
    expect(html).toContain('type="button">SPIN</button>');
  });
});

it("holds the wheel result before unlocking stones and ignores a hold from a reset round", () => {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const spin = script.slice(script.indexOf("    function spinWheel()"), script.indexOf("    function beginJump("));
  const display = script.slice(script.indexOf("    function updateWheelDisplay()"), script.indexOf("    function resizeRiver()"));
  const nodes = new Map();
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, {
      classList: { toggle(name, hidden) { this[name] = hidden; } },
      style: { setProperty() {} }
    });
    return nodes.get(id);
  };
  const state = { phase: "choose", mode: "simple", runId: 1, activeSkip: 0, wheelRotation: 0 };
  const timers = [];
  const spinWheel = runInNewContext(display + spin + ";spinWheel", {
    state, MODES: logic.MODES, byId: get, reducedMotion: { matches: false },
    window: { setTimeout: (callback, delay) => timers.push({ callback, delay }) },
    document: { querySelectorAll: () => [] },
    updateStatus: () => runInNewContext(display + "updateWheelDisplay()", { state, byId: get }),
    scheduleRender() {}, speak() {}
  });

  spinWheel();
  expect(state.phase).toBe("spinning");
  timers.shift().callback();
  expect(state.phase).toBe("showing-result");
  expect(get("spinButton").textContent).toBe(`× ${state.activeSkip}`);
  expect(get("riverWheel").classList.hidden).toBe(false);
  expect(timers[0].delay).toBe(900);
  timers.shift().callback();
  expect(state.phase).toBe("playing");
  expect(get("riverWheel").classList.hidden).toBe(true);
  expect(get("riverSkipBadge").textContent).toBe(`Skip by ${state.activeSkip}`);

  state.phase = "choose";
  spinWheel();
  timers.shift().callback();
  state.runId += 1;
  state.phase = "choose";
  timers.shift().callback();
  expect(state.phase).toBe("choose");
});

it("keeps the river still until the next stone needs more space", () => {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const path = script.slice(script.indexOf("    const RAW_POINTS"), script.indexOf("    const assets"));
  const camera = script.slice(script.indexOf("    function pointFor("), script.indexOf("    function screenPoint("));
  const { pointFor, cameraForLanding } = runInNewContext(path + camera + "({ pointFor, cameraForLanding });", {
    CROP_Y: 80,
    W: 1120,
    MAX_STONE: logic.MAX_STONE,
    state: { activeSkip: 3 }
  });

  let offset = 0;
  let pans = 0;
  for (let value = 3; value + 3 <= 220; value += 3) {
    const next = pointFor(value + 3).x;
    const updated = cameraForLanding(value, offset);
    if (next - offset <= 1030) expect(updated).toBe(offset);
    else {
      expect(updated).toBeGreaterThan(offset);
      pans += 1;
    }
    expect(next - updated).toBeLessThanOrEqual(1030);
    offset = updated;
  }
  expect(pans).toBeGreaterThan(0);
  expect(pans).toBeLessThan(36);
});
