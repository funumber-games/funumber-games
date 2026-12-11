globalThis.TeamSetup = function createTeamSetup(form) {
    const count = form.querySelector("#teamCount");
    const names = form.querySelector("#teamNames");
    const error = form.querySelector("#setupError");

    function updateNames() {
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

    count.addEventListener("change", updateNames);
    updateNames();
    return {
        readNames() {
            const players = Array.from(names.querySelectorAll("input"), field => field.value.trim());
            if (players.some(name => !name) || new Set(players.map(name => name.toLowerCase())).size !== players.length) {
                error.textContent = "Enter a different name for each team.";
                return null;
            }
            error.textContent = "";
            return players;
        }
    };
};
