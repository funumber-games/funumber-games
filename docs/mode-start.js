(() => {
    const start = document.querySelector("#startButton, #startGameButton");
    const panel = document.getElementById("modePanel");
    const cards = [...panel.querySelectorAll('input[name="mode"]')].map(input => {
        const label = input.closest("label");
        const button = document.createElement("button");
        button.type = "button";
        button.className = label.className;
        button.classList.add("mode-start-card");
        input.hidden = true;
        label.replaceWith(button, input);
        button.append(...label.childNodes);
        button.addEventListener("click", () => {
            input.checked = true;
            input.dispatchEvent(new Event("change", { bubbles: true }));
            start.click();
        });
        return button;
    });
    start.classList.add("mode-start-fallback");
    const syncAvailability = () => {
        for (const card of cards) card.disabled = start.disabled;
    };
    syncAvailability();
    new MutationObserver(syncAvailability).observe(start, { attributes: true, attributeFilter: ["disabled"] });
})();
