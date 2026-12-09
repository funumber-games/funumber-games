const blockColors = [
    "#ea4d4d", "#ecbb46", "#f1efa8", "#6df16d", "#4fa9e3",
    "#d9d0f0", "#ed73e6", "#48e8a2", "#ef9224"
];
const modes = {
    simple: { gridSize: 6, startingNumbers: 6, answerLimit: GameRules.getMathSpinAnswerLimit("simple"), rotationLimit: 6 },
    moderate: { gridSize: 9, startingNumbers: 6, answerLimit: GameRules.getMathSpinAnswerLimit("moderate"), rotationLimit: 10 },
    difficult: { gridSize: 9, startingNumbers: 9, answerLimit: GameRules.getMathSpinAnswerLimit("difficult"), rotationLimit: 10 }
};
const symbolNames = { "+": "+", "-": "−", "<": "<", ">": ">", "*": "×", "/": "÷" };

const table = document.getElementById("grid");
const game = document.getElementById("game");
const modePanel = document.getElementById("modePanel");
const startButton = document.getElementById("startButton");
const changeModeButton = document.getElementById("changeModeButton");
const rollers = ["firstRoller", "operationRoller", "secondRoller"].map(id => document.getElementById(id));
const operatorSpinButton = document.getElementById("operatorSpin");
const roundStatus = document.getElementById("roundStatus");
const equationResult = document.getElementById("equationResult");
const solutionButton = document.getElementById("solutionButton");
const equationHint = document.getElementById("equationHint");
const gameOverPopup = document.getElementById("gameOver");
const gameOverTitle = document.getElementById("gameOverTitle");
const gameOverCard = document.getElementById("gameOverCard");
const voiceInstruction = document.getElementById("voiceInstruction");
const replayVoiceButton = document.getElementById("replayVoiceButton");

let currentMode = null;
const stars = RayStars({
    progress: document.getElementById("challengeProgress"),
    goals: () => {
        const blocks = (modes[currentMode].gridSize / 3) ** 2;
        return [1, Math.ceil(blocks / 2), blocks];
    },
    unit: "3 by 3 blocks", action: "Empty",
    bestKey: () => `funumber:challenge:equation:${currentMode}`,
    nextGame: "../spell-the-number/index.html", nextLabel: "Try Spell the Number"
});
let currentOperations = [];
let currentOperator = null;
let currentOperands = null;
let answer = null;
let rawAnswer = null;
let digitReductionSteps = [];
let roundsWithoutClear = 0;
let pairComplete = false;
let rolling = false;
let rollTimeout;
const recentAnswers = [];
let clearingMatches = false;
let clearMatchesTimeout = null;
let currentVoiceInstruction = "";
let answerReminderTimeout = null;
let firstSpin = true;
let solutionReminderSpoken = false;
let matchesSinceLastSpin = 0;
let remainingChoiceGuidanceSpoken = false;
let gameVersion = 0;
const celebrationTimings = GameRules.getCelebrationTimings();

const spokenOperators = { "+":"plus", "-":"minus", "<":"smaller than", ">":"greater than", "*":"times", "/":"divided by" };

