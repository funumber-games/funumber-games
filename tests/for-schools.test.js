import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const featureSource = readFileSync(new URL("../docs/site-features.js", import.meta.url), "utf8");

function featureHarness({ enabled = false, featurePage, readyState = "complete" } = {}) {
  const listeners = new Map();
  const knownTemplate = makeTemplate("forSchools");
  const unknownTemplate = makeTemplate("unknownFeature");
  const root = { dataset: featurePage ? { featurePage } : {}, hidden: Boolean(featurePage) };
  const location = {
    href: "https://example.test/demo/for-schools/index.html?forSchools=true",
    search: "?forSchools=true",
    replace: vi.fn()
  };
  const localStorage = { getItem: vi.fn(() => "true"), setItem: vi.fn() };
  const document = {
    documentElement: root,
    currentScript: { src: "https://example.test/demo/site-features.js" },
    readyState,
    querySelectorAll: () => [knownTemplate, unknownTemplate],
    addEventListener: (name, listener) => listeners.set(name, listener)
  };
  const window = { document, location, localStorage };
  if (!/forSchools:\s*(?:true|false)/u.test(featureSource)) {
    throw new Error("Could not find the declared forSchools flag in the test fixture");
  }
  const source = featureSource.replace(/forSchools:\s*(?:true|false)/u, `forSchools: ${enabled}`);
  runInNewContext(source, { window, document, location, localStorage, URL });
  return {
    window, root, location, localStorage, knownTemplate, unknownTemplate, listeners,
    ready() { listeners.get("DOMContentLoaded")?.(); }
  };
}

function makeTemplate(feature) {
  return {
    dataset: { feature },
    content: { cloneNode: vi.fn(() => ({ feature })) },
    replaceWith: vi.fn(),
    remove: vi.fn()
  };
}

describe("For Schools feature visibility", () => {
  it("keeps the disabled flag frozen and ignores URL and stored-value overrides", () => {
    const page = featureHarness();
    expect(page.window.FuNumberFeatures.forSchools).toBe(false);
    expect(Object.isFrozen(page.window.FuNumberFeatures)).toBe(true);
    expect(page.knownTemplate.replaceWith).not.toHaveBeenCalled();
    expect(page.localStorage.getItem).not.toHaveBeenCalled();
    expect(page.localStorage.setItem).not.toHaveBeenCalled();
  });

  it("keeps a disabled Schools page hidden and redirects relative to the shared script", () => {
    const page = featureHarness({ featurePage: "forSchools", readyState: "loading" });
    expect(page.root.hidden).toBe(true);
    expect(page.location.replace).toHaveBeenCalledWith("https://example.test/demo/index.html");
    expect(page.knownTemplate.replaceWith).not.toHaveBeenCalled();
  });

  it("fails closed for an unknown guarded page", () => {
    const page = featureHarness({ enabled: true, featurePage: "unknownFeature" });
    expect(page.root.hidden).toBe(true);
    expect(page.location.replace).toHaveBeenCalledWith("https://example.test/demo/index.html");
    expect(page.unknownTemplate.replaceWith).not.toHaveBeenCalled();
  });

  it("reveals the enabled Schools page without redirecting", () => {
    const page = featureHarness({ enabled: true, featurePage: "forSchools" });
    expect(page.root.hidden).toBe(false);
    expect(page.location.replace).not.toHaveBeenCalled();
    expect(page.knownTemplate.content.cloneNode).toHaveBeenCalledWith(true);
    expect(page.knownTemplate.replaceWith).toHaveBeenCalledTimes(1);
    expect(page.unknownTemplate.replaceWith).not.toHaveBeenCalled();
  });

  it("waits for DOM readiness before hydrating enabled navigation", () => {
    const page = featureHarness({ enabled: true, readyState: "loading" });
    expect(page.listeners.has("DOMContentLoaded")).toBe(true);
    expect(page.knownTemplate.replaceWith).not.toHaveBeenCalled();
    page.ready();
    expect(page.knownTemplate.replaceWith).toHaveBeenCalledTimes(1);
    expect(page.unknownTemplate.replaceWith).not.toHaveBeenCalled();
    page.ready();
    expect(page.knownTemplate.replaceWith).toHaveBeenCalledTimes(1);
  });
});
