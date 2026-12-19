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
    const boardPanel = byId("boardPanel");
    const wheel = byId("wheel");
    const countdown = byId("countdownBar");
    const result = byId("result");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let game, pieces, target, phase, misses, rotation, previewTimer, spinTimer, hintTimer;
    let found = new Set();

    function cardText(card) { return `${card.number}${card.emoji}`; }

    function renderScores(list) {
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

    function announce(message, spoken = message, append = false) {
        status.textContent = message;
        narrator.speak(spoken, append);
    }

    function tile(card, row, column, shown, available) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "memory-tile";
        button.textContent = shown ? cardText(card) : "?";
        button.toggleAttribute("data-concealed", !shown);
        button.toggleAttribute("data-recalled", !game.superMode && found.has(card.id));
        button.setAttribute("aria-label", `${game.superMode ? `Row ${row + 1}, column ${column + 1}` : `Card ${column + 1}`}${shown ? `: ${cardText(card)}` : ""}`);
        button.disabled = !available;
        button.addEventListener("click", () => game.superMode ? pickRowCard(row, column) : guess(column));
        return button;
    }

    function renderGrid() {
        boardPanel.hidden = false;
        grid.replaceChildren();
        if (game.superMode) {
            grid.className = "memory-row-grid";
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
            grid.append(...pieces.map((card, index) => tile(card, 0, index,
                phase === "preview" || found.has(card.id), phase === "guess" && !found.has(card.id))));
        }
    }

    function buildWheel(values) {
        rotation = 0;
        wheel.style.transform = "none";
        wheel.replaceChildren();
        const slice = 360 / values.length;
        wheel.style.background = `conic-gradient(${values.map((_, i) =>
            `${memory.PALETTE[i]} ${i * slice}deg ${(i + 1) * slice}deg`).join(",")})`;
        for (let i = 0; i < values.length; i++) {
            const { x, y } = memory.getSegmentGeometry(i, values.length);
            const label = document.createElement("span");
            label.style.left = `${50 + x * 36}%`;
            label.style.top = `${50 + y * 36}%`;
            label.textContent = values[i];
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
        byId("wheelFrame").hidden = true;
        targetText.textContent = "";
        announce(game.superMode ? "Everyone, you have twenty seconds to memorise your card’s position in each row." : `${game.teams[game.turn].name}, you have ten seconds to memorise your cards.`);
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
            buildWheel(game.superMode ? rules.availableRows(game).map(row => String(row + 1)) : pieces.map(cardText));
            byId("wheelFrame").hidden = false;
            setAction("Spin", true);
            announce(game.superMode ? "Time is up. Spin to choose a row." : `Time is up. ${game.teams[game.turn].name}, spin to choose a pair.`);
            action.focus({ preventScroll: true });
        }, 100);
    }

    function readyStandardTurn() {
        phase = "ready";
        pieces = memory.createRound(game.mode);
        found = new Set();
        misses = 0;
        grid.replaceChildren();
        boardPanel.hidden = true;
        byId("wheelFrame").hidden = true;
        targetText.textContent = "";
        announce(`${game.teams[game.turn].name}’s turn. Start when your team is ready.`);
        setAction("Start 10-second preview", true);
        action.focus({ preventScroll: true });
    }

    function spin() {
        phase = "spinning";
        setAction("Spinning…", false);
        target = game.superMode ? null : memory.chooseTarget(pieces, found);
        let index = pieces?.indexOf(target);
        let bonusMessage = "";
        if (game.superMode) {
            const rows = rules.availableRows(game);
            const row = rules.startRow(game);
            index = rows.indexOf(row);
            bonusMessage = game.teams.filter(team => team.rows.has(row))
                .map(team => `${team.name} banked a bonus guess. `).join("");
            renderScores(byId("scores"));
        }
        const desired = ((-memory.getSegmentGeometry(index, wheel.children.length).angle % 360) + 360) % 360;
        rotation += 1440 + (desired - rotation % 360 + 360) % 360;
        wheel.style.transform = `rotate(${rotation}deg)`;
        for (const label of wheel.children) label.style.transform = `translate(-50%, -50%) rotate(${-rotation}deg)`;
        spinTimer = setTimeout(() => {
            phase = "guess";
            renderGrid();
            if (game.superMode) showRowTurn(bonusMessage);
            else {
                targetText.textContent = `Find ${cardText(target)}`;
                announce(`${game.teams[game.turn].name}, choose the card that showed this pair.`, `${game.teams[game.turn].name}, find ${narrator.pair(target)}.`);
            }
            grid.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
        }, motion.matches ? 0 : 650);
    }

    function showRowTurn(previous = "", append = false) {
        const team = game.teams[game.turn];
        targetText.textContent = `Row ${game.row + 1} · Find ${cardText(team.card)}`;
        announce(`${previous}${team.name}, choose a card in row ${game.row + 1}.`, `${previous}${team.name}, find ${narrator.pair(team.card)} in row ${game.row + 1}.`, append);
    }

    function pickRowCard(row, column) {
        if (phase !== "guess") return;
        const pick = rules.pickCard(game, row, column);
        if (!pick) return;
        const feedback = `${pick.team.name}: ${pick.correct ? "correct!" : "missed."} `;
        renderScores(byId("scores"));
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
            announce(feedback + "Spin for the next row.", pick.hint === null ? feedback + "Spin for the next row." : "Spin for the next row.", pick.hint !== null);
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
        announce(`${feedback}Remember row ${row + 1}, column ${pick.hint + 1} for next time.`);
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
        targetText.textContent = `${found.size}/${pieces.length} matches · ${misses}/${pieces.length} misses`;
        if (outcome !== "continue") {
            rules.saveStandardTurn(game, found.size, misses);
            renderScores(byId("scores"));
            if (game.finished) showWinner();
            else {
                phase = "handoff";
                announce(`Turn complete. ${game.teams[game.turn].name} is next.`);
                setAction("Next Team", true);
            }
        } else {
            if (!check.correct) {
                const reminder = grid.children[check.reminderIndex];
                reminder.textContent = cardText(target);
                reminder.removeAttribute("data-concealed");
            }
            announce(check.correct ? "Great match! Spin again." : "Missed. Remember the highlighted card, then spin again.");
            setAction("Spin", true);
        }
        action.focus({ preventScroll: true });
    }

    function showWinner() {
        phase = "finished";
        renderGrid();
        setAction("Game complete", false);
        const names = rules.winners(game).map(team => team.name);
        byId("resultTitle").textContent = names.length === 1 ? `${names[0]} wins!` : `Tie: ${names.join(", ")}`;
        renderScores(byId("finalScores"));
        globalThis.FuNumberProgress?.complete();
        result.showModal();
        const spokenResult = names.length === 1 ? `Congratulations, ${names[0]}! You win!` : `It is a tie between ${names.join(" and ")}. Well played!`;
        narrator.speak(spokenResult);
    }

    function reset() {
        clearTimers();
        phase = "setup";
        if (result.open) result.close();
        byId("memoryGame").hidden = true;
        setup.hidden = false;
        byId("teamCount").focus();
    }

    setup.addEventListener("submit", event => {
        event.preventDefault();
        const names = teamSetup.readNames();
        if (!names) return;
        game = rules.createGame(names, byId("mode").value);
        setup.hidden = true;
        byId("memoryGame").hidden = false;
        renderScores(byId("scores"));
        byId("gameHelp").textContent = game.superMode
            ? "Memorise your assigned number and image in all nine rows. After each spin, teams that still need the row get a guess. Teams that already found their card bank a bonus guess. A bonus is used after a miss before a hint appears. Match your card in all nine rows to win."
            : "Each team gets 10 seconds to memorise a fresh board. Then spin and find the pairs. Most matches wins, with fewer misses breaking a tie.";
        if (game.superMode) {
            phase = "ready";
            byId("wheelFrame").hidden = true;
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
    byId("reset").addEventListener("click", reset);
    byId("replay").addEventListener("click", reset);
    result.addEventListener("cancel", event => event.preventDefault());
})();
