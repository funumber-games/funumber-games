globalThis.PenguinWin = (() => {
    let active;

    function stop() {
        if (!active) return;
        const { banner, timeout } = active;
        active = undefined;
        clearTimeout(timeout);
        banner.classList.remove("is-speaking");
        if (globalThis.FuNumberNarration) FuNumberNarration.stop();
        else window.speechSynthesis.cancel();
    }

    function speak(banner, message, onFinished) {
        stop();
        if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") { onFinished?.(); return; }
        const current = { banner };
        active = current;
        const finish = () => {
            if (active !== current) return;
            clearTimeout(current.timeout);
            banner.classList.remove("is-speaking");
            active = undefined;
            onFinished?.();
        };
        const onStart = () => { if (active === current) banner.classList.add("is-speaking"); };
        current.timeout = setTimeout(finish, 12000);
        if (globalThis.FuNumberNarration) {
            FuNumberNarration.speak(message, { rate: .88, onStart, onFinish: finish });
            return;
        }
        const voice = window.speechSynthesis;
        voice.cancel();
        const line = new SpeechSynthesisUtterance(message);
        line.rate = .88;
        line.pitch = 1.12;
        line.onstart = onStart;
        line.onend = finish;
        line.onerror = finish;
        voice.speak(line);
    }

    const decorations = new WeakMap();

    function decorate(banner, won = true, compact = false) {
        if (!banner) return;
        const existing = decorations.get(banner);
        if (!won) {
            if (existing) {
                clearTimeout(existing.timer);
                banner.replaceChildren(...existing.copy.childNodes);
                banner.classList.remove("penguin-win", "penguin-celebration", "penguin-celebration-compact", "is-speaking");
                decorations.delete(banner);
            }
            return;
        }
        if (!existing) {
            const copy = document.createElement("div");
            copy.className = "penguin-win-copy";
            copy.append(...banner.childNodes);
            const penguin = document.createElement("span");
            penguin.className = "penguin-win-character";
            penguin.setAttribute("aria-hidden", "true");
            banner.append(penguin, copy);
            decorations.set(banner, { copy });
        }
        banner.classList.add("penguin-win", "penguin-celebration");
        banner.classList.toggle("penguin-celebration-compact", compact);
    }

    function followSpeech(banner) {
        const decoration = decorations.get(banner);
        const voice = window.speechSynthesis;
        if (!decoration || !voice) return;
        clearTimeout(decoration.timer);
        const started = performance.now();
        function update() {
            const elapsed = performance.now() - started;
            const visible = banner.isConnected && banner.getClientRects().length > 0;
            banner.classList.toggle("is-speaking", visible && voice.speaking && elapsed < 12000);
            if (visible && elapsed < 12000 && (voice.speaking || elapsed < 850)) decoration.timer = setTimeout(update, 90);
        }
        decoration.timer = setTimeout(update, 0);
    }

    function celebrate(banner, won = true, compact = false) {
        decorate(banner, won, compact);
        if (won) followSpeech(banner);
    }

    function toast(scene, message) {
        scene.querySelector(".penguin-feedback-toast")?.remove();
        const banner = document.createElement("div");
        banner.className = "penguin-feedback-toast";
        banner.setAttribute("aria-hidden", "true");
        banner.textContent = message;
        scene.append(banner);
        celebrate(banner, true, true);
        setTimeout(() => banner.remove(), 1600);
    }

    return { speak, stop, celebrate, toast };
})();
