import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";

const script = readFileSync(new URL("../docs/game-progress.js", import.meta.url), "utf8");

function page(game, localStorage, links = [], trackGame, root = "https://example.test/games/") {
    const context = {
        document: {
            currentScript: { src: root + "game-progress.js", dataset: { game } },
            querySelectorAll: selector => selector === "a[href]" ? links
                : links.filter(link => link.href.startsWith("https://www.funumbergames.com/#")),
        },
        URL,
        localStorage,
        FuNumberAnalytics: trackGame ? { trackGame } : undefined,
    };
    runInNewContext(script, context);
    return context.FuNumberProgress;
}

it("restores a visit across pages and awards a star only on successful completion", () => {
    const values = new Map();
    const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
    const bridge = page("build-a-bridge", storage);
    expect(page(undefined, storage).last()).toBe("build-a-bridge");
    expect(bridge.hasStar("build-a-bridge")).toBe(false);
    bridge.complete();
    page("program", storage);
    expect(page(undefined, storage).last()).toBe("program");
    expect(bridge.hasStar("build-a-bridge")).toBe(true);
    expect(bridge.hasStar("program")).toBe(false);
});

it("keeps the game usable when browser storage is blocked", () => {
    function blocked() { throw new Error("storage blocked"); }
    const progress = page("program", { getItem: blocked, setItem: blocked });
    expect(progress.last()).toBeNull();
    expect(progress.hasStar("program")).toBe(false);
    expect(() => progress.complete()).not.toThrow();
});

it("keeps hosted Home and map links canonical on games and the FAQ", () => {
    const urls = ["", "#games", "#team-games", "how-to-play/"].map(path => "https://example.test/games/" + path);
    for (const game of [undefined, "place-value", "memory-box-team"]) {
        const links = urls.map(url => new URL(url));
        page(game, { setItem() {} }, links);
        expect(links.map(link => link.href)).toEqual(urls);
    }
});

it.each(["https://www.funumbergames.com/", "http://localhost:8000/docs/", "file:///docs/"])(
    "keeps both map shortcuts on the preview or production site at %s", root => {
        const hashes = ["#games", "#team-games"];
        const links = hashes.map(hash => new URL("https://www.funumbergames.com/" + hash));
        page(undefined, {}, links, undefined, root);
        const home = root.startsWith("file:") ? root + "index.html" : root;
        expect(links.map(link => link.href)).toEqual(hashes.map(hash => home + hash));
    }
);

it("keeps local file previews navigable with the return greeting", () => {
    const map = new URL("https://www.funumbergames.com/#games");
    page("place-value", { setItem() {} }, [map], undefined, "file:///docs/");
    expect(map.href).toBe("file:///docs/index.html?fromGame=place-value#games");
});

it("reports only the first gameplay action and successful completion on a game page", () => {
    const events = [];
    const trackGame = (...event) => events.push(event);
    const storage = { getItem: () => null, setItem() {} };
    const progress = page("build-a-number", storage, [], trackGame);
    expect(events).toEqual([]);
    progress.start();
    progress.start();
    progress.complete();
    progress.complete();
    expect(events).toEqual([
        ["game_start", "build-a-number"],
        ["game_complete", "build-a-number"],
    ]);
});
