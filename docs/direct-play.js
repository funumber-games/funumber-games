(() => {
    const welcomeLine = document.currentScript.dataset.welcome;
    const requested = new URLSearchParams(location.search).get("mode");
    if (!requested) return;

    const matchesMode = value => value === requested || (requested === "simple" && value === "easy");
    const teamMode = document.querySelector("form select#mode");
    const teamOption = teamMode && Array.from(teamMode.options).find(option => matchesMode(option.value));
    if (teamMode && !teamOption) return;

    const input = Array.from(document.querySelectorAll('input[name="mode"]'))
        .find(input => matchesMode(input.value));
    const start = teamMode
        ? teamMode.form.querySelector('button[type="submit"]')
        : input
            ? document.querySelector("#startButton, #startGameButton")
            : Array.from(document.querySelectorAll("button[data-mode]"))
                .find(button => matchesMode(button.dataset.mode));
    if (!start) return;

    const launch = () => {
        if (teamMode) {
            teamMode.value = teamOption.value;
            teamMode.form.requestSubmit(start);
            return;
        }
        if (input) {
            input.checked = true;
            input.dispatchEvent(new Event("change", { bubbles: true }));
        }
        globalThis.FuNumberDirectPlay = true;
        start.click();
    };
    const startWhenReady = () => {
        if (!start.disabled) {
            launch();
            return;
        }
        const observer = new MutationObserver(() => {
            if (start.disabled) return;
            observer.disconnect();
            launch();
        });
        observer.observe(start, { attributes: true, attributeFilter: ["disabled"] });
    };

    if (welcomeLine === undefined) {
        startWhenReady();
        return;
    }

    const dialog = document.createElement("dialog");
    dialog.className = "direct-play-welcome";
    dialog.setAttribute("aria-labelledby", "direct-play-title");
    dialog.innerHTML = '<h2 id="direct-play-title">Welcome to FuNumberGames.com!</h2><button type="button" autofocus>Tap to Play</button>';
    document.body.append(dialog);
    dialog.addEventListener("cancel", event => {
        event.preventDefault();
        dialog.querySelector("button").click();
    });
    dialog.querySelector("button").addEventListener("click", () => {
        if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
            dialog.close();
            startWhenReady();
            return;
        }

        dialog.querySelector("button").disabled = true;
        const text = ["Welcome to Fun Number Games dot com!", welcomeLine].filter(Boolean).join(" ");
        const finish = () => {
            if (!dialog.open) return;
            clearTimeout(timeout);
            dialog.close();
            startWhenReady();
        };
        const timeout = setTimeout(finish, 10000);
        if (globalThis.FuNumberNarration) {
            FuNumberNarration.speak(text, { rate: 1, pitch: 1, onFinish: finish });
            return;
        }
        const speech = new SpeechSynthesisUtterance(text);
        speech.addEventListener("end", finish, { once: true });
        speech.addEventListener("error", finish, { once: true });
        window.speechSynthesis.speak(speech);
    }, { once: true });

    const style = document.createElement("style");
    style.textContent = `
        .direct-play-welcome {
            box-sizing: border-box; width: min(420px, calc(100% - 24px)); max-height: calc(100dvh - 24px);
            padding: 16px; border: 6px solid #ffd15d; border-radius: 28px;
            background: #fff8df; color: #073b4c; text-align: center;
        }
        .direct-play-welcome::backdrop { background: #002d3fbb; }
        .direct-play-welcome h2 { margin: 0 0 12px; font-size: clamp(22px, 5vw, 30px); overflow-wrap: anywhere; }
        .direct-play-welcome button {
            min-height: 44px; padding: 8px 16px; border: 2px solid white; border-radius: 12px;
            background: #ffcb4c; color: #073b4c; font: inherit; font-weight: bold;
        }
    `;
    document.head.append(style);
    dialog.showModal();
})();
