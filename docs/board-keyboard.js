(() => {
    const grid = document.getElementById("grid");
    const steps = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

    // Each game rebuilds its rows on reset and changes cell text after a match.
    function refresh() {
        const current = grid.querySelector('td[tabindex="0"]') || grid.rows[0]?.cells[0];
        for (const row of grid.rows) {
            for (const cell of row.cells) {
                cell.tabIndex = cell === current ? 0 : -1;
                const value = cell.textContent.trim() || "empty";
                cell.setAttribute("aria-label", `Row ${row.rowIndex + 1}, column ${cell.cellIndex + 1}, ${value}`);
            }
        }
    }
    new MutationObserver(refresh).observe(grid, { childList: true, characterData: true, subtree: true });
    refresh();

    grid.addEventListener("focusin", event => {
        const cell = event.target.closest("td");
        if (!cell || cell.tabIndex === 0) return;
        const previous = grid.querySelector('td[tabindex="0"]');
        if (previous) previous.tabIndex = -1;
        cell.tabIndex = 0;
    });
    grid.addEventListener("keydown", event => {
        const cell = event.target.closest("td");
        if (!cell || event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (!event.repeat) cell.click();
            return;
        }
        const step = steps[event.key];
        if (!step) return;
        event.preventDefault();
        grid.rows[cell.parentElement.rowIndex + step[0]]?.cells[cell.cellIndex + step[1]]?.focus();
    });
})();
