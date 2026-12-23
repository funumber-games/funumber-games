(() => {
    const logic = window.VegetableStallLogic;
    const $ = selector => document.querySelector(selector);
    const modePanel = $("#modePanel");
    const gamePanel = $("#gamePanel");
    const startButton = $("#startButton");
    const stallScene = $("#stallScene");
    const stockLayer = $("#stockLayer");
    const basketLayer = $("#basketLayer");
    const hopLayer = $("#hopLayer");
    const answerPanel = $("#answerPanel");
    const numberCards = $("#numberCards");
    const orderCaption = $("#orderCaption");
    const answerQuestion = $("#answerQuestion");
    const feedbackBubble = $("#feedbackBubble");
    const nextOrderButton = $("#nextOrderButton");
    const packedCount = $("#packedCount");
    const stars = RayStars({
        progress: $("#stallStars"),
        goals: () => [1, 3, 5],
        unit: "orders",
        nextGame: "../bundle-delivery/index.html",
        nextLabel: "Try Bundle Delivery",
        getMode: () => state.mode,
        bestKey: () => `funumber:challenge:vegetable-stall:${state.mode}`
    });
    let gameRun = 0;
    const modeName = $("#modeName");

    const state = {
        mode: "simple",
        order: null,
        packedCounts: {},
        packedItems: [],
        stock: {},
        vegetableDeck: [],
        busy: false,
        answered: false
    };

    const countWords = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
    const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

    function selectedMode() {
        return document.querySelector('input[name="mode"]:checked')?.value || "simple";
    }

    function preferredVoice(role = "default") {
        const voices = window.speechSynthesis?.getVoices?.() || [];
        const englishVoices = voices.filter(voice => /^en/i.test(voice.lang));
        const maleName = /rishi|daniel|aaron|alex|fred|gordon|matthew|thomas|male/i;
        const femaleName = /heera|veena|lekha|samantha|karen|moira|tessa|zira|susan|female/i;
        if (role === "male") {
            return englishVoices.find(voice => maleName.test(voice.name))
                || englishVoices.find(voice => !femaleName.test(voice.name));
        }
        if (role === "female") {
            return englishVoices.find(voice => femaleName.test(voice.name))
                || englishVoices.find(voice => !maleName.test(voice.name));
        }
        return voices.find(voice => /rishi/i.test(voice.name))
            || voices.find(voice => /^en-IN$/i.test(voice.lang))
            || voices.find(voice => /^en/i.test(voice.lang));
    }

    function speak(text, { voiceRole = "default", pitch = 1 } = {}) {
        return new Promise(resolve => {
            if (!("speechSynthesis" in window) || !text) {
                resolve();
                return;
            }
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = "en-IN";
            utterance.rate = 1;
            utterance.pitch = pitch;
            const voice = preferredVoice(voiceRole);
            if (voice) utterance.voice = voice;
            let finished = false;
            let fallbackTimer = 0;
            const finish = () => {
                if (finished) return;
                finished = true;
                clearTimeout(fallbackTimer);
                resolve();
            };
            utterance.addEventListener("end", finish, { once:true });
            utterance.addEventListener("error", finish, { once:true });
            window.speechSynthesis.speak(utterance);
            fallbackTimer = window.setTimeout(finish, Math.max(1800, text.split(/\s+/).length * 550));
        });
    }

    function updateStatus() {
        modeName.textContent = logic.MODE_CONFIG[state.mode].label;
        packedCount.textContent = `${logic.packedTotal(state.packedCounts)} / ${state.order.total}`;
    }

    function makeStock() {
        state.stock = Object.fromEntries(state.order.stockKinds.map(id => [id, logic.stockCount(state.order, id)]));
    }

    function setVegetableVisual(element, id) {
        element.replaceChildren();
        const sprite=document.createElement("span");
        sprite.className=`vegetable-sprite sprite-${id}`;
        sprite.setAttribute("aria-hidden","true");
        element.append(sprite);
    }

    function renderStock() {
        stockLayer.replaceChildren();
        stockLayer.style.setProperty("--pile-count", state.order.stockKinds.length);
        state.order.stockKinds.forEach(id => {
            const vegetable = logic.vegetableById(id);
            const button = document.createElement("button");
            button.type = "button";
            button.className = "vegetable-button";
            button.dataset.vegetableId = id;
            button.setAttribute("aria-label", `${vegetable.singular}, ${state.stock[id]} available`);
            renderVegetablePile(button, id);
            button.addEventListener("click", () => chooseVegetable(button, id));
            stockLayer.append(button);
        });
    }

    function renderVegetablePile(button, id) {
        const vegetable = logic.vegetableById(id);
        button.replaceChildren();
        button.setAttribute("aria-label", `${vegetable.singular} basket`);
        button.classList.toggle("depleted",state.stock[id]===0);
        const active=logic.activePart(state.order,state.packedCounts);
        button.classList.toggle("requested",logic.shouldHighlightBasket(state.mode,active?.vegetableId,id));
    }

    function packedLayout(items) {
        const rows = [[], []];
        const canSeparateParts = state.order.parts.length === 2
            && state.order.parts.every(part => items.filter(id => id === part.vegetableId).length <= 5);

        if (canSeparateParts) {
            state.order.parts.forEach((part, rowIndex) => {
                rows[rowIndex] = items
                    .map((id, originalIndex) => ({ id, originalIndex }))
                    .filter(item => item.id === part.vegetableId);
            });
        } else if (items.length <= 5) {
            rows[1] = items.map((id, originalIndex) => ({ id, originalIndex }));
        } else {
            rows[0] = items.slice(0, 5).map((id, originalIndex) => ({ id, originalIndex }));
            rows[1] = items.slice(5).map((id, index) => ({ id, originalIndex: index + 5 }));
        }

        return rows.flatMap((row, rowIndex) => {
            const firstColumn = 8 - row.length;
            return row.map((item, columnIndex) => ({
                ...item,
                row: rowIndex + 1,
                column: firstColumn + columnIndex * 2
            }));
        }).sort((a, b) => a.originalIndex - b.originalIndex);
    }

    function renderPacked() {
        basketLayer.replaceChildren();
        const layout = packedLayout(state.packedItems);
        state.packedItems.forEach((id, index) => {
            const item = document.createElement("span");
            item.className = "packed-vegetable";
            item.dataset.packedIndex = index;
            item.dataset.vegetableId = id;
            item.dataset.basketRow = layout[index].row;
            item.style.gridColumn = `${layout[index].column} / span 2`;
            item.style.gridRow = `${layout[index].row}`;
            setVegetableVisual(item, id);
            basketLayer.append(item);
        });
    }

    function clearReceivingBasket() {
        state.packedCounts = {};
        state.packedItems = [];
        basketLayer.replaceChildren();
        hopLayer.replaceChildren();
        answerPanel.classList.add("hidden");
        stallScene.classList.remove("success");
        stallScene.querySelectorAll(".stall-confetti").forEach(piece => piece.remove());
        packedCount.textContent = "0 / 0";
    }

    function updateStockButton(id) {
        const button = stockLayer.querySelector(`[data-vegetable-id="${id}"]`);
        if (!button) return;
        renderVegetablePile(button, id);
    }

    function setFeedback(message) {
        feedbackBubble.textContent = message;
    }

    async function animateHop(button, id) {
        const sceneRect = stallScene.getBoundingClientRect();
        const sourceRect = button.getBoundingClientRect();
        const basketRect = basketLayer.getBoundingClientRect();
        const targetSlot = packedLayout([...state.packedItems, id]).at(-1);
        const targetX = basketRect.left - sceneRect.left + basketRect.width * (targetSlot.column / 14);
        const targetY = basketRect.top - sceneRect.top + basketRect.height * (targetSlot.row === 1 ? .25 : .75);
        const startX = sourceRect.left - sceneRect.left + sourceRect.width * .5;
        const startY = sourceRect.top - sceneRect.top + sourceRect.height * .5;
        const hopper = document.createElement("span");
        hopper.className = "hopping-vegetable";
        setVegetableVisual(hopper, id);
        hopLayer.append(hopper);
        hopper.style.left = `${startX-hopper.offsetWidth/2}px`;
        hopper.style.top = `${startY-hopper.offsetHeight/2}px`;

        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            hopper.remove();
            return;
        }

        const deltaX = targetX - startX;
        const deltaY = targetY - startY;
        const animation = hopper.animate([
            { transform: "translate(0, 0) scale(1) rotate(0deg)" },
            { transform: `translate(${deltaX * .5}px, ${deltaY * .5 - sceneRect.height * .14}px) scale(1.22) rotate(14deg)`, offset: .52 },
            { transform: `translate(${deltaX}px, ${deltaY}px) scale(.82) rotate(0deg)` }
        ], { duration: 620, easing: "cubic-bezier(.2,.75,.25,1)", fill: "forwards" });
        await animation.finished.catch(() => {});
        hopper.remove();
    }

    function trackOrder() {
        const run = gameRun;
        const order = state.order;
        return () => run === gameRun && order === state.order;
    }

    async function chooseVegetable(button, id) {
        if (state.busy || state.answered || logic.isComplete(state.order, state.packedCounts)) return;
        globalThis.FuNumberProgress?.start();
        const active = logic.activePart(state.order, state.packedCounts);
        if (!logic.canAccept(state.order, state.packedCounts, id)) {
            button.classList.remove("wrong");
            void button.offsetWidth;
            button.classList.add("wrong");
            const requested = logic.vegetableById(active.vegetableId);
            setFeedback(`We need ${requested.plural}. Try again.`);
            speak(`We need ${requested.plural}. Try again.`);
            return;
        }

        const current = trackOrder();
        await logic.withBusyLock(state, async () => {
            button.disabled = true;
            try {
                await animateHop(button, id);
            } finally {
                if (current()) button.disabled = false;
            }
            if (!current()) return;
            const transfer=logic.transferOne(state.stock,state.packedCounts,id);
            if (!transfer) return;
            state.stock=transfer.stock;
            state.packedCounts=transfer.packedCounts;
            state.packedItems.push(id);
            renderPacked();
            updateStockButton(id);
            renderStock();
            updateStatus();

            const groupCount = state.packedCounts[id];
            const packedVegetable = logic.vegetableById(id);
            setFeedback(`${countWords[groupCount]} ${groupCount === 1 ? packedVegetable.singular : packedVegetable.plural}`);
            speak(countWords[groupCount]);

            const nextPart = logic.activePart(state.order, state.packedCounts);
            if (nextPart && nextPart.vegetableId !== id) {
                const vegetable = logic.vegetableById(nextPart.vegetableId);
                await wait(650);
                if (!current()) return;
                setFeedback(`Great! Now pack ${nextPart.quantity} ${nextPart.quantity === 1 ? vegetable.singular : vegetable.plural}.`);
                speak(`Great! Now pack ${nextPart.quantity} ${vegetable.plural}.`);
            }

            if (logic.isComplete(state.order, state.packedCounts)) {
                await wait(550);
                if (!current()) return;
                showAnswers();
            }
        }, current);
    }

    function showAnswers() {
        state.busy = false;
        const vegetable = logic.vegetableById(state.order.parts[0].vegetableId);
        answerQuestion.textContent = state.order.parts.length === 1
            ? `How many ${vegetable.plural} did you pack?`
            : "How many vegetables did you pack altogether?";
        numberCards.replaceChildren();
        logic.answerChoices(state.order.total).forEach(value => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "number-card";
            button.textContent = value;
            button.setAttribute("aria-label", `${value}`);
            button.addEventListener("click", () => checkAnswer(button, value));
            numberCards.append(button);
        });
        answerPanel.classList.remove("hidden");
        speak(answerQuestion.textContent);
        numberCards.querySelector("button")?.focus({ preventScroll:true });
    }

    async function checkAnswer(button, value) {
        if (state.answered || state.busy) return;
        const current = trackOrder();
        if (value !== state.order.total) {
            button.classList.remove("wrong");
            void button.offsetWidth;
            button.classList.add("wrong");
            const originalQuestion = answerQuestion.textContent;
            answerQuestion.textContent = "Let’s count them again.";
            await logic.withBusyLock(state, async () => {
                try {
                    await speak("Let's count them again.");
                    if (!current()) return;
                    await recount({ alreadyLocked:true });
                } finally {
                    if (current()) {
                        answerQuestion.textContent = originalQuestion;
                        button.classList.remove("wrong");
                        button.focus({ preventScroll:true });
                    }
                }
            }, current);
            return;
        }

        state.answered = true;
        state.busy = true;
        button.classList.add("correct");
        numberCards.querySelectorAll("button").forEach(card => { card.disabled = true; });
        stallScene.classList.add("success");
        const completionMessage = logic.completionText(state.order);
        answerQuestion.textContent = completionMessage;
        setFeedback(completionMessage);
        globalThis.FuNumberProgress?.complete();
        createCelebration();
        globalThis.PenguinWin?.toast(stallScene, completionMessage);
        await Promise.all([speak(completionMessage), wait(1600)]);
        if (!current()) return;
        stars.advance(() => {
            if (!current()) return;
            answerQuestion.textContent = "Next order!";
            setFeedback("Next order!");
            speak("Next order!");
            nextOrderButton.disabled = false;
            state.busy = false;
        }, resetGame);
    }

    async function recount({ alreadyLocked = false } = {}) {
        if (!state.packedItems.length || state.busy && !alreadyLocked) return false;
        const items = [...basketLayer.querySelectorAll(".packed-vegetable")];
        const current = trackOrder();
        const performRecount = async () => {
            try {
                for (let index = 0; index < items.length; index += 1) {
                    items.forEach(item => item.classList.remove("counting"));
                    items[index].classList.add("counting");
                    await speak(countWords[index + 1]);
                    if (!current()) return;
                    await wait(120);
                    if (!current()) return;
                }
            } finally {
                items.forEach(item => item.classList.remove("counting"));
            }
        };
        if (alreadyLocked) {
            await performRecount();
            return true;
        }
        return logic.withBusyLock(state, performRecount, current);
    }

    function createCelebration() {
        const colors = ["#ff4d6d", "#ffd166", "#22c55e", "#38bdf8", "#a855f7", "#fb923c"];
        for (let index = 0; index < 56; index += 1) {
            const confetti = document.createElement("i");
            confetti.className = "stall-confetti";
            confetti.style.setProperty("--color", colors[index % colors.length]);
            confetti.style.setProperty("--x", `${(Math.random() - .5) * 86}vw`);
            confetti.style.setProperty("--y", `${18 + Math.random() * 48}vh`);
            confetti.style.setProperty("--spin", `${360 + Math.random() * 720}deg`);
            confetti.style.setProperty("--delay", `${Math.random() * .18}s`);
            stallScene.append(confetti);
            setTimeout(() => confetti.remove(), 1900);
        }
    }

    function startOrder({ announce = true } = {}) {
        window.speechSynthesis?.cancel();
        hopLayer.replaceChildren();
        const vegetableCount = logic.MODE_CONFIG[state.mode].parts;
        const draw = logic.drawVegetables(state.vegetableDeck, vegetableCount);
        state.vegetableDeck = draw.remaining;
        state.order = logic.makeOrder(state.mode, Math.random, draw.selected);
        state.packedCounts = {};
        state.packedItems = [];
        state.busy = false;
        state.answered = false;
        makeStock();
        renderStock();
        renderPacked();
        answerPanel.classList.add("hidden");
        stallScene.classList.remove("success");
        nextOrderButton.disabled = true;
        orderCaption.textContent = logic.orderText(state.order);
        setFeedback("Tap a vegetable to pack it.");
        updateStatus();
        if (announce) speak(orderCaption.textContent);
    }

    async function startGame() {
        const run = ++gameRun;
        state.mode = selectedMode();
        stars.reset();
        state.vegetableDeck = [];
        modePanel.classList.add("hidden");
        gamePanel.classList.remove("hidden");
        clearReceivingBasket();
        state.busy = true;
        setFeedback("Mr. Ramesh is visiting the vegetable stall.");
        await speak("Mr. Ramesh has gone to buy vegetables at the vegetable stall. Please help him pack the vegetables.", { voiceRole:"male", pitch:1.18 });
        await wait(250);
        if (run !== gameRun) return;
        setFeedback("Hello, Mr. Ramesh. How can I help you today?");
        await speak("Hello, Mr. Ramesh. How can I help you today?", { voiceRole:"female", pitch:1.05 });
        await wait(250);
        if (run === gameRun) stars.intro(() => { if (run === gameRun) startOrder(); });
    }

    function resetGame() {
        gameRun += 1;
        stars.reset();
        state.vegetableDeck = [];
        startOrder({ announce: false });
        const current = trackOrder();
        stars.intro(() => { if (current()) speak(orderCaption.textContent); });
    }

    function nextOrder() {
        if (!state.answered || state.busy) return;
        startOrder();
    }

    function changeMode() {
        gameRun += 1;
        window.speechSynthesis?.cancel();
        state.vegetableDeck = [];
        clearReceivingBasket();
        gamePanel.classList.add("hidden");
        modePanel.classList.remove("hidden");
        startButton.focus();
    }

    startButton.addEventListener("click", startGame);
    $("#resetButton").addEventListener("click", resetGame);
    $("#changeModeButton").addEventListener("click", changeMode);
    $("#speakerButton").addEventListener("click", () => speak(orderCaption.textContent));
    $("#recountButton").addEventListener("click", () => recount());
    nextOrderButton.addEventListener("click", nextOrder);
    document.addEventListener("keydown", event => {
        if (gamePanel.classList.contains("hidden") || document.querySelector(".ray-star-dialog[open]")) return;
        if (event.key.toLowerCase() === "h") speak(orderCaption.textContent);
        if (event.key.toLowerCase() === "n" && !nextOrderButton.disabled) nextOrder();
    });
})();
