(() => {
    const returnKey = "funumber:game-return";
    const lastKey = "funumber:last-game";
    const playedPrefix = "funumber:played:";
    const starPrefix = "funumber:star:";
    function read(key) {
        try { return localStorage.getItem(key); } catch { return null; }
    }
    function write(key, value) {
        try { localStorage.setItem(key, value); } catch { /* Play still works with storage disabled. */ }
    }
    const script = document.currentScript;
    // When opened from disk there is no web server to resolve a directory link.
    if (script?.src.startsWith("file:")) {
        document.querySelectorAll("a[href]").forEach(link => {
            if (link.protocol === "file:" && link.pathname.endsWith("/")) link.pathname += "index.html";
        });
    } else if (script) {
        // Keep explicit file targets in the markup, but use the canonical homepage online.
        const home = new URL(".", script.src);
        document.querySelectorAll('a[href^="../index.html#"]').forEach(link => {
            link.pathname = home.pathname;
        });
    }
    const game = script?.dataset.game;
    let started = false;
    let completed = false;

    function start() {
        if (!game || started) return;
        started = true;
        globalThis.FuNumberAnalytics?.trackGame("game_start", game);
    }

    globalThis.FuNumberProgress = {
        last: () => read(lastKey),
        takeGameReturn: () => {
            try {
                const id = sessionStorage.getItem(returnKey);
                sessionStorage.removeItem(returnKey);
                return id;
            } catch { return null; }
        },
        hasStar: id => read(starPrefix + id) === "1",
        hasPlayed: id => read(playedPrefix + id) === "1" || read(starPrefix + id) === "1" || read(lastKey) === id,
        modeStars: (id, mode) => {
            const count = Number(read(`funumber:challenge:${id}:${mode}`));
            return Number.isInteger(count) && count >= 0 && count <= 3 ? count : 0;
        },
        visit: id => {
            write(lastKey, id);
            write(playedPrefix + id, "1");
        },
        start,
        complete: () => {
            if (!game) return;
            write(starPrefix + game, "1");
            if (completed) return;
            start();
            completed = true;
            globalThis.FuNumberAnalytics?.trackGame("game_complete", game);
        }
    };
    if (game) {
        globalThis.FuNumberProgress.visit(game);
        const homeUrl = new URL("index.html", script.src);
        const homeRoot = new URL(".", homeUrl);
        document.querySelectorAll("a[href]").forEach(link => {
            const target = new URL(link.href);
            if (target.origin !== homeUrl.origin || ![homeUrl.pathname, homeRoot.pathname].includes(target.pathname)) return;
            target.searchParams.set("fromGame", game);
            link.href = target.href;
        });
        try { sessionStorage.setItem(returnKey, game); } catch { /* Referrer detection still works. */ }
    }
})();
