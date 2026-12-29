(() => {
    const memory = MemoryBoxRules;
    const narrator = MemoryBoxAnnouncements;
    const rules = MemoryBoxTeamRules;
    const byId = id => document.getElementById(id);
    const setup = byId("setup");
    const teamSetup = TeamSetup(setup);
    const action = byId("action");
    const status = byId("status");
    const targetText = byId("target");
    const grid = byId("grid");
    const help = byId("help");
    let lastSpoken;
    const wheel = byId("wheel");
    const countdown = byId("countdownBar");
    const result = byId("result");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let game, pieces, target, phase, misses, rotation, previewTimer, spinTimer, hintTimer;
    let found = new Set();

    function cardText(card) { return `${card.number}${card.emoji}`; }

    function showCard(element, card) {
        const picture = document.createElement("span");
        picture.textContent = card.emoji;
        element.replaceChildren(String(card.number), picture);
    }

    function updateScores(active = game.superMode && phase !== "guess" ? null : game.teams[game.turn]) {
        const scores = byId("scores");
        scores.replaceChildren();
        for (const team of game.teams) {
            const line = document.createElement("li");
            const name = document.createElement("strong");
            name.textContent = team.name;
            line.title = team.name;
            if (team === active) line.setAttribute("aria-current", "true");
            const score = document.createElement("span");
            if (game.superMode) {
                const assignment = document.createElement("b");
                assignment.className = "assignment";
                assignment.textContent = cardText(team.card);
                assignment.setAttribute("aria-hidden", "true");
                line.append(assignment);
                score.textContent = `✓${team.rows.size}/9  +${team.bonus}`;
                score.setAttribute("aria-label", `${narrator.pair(team.card)}, ${team.rows.size} rows, ${team.bonus} bonus guesses`);
            } else {
                const live = team === active && phase !== "handoff";
                const matched = live ? found.size : team.matches;
                const missed = live ? misses : team.misses;
                score.textContent = `✓ ${matched}/${pieces.length}  ✕ ${missed}/${pieces.length}`;
                score.setAttribute("aria-label", `${matched} matches, ${missed} misses`);
            }
            line.append(name, score);
            scores.append(line);
        }
    }

    function renderFinalScores() {
        const list = byId("finalScores");
        list.replaceChildren();
        for (const team of game.teams) {
            const line = document.createElement("li");
            const name = document.createElement("span");
            name.textContent = game.superMode ? `${team.name} · ${cardText(team.card)}` : team.name;
            const score = document.createElement("strong");
            score.textContent = game.superMode ? `${team.rows.size}/9 rows · ${team.bonus} bonus ${team.bonus === 1 ? "guess" : "guesses"}` : `${team.matches} ${team.matches === 1 ? "match" : "matches"} · ${team.misses} ${team.misses === 1 ? "miss" : "misses"}`;
            line.append(name, score);
            list.append(line);
        }
    }

    function setAction(label, enabled) {
        action.textContent = label;
        action.disabled = !enabled;
    }

    function announce(message, spoken = message, append = false, active) {
        lastSpoken = spoken;
        updateScores(active);
        help.disabled = phase === "preview" || phase === "hint";
        status.textContent = message;
        narrator.speak(spoken, append);
    }

    function tile(card, row, column, shown, available) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "memory-tile";
        if (shown) showCard(button, card);
        else button.textContent = "?";
        button.toggleAttribute("data-concealed", !shown);
        button.toggleAttribute("data-recalled", !game.superMode && found.has(card.id));
        button.setAttribute("aria-label", `${game.superMode ? `Row ${row + 1}, column ${column + 1}` : `Card ${column + 1}`}${shown ? `: ${cardText(card)}` : ""}`);
        button.disabled = !available;
        button.addEventListener("click", () => game.superMode ? pickRowCard(row, column) : guess(column));
        return button;
    }

    function renderGrid() {
        grid.replaceChildren();
        if (game.superMode) {
            grid.className = "memory-row-grid";
            grid.style.removeProperty("--columns");
            grid.style.removeProperty("--rows");
            const headings = document.createElement("div");
            headings.className = "memory-row memory-column-headings";
            headings.setAttribute("aria-hidden", "true");
            headings.append(document.createElement("span"));
            for (let column = 1; column <= 9; column++) {
                const label = document.createElement("strong");
                label.textContent = column;
                headings.append(label);
            }
            grid.append(headings);
            game.grid.forEach((cards, row) => {
                const line = document.createElement("div");
                line.className = "memory-row";
                line.classList.toggle("is-target", row === game.row && phase === "guess");
                const label = document.createElement("strong");
                label.textContent = row + 1;
                line.dataset.row = row;
                line.append(label, ...cards.map((card, column) => {
                    const solved = game.teams.some(team => team.card.id === card.id && team.rows.has(row));
                    const button = tile(card, row, column, phase === "preview" || solved,
                        phase === "guess" && row === game.row && !solved && !game.tried.has(column));
                    button.toggleAttribute("data-recalled", solved);
                    button.toggleAttribute("data-missed", phase === "guess" && row === game.row && game.tried.has(column));
                    return button;
                }));
                grid.append(line);
            });
        } else {
            grid.className = "memory-grid";
            grid.style.setProperty("--columns", pieces.length === 4 ? 2 : 3);
            grid.style.setProperty("--rows", pieces.length === 9 ? 3 : 2);
            grid.append(...pieces.map((card, index) => tile(card, 0, index,
                phase === "preview" || found.has(card.id), phase === "guess" && !found.has(card.id))));
        }
    }

    function buildWheel(values) {
        wheel.classList.remove("spinning");
        wheel.dataset.count = values.length;
        wheel.replaceChildren();
        const slice = 360 / values.length;
        rotation = -slice / 2;
        wheel.style.transform = `rotate(${rotation}deg)`;
        wheel.style.background = values.length === 1 ? memory.PALETTE[0] : `conic-gradient(${values.map((_, i) =>
            `${memory.PALETTE[i]} ${i * slice}deg ${(i + 1) * slice}deg`).join(",")})`;
        for (let i = 0; i < values.length; i++) {
            const { x, y } = memory.getSegmentGeometry(i, values.length);
            const label = document.createElement("span");
            label.style.left = `${50 + x * 36}%`;
            label.style.top = `${50 + y * 36}%`;
            label.style.transform = `translate(-50%, -50%) rotate(${-rotation}deg)`;
            if (game.superMode) label.textContent = values[i];
            else showCard(label, values[i]);
            wheel.append(label);
        }
    }

    function clearTimers() {
        narrator.stop();
        clearInterval(previewTimer);
        clearTimeout(spinTimer);
        clearTimeout(hintTimer);
        countdown.hidden = true;
        countdown.removeAttribute("data-running");
    }

    function preview() {
        globalThis.FuNumberProgress?.start();
        phase = "preview";
        const total = game.superMode ? 20 : 10;
        const deadline = Date.now() + total * 1000;
        wheel.hidden = true;
        targetText.textContent = "";
        announce(game.superMode ? "Remember your card in each row." : "Remember the numbers and pictures.",
            game.superMode ? "Everyone, you have twenty seconds to memorise your card’s position in each row." : `${game.teams[game.turn].name}, you have ten seconds to memorise your cards.`);
        setAction("Memorising…", false);
        renderGrid();
        countdown.style.setProperty("--duration", `${total}s`);
        countdown.style.setProperty("--time-left", 1);
        countdown.removeAttribute("data-low");
        countdown.hidden = false;
        countdown.setAttribute("data-running", "");
        byId("timeLeft").textContent = total;
        previewTimer = setInterval(() => {
            const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
            byId("timeLeft").textContent = left;
            countdown.style.setProperty("--time-left", left / total);
            countdown.toggleAttribute("data-low", left <= 3);
            if (left) return;
            clearTimers();
            phase = "spin";
            renderGrid();
            buildWheel(game.superMode ? rules.availableRows(game).map(row => String(row + 1)) : pieces);
            wheel.hidden = false;
            setAction("Spin", true);
            announce(game.superMode ? "Spin for a row." : "Spin to choose a card.",
                game.superMode ? "Time is up. Spin to choose a row." : `Time is up. ${game.teams[game.turn].name}, spin to choose a pair.`);
            action.focus({ preventScroll: true });
        }, 100);
    }

    function readyStandardTurn() {
        phase = "ready";
        pieces = memory.createRound(game.mode);
        found = new Set();
        misses = 0;
        renderGrid();
        wheel.hidden = true;
        targetText.textContent = "";
        announce(`${game.teams[game.turn].name}, ready?`, `${game.teams[game.turn].name}’s turn. Start when your team is ready.`);
        setAction("Start 10-second preview", true);
        action.focus({ preventScroll: true });
    }

    function spin() {
        phase = "spinning";
        help.disabled = true;
        setAction("…", false);
        targetText.textContent = "";
        status.textContent = "Spinning…";
        wheel.classList.add("spinning");
        target = game.superMode ? null : memory.chooseTarget(pieces, found);
        let index = game.superMode ? null : pieces.indexOf(target);
        let bonusMessage = "";
        if (game.superMode) {
            const rows = rules.availableRows(game);
            const row = rules.startRow(game);
            index = rows.indexOf(row);
            bonusMessage = game.teams.filter(team => team.rows.has(row))
                .map(team => `${team.name} banked a bonus guess. `).join("");
            updateScores();
        }
        const desired = ((-memory.getSegmentGeometry(index, wheel.children.length).angle % 360) + 360) % 360;
        rotation += 1440 + (desired - rotation % 360 + 360) % 360;
        wheel.style.transform = `rotate(${rotation}deg)`;
        for (const label of wheel.children) label.style.transform = `translate(-50%, -50%) rotate(${-rotation}deg)`;
        spinTimer = setTimeout(() => {
            phase = "guess";
            setAction(game.superMode ? String(game.row + 1) : cardText(target), false);
            renderGrid();
            if (game.superMode) showRowTurn(bonusMessage);
            else {
                targetText.textContent = `Find ${cardText(target)}`;
                announce(`${game.teams[game.turn].name}, find the card.`, `${game.teams[game.turn].name}, find ${narrator.pair(target)}.`);
            }
            grid.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
        }, motion.matches ? 0 : 650);
    }

    function showRowTurn(previous = "", append = false) {
        const team = game.teams[game.turn];
        const pair = document.createElement("span");
        pair.textContent = cardText(team.card);
        targetText.replaceChildren(`Row ${game.row + 1} · Find `, pair);
        announce(`${team.name}, ${game.tried.size ? "try your bonus guess!" : `pick in row ${game.row + 1}.`}`, `${previous}${team.name}, find ${narrator.pair(team.card)} in row ${game.row + 1}.`, append);
    }

    function pickRowCard(row, column) {
        if (phase !== "guess") return;
        const pick = rules.pickCard(game, row, column);
        if (!pick) return;
        const feedback = `${pick.team.name}: ${pick.correct ? "correct!" : "missed."} `;
        if (pick.retry) {
            renderGrid();
            showRowTurn(feedback + "Use your bonus guess now. ");
            grid.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
            return;
        }
        const continueRow = () => {
            if (game.finished) { showWinner(); return; }
            if (game.remainingTurns) {
                phase = "guess";
                renderGrid();
                showRowTurn(pick.hint === null ? feedback : "", pick.hint !== null);
                grid.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
                return;
            }
            phase = "spin";
            targetText.textContent = "";
            announce("Spin for the next row.", pick.hint === null ? feedback + "Spin for the next row." : "Spin for the next row.", pick.hint !== null);
            setAction("Spin", true);
            renderGrid();
            buildWheel(rules.availableRows(game).map(available => String(available + 1)));
            action.focus({ preventScroll: true });
        };
        if (pick.hint === null) { continueRow(); return; }
        phase = "hint";
        renderGrid();
        const hint = grid.querySelector(`[data-row="${row}"]`).querySelectorAll("button")[pick.hint];
        hint.setAttribute("data-hint", "");
        announce(`Remember row ${row + 1}, column ${pick.hint + 1}.`, `${feedback}Remember row ${row + 1}, column ${pick.hint + 1} for next time.`, false, pick.team);
        hintTimer = setTimeout(continueRow, 1600);
    }

    function guess(index) {
        if (phase !== "guess" || found.has(pieces[index].id)) return;
        const check = memory.checkGuess(pieces, target.id, index, misses);
        misses = check.misses;
        if (check.correct) found.add(check.removedId);
        const outcome = memory.getOutcome(pieces.length - found.size, misses, pieces.length);
        phase = "spin";
        renderGrid();
        targetText.textContent = "";
        if (outcome !== "continue") {
            rules.saveStandardTurn(game, found.size, misses);
            if (game.finished) showWinner();
            else {
                phase = "handoff";
                wheel.hidden = true;
                announce(`Next up: ${game.teams[game.turn].name}.`);
                setAction("Next Team", true);
            }
        } else {
            if (!check.correct) {
                const reminder = grid.children[check.reminderIndex];
                showCard(reminder, target);
                reminder.setAttribute("aria-label", cardText(target));
                reminder.setAttribute("data-hint", "");
                reminder.removeAttribute("data-concealed");
            }
            announce(check.correct ? "Great match! Spin again." : "Missed. Remember the highlighted card, then spin again.");
            setAction("Spin", true);
        }
        action.focus({ preventScroll: true });
    }

    function showWinner() {
        phase = "finished";
        updateScores(null);
        wheel.hidden = true;
        renderGrid();
        setAction("Game complete", false);
        const names = rules.winners(game).map(team => team.name);
        byId("resultTitle").textContent = names.length === 1 ? `${names[0]} wins!` : `Tie: ${names.join(", ")}`;
        renderFinalScores();
        globalThis.FuNumberProgress?.complete();
        result.showModal();
        const spokenResult = names.length === 1 ? `Congratulations, ${names[0]}! You win!` : `It is a tie between ${names.join(" and ")}. Well played!`;
        narrator.speak(spokenResult);
    }

    function reset() {
        clearTimers();
        phase = "setup";
        document.body.classList.remove("playing");
        help.disabled = false;
        if (result.open) result.close();
        byId("memoryGame").hidden = true;
        setup.hidden = false;
        byId("teamCount").focus();
    }

    setup.addEventListener("submit", event => {
        event.preventDefault();
        const names = teamSetup.readNames();
        if (!names) return;
        clearTimers();
        pieces = null;
        document.body.classList.add("playing");
        byId("level").textContent = byId("mode").selectedOptions[0].textContent;
        game = rules.createGame(names, byId("mode").value);
        setup.hidden = true;
        byId("memoryGame").hidden = false;
        window.scrollTo({ top: 0, behavior: "instant" });
        if (game.superMode) {
            phase = "ready";
            wheel.hidden = true;
            targetText.textContent = "";
            announce("Check your assigned card in the team list.", game.teams.map(team => `${team.name}, your card is ${narrator.pair(team.card)}.`).join(" "));
            setAction("Start 20-second preview", true);
            renderGrid();
            action.focus({ preventScroll: true });
        } else readyStandardTurn();
    });

    action.addEventListener("click", () => {
        if (phase === "ready") preview();
        else if (phase === "spin") { renderGrid(); spin(); }
        else if (phase === "handoff") readyStandardTurn();
    });
    byId("hear").addEventListener("click", () => narrator.speak(lastSpoken));
    help.addEventListener("click", () => byId("instructions").showModal());
    byId("reset").addEventListener("click", () => setup.requestSubmit());
    byId("change").addEventListener("click", reset);
    byId("replay").addEventListener("click", reset);
    result.addEventListener("cancel", event => event.preventDefault());
})();