function speakInstruction(message, speak = true, onFinish) {
    currentVoiceInstruction = message;
    voiceInstruction.textContent = message;
    if (!speak || !("speechSynthesis" in window)) {
        onFinish?.();
        return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.rate = 0.84;
    utterance.pitch = 1.08;
    if (onFinish) {
        const deadline = setTimeout(finish, 3500 + message.length * 100);
        function finish() {
            clearTimeout(deadline);
            utterance.onend = utterance.onerror = null;
            onFinish();
        }
        utterance.onend = utterance.onerror = finish;
    }
    window.speechSynthesis.speak(utterance);
}

function equationPrompt(operator, first, second) {
    if (operator === "<") return `Choose the smaller number from ${first} and ${second}.`;
    if (operator === ">") return `Choose the greater number from ${first} and ${second}.`;
    return `${first} ${spokenOperators[operator]} ${second}.`;
}

function reductionWorking(first, second, includeFinalResult=true) {
    const fragments=[`${first} ${symbolNames[currentOperator]} ${second} = ${Math.abs(rawAnswer)}`];
    digitReductionSteps.forEach((step,index)=>{
        const isLast=index===digitReductionSteps.length-1;
        fragments.push(`${step.digits.join(" + ")} = ${isLast&&!includeFinalResult?"":step.result}`.trimEnd());
    });
    return fragments.join(" → ");
}

function reductionSpeech() {
    return digitReductionSteps.length ? " If the answer is double digits, add those digits until you get a single digit." : "";
}

function clearAnswerReminder() {
    clearTimeout(answerReminderTimeout);
    answerReminderTimeout = null;
}

function scheduleAnswerReminder(getMessage = () => "Check out the solution.") {
    clearAnswerReminder();
    answerReminderTimeout=setTimeout(()=>{
        if (!pairComplete || rolling || clearingMatches || !gameOverPopup.classList.contains("hidden")) return;
        speakInstruction(getMessage());
    },5000);
}

replayVoiceButton.addEventListener("click", () => {
    if (clearingMatches) return;
    clearAnswerReminder();
    speakInstruction(currentVoiceInstruction);
});

startButton.addEventListener("click", () => {
    const selected = document.querySelector('input[name="mode"]:checked');
    startGame(currentMode || selected?.value || "simple");
});

changeModeButton.addEventListener("click", returnToModeSelection);
document.getElementById("restartButton").addEventListener("click", () => {
    if (currentMode) startGame(currentMode);
});

solutionButton.addEventListener("click", () => {
    if (solutionButton.disabled || clearingMatches) return;
    clearAnswerReminder();
    const reveal = equationResult.classList.contains("hidden");
    equationResult.classList.toggle("hidden", !reveal);
    solutionButton.textContent = reveal ? "Hide Solution" : "Show Solution";
    solutionButton.setAttribute("aria-expanded", String(reveal));
    if (reveal && answer !== null) {
        const working=digitReductionSteps.length?` ${reductionWorking(...currentOperands)}.`:"";
        speakInstruction(`The answer is ${answer}.${working} Find ${answer} in the table.`);
    }
});

function returnToModeSelection() {
    clearTimeout(clearMatchesTimeout);
    clearAnswerReminder();
    currentMode = null;
    resetRoundState();
    document.body.classList.remove("playing");
    table.replaceChildren();
    gameOverPopup.classList.add("hidden");
    game.classList.add("hidden");
    modePanel.classList.remove("hidden");
    changeModeButton.classList.add("hidden");
    startButton.textContent = "Lets Go!!";
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

function resetRoundState() {
    gameVersion++;
    clearTimeout(rollTimeout);
    recentAnswers.length = 0;
    rollers.forEach(roller => {
        roller.textContent = "?";
        roller.classList.remove("rolling");
    });
    document.querySelectorAll(".match-celebration, .block-confetti").forEach(effect => effect.remove());
    matchesSinceLastSpin = 0;
    remainingChoiceGuidanceSpoken = false;
    clearAnswerReminder();
    roundsWithoutClear = 0;
    currentOperations = [];
    currentOperator = null;
    currentOperands = null;
    answer = null;
    rawAnswer = null;
    digitReductionSteps = [];
    pairComplete = false;
    rolling = false;
    clearingMatches = false;
    operatorSpinButton.disabled = false;
}

function startGame(modeKey) {
    clearTimeout(clearMatchesTimeout);
    currentMode = modeKey;
    stars.reset();
    firstSpin = true;
    solutionReminderSpoken = false;
    resetRoundState();
    document.body.classList.add("playing");
    const config = modes[currentMode];
    currentOperations = GameRules.getMathSpinOperations(currentMode);
    roundStatus.textContent = `Rolls used: 0/${config.rotationLimit}`;
    equationResult.textContent = "Roll to reveal an equation";
    equationResult.classList.add("hidden");
    solutionButton.textContent = "Show Solution";
    solutionButton.setAttribute("aria-expanded", "false");
    solutionButton.disabled = true;
    equationHint.textContent = "Roll to choose two numbers and an operation.";
    gameOverPopup.classList.add("hidden");
    spinButtonReset();
    buildTable(config);
    populateRandomNumbers(config);
    modePanel.classList.add("hidden");
    game.classList.remove("hidden");
    startButton.textContent = "Start / Reset";
    changeModeButton.classList.remove("hidden");
    stars.intro(() => speakInstruction("Welcome to Maths Spin! Solve maths puzzles to clear the board. Press Roll to choose two numbers and an operation. Work out the answer. Find that number on the board, then tap an empty square next to it."));
}

function spinButtonReset() {
    operatorSpinButton.textContent = "Roll";
    operatorSpinButton.disabled = false;
}

function buildTable(config) {
    table.replaceChildren();
    for (let row = 0; row < config.gridSize; row++) {
        const tr = table.insertRow();
        for (let col = 0; col < config.gridSize; col++) {
            const cell = tr.insertCell();
            const blockIndex = Math.floor(row / 3) * (config.gridSize / 3) + Math.floor(col / 3);
            cell.style.backgroundColor = blockColors[blockIndex % blockColors.length];
        }
    }
}

function populateRandomNumbers(config) {
    const blockCount = config.gridSize / 3;
    for (let blockRow = 0; blockRow < blockCount; blockRow++) {
        for (let blockCol = 0; blockCol < blockCount; blockCol++) {
            const positions = Array.from({ length: 9 }, (_, index) => index);
            for (let i = positions.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [positions[i], positions[j]] = [positions[j], positions[i]];
            }
            for (const position of positions.slice(0, 4)) {
                const row = blockRow * 3 + Math.floor(position / 3);
                const col = blockCol * 3 + position % 3;
                table.rows[row].cells[col].textContent = Math.floor(Math.random() * config.startingNumbers) + 1;
            }
        }
    }
}

function beginNextRound() {
    if (GameRules.hasReachedSpinLimit(roundsWithoutClear, modes[currentMode].rotationLimit)) {
        endGame("Try again!", "loss");
        return false;
    }
    pairComplete = false;
    currentOperator = null;
    currentOperands = null;
    answer = null;
    rawAnswer = null;
    digitReductionSteps = [];
    equationResult.replaceChildren();
    equationResult.classList.add("hidden");
    solutionButton.textContent = "Show Solution";
    solutionButton.setAttribute("aria-expanded", "false");
    solutionButton.disabled = true;
    equationHint.textContent = "Roll to choose two numbers and an operation.";
    operatorSpinButton.disabled = false;
    return true;
}

function choosePuzzle(operations, answerLimit, history, random = Math.random) {
    const groups = operations.map(operator => {
        const pairs = [];
        for (let first = 1; first <= 9; first++) {
            for (let second = 1; second <= 9; second++) {
                if ((operator === "-" || operator === ">") && first <= second) continue;
                if (operator === "<" && first >= second) continue;
                const solution = GameRules.calculateOperationResult(operator, first, second);
                if (solution >= 1 && solution <= answerLimit && !history.includes(solution)) {
                    pairs.push({ operator, first, second, solution });
                }
            }
        }
        return pairs;
    }).filter(pairs => pairs.length);
    const pairs = groups[Math.floor(random() * groups.length)];
    return pairs[Math.floor(random() * pairs.length)];
}

operatorSpinButton.addEventListener("click", () => {
    if (!currentMode || rolling || clearingMatches || !gameOverPopup.classList.contains("hidden")) return;
    if (!beginNextRound()) return;
    clearAnswerReminder();
    matchesSinceLastSpin = GameRules.updateMatchStreak(matchesSinceLastSpin, "spin").count;
    const puzzle = choosePuzzle(currentOperations, modes[currentMode].answerLimit, recentAnswers);
    rolling = true;
    operatorSpinButton.disabled = true;
    rollers.forEach(roller => roller.classList.add("rolling"));
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    rollTimeout = setTimeout(() => revealPuzzle(puzzle), reducedMotion ? 0 : 650);
});

function revealPuzzle({ operator, first, second, solution }) {
    rolling = false;
    pairComplete = true;
    roundsWithoutClear++;
    currentOperator = operator;
    currentOperands = [first, second];
    rawAnswer = GameRules.calculateRawOperationResult(operator, first, second);
    digitReductionSteps = GameRules.getDigitReductionSteps(rawAnswer);
    answer = solution;
    GameRules.rememberSpinResult(recentAnswers, answer);
    [first, symbolNames[operator], second].forEach((value, index) => {
        rollers[index].textContent = String(value);
        rollers[index].classList.remove("rolling");
    });
    const limit = modes[currentMode].rotationLimit;
    roundStatus.textContent = `Rolls used: ${roundsWithoutClear}/${limit}`;
    operatorSpinButton.disabled = false;
    equationResult.replaceChildren(document.createTextNode(digitReductionSteps.length?`${reductionWorking(first,second,false)} `:`${first} ${symbolNames[currentOperator]} ${second} = `));
    const answerBadge = document.createElement("strong");
    answerBadge.textContent = String(answer);
    equationResult.appendChild(answerBadge);
    solutionButton.disabled = false;

    const board = getBoard();
    const hasPlaceableCell = board.some((row, rowIndex) => row.some((_, colIndex) =>
        GameRules.canPlaceNumber(board, rowIndex, colIndex, answer)
    ));
    equationHint.textContent = hasPlaceableCell
        ? "Click a matching empty cell. The game will fill connected spaces to complete the match."
        : "Work out the answer and look for it on the board.";
    const remainingSpins=Math.max(0,limit-roundsWithoutClear);
    const initialGuidance = firstSpin;
    firstSpin = false;
    if (hasPlaceableCell) {
        speakInstruction(`${equationPrompt(currentOperator, first, second)}${reductionSpeech()}${initialGuidance?" Work out the answer, or check the solution.":""}`);
        if (!initialGuidance && !solutionReminderSpoken) {
            scheduleAnswerReminder(() => {
                solutionReminderSpoken = true;
                return "Check out the solution.";
            });
        }
    } else {
        speakInstruction(`${equationPrompt(currentOperator, first, second)}${reductionSpeech()}`);
        scheduleAnswerReminder(() => {
            equationHint.textContent = "No matching empty cell. Roll again.";
            return missedSpinMessage(board, remainingSpins);
        });
    }
}

function missedSpinMessage(board, remainingSpins) {
    if (remainingSpins === 2) return "2 rolls left. Good luck!";
    const numbers = [...new Set(board.flat().filter(value => value !== null).map(Number))].sort((a, b) => a - b);
    if (!remainingChoiceGuidanceSpoken && numbers.length > 0 && numbers.length <= 3) {
        remainingChoiceGuidanceSpoken = true;
        if (numbers.length === 1) return `The number you need is ${numbers[0]}. Good luck!`;
        return `You need one of these numbers: ${numbers.slice(0, -1).join(", ")} or ${numbers.at(-1)}. Roll again.`;
    }
    return "Roll again";
}

function showMatchCelebration(message) {
    document.querySelector(".match-celebration")?.remove();
    const celebration=document.createElement("div");
    celebration.className="match-celebration";
    celebration.setAttribute("aria-hidden","true");
    celebration.textContent=`✨ ${message} ✨`;
    document.body.appendChild(celebration);
    globalThis.PenguinWin?.celebrate(celebration, true, true);
    window.setTimeout(()=>celebration.remove(),celebrationTimings.niceJobMs);
}

function blockEmptiedBy(matches) {
    if(!matches.length)return null;
    const first=matches[0];
    const startRow=Math.floor(first.parentElement.rowIndex/3)*3;
    const startColumn=Math.floor(first.cellIndex/3)*3;
    const matched=new Set(matches);
    const blockCells=[];
    for(let row=startRow;row<startRow+3;row++){
        for(let column=startColumn;column<startColumn+3;column++)blockCells.push(table.rows[row].cells[column]);
    }
    return blockCells.every(cell=>matched.has(cell)||cell.textContent.trim()==="")
        ? {anchor:table.rows[startRow+1].cells[startColumn+1],color:first.style.backgroundColor}
        : null;
}

function showBlockConfetti(anchor,color) {
    const bounds=anchor.getBoundingClientRect();
    const originX=bounds.left+bounds.width/2;
    const originY=bounds.top+bounds.height/2;
    for(let index=0;index<28;index++){
        const particle=document.createElement("span");
        const angle=(Math.PI*2*index/28)+(Math.random()*.22-.11);
        const distance=55+Math.random()*85;
        particle.className="block-confetti";
        particle.style.setProperty("--origin-x",`${originX}px`);
        particle.style.setProperty("--origin-y",`${originY}px`);
        particle.style.setProperty("--burst-x",`${Math.cos(angle)*distance}px`);
        particle.style.setProperty("--burst-y",`${Math.sin(angle)*distance-24}px`);
        particle.style.setProperty("--confetti-color",GameRules.getBlockConfettiColor(color));
        particle.style.setProperty("--confetti-rotation",`${Math.random()*540-270}deg`);
        document.body.appendChild(particle);
        window.setTimeout(()=>particle.remove(),1000);
    }
}

table.addEventListener("click", event => {
    clearAnswerReminder();
    const cell = event.target.closest("td");
    if (!cell || !currentMode || !GameRules.canPlaceFromCurrentSpin(
        pairComplete, rolling, clearingMatches,
        !gameOverPopup.classList.contains("hidden")
    )) return;
    if (cell.textContent.trim() !== "") return;
    const row = cell.parentElement.rowIndex;
    const column = cell.cellIndex;
    const board = getBoard();
    if (!GameRules.canPlaceNumber(board, row, column, answer)) {
        speakInstruction(`Choose an empty square beside another ${answer}.`);
        return;
    }

    cell.textContent = String(answer);
    board[row][column] = answer;
    const autoFillCells = GameRules.getAutoFillCells(board, row, column, answer);
    if (autoFillCells) {
        autoFillCells.forEach(({ row: fillRow, column: fillColumn }) => {
            board[fillRow][fillColumn] = answer;
            table.rows[fillRow].cells[fillColumn].textContent = String(answer);
        });
    }
    const matches = GameRules.findConnectedGroup(board, row, column, answer)
        .map(({ row: matchRow, column: matchColumn }) => table.rows[matchRow].cells[matchColumn]);

    if (GameRules.shouldClearGroup(matches.length, answer)) {
        clearingMatches = true;
        operatorSpinButton.disabled = true;
        remainingChoiceGuidanceSpoken = false;
        const emptiedBlock = blockEmptiedBy(matches);
        const streak = GameRules.updateMatchStreak(matchesSinceLastSpin, "match");
        matchesSinceLastSpin = streak.count;
        clearMatchesTimeout = setTimeout(() => {
            matches.forEach(match => { match.textContent = ""; });
            roundsWithoutClear = GameRules.getNextSpinStreak(roundsWithoutClear, matches.length);
            const limit = modes[currentMode].rotationLimit;
            roundStatus.textContent = `Rolls used: ${roundsWithoutClear}/${limit}`;
            const announcement = GameRules.getCombinedMatchAnnouncement(streak.announcement, Boolean(emptiedBlock));
            if (announcement) showMatchCelebration(emptiedBlock ? "Nice Job!" : announcement);
            if (emptiedBlock) showBlockConfetti(emptiedBlock.anchor, emptiedBlock.color);

            if (getBoard().every(row => row.every(value => value === null))) {
                const version = gameVersion;
                const bannerFinished = new Promise(resolve => setTimeout(resolve, celebrationTimings.finalDelayMs));
                const speechFinished = new Promise(resolve => speakInstruction(announcement, true, resolve));
                Promise.all([bannerFinished, speechFinished]).then(() => {
                    if (version !== gameVersion) return;
                    clearingMatches = false;
                    endGame("Congratulations!", "win");
                });
                return;
            }
            const resume = () => {
                clearingMatches = false;
                operatorSpinButton.disabled = false;
            };
            if (emptiedBlock && stars.willAward()) {
                const version = gameVersion;
                const speech = new Promise(resolve => speakInstruction(announcement, true, resolve));
                Promise.all([speech, new Promise(resolve => setTimeout(resolve, celebrationTimings.niceJobMs))]).then(() => {
                    if (version === gameVersion) stars.advance(resume);
                });
                return;
            }
            if (announcement) speakInstruction(announcement);
            if (emptiedBlock) stars.advance(resume);
            else resume();
        }, 500);
    }
});

function getBoard() {
    return [...table.rows].map(row => [...row.cells].map(cell => cell.textContent.trim() || null));
}

function endGame(message, outcome) {
    if (outcome === "win") globalThis.FuNumberProgress?.complete();
    clearAnswerReminder();
    gameOverTitle.textContent = message;
    gameOverCard.classList.toggle("win-banner", outcome === "win");
    gameOverCard.classList.toggle("loss-banner", outcome === "loss");
    gameOverPopup.classList.remove("hidden");
    globalThis.PenguinWin?.celebrate(gameOverCard, outcome === "win");
    operatorSpinButton.disabled = true;
    if (outcome !== "win") {
        speakInstruction("Try again. Start a new game when you are ready.");
        return;
    }
    const version = gameVersion;
    const speech = new Promise(resolve => speakInstruction("Congratulations! You completed Maths Spin.", true, resolve));
    Promise.all([speech, new Promise(resolve => setTimeout(resolve, celebrationTimings.finalDelayMs))]).then(() => {
        if (version !== gameVersion) return;
        gameOverPopup.classList.add("hidden");
        stars.finish(() => gameOverPopup.classList.remove("hidden"), () => startGame(currentMode));
    });
}
