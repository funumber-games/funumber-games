import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";

const script = readFileSync(new URL("../docs/game-progress.js", import.meta.url), "utf8");

function page(game, localStorage, links = [], trackGame) {
    const context = {
        document: {
            currentScript: { src: "https://example.test/games/game-progress.js", dataset: { game } },
            querySelectorAll: selector => selector === "a[href]" ? links
                : links.filter(link => link.href.includes("/index.html#")),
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

it("keeps the FAQ team link on the canonical homepage without a game return", () => {
    const teams = new URL("https://example.test/games/index.html#team-games");
    page(undefined, {}, [teams]);
    expect(teams.href).toBe("https://example.test/games/#team-games");
});

it("marks links from a game to its homepage", () => {
    const home = { href: "https://example.test/games/index.html" };
    const map = new URL("https://example.test/games/index.html#games");
    const help = { href: "https://example.test/games/how-to-play/" };
    page("build-a-bridge", { setItem() {} }, [home, map, help]);
    expect(map.href).toBe("https://example.test/games/?fromGame=build-a-bridge#games");
    expect(home.href).toBe("https://example.test/games/index.html?fromGame=build-a-bridge");
    expect(help.href).toBe("https://example.test/games/how-to-play/");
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
