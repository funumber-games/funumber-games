(() => {
    "use strict";

    const MODE_CONFIG = {
        simple: { label: "Simple", min: 3, max: 5, extraBlocks: 0, guides: true },
        moderate: { label: "Moderate", min: 4, max: 7, extraBlocks: 2, guides: true },
        difficult: { label: "Difficult", min: 5, max: 8, extraBlocks: 2, guides: false }
    };

    const journey = [
        {
            name: "Rabbit’s Home", image: "01-home", left: 38, right: 63, ground: .57,
            story: "Rabbit grabbed the picnic basket and dashed outside. Splash! A rushing creek blocked the way.",
            prompt: "Count the blocks across the creek.",
            arrival: "Rabbit landed with a thump. Then something orange caught one eye."
        },
        {
            name: "Carrot Patch", image: "02-carrot-patch", left: 36, right: 64, ground: .56,
            story: "The leaves rustled. Rabbit froze. What was that flash of orange? A giant carrot!",
            prompt: "Count the blocks to build a bridge to the carrot patch.",
            arrival: "Tug, tug… pop! The carrot flew free. Into the basket it went!",
            effect: "🥕"
        },
        {
            name: "Bridge Repair", image: "03-repair", left: 38, right: 63, ground: .56,
            story: "Creak! Rabbit found an old bridge site. Someone left a row of blocks half finished.",
            prompt: "Add the missing blocks, then count the whole row.",
            arrival: "Rabbit made it! Then a voice called from behind the trees."
        },
        {
            name: "Squirrel Crossing", image: "04-squirrel", left: 38, right: 64, ground: .57,
            story: "‘Wait!’ Squirrel cried. ‘My plank is too short!’ Rabbit skidded to a stop.",
            prompt: "Count the blocks and find a plank that fits.",
            simpleStory: "‘Wait!’ Squirrel called from the trees. ‘Can you help me build a bridge?’",
            arrival: "‘You did it!’ Squirrel cheered. ‘Hurry! Your friends are waiting.’",
            effect: "👋"
        },
        {
            name: "Picnic Approach", image: "05-picnic-approach", left: 33, right: 66, ground: .55,
            story: "Laughter floated down the creek. Rabbit’s ears shot up. The picnic was close!",
            prompt: "Guess which plank will fit, then count the blocks to check.",
            simplePrompt: "Count the blocks across the creek and find a plank that fits.",
            arrival: "There it was! A bright picnic blanket, just one crossing away."
        },
        {
            name: "Picnic Destination", image: "06-picnic", left: 34, right: 65, ground: .55,
            story: "‘Over here!’ Rabbit’s friends waved from the blanket. One last creek stood between them.",
            prompt: "Count the blocks to help Rabbit across the last bridge.",
            arrival: "Hooray! Rabbit opened the basket, and everyone shared the giant carrot!",
            effect: "🎉"
        }
    ];
    const destination = () => journey[state.round - 1] || journey[0];

    const numberWords = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
    const elements = {
        modePanel: document.getElementById("modePanel"),
        gamePanel: document.getElementById("gamePanel"),
        startButton: document.getElementById("startButton"),
        resetButton: document.getElementById("resetButton"),
        changeModeButton: document.getElementById("changeModeButton"),
        modeStatus: document.getElementById("modeStatus"),
        blockStatus: document.getElementById("blockStatus"),
        instructionTitle: document.getElementById("instructionTitle"),
        instructionText: document.getElementById("instructionText"),
        voiceButton: document.getElementById("voiceButton"),
        scene: document.getElementById("scene"),
        sceneBackground: document.getElementById("sceneBackground"),
        measureTrack: document.getElementById("measureTrack"),
        guideSlots: document.getElementById("guideSlots"),
        placedBlocks: document.getElementById("placedBlocks"),
        bridgePlank: document.getElementById("bridgePlank"),
        recountButton: document.getElementById("recountButton"),
        muteButton: document.getElementById("muteButton"),
        journeyDestination: document.getElementById("journeyDestination"),
        journeyStops: document.getElementById("journeyStops"),
        effect: document.getElementById("journeyEffect"),
        rabbitCanvas: document.getElementById("rabbitCanvas"),
        workbench: document.getElementById("workbench"),
        blockPile: document.getElementById("blockPile"),
        plankChoices: document.getElementById("plankChoices"),
        undoButton: document.getElementById("undoButton"),
        doneButton: document.getElementById("doneButton"),
        nextButton: document.getElementById("nextButton"),
        feedback: document.getElementById("feedback")
    };

    const state = {
        mode: "simple",
        round: 0,
        gap: 4,
        placed: 0,
        prefilled: 0,
        prediction: null,
        recounting: false,
        muted: false,
        supply: 4,
        phase: "measure",
        plankValues: [3, 4, 5],
        currentInstruction: "",
        animation: null,
        spriteAnimation: null,
        speechTimer: null
    };

    const rabbitSheet = new Image();
    rabbitSheet.src = "build-a-bridge-rabbit-running.png";

    function sizeRabbitCanvas() {
        const canvas = elements.rabbitCanvas;
        const width = Math.max(1, Math.round(elements.scene.clientWidth));
        const height = Math.max(1, Math.round(elements.scene.clientHeight));
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        return canvas.getContext("2d");
    }

    function drawRabbit(frame, xRatio, groundRatio, phase = 0, moving = false) {
        if (!rabbitSheet.complete || !rabbitSheet.naturalWidth) {
            elements.scene.style.setProperty("--rabbit-x", `${xRatio * 100}%`);
            elements.scene.dataset.rabbitFallback = "";
            return;
        }
        delete elements.scene.dataset.rabbitFallback;
        const canvas = elements.rabbitCanvas;
        const context = sizeRabbitCanvas();
        const width = canvas.width;
        const height = canvas.height;
        const x = width * xRatio;
        const ground = height * groundRatio;
        const frameWidth = rabbitSheet.naturalWidth / 8;
        const frameHeight = rabbitSheet.naturalHeight;
        const sourceY = frameHeight * .34;
        const sourceHeight = frameHeight * .31;
        const rabbitWidth = width * .13;
        const rabbitHeight = sourceHeight / frameWidth * rabbitWidth;
        const bounce = moving ? Math.sin(phase * Math.PI * 2) ** 2 * rabbitHeight * .035 : 0;
        const squash = moving && (frame === 0 || frame === 5) ? .97 : 1;

        context.clearRect(0, 0, width, height);
        context.fillStyle = "rgba(37, 59, 41, .25)";
        context.beginPath();
        context.ellipse(x, ground - 2, rabbitWidth * .36, Math.max(3, rabbitHeight * .04), 0, 0, Math.PI * 2);
        context.fill();
        context.save();
        context.translate(x, ground - bounce);
        context.scale(1 / squash, squash);
        context.drawImage(rabbitSheet, frame * frameWidth, sourceY, frameWidth, sourceHeight,
            -rabbitWidth / 2, -rabbitHeight, rabbitWidth, rabbitHeight);
        context.restore();
    }

    function drawWaitingRabbit(side = "left") {
        const scene = destination();
        const landing = side === "left" ? scene.left - 14 : scene.right + 14;
        drawRabbit(6, landing / 100, scene.ground);
    }

    rabbitSheet.addEventListener("load", () => drawWaitingRabbit());

    function randomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function shuffle(values) {
        const copy = [...values];
        for (let index = copy.length - 1; index > 0; index -= 1) {
            const other = Math.floor(Math.random() * (index + 1));
            [copy[index], copy[other]] = [copy[other], copy[index]];
        }
        return copy;
    }

    function chooseGap() {
        const config = MODE_CONFIG[state.mode];
        if (state.mode === "simple" && state.round === 1) return 4;
        let value = randomInt(config.min, config.max);
        if (value === state.gap && config.max > config.min) value = value === config.max ? value - 1 : value + 1;
        return value;
    }

    function createPlankValues() {
        if (state.mode === "simple" && state.round === 1) return [3, 4, 5];
        const candidates = [];
        for (let value = Math.max(2, state.gap - 2); value <= state.gap + 2; value += 1) {
            if (value !== state.gap) candidates.push(value);
        }
        const distractors = shuffle(candidates).slice(0, 2);
        const values = [state.gap, ...distractors];
        if (state.mode === "simple") return values.sort((a, b) => a - b);
        return shuffle(values);
    }

    function setInstruction(title, detail, spoken = detail) {
        elements.instructionTitle.textContent = title;
        elements.instructionText.textContent = detail;
        state.currentInstruction = spoken;
    }

    function speak(message = state.currentInstruction, onFinished, queue = false) {
        if (state.muted || !("speechSynthesis" in window) || !message) {
            onFinished?.();
            return;
        }
        const synth = window.speechSynthesis;
        if (!queue) {
            window.clearTimeout(state.speechTimer);
            synth.cancel();
        }
        const announce = () => {
            if (state.muted) { onFinished?.(); return; }
            const utterance = new SpeechSynthesisUtterance(message);
            const voices = synth.getVoices();
            utterance.voice = voices.find(voice => voice.name === "Rishi") || voices.find(voice => voice.lang === "en-IN") || voices.find(voice => voice.lang.startsWith("en")) || null;
            utterance.lang = "en-IN";
            const storytelling = message === state.currentInstruction && ["measure", "complete"].includes(state.phase);
            utterance.rate = storytelling ? .89 : 1;
            utterance.pitch = storytelling ? 1.08 : 1;
            synth.resume();
            if (onFinished) {
                const done = () => {
                    clearTimeout(speechFallbackTimer);
                    onFinished();
                };
                utterance.addEventListener("end", done, { once: true });
                utterance.addEventListener("error", done, { once: true });
                speechFallbackTimer = setTimeout(done, 8000);
            }
            synth.speak(utterance);
        };
        if (queue) announce();
        else state.speechTimer = window.setTimeout(announce, 80);
    }

    function updateUnitSize() {
        const trackWidth = elements.measureTrack.getBoundingClientRect().width;
        if (!trackWidth) return;
        const unitSize = `${trackWidth / state.gap}px`;
        elements.scene.style.setProperty("--unit-size", unitSize);
        elements.workbench.style.setProperty("--unit-size", unitSize);
    }

    function renderGuides() {
        elements.guideSlots.replaceChildren();
        if (!MODE_CONFIG[state.mode].guides) return;
        for (let index = 0; index < state.gap; index += 1) {
            const slot = document.createElement("span");
            slot.className = "guide-slot";
            elements.guideSlots.append(slot);
        }
    }

    function renderPlacedBlocks() {
        elements.placedBlocks.replaceChildren();
        for (let index = 0; index < state.placed; index += 1) {
            const block = document.createElement("span");
            block.className = "measure-block";
            block.textContent = String(index + 1);
            if (index < state.prefilled) block.classList.add("prefilled");
            else if (index === state.placed - 1) block.classList.add("landing");
            block.setAttribute("aria-label", `Block ${index + 1}`);
            elements.placedBlocks.append(block);
        }
        elements.blockStatus.textContent = state.prefilled
            ? `${state.placed - state.prefilled} added · ${state.placed} total`
            : String(state.placed);
        elements.recountButton.disabled = !state.placed || state.recounting || !["measure", "choose"].includes(state.phase);
        elements.undoButton.disabled = state.placed <= state.prefilled || state.recounting || state.phase !== "measure";
        elements.doneButton.disabled = state.placed === 0 || state.recounting || state.phase !== "measure";
    }

    function renderSupply() {
        elements.blockPile.replaceChildren();
        const button = document.createElement("button");
        button.type = "button";
        button.className = "supply-block";
        button.disabled = state.phase !== "measure" || state.recounting || state.placed >= state.supply;
        button.setAttribute("aria-label", `Place measuring block ${state.placed + 1}`);
        button.addEventListener("click", placeBlock);
        elements.blockPile.append(button);
    }

    function renderPlanks() {
        elements.plankChoices.replaceChildren();
        state.plankValues.forEach(value => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "plank-choice";
            button.dataset.length = String(value);
            button.style.width = `calc(var(--unit-size) * ${value})`;
            const predicting = state.round === 5 && state.mode !== "simple" && state.phase === "measure";
            button.disabled = state.recounting || (!predicting && state.phase !== "choose");
            if (predicting) button.setAttribute("aria-pressed", String(value === state.prediction));
            button.setAttribute("aria-label", `${value}-block plank`);
            if (state.mode !== "difficult") {
                const label = document.createElement("span");
                label.textContent = `${value} blocks`;
                button.append(label);
            }
            button.addEventListener("click", () => {
                if (predicting) {
                    state.prediction = value;
                    for (const choice of elements.plankChoices.children) {
                        choice.setAttribute("aria-pressed", String(Number(choice.dataset.length) === value));
                    }
                    elements.feedback.textContent = "Prediction saved. Count the blocks to check.";
                    return;
                }
                tryPlank(value, button);
            });
            elements.plankChoices.append(button);
        });
    }

    function renderAll() {
        updateUnitSize();
        renderGuides();
        renderPlacedBlocks();
        renderSupply();
        renderPlanks();
    }

    const stars = RayStars({
        progress: document.getElementById("bridgeStars"),
        goals: () => [2, 4, 6],
        unit: "crossings",
        nextGame: "../find-the-kitten/index.html",
        nextLabel: "Try Find the Kitten",
        getMode: () => state.mode,
        bestKey: () => `funumber:challenge:build-a-bridge:${state.mode}`
    });
    let crossingTimer;
    let roundSpeechTimer;
    let speechFallbackTimer;
    let recountTimer;

    function updateJourney(crossed = false) {
        elements.journeyDestination.textContent = `Stop ${state.round} of ${journey.length} · ${destination().name}`;
        const marker = Math.min(journey.length - 1, state.round - 1 + Number(crossed));
        [...elements.journeyStops.children].forEach((stop, index) => {
            stop.textContent = index === marker ? "🐇" : String(index + 1);
            stop.dataset.complete = String(index < state.round - 1 + Number(crossed));
            stop.setAttribute("aria-label", journey[index].name);
            stop.classList.toggle("rabbit-marker-arrived", crossed && index === marker);
            if (index === marker) stop.setAttribute("aria-current", "step");
            else stop.removeAttribute("aria-current");
        });
    }

    function recount() {
        if (elements.recountButton.disabled || !["measure", "choose"].includes(state.phase)) return;
        state.recounting = true;
        clearTimeout(roundSpeechTimer);
        clearTimeout(state.speechTimer);
        window.speechSynthesis?.cancel();
        renderAll();
        const blocks = [...elements.placedBlocks.children];
        let index = 0;
        const countNext = () => {
            blocks[index - 1]?.classList.remove("recounted");
            if (index === blocks.length) {
                state.recounting = false;
                elements.feedback.textContent = `${blocks.length} blocks in the row.`;
                renderAll();
                elements.recountButton.focus({ preventScroll: true });
                return;
            }
            blocks[index].classList.add("recounted");
            speak(numberWords[index + 1], null, true);
            index += 1;
            recountTimer = setTimeout(countNext, 650);
        };
        countNext();
    }

    function cancelRoundTimers() {
        window.clearTimeout(crossingTimer);
        window.clearTimeout(roundSpeechTimer);
        window.clearTimeout(speechFallbackTimer);
        window.clearTimeout(recountTimer);
        window.clearTimeout(state.speechTimer);
        window.speechSynthesis?.cancel();
        state.recounting = false;
    }

    function startRound(showIntro = false) {
        cancelRoundTimers();
        state.round += 1;
        state.gap = chooseGap();
        state.prefilled = state.round === 3 ? Math.floor(state.gap / 2) : 0;
        state.placed = state.prefilled;
        state.prediction = null;
        state.supply = state.gap + MODE_CONFIG[state.mode].extraBlocks;
        state.phase = "measure";
        state.plankValues = createPlankValues();
        state.animation?.cancel();
        state.spriteAnimation?.cancel();
        elements.scene.classList.remove("crossing");
        elements.scene.querySelector(".penguin-feedback-toast")?.remove();
        const scene = destination();
        elements.sceneBackground.src = `journey/${scene.image}.jpg`;
        // The creek expands when the landscape workbench closes.
        elements.placedBlocks.style.setProperty("--unit-size", `${100 / state.gap}%`);
        elements.scene.style.setProperty("--gap-left", `${scene.left}%`);
        elements.scene.style.setProperty("--gap-width", `${scene.right - scene.left}%`);
        elements.scene.style.setProperty("--bank-line", `${scene.ground * 100}%`);
        elements.scene.classList.toggle("short-plank", state.round === 4 && state.mode !== "simple");
        elements.effect.hidden = true;
        updateJourney();
        elements.measureTrack.classList.remove("hidden");
        drawWaitingRabbit();
        elements.bridgePlank.className = "bridge-plank hidden";
        elements.bridgePlank.style.removeProperty("--unit-size");
        elements.doneButton.classList.toggle("hidden", state.mode === "simple");
        elements.nextButton.classList.add("hidden");
        elements.workbench.dataset.step = state.round === 5 && state.mode !== "simple" ? "predict" : "measure";
        elements.workbench.classList.remove("hidden");
        elements.modeStatus.textContent = MODE_CONFIG[state.mode].label;
        elements.feedback.textContent = "Place the blocks end to end across the measuring line.";
        const simple = state.mode === "simple";
        const story = (simple && scene.simpleStory) || scene.story;
        const prompt = (simple && scene.simplePrompt) || scene.prompt;
        setInstruction(scene.name, `${story} ${prompt}`);
        renderAll();
        const announceRound = () => {
            roundSpeechTimer = window.setTimeout(() => { if (state.phase === "measure") speak(); }, 250);
        };
        if (showIntro) stars.intro(announceRound);
        else announceRound();
    }

    function startGame() {
        state.mode = document.querySelector('input[name="mode"]:checked')?.value || "simple";
        state.round = 0;
        elements.modePanel.classList.add("hidden");
        elements.gamePanel.classList.remove("hidden");
        stars.reset();
        alignPageTop();
        startRound(true);
    }

    function placeBlock() {
        if (state.phase !== "measure" || state.recounting || state.placed >= state.supply) return;
        globalThis.FuNumberProgress?.start();
        state.placed += 1;
        renderPlacedBlocks();
        renderSupply();
        elements.feedback.textContent = `${numberWords[state.placed]}. Keep measuring.`;
        clearTimeout(roundSpeechTimer);
        clearTimeout(state.speechTimer);
        if (state.placed === state.prefilled + 1) window.speechSynthesis?.cancel();
        speak(numberWords[state.placed], null, true);

        if (state.mode === "simple" && state.placed === state.gap) finishMeasurement();
    }

    function undoBlock() {
        if (state.phase !== "measure" || state.recounting || state.placed <= state.prefilled) return;
        state.placed -= 1;
        elements.feedback.textContent = "The last block is back in the work area.";
        renderPlacedBlocks();
        renderSupply();
    }

    function finishMeasurement() {
        if (state.phase !== "measure" || state.recounting) return;
        if (state.placed < state.gap) {
            const missing = state.gap - state.placed;
            elements.feedback.textContent = `${missing} more ${missing === 1 ? "block is" : "blocks are"} needed to reach the end mark.`;
            speak("The blocks do not reach the end yet. Keep measuring.");
            return;
        }
        if (state.placed > state.gap) {
            const extra = state.placed - state.gap;
            elements.feedback.textContent = `The row is ${extra} ${extra === 1 ? "block" : "blocks"} too long. Use Undo.`;
            speak("The row goes past the end. Use undo and try again.");
            return;
        }

        state.phase = "choose";
        elements.workbench.dataset.step = "choose";
        elements.doneButton.disabled = true;
        elements.undoButton.disabled = true;
        const gapWord = numberWords[state.gap];
        elements.feedback.textContent = `The gap is ${state.gap} blocks wide. Choose the matching plank.`;
        setInstruction("Choose a plank", `Find the plank that is ${state.gap} blocks long.`, `Find the plank that is ${gapWord} blocks long.`);
        renderSupply();
        renderPlanks();
        speak(state.currentInstruction, null, true);
    }

    function tryPlank(value, button) {
        if (state.phase !== "choose" || state.recounting) return;
        if (value !== state.gap) {
            const result = value < state.gap ? "Too short" : "Too long";
            button.classList.remove("wrong");
            void button.offsetWidth;
            button.classList.add("wrong");
            elements.feedback.textContent = `${result}. Compare the plank with the measured row and try again.`;
            speak(`${result}. Try another plank.`);
            return;
        }

        state.phase = "crossing";
        elements.recountButton.disabled = true;
        renderSupply();
        renderPlanks();
        elements.bridgePlank.style.width = `calc(var(--unit-size) * ${state.gap})`;
        elements.bridgePlank.classList.remove("hidden");
        elements.bridgePlank.classList.add("arriving");
        elements.feedback.textContent = "It fits! Watch the rabbit cross the bridge.";
        setInstruction("It fits!", "Watch Rabbit cross the bridge!");
        speak();
        crossingTimer = window.setTimeout(() => { if (state.phase === "crossing") runRabbitCrossing(); }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 20 : 650);
    }

    function runRabbitCrossing() {
        elements.scene.classList.add("crossing");
        elements.bridgePlank.style.setProperty("--unit-size", `${100 / state.gap}%`);
        elements.bridgePlank.classList.remove("hidden");

        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reduced) {
            drawWaitingRabbit("right");
            finishCrossing();
            return;
        }

        const scene = destination();
        const gapLeft = scene.left;
        const gapWidth = scene.right - scene.left;
        const blockFootfalls = Array.from({ length: state.gap }, (_, index) =>
            gapLeft + (index + .5) * gapWidth / state.gap
        );
        const movementPoints = [gapLeft - 14, gapLeft - 4, ...blockFootfalls, scene.right + 4, scene.right + 14];
        const stepDuration = 420;
        const segmentCount = movementPoints.length - 1;
        const totalDuration = stepDuration * segmentCount;
        const startedAt = performance.now();
        let animationFrame = 0;
        let cancelled = false;
        state.animation = { cancel() { cancelled = true; cancelAnimationFrame(animationFrame); } };

        function animateRabbit(now) {
            if (cancelled) return;
            const elapsed = Math.min(now - startedAt, totalDuration);
            const segment = Math.min(Math.floor(elapsed / stepDuration), segmentCount - 1);
            const phase = elapsed >= totalDuration ? 0 : (elapsed % stepDuration) / stepDuration;
            const x = movementPoints[segment] + (movementPoints[segment + 1] - movementPoints[segment]) * phase;
            const frame = elapsed >= totalDuration ? 6 : Math.floor(phase * 8);
            drawRabbit(frame, x / 100, scene.ground, phase, elapsed < totalDuration);
            if (elapsed < totalDuration) animationFrame = requestAnimationFrame(animateRabbit);
            else finishCrossing();
        }
        animationFrame = requestAnimationFrame(animateRabbit);
    }

    function finishCrossing() {
        globalThis.FuNumberProgress?.complete();
        state.phase = "complete";
        elements.workbench.classList.add("hidden");
        drawWaitingRabbit("right");
        updateJourney(true);
        const scene = destination();
        const final = state.round === journey.length;
        const message = scene.arrival;
        if (scene.effect) {
            elements.effect.textContent = scene.effect;
            elements.effect.hidden = false;
        }

        elements.feedback.textContent = "";
        setInstruction(final ? "Picnic reached!" : "Rabbit made it across!", message, message);
        const round = state.round;
        globalThis.PenguinWin?.toast(elements.scene, final ? "Picnic reached!" : "Wonderful measuring!");
        const next = final ? undefined : () => {
            elements.nextButton.classList.remove("hidden");
            elements.nextButton.focus({ preventScroll: true });
            const button = elements.nextButton.getBoundingClientRect();
            const headerBottom = document.querySelector(".global-header").getBoundingClientRect().bottom;
            if (button.top < Math.max(0, headerBottom) || button.bottom > window.innerHeight) {
                elements.nextButton.scrollIntoView({ block: "center" });
            }
        };
        if (stars.willAward()) {
            let finished = false;
            speak(message, () => {
                if (finished) return;
                finished = true;
                crossingTimer = setTimeout(() => {
                    if (state.phase === "complete" && state.round === round) stars.advance(next, resetGame);
                }, 1600);
            });
        } else {
            stars.advance(next);
            speak(message);
        }
    }

    function resetGame() {
        state.round = 0;
        stars.reset();
        alignPageTop();
        startRound(true);
    }

    function changeMode() {
        cancelRoundTimers();
        state.phase = "setup";
        window.clearTimeout(state.speechTimer);
        window.speechSynthesis?.cancel();
        state.animation?.cancel();
        state.spriteAnimation?.cancel();
        elements.gamePanel.classList.add("hidden");
        elements.modePanel.classList.remove("hidden");
        alignPageTop();
    }

    function alignPageTop() {
        window.requestAnimationFrame(() => {
            window.scrollTo({ top: 0, left: 0, behavior: "auto" });
        });
    }

    elements.startButton.addEventListener("click", startGame);
    elements.resetButton.addEventListener("click", resetGame);
    elements.changeModeButton.addEventListener("click", changeMode);
    elements.voiceButton.addEventListener("click", () => {
        if (state.phase !== "complete" || !elements.nextButton.classList.contains("hidden")) speak();
    });
    elements.recountButton.addEventListener("click", recount);
    elements.muteButton.addEventListener("click", () => {
        state.muted = !state.muted;
        elements.muteButton.setAttribute("aria-pressed", String(state.muted));
        elements.muteButton.textContent = state.muted ? "Unmute" : "Mute";
        if (state.muted) {
            window.speechSynthesis?.cancel();
        }
    });
    elements.undoButton.addEventListener("click", undoBlock);
    elements.doneButton.addEventListener("click", finishMeasurement);
    elements.nextButton.addEventListener("click", () => {
        if (state.phase !== "complete" || state.round >= journey.length || elements.nextButton.classList.contains("hidden")) return;
        startRound();
    });
    window.addEventListener("resize", () => {
        updateUnitSize();
        renderPlanks();
        if (state.phase !== "crossing") drawWaitingRabbit(state.phase === "complete" ? "right" : "left");
    });
})();
