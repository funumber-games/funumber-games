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
        hasPlayed: id => read(playedPrefix + id) === "1" || read(starPrefix + id) === "1" || read(lastKey) === id,
        modeStars: (id, mode) => {
            const count = Number(read(`funumber:challenge:${id}:${mode}`));
            return Number.isInteger(count) && count >= 0 && count <= 3 ? count : 0;
        },
        visit: id => {
            write(lastKey, id);
            write(playedPrefix + id, "1");
        },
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
