(() => {
    const requested = new URLSearchParams(location.search).get("mode");
    if (!requested) return;

    const matchesMode = value => value === requested || (requested === "simple" && value === "easy");
    const teamMode = document.querySelector("form select#mode");
    if (teamMode) {
        const option = Array.from(teamMode.options).find(option => matchesMode(option.value));
        if (!option) return;
        teamMode.value = option.value;
        teamMode.form.requestSubmit();
        return;
    }

    const input = Array.from(document.querySelectorAll('input[name="mode"]'))
        .find(input => matchesMode(input.value));
    const start = input
        ? document.querySelector("#startButton, #startGameButton")
        : Array.from(document.querySelectorAll("button[data-mode]"))
            .find(button => matchesMode(button.dataset.mode));
    if (!start) return;

    const launch = () => {
        if (input) {
            input.checked = true;
            input.dispatchEvent(new Event("change", { bubbles: true }));
        }
        globalThis.FuNumberDirectPlay = true;
        start.click();
    };
    if (start.disabled) {
        const observer = new MutationObserver(() => {
            if (start.disabled) return;
            observer.disconnect();
            launch();
        });
        observer.observe(start, { attributes: true, attributeFilter: ["disabled"] });
    } else {
        launch();
    }
})();
