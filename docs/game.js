const { showMatchCelebration, showBlockConfetti } = NumberMatchEffects;
const blockColors = [
    "#ea4d4d", "#ecbb46", "#f1efa8",
    "#6df16d", "#4fa9e3", "#d9d0f0",
    "#ed73e6", "#48e8a2", "#ef9224"
];
const wheelColors = [
    "#ed2d2d", "#eab127", "#838007", "#0ec50e", "#36abf6",
    "#7344ea", "#ec61e3", "#56eaa9", "#f1ab57"
];
const modes = {
    simple: { name: "Simple", gridSize: 6, wheelNumbers: 6, rotationLimit: 6 },
    moderate: { name: "Moderate", gridSize: 9, wheelNumbers: 6, rotationLimit: 10 },
    difficult: { name: "Difficult", gridSize: 9, wheelNumbers: 9, rotationLimit: 10 }
};

const table = document.getElementById("grid");
const wheel = document.getElementById("wheel");
const game = document.getElementById("game");
const modePanel = document.getElementById("modePanel");
const startButton = document.getElementById("startButton");
const spinButton = document.getElementById("spinButton");
const spinsUsedDisplay = document.getElementById("spinsUsed");
const gameOverPopup = document.getElementById("gameOver");
const gameOverTitle = document.getElementById("gameOverTitle");
const gameOverCard = document.getElementById("gameOverCard");
const voiceInstruction = document.getElementById("voiceInstruction");
const replayVoiceButton = document.getElementById("replayVoiceButton");

const restartButton = document.getElementById("restartButton");
const stars = RayStars({
    progress: document.getElementById("matchStars"),
    goals: () => {
        const blockCount = (modes[currentMode].gridSize / 3) ** 2;
        return [1, Math.ceil(blockCount / 2), blockCount];
    },
    unit: "3 by 3 blocks",
    action: "Empty",
    nextGame: "../vegetable-stall/index.html",
    nextLabel: "Try Vegetable Stall",
    getMode: () => currentMode,
    bestKey: () => `funumber:challenge:program:${currentMode}`
});

let gameRun = 0;
let currentMode = null;
let rotation = 0;
const recentNumbers = [];
let rotationsWithoutClick = 0;
let clearMatchesTimeout = null;
let isClearingMatches = false;
let isSpinning = false;
let hasSpun = false;
let currentVoiceInstruction = "";
let remainingChoiceGuidanceSpoken = false;
let matchesSinceLastSpin = 0;
const celebrationTimings = GameRules.getCelebrationTimings();

