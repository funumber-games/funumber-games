(() => {
    const byId = id => document.getElementById(id);
    const setup = byId("setup");
    const count = byId("teamCount");
    const teamSetup = TeamSetup(setup);
    const play = byId("teamGame");
    const status = byId("status");
    const wheel = byId("teamWheel");
    const maths = wheel.classList.contains("roller-row");
    const solutionButton = byId("teamSolution");
    const symbols = { "+": "+", "-": "−", "<": "<", ">": ">", "*": "×", "/": "÷" };
    const rollLabel = maths ? "Roll" : "Spin";
    const gameName = maths ? "Maths Spin Team" : "Number Match";
    let puzzle;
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
            .map(team => `${team.name} is out of ${maths ? "rolls" : "spins"}.`).join(" ");
    }

    function spinGuidance() {
        return game.teams.map(team => {
            if (team.round !== "skipped" || team.out) return "";
            const numbers = maths ? [] : GameRules.getSafeNumbers(team.board, 3);
            if (numbers.length && numbers.length <= 3 && !team.guided) {
                team.guided = true;
                if (numbers.length === 1) return `${team.name}, the number you need is ${numbers[0]}. Good luck!`;
                return `${team.name}, you need one of these numbers: ${numbers.slice(0, -1).join(", ")} or ${numbers.at(-1)}.`;
            }
            return game.limit - team.spins === 2 ? `${team.name}, two ${maths ? "rolls" : "spins"} left. Good luck!` : "";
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
        speakInstruction(winner ? `Congratulations, ${winner}! You completed ${gameName}.`
            : `All teams used up their ${maths ? "rolls" : "spins"}. Start a new game when you are ready.`, true);
    }

    function matchCell(index, row, column, button) {
        if (game.turn !== index || matchTimer !== undefined) return;
        const previouslyOut = game.teams.map(team => team.out);
        const match = TeamNumberMatch.place(game, row, column);
        if (!match) {
            const adjacent = GameRules.canPlaceNumber(game.teams[index].board, row, column, game.number);
            const message = adjacent ? "That would block a match. Try another square!"
                : maths ? "Choose an empty square beside a number that matches the equation’s answer." : `Choose an empty square beside another ${game.number}.`;
            status.textContent = message;
            speakInstruction(message);
            return;
        }
        if (!match.group) {
            const message = game.turn === index
                ? maths ? "Good placement. Keep matching or finish your turn." : `Good placement. You can place another ${game.number}, or finish your turn.`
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

    function buildWheel() {
        if (maths) {
            puzzle = null;
            solutionButton.disabled = true;
            byId("spinNumber").hidden = true;
            for (const roller of wheel.children) {
                roller.textContent = "?";
                roller.classList.remove("rolling");
            }
            return;
        }
        wheel.replaceChildren();
        rotation = 0;
        wheel.style.transform = "";
        wheel.style.removeProperty("--counter-rotation");
        const angle = 360 / game.numbers;
        const stops = [];
        for (let index = 0; index < game.numbers; index++) {
            stops.push(`${colors[index]} ${index * angle}deg ${(index + 1) * angle}deg`);
            const label = document.createElement("span");
            const position = GameRules.getWheelLabelPosition(index, game.numbers, game.numbers === 9 ? 34 : 32);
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
        if (spinTimer !== undefined) return maths ? "Rolling…" : "Spinning…";
        if (winner !== null) return `${teams[winner].name} wins!`;
        if (TeamNumberMatch.isOver(game)) return `Game over. All teams used up their ${maths ? "rolls" : "spins"}.`;
        if (maths) {
            if (turn !== null) return `${teams[turn].name}’s turn. Solve the equation and match its answer on your board.`;
            if (number === null) return "Roll to start.";
            return game.roundHadMoves ? "Matching is complete. Roll again." : "No team could match this answer. Roll again.";
        }
        if (turn !== null) return `${teams[turn].name}’s turn. Match ${number} on their board.`;
        if (number === null) return "Spin the wheel to start.";
        return game.roundHadMoves
            ? `Matching for ${number} is complete. Spin again.`
            : `No team could match ${number}. Spin again.`;
    }

    function render() {
        const { teams, turn, winner, number, limit } = game;
        status.textContent = roundMessage();
        if (!maths) byId("spinNumber").textContent = number === null ? "" : `Number: ${number}`;
        spin.disabled = turn !== null || TeamNumberMatch.isOver(game) || spinTimer !== undefined;
        done.disabled = turn !== viewed || matchTimer !== undefined;
        const roundLabels = { ready: "Ready", waiting: "Waiting", skipped: "No match", done: "Turn done" };
        teams.forEach(({ board, spins, out, round }, index) => {
            const picker = boards.children[index];
            const active = turn === index;
            picker.disabled = matchTimer !== undefined;
            picker.setAttribute("aria-pressed", String(index === viewed));
            picker.classList.toggle("team-taking-turn", active);
            const state = winner === index ? "Winner" : out ? `Out of ${maths ? "rolls" : "spins"}`
                : active ? "Matching now" : roundLabels[round];
            picker.lastElementChild.textContent = `${state} · ${rollLabel}s ${spins}/${limit}`;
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
        if (!maths) [...wheel.children].forEach((label, index) => label.classList.toggle("selected", index + 1 === number));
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
            ? game.turn === null ? roundMessage() : maths ? roundMessage() : `${game.teams[game.turn].name}, find ${game.number} in the table.`
            : "";
        speakInstruction([message, boardMessage, turnMessage].filter(Boolean).join(" "), append);
        if (TeamNumberMatch.isOver(game)) {
            showResult();
        } else if (previousCell && !previousCell.hidden) previousCell.focus({ preventScroll: true });
        else if (previousCell && !done.disabled) done.focus({ preventScroll: true });
        else (spin.disabled ? status : spin).focus({ preventScroll: true });
    }

    setup.addEventListener("submit", event => {
        event.preventDefault();
        const players = teamSetup.readNames();
        if (!players) return;
        game = TeamNumberMatch.createGame(players, byId("mode").value, Math.random, maths);
        viewed = undefined;
        buildWheel();
        buildBoards();
        setup.hidden = true;
        play.hidden = false;
        showTurn(null, maths ? "Press Roll. Solve the equation, then match its answer on your team’s board." : "Press Spin. Listen for the number, then tap an empty square beside the same number in its three by three block.");
    });

    spin.addEventListener("click", () => {
        if (spin.disabled) return;
        globalThis.FuNumberProgress?.start();
        if (maths) {
            puzzle = GameRules.chooseMathSpinPuzzle(GameRules.getMathSpinOperations(byId("mode").value), game.answerLimit, game.recentNumbers);
            solutionButton.disabled = true;
            byId("spinNumber").hidden = true;
            for (const roller of wheel.children) roller.classList.add("rolling");
        } else {
            rotation = GameRules.getNumberMatchSpinRotation(rotation, game.numbers, game.recentNumbers);
            wheel.style.transform = `rotate(${rotation}deg)`;
            wheel.style.setProperty("--counter-rotation", `-${rotation}deg`);
        }
        spinTimer = setTimeout(() => {
            spinTimer = undefined;
            const previouslyOut = game.teams.map(team => team.out);
            if (maths) {
                const values = [puzzle.first, symbols[puzzle.operator], puzzle.second];
                [...wheel.children].forEach((roller, index) => {
                    roller.textContent = values[index];
                    roller.classList.remove("rolling");
                });
                solutionButton.disabled = false;
            }
            TeamNumberMatch.startSpin(game, maths ? puzzle.solution : GameRules.getWheelNumber(rotation, game.numbers));
            const equation = maths ? `${puzzle.first} ${{ "+": "plus", "-": "minus", "*": "times", "/": "divided by", "<": "is less than", ">": "is greater than" }[puzzle.operator]} ${puzzle.second}.` : "";
            const guidance = [equation, exitMessage(previouslyOut), spinGuidance()].filter(Boolean).join(" ");
            showTurn(null, guidance, !TeamNumberMatch.isOver(game));
        }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : maths ? 650 : 700);
        render();
    });

    solutionButton?.addEventListener("click", () => {
        if (!puzzle || spinTimer !== undefined) return;
        const { first, operator, second, solution } = puzzle;
        const raw = GameRules.calculateRawOperationResult(operator, first, second);
        const reduction = GameRules.getDigitReductionSteps(raw).map(step => `${step.digits.join(" + ")} = ${step.result}`);
        const working = operator === "<" || operator === ">"
            ? `${first} ${symbols[operator]} ${second}. The ${operator === "<" ? "smaller" : "greater"} number is ${solution}.`
            : [`${first} ${symbols[operator]} ${second} = ${raw}`, ...reduction].join(". ");
        const display = byId("spinNumber");
        display.textContent = working;
        display.hidden = false;
        speakInstruction(working);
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
})();
