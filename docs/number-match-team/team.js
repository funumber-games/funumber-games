(() => {
    const byId = id => document.getElementById(id);
    const setup = byId("setup");
    const count = byId("teamCount");
    const names = byId("teamNames");
    const play = byId("teamGame");
    const status = byId("status");
    const wheel = byId("teamWheel");
    const spin = byId("spin");
    const done = byId("done");
    const boards = byId("boards");
    const tables = byId("teamTables");
    const colors = ["#ea4d4d", "#ecbb46", "#f1efa8", "#6df16d", "#4fa9e3", "#d9d0f0", "#ed73e6", "#48e8a2", "#ef9224"];
    let game;
    let viewed;
    let rotation = 0;
    let spinTimer;
    let matchTimer;
    let lastMessage = "";
    const result = byId("result");
    const timings = GameRules.getCelebrationTimings();

    function speakInstruction(message, append = false) {
        if (!message) return;
        lastMessage = message;
        if (!window.speechSynthesis) return;
        if (!append) window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(message);
        utterance.rate = 0.86;
        utterance.pitch = 1.08;
        window.speechSynthesis.speak(utterance);
    }

    function exitMessage(previouslyOut) {
        return game.teams.filter((team, index) => team.out && !previouslyOut[index])
            .map(team => `${team.name} is out of spins.`).join(" ");
    }

    function spinGuidance() {
        return game.teams.map(team => {
            if (team.round !== "skipped" || team.out) return "";
            const numbers = [...new Set(team.board.flat().filter(Number.isInteger))].sort((a, b) => a - b);
            if (numbers.length <= 3 && !team.guided) {
                team.guided = true;
                if (numbers.length === 1) return `${team.name}, the number you need is ${numbers[0]}. Good luck!`;
                return `${team.name}, you need one of these numbers: ${numbers.slice(0, -1).join(", ")} or ${numbers.at(-1)}.`;
            }
            return game.limit - team.spins === 2 ? `${team.name}, two spins left. Good luck!` : "";
        }).filter(Boolean).join(" ");
    }

    function showResult() {
        const winner = game.winner === null ? null : game.teams[game.winner].name;
        byId("resultTitle").textContent = winner ? `Congratulations, ${winner}!` : "Try again!";
        result.classList.toggle("loss-banner", !winner);
        result.classList.toggle("win-banner", Boolean(winner));
        if (winner) globalThis.FuNumberProgress?.complete();
        result.showModal();
        globalThis.PenguinWin?.celebrate(result, Boolean(winner));
        speakInstruction(winner ? `Congratulations, ${winner}! You completed Number Match.`
            : "All teams used up their spins. Start a new game when you are ready.", true);
    }

    function matchCell(index, row, column, button) {
        if (game.turn !== index || matchTimer !== undefined) return;
        const previouslyOut = game.teams.map(team => team.out);
        const match = TeamNumberMatch.place(game, row, column);
        if (!match) {
            const message = `Choose an empty square beside another ${game.number}.`;
            status.textContent = message;
            speakInstruction(message);
            return;
        }
        if (!match.group) {
            const message = game.turn === index
                ? `Good placement. You can place another ${game.number}, or finish your turn.`
                : "Good placement.";
            showTurn(button, [message, exitMessage(previouslyOut)].filter(Boolean).join(" "), game.turn !== index);
            return;
        }
        if (match.announcement && !match.emptiedBlock) {
            NumberMatchEffects.showMatchCelebration(play);
            speakInstruction(match.announcement);
        }
        matchTimer = setTimeout(() => {
            matchTimer = undefined;
            TeamNumberMatch.clearMatch(game);
            if (match.emptiedBlock) {
                const anchor = tables.children[index].rows[match.anchor.row].cells[match.anchor.column];
                NumberMatchEffects.showMatchCelebration(play);
                NumberMatchEffects.showBlockConfetti(anchor, anchor.style.backgroundColor, play);
                speakInstruction(GameRules.getCombinedMatchAnnouncement(match.announcement, true));
            }
            if (game.winner !== null) {
                matchTimer = setTimeout(() => {
                    matchTimer = undefined;
                    showResult();
                }, timings.finalDelayMs);
                render();
                return;
            }
            showTurn(game.turn === index ? button : null, exitMessage(previouslyOut), game.turn !== index, true);
        }, 500);
        render();
    }

    function updateNameFields() {
        const previous = Array.from(names.querySelectorAll("input"), field => field.value);
        names.replaceChildren();
        for (let index = 0; index < Number(count.value); index++) {
            const name = `Team ${index + 1}`;
            const label = document.createElement("label");
            label.textContent = name;
            const field = document.createElement("input");
            field.value = previous[index] ?? name;
            field.required = true;
            field.maxLength = 24;
            label.append(field);
            names.append(label);
        }
    }

    function buildWheel() {
        wheel.replaceChildren();
        rotation = 0;
        wheel.style.transform = "";
        wheel.style.removeProperty("--counter-rotation");
        const angle = 360 / game.numbers;
        const stops = [];
        for (let index = 0; index < game.numbers; index++) {
            stops.push(`${colors[index]} ${index * angle}deg ${(index + 1) * angle}deg`);
            const label = document.createElement("span");
            const position = GameRules.getWheelLabelPosition(index, game.numbers, 37);
            label.style.left = `${position.left}%`;
            label.style.top = `${position.top}%`;
            label.textContent = index + 1;
            wheel.append(label);
        }
        wheel.style.background = `conic-gradient(${stops.join(", ")})`;
    }

    function buildBoards() {
        boards.replaceChildren();
        tables.replaceChildren();
        game.teams.forEach(({ name, board }, index) => {
            const picker = document.createElement("button");
            picker.type = "button";
            const nameLabel = document.createElement("strong");
            nameLabel.textContent = name;
            picker.append(nameLabel, document.createElement("span"));
            picker.setAttribute("aria-controls", `team-board-${index}`);
            picker.addEventListener("click", () => speakInstruction(displayBoard(index)));
            boards.append(picker);

            const table = document.createElement("table");
            table.className = "team-board";
            table.id = `team-board-${index}`;
            table.setAttribute("aria-label", `Board for ${name}`);
            board.forEach((line, row) => {
                const tr = table.insertRow();
                line.forEach((_, column) => {
                    const cell = tr.insertCell();
                    const block = Math.floor(row / 3) * (line.length / 3) + Math.floor(column / 3);
                    cell.style.backgroundColor = colors[block];
                    const digit = document.createElement("span");
                    const button = document.createElement("button");
                    button.type = "button";
                    button.setAttribute("aria-label", `Empty square, row ${row + 1}, column ${column + 1}`);
                    button.addEventListener("click", () => matchCell(index, row, column, button));
                    cell.append(digit, button);
                });
            });
            tables.append(table);
        });
    }

    function roundMessage() {
        const { teams, turn, winner, number } = game;
        if (spinTimer !== undefined) return "Spinning…";
        if (winner !== null) return `${teams[winner].name} wins!`;
        if (TeamNumberMatch.isOver(game)) return "Game over. All teams used up their spins.";
        if (turn !== null) return `${teams[turn].name}’s turn. Match ${number} on their board.`;
        if (number === null) return "Spin the wheel to start.";
        return game.roundHadMoves
            ? `Matching for ${number} is complete. Spin again.`
            : `No team could match ${number}. Spin again.`;
    }

    function render() {
        const { teams, turn, winner, number, limit } = game;
        status.textContent = roundMessage();
        byId("spinNumber").textContent = number === null ? "" : `Number: ${number}`;
        spin.disabled = turn !== null || TeamNumberMatch.isOver(game) || spinTimer !== undefined;
        done.disabled = turn !== viewed || matchTimer !== undefined;
        const roundLabels = { ready: "Ready", waiting: "Waiting", skipped: "No match", done: "Turn done" };
        teams.forEach(({ board, spins, out, round }, index) => {
            const picker = boards.children[index];
            const active = turn === index;
            picker.disabled = matchTimer !== undefined;
            picker.setAttribute("aria-pressed", String(index === viewed));
            picker.classList.toggle("team-taking-turn", active);
            const state = winner === index ? "Winner" : out ? "Out of spins"
                : active ? "Matching now" : roundLabels[round];
            picker.lastElementChild.textContent = `${state} · Spins ${spins}/${limit}`;
            const table = tables.children[index];
            table.hidden = index !== viewed;
            board.forEach((line, row) => line.forEach((value, column) => {
                const cell = table.rows[row].cells[column];
                cell.firstElementChild.textContent = value ?? "";
                cell.lastElementChild.hidden = value !== null || !active;
                cell.lastElementChild.disabled = matchTimer !== undefined;
            }));
        });
        const boardLabel = `Now showing the board for ${teams[viewed].name}.`;
        if (byId("boardTitle").textContent !== boardLabel) byId("boardTitle").textContent = boardLabel;
        [...wheel.children].forEach((label, index) => label.classList.toggle("selected", index + 1 === number));
    }

    function displayBoard(index) {
        const changed = viewed !== index;
        viewed = index;
        render();
        return changed ? byId("boardTitle").textContent : "";
    }

    function showTurn(previousCell = null, message = "", prompt = false, append = false) {
        const boardMessage = displayBoard(game.winner ?? game.turn ?? viewed ?? 0);
        const turnMessage = prompt
            ? game.turn === null ? roundMessage() : `${game.teams[game.turn].name}, find ${game.number} in the table.`
            : "";
        speakInstruction([message, boardMessage, turnMessage].filter(Boolean).join(" "), append);
        if (TeamNumberMatch.isOver(game)) {
            showResult();
        } else if (previousCell && !previousCell.hidden) previousCell.focus({ preventScroll: true });
        else if (previousCell && !done.disabled) done.focus({ preventScroll: true });
        else (spin.disabled ? status : spin).focus({ preventScroll: true });
    }

    count.addEventListener("change", updateNameFields);
    setup.addEventListener("submit", event => {
        event.preventDefault();
        const players = Array.from(names.querySelectorAll("input"), field => field.value.trim());
        if (players.some(name => !name) || new Set(players.map(name => name.toLowerCase())).size !== players.length) {
            byId("setupError").textContent = "Enter a different name for each team.";
            return;
        }
        byId("setupError").textContent = "";
        game = TeamNumberMatch.createGame(players, byId("mode").value);
        viewed = undefined;
        buildWheel();
        buildBoards();
        setup.hidden = true;
        play.hidden = false;
        showTurn(null, "Press Spin. Listen for the number, then tap an empty square beside the same number in its three by three block.");
    });

    spin.addEventListener("click", () => {
        if (spin.disabled) return;
        const index = Math.floor(Math.random() * game.numbers);
        const target = (360 - (index + 0.5) * 360 / game.numbers) % 360;
        rotation += 720 + (target - rotation % 360 + 360) % 360;
        wheel.style.transform = `rotate(${rotation}deg)`;
        wheel.style.setProperty("--counter-rotation", `-${rotation}deg`);
        spinTimer = setTimeout(() => {
            spinTimer = undefined;
            const previouslyOut = game.teams.map(team => team.out);
            TeamNumberMatch.startSpin(game, GameRules.getWheelNumber(rotation, game.numbers));
            const guidance = [exitMessage(previouslyOut), spinGuidance()].filter(Boolean).join(" ");
            showTurn(null, guidance, !TeamNumberMatch.isOver(game));
        }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 700);
        render();
    });

    done.addEventListener("click", () => {
        if (done.disabled) return;
        const previouslyOut = game.teams.map(team => team.out);
        if (TeamNumberMatch.finishTurn(game)) showTurn(null, exitMessage(previouslyOut), !TeamNumberMatch.isOver(game));
    });

    function resetGame() {
        window.speechSynthesis?.cancel();
        clearTimeout(spinTimer);
        clearTimeout(matchTimer);
        spinTimer = undefined;
        matchTimer = undefined;
        if (result.open) result.close();
        play.querySelectorAll(".match-celebration, .block-confetti").forEach(effect => effect.remove());
        play.hidden = true;
        setup.hidden = false;
        count.focus();
    }

    byId("reset").addEventListener("click", resetGame);
    byId("restart").addEventListener("click", resetGame);
    byId("replay").addEventListener("click", () => speakInstruction(lastMessage));
    updateNameFields();
})();
