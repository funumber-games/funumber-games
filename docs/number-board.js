function NumberBoard(table){
const blockColors = [
    "#ea4d4d", "#ecbb46", "#f1efa8",
    "#6df16d", "#4fa9e3", "#d9d0f0",
    "#ed73e6", "#48e8a2", "#ef9224"
];
const modes = {
    simple: { name: "Simple", gridSize: 6, wheelNumbers: 6, rotationLimit: 6 },
    moderate: { name: "Moderate", gridSize: 9, wheelNumbers: 6, rotationLimit: 10 },
    difficult: { name: "Difficult", gridSize: 9, wheelNumbers: 9, rotationLimit: 10 }
};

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

return {modes, buildTable, populateRandomNumbers};
}