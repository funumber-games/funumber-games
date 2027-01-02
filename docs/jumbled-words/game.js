(() => {
    const byId = id => document.getElementById(id);
    const stage = byId("stage");
    const slots = byId("slots");
    const tray = byId("tray");
    const voice = FuNumberNarration;
    const tutorialKey = "funumber:jumbled-words:cat";
    let mode, list, index, puzzle, colours, tutorial, drag, timer, timerForSpeech, context, sound;
    let busy = false;
    let muted = false;
    const stars = RayStars({
        progress: byId("stars"), goals: () => [1, Math.round(list.length * 2 / 3), list.length],
        action: "Spell", unit: "words", getMode: () => mode, isMuted: () => muted,
        bestKey: () => "funumber:challenge:jumbled-words:" + mode,
        nextGame: "../memory-box/", nextLabel: "Try Memory Box"
    });
    const review = document.createElement("div");
    review.className = "review";
    document.querySelector(".ray-star-actions").before(review);

    function stop() {
        voice.stop();
        sound?.stop();
        sound = null;
    }
    function speak(text) {
        stop();
        if (!muted) voice.speak(text);
    }
    function message(text) { byId("feedback").textContent = text; }
    function clue() {
        const word = list[index].audio;
        return word + ". Put the letters in order to spell " + word + ".";
    }
    function begin(level) {
        stop();
        review.replaceChildren();
        mode = level;
        tutorial = mode === "simple";
        try { tutorial = tutorial && !localStorage.getItem(tutorialKey); } catch { /* private browsing */ }
        list = Jumble.session(wordLibrary, mode, tutorial);
        index = 0;
        byId("level").textContent = mode[0].toUpperCase() + mode.slice(1);
        byId("setup").hidden = true;
        byId("game").hidden = false;
        stars.reset();
        loadWord();
        stars.intro(() => {
            speak("Oh! My letters got mixed up. Can you help? " + (mode === "difficult" ? "" : clue()));
        });
    }
    function loadWord() {
        busy = false;
        puzzle = Jumble.puzzle(list[index], mode, tutorial && index === 0);
        colours = Jumble.shuffle(["#ffce31", "#ff756b", "#69e690", "#65ccff"]);
        byId("round").textContent = "Word " + (index + 1) + " of " + list.length;
        byId("clue").src = list[index].asset;
        byId("clue").alt = list[index].audio;
        if (list[index + 1]) new Image().src = list[index + 1].asset;
        prompt();
        render();
        if (index && mode !== "difficult") speak(clue());
    }
    function prompt() {
        message(mode === "simple" ? "Tap a letter for the glowing space." :
            mode === "moderate" ? "Put the letters in order." :
            puzzle.full() ? "Swap letters or press Check." : "Build the word, then press Check.");
    }
    function tile(id, position) {
        const button = document.createElement("button");
        button.dataset.id = id;
        button.className = "tile";
        button.textContent = puzzle.tiles[id];
        button.style.setProperty("--paint", colours[id]);
        const fixed = puzzle.fixed(position);
        button.disabled = busy || fixed;
        if (fixed) button.classList.add("fixed");
        button.setAttribute("aria-label", button.textContent + (position < 0 ? ", place letter" :
            ", position " + (position + 1) + (fixed || busy ? ", correct" : ", return to tray")));
        return button;
    }
    function render() {
        slots.replaceChildren();
        tray.replaceChildren();
        puzzle.slots.forEach((id, i) => {
            const place = document.createElement("div");
            place.className = "place";
            place.dataset.position = i;
            if (id !== null) place.append(tile(id, i));
            else if (mode === "simple" && i === puzzle.mismatch()) place.classList.add("needed");
            slots.append(place);
        });
        puzzle.tiles.forEach((letter, id) => {
            const space = document.createElement("div");
            space.className = "place";
            if (!puzzle.slots.includes(id)) space.append(tile(id, -1));
            tray.append(space);
        });
        byId("check").hidden = mode !== "difficult";
        byId("check").disabled = busy || !puzzle.full();
        byId("undo").disabled = busy || !puzzle.canUndo;
        byId("hint").disabled = busy || (mode === "difficult" && !puzzle.attempts);
        byId("help").disabled = byId("reset").disabled = byId("hear").disabled = busy;
    }
    function hint() {
        const { index: at, id } = puzzle.hint();
        if (at < 0) return message("Ready to check!");
        slots.children[at].classList.add("needed");
        stage.querySelector('[data-id="' + id + '"]').classList.add("marked");
        const text = "Put " + puzzle.tiles[id] + " in space " + (at + 1) + ".";
        message(text);
        speak(text);
    }

    // A short rising and falling cat call, started from a player's gesture.
    function meow() {
        if (!context || muted) return;
        const t = context.currentTime;
        sound = context.createOscillator();
        const gain = context.createGain();
        sound.type = "triangle";
        sound.frequency.setValueAtTime(540, t);
        sound.frequency.exponentialRampToValueAtTime(950, t + .13);
        sound.frequency.exponentialRampToValueAtTime(410, t + .54);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(.14, t + .08);
        gain.gain.exponentialRampToValueAtTime(.001, t + .56);
        sound.connect(gain).connect(context.destination);
        sound.start(t);
        sound.stop(t + .58);
    }
    function finish() {
        busy = true;
        cancelDrag();
        render();
        const item = list[index];
        if (tutorial && !index) {
            try { localStorage.setItem(tutorialKey, "1"); } catch { /* storage optional */ }
        }
        message(item.word + "! Well done!");
        const blocks = [...slots.querySelectorAll("button")];
        const started = Date.now();
        let step = 0;
        function highlight() {
            blocks.forEach((block, i) => block.classList.toggle("reading", i === step));
            if (++step <= blocks.length) timer = setTimeout(highlight, 360);
        }
        highlight();
        let celebrated = false;
        function celebrate() {
            if (celebrated || puzzle !== completed) return;
            celebrated = true;
            clearTimeout(timer);
            clearTimeout(timerForSpeech);
            blocks.forEach(block => {
                block.classList.remove("reading");
                block.classList.add("won");
            });
            if (item.word === "CAT") meow();
            timer = setTimeout(advance, Math.max(650, 2000 - (Date.now() - started)));
        }
        const completed = puzzle;
        stop();
        timerForSpeech = setTimeout(celebrate, muted ? 1450 : 5500);
        if (!muted) voice.speak([...item.word].join(", ") + ". " + item.audio + "!", {
            onFinish() {
                clearTimeout(timerForSpeech);
                timerForSpeech = setTimeout(celebrate, Math.max(0, blocks.length * 360 - (Date.now() - started)));
            }
        });
    }
    function advance() {
        stop();
        index++;
        if (index === list.length) {
            FuNumberProgress.complete();
            if (muted) {
                const enable = document.createElement("button");
                enable.textContent = "Sound on";
                enable.onclick = () => {
                    muted = false;
                    updateSound();
                    enable.remove();
                };
                review.append(enable);
            }
            for (const item of list) {
                const button = document.createElement("button");
                const pic = new Image();
                pic.src = item.asset;
                pic.alt = "";
                button.append(pic, item.word);
                button.onclick = () => {
                    stars.silence();
                    if (!muted) speak(item.audio);
                };
                review.append(button);
            }
            stars.advance(() => begin(mode));
        } else stars.advance(loadWord);
    }
    function act(id, target) {
        if (busy || !puzzle) return;
        const result = id === undefined ? puzzle.check() : puzzle.move(id, target);
        if (!result) return;
        FuNumberProgress.start();
        if (result === "solved") return finish();
        render();
        if (result === "moved") {
            prompt();
            if (target >= 0 && puzzle.tiles[id] === list[index].word[target] && mode !== "difficult") {
                speak("Letter " + puzzle.tiles[id] + ".");
            } else stop();
        } else if (mode === "simple" && puzzle.attempts >= 2) hint();
        else {
            const text = result !== "wrong" ? "You made " + result + ". Can you spell " + list[index].clue + " in the picture?" :
                mode === "simple" ? "Try a different letter." :
                mode === "moderate" ? "Try the loose letters again." : "Almost! Try another order or use Hint.";
            message(text);
            speak(text);
        }
    }

    let suppressClick = false;
    function cancelDrag() {
        if (drag) suppressClick = true;
        drag?.ghost?.remove();
        drag = null;
    }
    stage.onpointerdown = event => {
        const block = event.target.closest(".tile:enabled");
        if (!block || drag || !event.isPrimary || event.button !== 0) return;
        suppressClick = false;
        drag = { block, pointer: event.pointerId, x: event.clientX, y: event.clientY };
        block.setPointerCapture(event.pointerId);
    };
    stage.onpointermove = event => {
        if (drag?.pointer !== event.pointerId) return;
        if (!drag.ghost) {
            if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7) return;
            const ghost = drag.block.cloneNode(true);
            ghost.classList.add("ghost");
            ghost.removeAttribute("data-id");
            ghost.setAttribute("aria-hidden", "true");
            ghost.tabIndex = -1;
            stage.append(ghost);
            drag.ghost = ghost;
        }
        drag.ghost.style.left = event.clientX + "px";
        drag.ghost.style.top = event.clientY + "px";
    };
    stage.onpointercancel = cancelDrag;
    stage.onlostpointercapture = event => {
        if (event.pointerId === drag?.pointer) cancelDrag();
    };
    stage.onpointerup = event => {
        if (drag?.pointer !== event.pointerId) return;
        const { block, ghost } = drag;
        if (!ghost) {
            drag = null;
            return;
        }
        cancelDrag();
        const hit = document.elementFromPoint(event.clientX, event.clientY);
        const place = hit?.closest("#slots .place");
        if (place || hit?.closest("#tray")) act(Number(block.dataset.id), place ? Number(place.dataset.position) : -1);
    };
    stage.onclick = event => {
        const block = event.target.closest(".tile:enabled");
        if (!block || drag || (suppressClick && event.detail)) return;
        const id = Number(block.dataset.id);
        act(id, puzzle.slots.includes(id) ? -1 : puzzle.slots.indexOf(null));
        if (!event.detail) (tray.querySelector("button") || byId("check")).focus();
    };
    byId("check").onclick = () => act();
    byId("hint").onclick = hint;
    byId("hear").onclick = () => {
        if (muted) return message("Turn sound on to hear the word.");
        speak(mode === "difficult" ? list[index].audio : clue());
    };
    function updateSound() {
        byId("mute").textContent = muted ? "🔇" : "🔉";
        byId("mute").setAttribute("aria-pressed", String(muted));
        byId("mute").setAttribute("aria-label", muted ? "Turn sound on" : "Mute sound");
    }
    byId("mute").onclick = () => {
        muted = !muted;
        stop();
        updateSound();
    };
    for (const name of ["undo", "reset"]) byId(name).onclick = () => {
        cancelDrag();
        stop();
        puzzle[name]();
        prompt();
        render();
    };
    byId("change").onclick = () => {
        cancelDrag();
        clearTimeout(timer);
        clearTimeout(timerForSpeech);
        stop();
        puzzle = null;
        byId("help").disabled = false;
        byId("game").hidden = true;
        byId("setup").hidden = false;
        if (location.search.includes("mode=")) history.replaceState(null, "", location.pathname);
    };
    document.querySelectorAll("[data-mode]").forEach(button => {
        button.onclick = () => begin(button.dataset.mode);
    });
    document.addEventListener("pointerdown", () => {
        if (!muted && window.AudioContext && list?.[index]?.word === "CAT") {
            context ??= new AudioContext();
            if (context.state === "suspended") context.resume();
        }
    });
    byId("help").onclick = () => {
        stop();
        byId("guide").showModal();
    };
    window.addEventListener("resize", cancelDrag);
    window.addEventListener("pagehide", stop);
})();
