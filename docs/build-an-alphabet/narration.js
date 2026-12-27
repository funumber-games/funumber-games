// Opt in on pages that use browser speech for both the welcome and gameplay.
globalThis.FuNumberNarration = (() => {
    const synth = window.speechSynthesis;
    let active;
    let readyAt = 0;
    let starting;

    // Chrome can leave its speech queue stuck if cancelled while loading
    // the first voice. Wait for that request to settle before replacing it.
    function settle(line, cancel) {
        if (starting !== line) return;
        starting = null;
        if (cancel) cancelLine();
        active?.schedule();
    }

    function cancelLine() {
        // Chrome on macOS can complete cancellation after cancel() returns.
        readyAt = Date.now() + 120;
        synth.cancel();
    }

    function englishVoice() {
        const voices = synth.getVoices?.() || [];
        const local = voices.filter(v => v.localService && /^en(-|_|$)/i.test(v.lang));
        return local.find(v => v.default) || local.find(v => v.lang === navigator.language) || local[0];
    }

    function stop() {
        if (!active) return;
        const current = active;
        active = null;
        clearTimeout(current.timer);
        if (!current.line) return;
        if (!current.started && (synth.pending || synth.speaking)) {
            starting = current.line;
            current.timer = setTimeout(() => settle(current.line, true), 2500);
        } else cancelLine();
    }

    function speak(text, { rate = .82, pitch = 1.12, onStart, onFinish } = {}) {
        stop();
        if (!synth || typeof window.SpeechSynthesisUtterance !== "function") {
            onFinish?.(false);
            return;
        }
        const current = {};
        active = current;

        function attempt(retry) {
            const line = new SpeechSynthesisUtterance(text);
            current.line = line;
            current.started = false;
            line.lang = "en-US";
            const voice = !retry && englishVoice();
            if (voice) {
                line.voice = voice;
                line.lang = voice.lang;
            }
            line.pitch = pitch;
            line.rate = rate;
            const isCurrent = () => active === current && current.line === line;
            function finish(success) {
                if (!isCurrent()) return;
                clearTimeout(current.timer);
                active = null;
                onFinish?.(success);
            }
            function failed(stalled = false) {
                if (!isCurrent()) return;
                clearTimeout(current.timer);
                // Invalidate this attempt before cancel can fire another event.
                current.line = null;
                if (stalled) cancelLine();
                if (retry) {
                    active = null;
                    onFinish?.(false);
                    return;
                }
                current.timer = setTimeout(() => attempt(true), 120);
            }
            line.addEventListener("start", () => {
                if (!isCurrent()) return settle(line, true);
                current.started = true;
                clearTimeout(current.timer);
                // A start event does not guarantee Chrome will finish speaking.
                const limit = Math.max(5000, 2500 + text.split(/\s+/).length * 750 / rate);
                current.timer = setTimeout(() => failed(true), limit);
                onStart?.();
            });
            line.addEventListener("end", () => isCurrent() ? finish(true) : settle(line, false));
            line.addEventListener("error", () => isCurrent() ? failed() : settle(line, false));
            current.timer = setTimeout(() => failed(true), 1800);
            try {
                if (synth.paused) synth.resume();
                synth.speak(line);
            } catch {
                failed();
            }
        }
        current.schedule = () => {
            if (active !== current || starting) return;
            const wait = readyAt - Date.now();
            if (wait > 0) current.timer = setTimeout(() => attempt(false), wait);
            else attempt(false);
        };
        current.schedule();
    }

    // Ask Chrome for its voice list early. It may populate asynchronously.
    synth?.getVoices?.();
    return { speak, stop, get busy() { return !!active; } };
})();
