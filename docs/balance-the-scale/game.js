(() => {
    "use strict";
    const ui = Object.fromEntries([
        "panTemplate", "beam", "stars", "caption", "back", "stage",
        "supply", "undo", "reset", "next", "check", "goal",
        "round", "mode", "count", "modes", "game", "hear",
        "change", "help", "guide", "closeHelp"
    ].map(id => [id, document.getElementById(id)]));
    const R = ScaleRules;
    const sides = ["left", "right"];
    const pans = {};
    for (const side of sides) {
        const pan = ui.panTemplate.content.firstElementChild.cloneNode(true);
        pan.dataset.zone = side;
        ui.beam.append(pan);
        pans[side] = pan;
    }
    let state, round, selection, drag, won, speech, timer;
    let lockedUntil = 0;
    const history = [];
    const rounds = () => R.targets[state.mode].length;
    const stars = RayStars({
        progress: ui.stars, goals: () => [2, 4, rounds()], unit: "rounds",
        getMode: () => state.mode, bestKey: () => "funumber:challenge:balance-the-scale:" + state.mode,
        nextGame: "../equation/index.html", nextLabel: "Try Maths Spin"
    });
    const kg = n => n + (n === 1 ? " kilogram" : " kilograms");
    const title = word => word[0].toUpperCase() + word.slice(1);
    const editable = () => state.fixed === "left" ? "right" : "left";
    function stop() {
        clearTimeout(timer);
        document.querySelectorAll(".lit").forEach(el => el.classList.remove("lit"));
        if (speech) {
            speech.onend = speech.onerror = null;
            speech = null;
        }
        window.speechSynthesis?.cancel();
    }
    function say(text, done) {
        stop();
        ui.caption.textContent = text;
        // A delayed speech event must never advance the same star or recount twice.
        const finish = () => {
            if (speech) speech.onend = null;
            clearTimeout(timer);
            done();
        };
        if (done) timer = setTimeout(finish, Math.max(1500, text.length * 95));
        if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
        speech = new SpeechSynthesisUtterance(text);
        speech.lang = "en-GB";
        speech.rate = .95;
        if (done) speech.onend = () => {
            clearTimeout(timer);
            timer = setTimeout(finish, 350);
        };
        window.speechSynthesis.speak(speech);
    }
    function goal() {
        const n = state.target;
        if (!state.fixed) return n === 1 ? "Put a one-kilogram weight on each side."
            : "Put " + n + " one-kilogram weights on each side.";
        return "Match " + n + " kg on the " + editable() + " pan.";
    }
    function instruction() {
        if (!state.fixed) return goal();
        const fixed = "The " + state.fixed + " side weighs " + kg(state.target) + ". ";
        return fixed + (state.mode === "moderate"
            ? "This side stays as it is. Change the " + editable() + " side to make them equal."
            : "Choose weights that weigh " + kg(state.target) + " altogether for the " + editable() + " pan.");
    }
    function compare() {
        const diff = R.sum(state.left) - R.sum(state.right);
        if (!diff) return "Both sides weigh the same!";
        return diff > 0 ? "The left side is heavier. The right side is lighter."
            : "The right side is heavier. The left side is lighter.";
    }
    function announceChange() {
        const message = compare();
        if (R.sum(state.left) === R.sum(state.right)) return say(message);
        // Show the comparison now. Further play cancels the pending speech via stop().
        stop();
        ui.caption.textContent = message;
        timer = setTimeout(() => say(message), 2000);
    }
    function weight(n, index, fixed) {
        const button = document.createElement("button");
        button.className = "weight";
        button.dataset.kg = n;
        button.dataset.index = index;
        button.disabled = fixed;
        button.setAttribute("aria-label", kg(n) + (fixed ? ", locked" : ""));
        button.innerHTML = "<span>" + n + "<small>kg</small></span>";
        return button;
    }
    function select(button) {
        selection?.button.setAttribute("aria-pressed", "false");
        selection = button ? { button, source: button.closest("[data-zone]").dataset.zone, index: +button.dataset.index } : null;
        if (button) button.setAttribute("aria-pressed", "true");
        for (const side of sides) {
            pans[side].classList.toggle("ready", !!selection && side !== selection.source && side !== state.fixed);
        }
        ui.back.disabled = !selection || selection.source === "tray";
    }
    function render() {
        // A tray selection supplies repeated copies. A pan selection is one specific piece.
        const trayIndex = !won && selection?.source === "tray" ? selection.index : null;
        const diff = R.sum(state.left) - R.sum(state.right);
        ui.beam.className = diff ? (diff > 0 ? "left" : "right") : "";
        ui.stage.classList.toggle("won", won);
        for (const side of sides) {
            const pan = pans[side], fixed = state.fixed === side, items = state[side];
            const pieces = pan.querySelector(".pieces");
            pan.classList.toggle("locked", fixed);
            pieces.classList.toggle("packed", items.length > 6);
            pieces.replaceChildren(...items.map((n, i) => weight(n, i, fixed || won)));
            const drop = pan.querySelector(".drop");
            drop.querySelector("span").textContent = (fixed ? "🔒 " : "") + title(side) + " · " + R.sum(items) + " kg";
            drop.setAttribute("aria-label", title(side) + " pan, " + kg(R.sum(items)) + (fixed ? ", locked" : ""));
        }
        ui.supply.replaceChildren(...state.tray.map((n, i) => weight(n, i, won)));
        select(trayIndex === null ? null : ui.supply.children[trayIndex]);
        ui.undo.disabled = won || !history.length;
        ui.reset.disabled = won;
        ui.next.hidden = !won || round + 1 === rounds();
        ui.check.hidden = won;
        ui.goal.textContent = goal();
        ui.round.textContent = "Round " + (round + 1) + " of " + rounds();
        ui.mode.textContent = title(state.mode);
        ui.count.textContent = state.mode === "difficult" ? "Add it up" : "Recount";
    }
    function pauseForStar(paused) {
        for (const id of ["next", "hear", "count", "help", "change"]) ui[id].disabled = paused;
    }
    function startRound(mode, index) {
        stop();
        select(null);
        round = index;
        history.length = 0;
        won = false;
        lockedUntil = 0;
        state = R.create(mode, round);
        render();
        ui.supply.firstElementChild.focus({ preventScroll: true });
        const opening = "Let’s balance the scale! When both sides weigh the same, the scale is level.";
        if (!round) say(opening, () => say(instruction()));
        else say(instruction());
    }
    function start(mode) {
        ui.modes.hidden = true;
        ui.game.hidden = false;
        state = R.create(mode, 0);
        stars.reset();
        stars.intro(() => startRound(mode, 0));
    }
    for (const button of document.querySelectorAll("[data-mode]")) {
        button.onclick = () => start(button.dataset.mode);
    }
    function place(zone) {
        if (!selection || won || performance.now() < lockedUntil) return;
        const { source, index } = selection;
        if (zone === state.fixed) {
            say("This side stays as it is. Change the " + editable() + " side.");
            return;
        }
        const next = R.move(state, source, index, zone);
        if (!next) {
            if (zone !== source) say("This pan is full. Return a weight to the tray.");
            return;
        }
        lockedUntil = performance.now() + 360;
        FuNumberProgress.start();
        history.push(state);
        state = next;
        render();
        const focus = zone === "tray" ? ui.supply.firstElementChild : pans[zone].querySelector(".drop");
        focus.focus({ preventScroll: true });
        announceChange();
    }
    function cancelDrag() {
        drag?.ghost?.remove();
        drag = null;
        document.querySelectorAll(".over").forEach(el => el.classList.remove("over"));
    }
    const board = ui.game;
    board.addEventListener("pointerdown", event => {
        const button = event.target.closest(".weight");
        if (!button || button.disabled || drag || !event.isPrimary || event.button !== 0 || performance.now() < lockedUntil) return;
        stop();
        drag = { button, id: event.pointerId, x: event.clientX, y: event.clientY };
        button.setPointerCapture(event.pointerId);
    });
    const destination = event => document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-zone]");
    board.addEventListener("pointermove", event => {
        if (drag?.id !== event.pointerId) return;
        if (!drag.ghost) {
            if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7) return;
            select(drag.button);
            drag.ghost = drag.button.cloneNode(true);
            drag.ghost.classList.add("ghost");
            drag.ghost.setAttribute("aria-hidden", "true");
            drag.ghost.tabIndex = -1;
            document.body.append(drag.ghost);
        }
        drag.ghost.style.left = event.clientX + "px";
        drag.ghost.style.top = event.clientY + "px";
        const over = destination(event);
        document.querySelectorAll("[data-zone]").forEach(zone =>
            zone.classList.toggle("over", zone === over && zone.dataset.zone !== state.fixed));
    });
    let suppressClick = false;
    board.addEventListener("pointerup", event => {
        if (event.pointerId !== drag?.id) return;
        const moved = !!drag.ghost;
        cancelDrag();
        if (!moved) return;
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 0);
        const target = destination(event);
        if (target) place(target.dataset.zone);
    });
    board.addEventListener("pointercancel", cancelDrag);
    board.addEventListener("click", event => {
        const zone = event.target.closest("[data-zone]")?.dataset.zone;
        if (!zone || suppressClick || won || drag || performance.now() < lockedUntil) return;
        const button = event.target.closest(".weight");
        if (button) {
            if (button === selection?.button) return;
            select(button);
            if (zone === "tray") {
                say(kg(+button.dataset.kg) + ". " + (state.fixed
                    ? "Tap the " + editable() + " pan to add more." : "Tap either pan to add more."));
            } else {
                say(state.fixed ? "Tap Return." : "Tap the other pan or Return.");
            }
        } else if (selection) place(zone);
        else say(zone === state.fixed ? "This side stays as it is. Change the other side." : "Choose a weight first.");
    });
    ui.undo.onclick = () => {
        if (won || !history.length || drag) return;
        state = history.pop();
        render();
        announceChange();
    };
    ui.reset.onclick = () => {
        if (drag || won) return;
        history.length = 0;
        state = R.create(state.mode, round);
        render();
        say(instruction());
    };
    ui.check.onclick = () => {
        if (won || drag) return;
        if (!R.solved(state)) {
            const level = R.sum(state.left) === R.sum(state.right);
            say(level ? "The beam is level, but check the count. " + goal() : R.hint(state));
            return;
        }
        won = true;
        render();
        const final = round + 1 === rounds();
        if (final) FuNumberProgress.complete();
        const award = stars.willAward();
        pauseForStar(award);
        const finish = () => {
            pauseForStar(false);
            const replay = () => { stars.reset(); startRound(state.mode, 0); };
            stars.advance(final ? replay : () => ui.next.focus({ preventScroll: true }), replay);
        };
        say("Well done! Both sides weigh " + kg(state.target) + ". The scale is balanced!", award ? finish : undefined);
        if (!award) finish();
    };
    ui.next.onclick = () => {
        if (!won || round + 1 >= rounds()) return;
        startRound(state.mode, round + 1);
    };
    ui.hear.onclick = () => say(won ? compare() : instruction());
    ui.count.onclick = () => {
        const steps = [];
        for (const side of sides) {
            const items = state[side];
            if (!items.length) steps.push([null, "The " + side + " pan is empty."]);
            else if (state.mode === "difficult") {
                const sum = [...new Set(items)].map(n => {
                    const count = items.filter(value => value === n).length;
                    return count > 3 ? count + " weights of " + kg(n) + " each" : Array(count).fill(kg(n)).join(" plus ");
                }).join(" plus ");
                steps.push([null, title(side) + ". " + sum + (items.length > 1 ? " makes " + kg(R.sum(items)) : "") + "."]);
            } else items.forEach((_, i) => steps.push([pans[side].querySelectorAll(".weight")[i],
                (i === 0 ? title(side) + ". " : "") + kg(i + 1) + "."]));
        }
        function next() {
            if (!steps.length) return say(compare());
            const [piece, line] = steps.shift();
            say(line, next);
            piece?.classList.add("lit");
        }
        next();
    };
    ui.change.onclick = () => {
        stop();
        cancelDrag();
        ui.game.hidden = true;
        ui.modes.hidden = false;
        document.querySelector('[data-mode="' + state.mode + '"]').focus();
    };
    ui.help.onclick = () => { stop(); ui.guide.showModal(); };
    ui.closeHelp.onclick = () => ui.guide.close();
    window.addEventListener("pagehide", () => {
        // Preserve pending milestone callbacks if the browser caches this page.
        if (!ui.change.disabled) stop();
        cancelDrag();
    });
})();