function speakInstruction(message, speak = true) {
    currentVoiceInstruction = message;
    voiceInstruction.textContent = message;
    if (!speak || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.rate = 0.86;
    utterance.pitch = 1.08;
    window.speechSynthesis.speak(utterance);
    return utterance;
}

replayVoiceButton.addEventListener("click", () => {
    if (!isClearingMatches && !restartButton.disabled) speakInstruction(currentVoiceInstruction);
});

startButton.addEventListener("click", () => {
    const selected = document.querySelector('input[name="mode"]:checked');
    const modeToStart = currentMode || selected?.value || "simple";
    startGame(modeToStart);
});

restartButton.addEventListener("click", () => {
    if (currentMode) startGame(currentMode);
});

const changeModeButton = document.getElementById("changeModeButton");
changeModeButton.addEventListener("click", returnToModeSelection);

function returnToModeSelection() {
    gameRun += 1;
    hasSpun = false;
    clearTimeout(clearMatchesTimeout);
    isClearingMatches = false;
    isSpinning = false;
    remainingChoiceGuidanceSpoken = false;
    matchesSinceLastSpin = GameRules.updateMatchStreak(matchesSinceLastSpin,"spin").count;
    currentMode = null;
    document.body.classList.remove("playing");
    rotation = 0;
    recentNumbers.length = 0;
    rotationsWithoutClick = 0;
    table.replaceChildren();
    wheel.replaceChildren();
    gameOverPopup.classList.add("hidden");
    game.classList.add("hidden");
    modePanel.classList.remove("hidden");
    changeModeButton.classList.add("hidden");
    startButton.textContent = "Lets Go!!";
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

function startGame(modeKey) {
    hasSpun = false;
    currentMode = modeKey;
    const run = ++gameRun;
    stars.reset();
    document.body.classList.add("playing");
    const config = modes[currentMode];
    rotation = 0;
    recentNumbers.length = 0;
    rotationsWithoutClick = 0;
    isClearingMatches = false;
    isSpinning = false;
    remainingChoiceGuidanceSpoken = false;
    matchesSinceLastSpin = GameRules.updateMatchStreak(matchesSinceLastSpin,"spin").count;
    clearTimeout(clearMatchesTimeout);

    restartButton.disabled = false;
    spinButton.textContent = "Spin";
    spinsUsedDisplay.textContent = `Spins used: 0/${config.rotationLimit}`;
    spinButton.disabled = false;
    gameOverPopup.classList.add("hidden");

    buildTable(config);
    populateRandomNumbers(config);
    modePanel.classList.add("hidden");
    game.classList.remove("hidden");
    buildWheel(config);

    startButton.textContent = "Start / Reset";
    changeModeButton.classList.remove("hidden");
    const instruction = "Press Spin. Listen for the number, then tap an empty square beside the same number in its three by three block.";
    stars.intro(() => {
        if (run === gameRun) speakInstruction(instruction);
    });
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
    GameRules.createNumberMatchBoard(config.gridSize, config.wheelNumbers).forEach((row, rowIndex) => {
        row.forEach((number, column) => {
            table.rows[rowIndex].cells[column].textContent = number ?? "";
        });
    });
}

function buildWheel(config) {
    wheel.replaceChildren();
    wheel.style.transition = "none";
    wheel.style.transform = "rotate(0deg)";

    const sectionAngle = 360 / config.wheelNumbers;
    const stops = wheelColors.slice(0, config.wheelNumbers).map((color, index) =>
        `${color} ${index * sectionAngle}deg ${(index + 1) * sectionAngle}deg`
    );
    wheel.style.background = `conic-gradient(${stops.join(", ")})`;

    for (let number = 1; number <= config.wheelNumbers; number++) {
        const label = document.createElement("span");
        label.className = "wheel-number";
        label.textContent = number;

        // Percentages keep every label centred on the same circle when the
        // wheel shrinks for a phone screen. Pixel coordinates could be read
        // while the responsive layout was still changing, pulling labels
        // towards the hub on mobile devices.
        const position = GameRules.getWheelLabelPosition(number - 1, config.wheelNumbers);
        label.style.left = `${position.left}%`;
        label.style.top = `${position.top}%`;
        wheel.appendChild(label);
    }

    requestAnimationFrame(() => {
        wheel.style.transition = "transform 700ms ease";
    });
}

function updateWheelSelection() {
    const config = modes[currentMode];
    if (!config) return;
    const selectedNumber = GameRules.getWheelNumber(rotation, config.wheelNumbers);

    wheel.querySelectorAll(".wheel-number").forEach(label => {
        label.classList.toggle("selected", Number(label.textContent) === selectedNumber);
    });
}

spinButton.addEventListener("click", () => {
    if (!currentMode || isSpinning || isClearingMatches || !gameOverPopup.classList.contains("hidden")) return;
    globalThis.FuNumberProgress?.start();
    const config = modes[currentMode];
    if (GameRules.hasReachedSpinLimit(rotationsWithoutClick, config.rotationLimit)) {
        endGame("Try again!", "loss");
        return;
    }

    isSpinning = true;
    matchesSinceLastSpin = GameRules.updateMatchStreak(matchesSinceLastSpin,"spin").count;
    rotation = GameRules.getNumberMatchSpinRotation(rotation, config.wheelNumbers, recentNumbers);
    rotationsWithoutClick++;
    spinsUsedDisplay.textContent = `Spins used: ${rotationsWithoutClick}/${config.rotationLimit}`;
    wheel.style.transform = `rotate(${rotation}deg)`;
});

wheel.addEventListener("transitionend", event => {
    if (event.target !== wheel || event.propertyName !== "transform" || !isSpinning) return;
    isSpinning = false;
    hasSpun = true;

    const finalAngle = ((rotation % 360) + 360) % 360;
    wheel.querySelectorAll(".wheel-number").forEach(label => {
        label.style.setProperty("--counter-rotation", `${-finalAngle}deg`);
    });
    updateWheelSelection();
    const selectedNumber = GameRules.getWheelNumber(rotation, modes[currentMode].wheelNumbers);
    GameRules.rememberSpinResult(recentNumbers, selectedNumber);
    const board = [...table.rows].map(row => [...row.cells].map(td => td.textContent.trim() || null));
    const numberStillAvailable = GameRules.hasSafeMove(board, selectedNumber);
    const remainingNumbers = numberStillAvailable ? [] : GameRules.getSafeNumbers(board, 3);
    const remainingSpins=Math.max(0,modes[currentMode].rotationLimit-rotationsWithoutClick);
    if(numberStillAvailable){
        speakInstruction(`Find ${selectedNumber} in the table.`);
    }else if(remainingNumbers.length && remainingNumbers.length<=3&&!remainingChoiceGuidanceSpoken){
        remainingChoiceGuidanceSpoken=true;
        if(remainingNumbers.length===1){
            speakInstruction(`The number you need is ${remainingNumbers[0]}. Good luck!`);
        }else{
            const choices=`${remainingNumbers.slice(0,-1).join(", ")} or ${remainingNumbers.at(-1)}`;
            speakInstruction(`You need one of these numbers: ${choices}. Spin again.`);
        }
    }else if(remainingSpins===2){
        speakInstruction("2 spins left. Good luck!");
    }else{
        speakInstruction("Spin Again");
    }
});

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

table.addEventListener("click", event => {
    const cell = event.target.closest("td");
    if (!cell || !currentMode || !hasSpun || isClearingMatches || isSpinning || !gameOverPopup.classList.contains("hidden")) return;
    if (cell.textContent.trim() !== "") return;

    const config = modes[currentMode];
    const number = GameRules.getWheelNumber(rotation, config.wheelNumbers);
    const startRow = cell.parentElement.rowIndex;
    const startCol = cell.cellIndex;
    const board = [...table.rows].map(row => [...row.cells].map(td => td.textContent.trim() || null));
    if (!GameRules.canPlaceNumber(board, startRow, startCol, number)) {
        speakInstruction(`Choose an empty square beside another ${number}.`);
        return;
    }
    if (!GameRules.canSafelyPlaceNumber(board, startRow, startCol, number)) {
        speakInstruction(GameRules.hasSafeMove(board, number)
            ? "That would block a match. Try another square!"
            : "That would block a match. Spin again.");
        return;
    }
    cell.textContent = number;
    board[startRow][startCol] = number;
    const autoFillCells = GameRules.getAutoFillCells(board, startRow, startCol, number);
    if (autoFillCells) {
        autoFillCells.forEach(({ row, column }) => {
            board[row][column] = number;
            table.rows[row].cells[column].textContent = number;
        });
    }
    const matches = GameRules.findConnectedGroup(board, startRow, startCol, number)
        .map(({ row, column }) => table.rows[row].cells[column]);

    if (GameRules.shouldClearGroup(matches.length, number)) {
        isClearingMatches = true;
        remainingChoiceGuidanceSpoken = false;
        const emptiedBlock=blockEmptiedBy(matches);
        const streakUpdate=GameRules.updateMatchStreak(matchesSinceLastSpin,"match");
        matchesSinceLastSpin=streakUpdate.count;
        const streakMessage=streakUpdate.announcement;
        const award = emptiedBlock && stars.willAward();
        if(streakMessage&&!emptiedBlock){
            showMatchCelebration();
            speakInstruction(streakMessage);
        }
        clearMatchesTimeout = setTimeout(() => {
            let narration;
            matches.forEach(matchedCell => { matchedCell.textContent = ""; });
            if (emptiedBlock) {
                showMatchCelebration();
                showBlockConfetti(emptiedBlock.anchor,emptiedBlock.color);
                narration = speakInstruction(GameRules.getCombinedMatchAnnouncement(streakMessage,true));
            }
            rotationsWithoutClick = GameRules.getNextSpinStreak(rotationsWithoutClick, matches.length);
            spinsUsedDisplay.textContent = `Spins used: 0/${config.rotationLimit}`;
            const gameComplete=[...table.querySelectorAll("td")].every(cell=>cell.textContent.trim()==="");
            const resume = () => { isClearingMatches = false; };
            if(gameComplete&&emptiedBlock){
                spinButton.disabled = true;
                afterCelebration(narration, celebrationTimings.finalDelayMs, () => {
                    resume();
                    endGame("Congratulations!", "win");
                });
                return;
            }
            if (award) afterCelebration(narration, celebrationTimings.niceJobMs, () => stars.advance(resume));
            else if (emptiedBlock) stars.advance(resume);
            else resume();
        }, 500);
    } else {
        checkForLastNumber();
        if (gameOverPopup.classList.contains("hidden")) speakInstruction(`Good placement. You can place another ${number}, or spin again.`);
    }
});

function checkForLastNumber() {
    const remainingCells = [...table.querySelectorAll("td")]
        .filter(cell => cell.textContent.trim() !== "");
    if (remainingCells.length === 0) {
        endGame("Congratulations!", "win");
    }
}

function afterCelebration(utterance, minimum, next) {
    const run = gameRun;
    const narrationFinished = new Promise(resolve => {
        if (!utterance) { resolve(); return; }
        const timeout = setTimeout(resolve, 5500);
        const done = () => { clearTimeout(timeout); resolve(); };
        utterance.addEventListener("end", done, { once: true });
        utterance.addEventListener("error", done, { once: true });
    });
    Promise.all([narrationFinished, new Promise(resolve => setTimeout(resolve, minimum))]).then(() => {
        if (run === gameRun) next();
    });
}

function endGame(message, outcome) {
    if (outcome === "win") globalThis.FuNumberProgress?.complete();
    gameOverTitle.textContent = message;
    gameOverCard.classList.toggle("win-banner", outcome === "win");
    gameOverCard.classList.toggle("loss-banner", outcome === "loss");
    if (outcome !== "win") {
        gameOverPopup.classList.remove("hidden");
        globalThis.PenguinWin?.celebrate(gameOverCard, false);
    }
    spinButton.disabled = true;
    const won = outcome === "win";
    restartButton.disabled = won;
    const narration = speakInstruction(won ? "Congratulations! You completed Number Match." : "Try again. Start a new game when you are ready.");
    if (won) afterCelebration(narration, celebrationTimings.finalDelayMs, () => {
        stars.finish(undefined, () => startGame(currentMode));
    });
}
