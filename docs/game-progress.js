(() => {
    const returnKey = "funumber:game-return";
    const lastKey = "funumber:last-game";
    const starPrefix = "funumber:star:";
    function read(key) {
        try { return localStorage.getItem(key); } catch { return null; }
    }
    function write(key, value) {
        try { localStorage.setItem(key, value); } catch { /* Play still works with storage disabled. */ }
    }
    const script = document.currentScript;
    const game = script?.dataset.game;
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
        visit: id => write(lastKey, id),
        complete: () => { if (game) write(starPrefix + game, "1"); }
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
