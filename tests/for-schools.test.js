import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const featureSource = readFileSync(new URL("../docs/site-features.js", import.meta.url), "utf8");
const feedbackSource = readFileSync(new URL("../docs/for-schools/schools.js", import.meta.url), "utf8");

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

class FeedbackElement {
  value = "";
  checked = false;
  disabled = false;
  hidden = false;
  textContent = "";
  listeners = new Map();
  focus = vi.fn();
  select = vi.fn();
  setSelectionRange = vi.fn();
  setCustomValidity = vi.fn();
  reportValidity = vi.fn(() => true);
  checkValidity = vi.fn(() => true);
  setAttribute = vi.fn();
  removeAttribute = vi.fn();

  addEventListener(name, listener) { this.listeners.set(name, listener); }
  get innerHTML() { return ""; }
  set innerHTML(_value) { throw new Error("Feedback must remain text rather than HTML"); }
}

function feedbackHarness({
  flags = { forSchools: true },
  comments = "  A useful classroom activity.  ",
  collaboration = false,
  clipboard = { writeText: vi.fn().mockResolvedValue(undefined) },
  valid = true
} = {}) {
  const ids = [
    "school-feedback-form", "feedback-game", "feedback-comments", "feedback-collaboration",
    "copy-feedback", "feedback-status", "feedback-fallback", "feedback-text"
  ];
  const elements = new Map(ids.map(id => [id, new FeedbackElement()]));
  const get = id => elements.get(id);
  const form = get("school-feedback-form");
  form.reportValidity.mockReturnValue(valid);
  form.checkValidity.mockReturnValue(valid);
  get("feedback-game").value = "Number Line-Up";
  get("feedback-game").selectedOptions = [{ textContent: "Number Line-Up" }];
  get("feedback-comments").value = comments;
  get("feedback-collaboration").checked = collaboration;
  get("copy-feedback").disabled = true;
  get("feedback-fallback").hidden = true;
  const documentListeners = new Map();
  const document = {
    readyState: "complete",
    getElementById: get,
    querySelector: selector => selector === "form" ? form : get(selector.replace(/^#/u, "")),
    addEventListener: (name, listener) => documentListeners.set(name, listener)
  };
  const navigator = clipboard ? { clipboard } : {};
  const window = { document, navigator };
  if (flags !== null) window.FuNumberFeatures = Object.freeze(flags);
  runInNewContext(feedbackSource, { window, document, navigator });
  documentListeners.get("DOMContentLoaded")?.();
  const flush = async () => { for (let step = 0; step < 4; step++) await Promise.resolve(); };
  return {
    get, clipboard, form, flush,
    async submit() {
      const event = { preventDefault: vi.fn() };
      const listener = form.listeners.get("submit");
      if (!listener) throw new Error("The enabled feedback form has no submit handler");
      await listener(event);
      await flush();
      return event;
    }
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

describe("teacher feedback copying", () => {
  it.each([null, {}, { forSchools: false }, { forSchools: "true" }])(
    "does not initialize when the flag is absent or not explicitly true: %j",
    flags => {
      const page = feedbackHarness({ flags });
      expect(page.get("copy-feedback").disabled).toBe(true);
      expect(page.form.listeners.has("submit")).toBe(false);
      expect(page.clipboard.writeText).not.toHaveBeenCalled();
    }
  );

  it("enables the copy action when the feature is enabled", () => {
    const page = feedbackHarness();
    expect(page.get("copy-feedback").disabled).toBe(false);
    expect(page.form.listeners.has("submit")).toBe(true);
  });

  it("prevents navigation and respects native form validation", async () => {
    const page = feedbackHarness({ valid: false });
    const event = await page.submit();
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(page.form.reportValidity).toHaveBeenCalledOnce();
    expect(page.clipboard.writeText).not.toHaveBeenCalled();
    expect(page.get("feedback-status").textContent).not.toMatch(/copied/iu);
  });

  it("copies the selected game and trimmed comment as literal text", async () => {
    const comment = '<img src=x onerror="alert(1)"> Teachers’ feedback & ideas';
    const page = feedbackHarness({ comments: `  ${comment}  ` });
    await page.submit();
    expect(page.clipboard.writeText).toHaveBeenCalledOnce();
    const copied = page.clipboard.writeText.mock.calls[0][0];
    expect(copied).toContain("Number Line-Up");
    expect(copied).toContain(comment);
    expect(copied).not.toContain(`  ${comment}  `);
    expect(page.get("feedback-status").textContent).toMatch(/copied/iu);
  });

  it("does not copy a whitespace-only comment even if native validity accepts it", async () => {
    const page = feedbackHarness({ comments: "  \n  ", valid: true });
    await page.submit();
    expect(page.clipboard.writeText).not.toHaveBeenCalled();
    expect(page.get("feedback-comments").focus).toHaveBeenCalled();
    expect(page.get("feedback-status").textContent).not.toBe("");
    expect(page.get("feedback-status").textContent).not.toMatch(/copied/iu);
  });

  it("preserves the collaboration choice in the copied feedback", async () => {
    const interested = feedbackHarness({ collaboration: true });
    const notInterested = feedbackHarness({ collaboration: false });
    await interested.submit();
    await notInterested.submit();
    expect(interested.clipboard.writeText.mock.calls[0][0]).not.toBe(
      notInterested.clipboard.writeText.mock.calls[0][0]
    );
  });

  it("does not announce a successful copy before the clipboard promise resolves", async () => {
    let finish;
    const clipboard = { writeText: vi.fn(() => new Promise(resolve => { finish = resolve; })) };
    const page = feedbackHarness({ clipboard });
    const submitted = page.submit();
    await page.flush();
    expect(clipboard.writeText).toHaveBeenCalledOnce();
    expect(page.get("copy-feedback").disabled).toBe(true);
    expect(page.get("feedback-status").textContent).not.toMatch(/copied/iu);
    finish();
    await submitted;
    expect(page.get("copy-feedback").disabled).toBe(false);
    expect(page.get("feedback-status").textContent).toMatch(/copied/iu);
  });

  it.each(["unsupported", "rejected"])("offers selectable text when clipboard access is %s", async kind => {
    const clipboard = kind === "unsupported" ? null : {
      writeText: vi.fn().mockRejectedValue(new Error("Clipboard permission denied"))
    };
    const page = feedbackHarness({ clipboard });
    await page.submit();
    expect(page.get("feedback-fallback").hidden).toBe(false);
    expect(page.get("feedback-text").value).toContain("Number Line-Up");
    expect(page.get("feedback-text").value).toContain("A useful classroom activity.");
    expect(page.get("feedback-text").focus).toHaveBeenCalled();
    expect(page.get("feedback-text").select).toHaveBeenCalled();
    expect(page.get("copy-feedback").disabled).toBe(false);
    expect(page.get("feedback-status").textContent).not.toMatch(/copied/iu);
  });

  it("clears stale copy results when the teacher edits the feedback", async () => {
    const page = feedbackHarness({ clipboard: null });
    await page.submit();
    expect(page.get("feedback-fallback").hidden).toBe(false);
    page.get("feedback-comments").value = "A revised observation";
    page.form.listeners.get("input")();
    expect(page.get("feedback-fallback").hidden).toBe(true);
    expect(page.get("feedback-status").textContent).toBe("");
  });
});
