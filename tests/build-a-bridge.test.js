import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const game=resolve(root,"docs/build-a-bridge");

describe("Build a Bridge rabbit crossing",()=>{
  it("keeps the eight-pose running sprite inside the game folder",()=>{
    expect(existsSync(resolve(game,"build-a-bridge-rabbit-running.png"))).toBe(true);
    const html=readFileSync(resolve(game,"index.html"),"utf8");
    const css=readFileSync(resolve(game,"build-a-bridge.css"),"utf8");
    expect(html).toContain('id="rabbitCanvas"');
    expect(css).toContain(".rabbit-canvas");
  });

  it("creates one synchronized landing point for every bridge block",()=>{
    const script=readFileSync(resolve(game,"build-a-bridge.js"),"utf8");
    expect(script).toContain("Array.from({ length: state.gap }");
    expect(script).toContain("const movementPoints = [gapLeft - 14, gapLeft - 4, ...blockFootfalls, scene.right + 4, scene.right + 14]");
    expect(script).toContain("const stepDuration = 420");
    expect(script).toContain("const frame = elapsed >= totalDuration ? 6 : Math.floor(phase * 8)");
  });

  it("keeps a ground shadow fixed while the rabbit body rises and lands",()=>{
    const html=readFileSync(resolve(game,"index.html"),"utf8");
    const script=readFileSync(resolve(game,"build-a-bridge.js"),"utf8");
    expect(html).toContain('id="rabbitCanvas"');
    expect(script).toContain("Math.sin(phase * Math.PI * 2) ** 2 * rabbitHeight * .035");
    expect(script).toContain("context.ellipse");
  });

  it("uses the seated pose from the same sheet while the rabbit waits",()=>{
    const html=readFileSync(resolve(game,"index.html"),"utf8");
    const script=readFileSync(resolve(game,"build-a-bridge.js"),"utf8");
    expect(html).toContain('id="rabbitCanvas"');
    expect(script).toContain('drawRabbit(6, landing / 100, scene.ground)');
  });

  it("keeps the workbench visible during the crossing and hides it on arrival",()=>{
    const script=readFileSync(resolve(game,"build-a-bridge.js"),"utf8");
    const css=readFileSync(resolve(game,"build-a-bridge.css"),"utf8");
    expect(script).toMatch(/function finishCrossing\(\) \{[^}]*elements\.workbench\.classList\.add\("hidden"\)/);
    expect(css).toContain(".scene.crossing { aspect-ratio: 16 / 9; }");
  });

  it("rests the completed bridge on both sandy shores",()=>{
    const css=readFileSync(resolve(game,"build-a-bridge.css"),"utf8");
    const script=readFileSync(resolve(game,"build-a-bridge.js"),"utf8");
    expect(css).toContain("top: var(--bank-line, 56%); left: var(--gap-left)");
    expect(css).toMatch(/\.bridge-plank::before\s*\{[^}]*inset: 36% -16% 0/);
    expect(css).toContain(".scene.crossing .bridge-plank { width: var(--gap-width) !important; }");
    expect(script).toContain("const gapLeft = scene.left");
    expect(script).toContain("const gapWidth = scene.right - scene.left");
    expect(script).toContain('drawRabbit(frame, x / 100, scene.ground');
  });

  it("does not enlarge the selected plank before it moves to the river",()=>{
    const script=readFileSync(resolve(game,"build-a-bridge.js"),"utf8");
    const crossingStart=script.indexOf("function runRabbitCrossing()");
    const finalUnitSize=script.indexOf('elements.bridgePlank.style.setProperty("--unit-size"');
    expect(finalUnitSize).toBeGreaterThan(crossingStart);
  });
});

describe("Build a Bridge picnic journey", () => {
  it("ships all six backgrounds with valid crossing coordinates", () => {
    const script = readFileSync(resolve(game, "build-a-bridge.js"), "utf8");
    const stops = [...script.matchAll(/image: "([^"]+)", left: (\d+), right: (\d+), ground: (\.\d+)/g)];
    expect(stops).toHaveLength(6);
    for (const [, image, left, right, ground] of stops) {
      expect(existsSync(resolve(game, "journey", image + ".jpg"))).toBe(true);
      expect(Number(left)).toBeLessThan(Number(right));
      expect(Number(ground)).toBeGreaterThan(0);
      expect(Number(ground)).toBeLessThan(1);
    }
  });
});

it("keeps spoken instructions separate from display headings", () => {
  const script = readFileSync(resolve(game, "build-a-bridge.js"), "utf8");
  expect(script).toContain("function setInstruction(title, detail, spoken = detail)");
  expect(script).toContain("state.currentInstruction = spoken");
});
