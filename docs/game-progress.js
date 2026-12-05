(() => {
    const lastKey = "funumber:last-game";
    const starPrefix = "funumber:star:";
    function read(key) {
        try { return localStorage.getItem(key); } catch { return null; }
    }
    function write(key, value) {
        try { localStorage.setItem(key, value); } catch { /* Play still works with storage disabled. */ }
    }
    const game = document.currentScript?.dataset.game;
    globalThis.FuNumberProgress = {
        last: () => read(lastKey),
        hasStar: id => read(starPrefix + id) === "1",
        visit: id => write(lastKey, id),
        complete: () => { if (game) write(starPrefix + game, "1"); }
    };
    if (game) globalThis.FuNumberProgress.visit(game);
})();
