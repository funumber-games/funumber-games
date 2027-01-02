import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const homePath = resolve(projectRoot, "docs/index.html");
const homeMarkup = readFileSync(homePath, "utf8");
const homeStyles = readFileSync(resolve(projectRoot, "docs/site.css"), "utf8");

describe("home page game navigation", () => {
  it("carries the current difficulty into the next game on hosted and local pages", () => {
    const script = readFileSync(resolve(dirname(homePath), "ray-stars.js"), "utf8");
    for (const root of ["https://example.org/", "file:///docs/"]) {
      const document = { currentScript: { src: root + "ray-stars.js" }, baseURI: root + "memory-box/" };
      const context = { document, URL };
      runInNewContext(script, context);
      const target = new URL("../build-a-number/index.html", document.baseURI);
      const page = root + "build-a-number/" + (root.startsWith("file:") ? "index.html" : "");
      for (const mode of ["moderate", "easy", "simple", "difficult"]) {
        const expected = page + "?mode=" + (mode === "easy" ? "simple" : mode);
        expect(context.RayStars.nextGameUrl(target, mode)).toBe(expected);
        expect(context.RayStars.nextGameUrl("../build-a-number/", mode)).toBe(expected);
      }
    }
  });

  it("links every three-star banner to the next solo stop, wrapping back to the first", () => {
    const soloMap = homeMarkup.split('id="team-games"')[0];
    const games = [...soloMap.matchAll(/<a class="game-list-card[^"]*" href="([^"]+)"/g)]
      .map(match => resolve(dirname(homePath), match[1]));
    expect(games.length).toBeGreaterThan(1);
    games.forEach((game, index) => {
      const page = readFileSync(resolve(game, "index.html"), "utf8");
      const scripts = [...page.matchAll(/<script[^>]* src="([^"?]+)(?:\?[^"]*)?"/g)]
        .map(match => match[1]).filter(src => !src.startsWith("../") || src === "../game.js");
      const source = [page, ...scripts.map(src => readFileSync(resolve(game, src), "utf8"))].join("\n");
      const target = source.match(/nextGame:\s*["']([^"']+)["']/)?.[1]
        ?? page.match(/class="build-challenge-next" href="([^"]+)"/)?.[1];
      expect(target, game).toBeTruthy();
      expect(resolve(game, target.replace(/index\.html$/, "")), game).toBe(games[(index + 1) % games.length]);
    });
  });

  it("includes a concise search description and learning-skills summary", () => {
    expect(homeMarkup).toContain("<title>Free Maths &amp; Number Games for Kids Ages 3–7 | FuNumber Games</title>");
    expect(homeMarkup).toContain("Big smiles.<br><span>Bigger learning.</span>");
    expect(homeMarkup).toContain('id="skills-title"');
    expect(homeMarkup).toContain("Counting &amp; number recognition");
    expect(homeMarkup).toContain("Addition, subtraction &amp; mental maths");
    expect(homeMarkup.indexOf("New games are on the way!")).toBeLessThan(homeMarkup.indexOf('id="skills-title"'));
  });

  it("visually separates the closing skills section from the new-games banner", () => {
    expect(homeStyles).toContain(".home-page .skills-section::before");
    expect(homeStyles).toContain("margin:38px auto 18px");
  });

  it("links Word Wheels to its playable page", () => {
    expect(homeMarkup).toContain('href="./word-wheels/"');
    expect(existsSync(resolve(projectRoot, "docs/word-wheels/index.html"))).toBe(true);
  });

  it("links Roll or Stack to its playable page", () => {
    expect(homeMarkup).toContain('href="roll-or-stack/"');
    expect(existsSync(resolve(projectRoot, "docs/roll-or-stack/index.html"))).toBe(true);
  });

  it("links Vegetable Stall to its playable page", () => {
    expect(homeMarkup).toContain('href="vegetable-stall/"');
    expect(existsSync(resolve(projectRoot, "docs/vegetable-stall/index.html"))).toBe(true);
  });

  it("links Bundle Delivery to its playable page", () => {
    expect(homeMarkup).toContain('href="bundle-delivery/"');
    expect(existsSync(resolve(projectRoot, "docs/bundle-delivery/index.html"))).toBe(true);
  });

  it("matches the sitemap, game links and canonical URLs", () => {
    const docs = resolve(projectRoot, "docs");
    const home = "https://www.funumbergames.com/";
    const sitemap = readFileSync(resolve(docs, "sitemap.xml"), "utf8");
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
    const stops = [...homeMarkup.matchAll(/<a class="game-list-card[^"]*" href="([^"]+)"/g)];
    expect(homeMarkup).toContain('href="faq/">FAQs</a>');
    const expected = [home, new URL("faq/", home).href, ...stops.map(([, href]) => new URL(href, home).href)];
    expect(new Set(expected).size).toBe(expected.length);
    expect(urls.sort()).toEqual(expected.sort());
    for (const url of urls) {
      expect(url).toMatch(/^https:\/\/www\.funumbergames\.com\/(?:[a-z-]+\/)?$/);
      const html = readFileSync(resolve(docs, url.slice(home.length), "index.html"), "utf8");
      const head = html.split("</head>")[0];
      expect(head.match(/<link rel="canonical"[^>]*>/g)).toEqual([`<link rel="canonical" href="${url}">`]);
      expect(head).not.toContain("noindex");
      for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
        expect(href).not.toContain("index.html");
        expect(href).not.toMatch(/^\.\.\/#/);
        if (!href.startsWith(home + "#")) continue;
        expect([home + "#games", home + "#team-games"]).toContain(href);
        expect(homeMarkup).toContain('id="' + new URL(href, url).hash.slice(1) + '"');
      }
    }
  });

  it("makes every game tile one link to a playable page", () => {
    const tiles = [...homeMarkup.matchAll(/<a class="game-list-card[^"]*" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
    expect(tiles).toHaveLength(24);
    const routes = tiles.map(tile => tile[1]);
    const wheels = routes.indexOf("./word-wheels/");
    expect(routes.slice(wheels + 1, wheels + 3)).toEqual(["jumbled-words/", "memory-box/"]);
    expect(routes.slice(routes.indexOf("spell-the-number/")-2,routes.indexOf("spell-the-number/"))).toEqual(["equation/","build-an-alphabet/"]);
    expect(routes.indexOf("shape-picture-builder/")).toBeGreaterThan(0);
    expect(routes[routes.indexOf("shape-picture-builder/") + 1]).toBe("shape-escape/");
    expect(homeMarkup).not.toContain("game-launch");
    tiles.forEach(([, href, content]) => {
      expect(content).toContain("<h3>");
      expect(content).not.toMatch(/<a\b|<button\b|Let’s Go!/);
      expect(existsSync(resolve(projectRoot, "docs", href, "index.html"))).toBe(true);
    });
  });
});


it("places Balance the Scale immediately before Maths Spin", () => {
  const place=homeMarkup.indexOf('href="place-value/"');
  const lineup=homeMarkup.indexOf('href="number-line-up/"');
  const maths=homeMarkup.indexOf('href="equation/"');
  const balance=homeMarkup.indexOf('href="balance-the-scale/"');
  expect(lineup).toBeGreaterThan(place);
  expect(balance).toBeGreaterThan(lineup);
  expect(maths).toBeGreaterThan(balance);
  expect(homeMarkup.slice(balance, maths).match(/<a class="game-list-card/g)).toHaveLength(1);
  expect(existsSync(resolve(projectRoot,"docs/number-line-up/index.html"))).toBe(true);
});

it("links all four team games from the Team Games section", () => {
  const section = homeMarkup.match(/<section[^>]*id="team-games"[\s\S]*?<\/section>/)?.[0];
  expect(section).toContain('href="number-match-team/"');
  expect(section).toContain('href="maths-spin-team/"');
  expect(section).toContain('href="word-wheels-team/"');
  expect(section).toContain('href="memory-box-team/"');
});
