const rayStarsScriptUrl = document.currentScript.src;

globalThis.RayStars = function createRayStars({ progress, goals, unit, nextGame, nextLabel, bestKey, action = "Complete", nextTarget }) {
    const dialog = document.createElement("dialog");
    dialog.className = "ray-star-dialog";
    dialog.setAttribute("aria-labelledby", "ray-star-title");
    dialog.innerHTML = `
        <header><div aria-hidden="true"></div><h2 id="ray-star-title"></h2></header>
        <section>
            <div class="ray-star-message">
                <img width="294" height="320" alt="Ray the penguin">
                <p></p>
            </div>
            <div class="ray-star-actions">
                <a class="ray-star-next" hidden></a>
                <button type="button"></button>
                <button type="button" hidden>Play Again</button>
                <a hidden>Back to Map</a>
            </div>
        </section>`;
    document.body.append(dialog);
    const title = dialog.querySelector("h2");
    const icons = dialog.querySelector("header div");
    const message = dialog.querySelector("p");
    const [continueButton, replayButton] = dialog.querySelectorAll("button");
    const [nextLink, mapLink] = dialog.querySelectorAll("a");
    dialog.querySelector("img").src = new URL("./map-art/penguin.png", rayStarsScriptUrl).href;
    mapLink.href = new URL("./index.html#games", rayStarsScriptUrl).href;
    nextLink.href = nextGame;
    nextLink.textContent = nextLabel;
    const audio = new Audio();
    const phrases = [
        "Ray’s challenge",
        "Nice work! You earned your first star!",
        "Brilliant work! You earned two stars!",
        "Wow! Three stars! You’re a challenge champion!"
    ];
    let count = 0;
    let stars = 0;
    let timer;
    let current;

    function render() {
        const goal = goals()[stars] ?? goals().at(-1);
        progress.querySelector("span").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
        progress.querySelector("strong").textContent = `${Math.min(count, goal)}/${goal}`;
        const target = `${Math.min(count, goal)} of ${goal} ${unit}.`;
        progress.setAttribute("aria-label", `${stars} of 3 stars. ${target}`);
    }

    function closeSoon(ceremony) {
        if (current !== ceremony || !dialog.open || ceremony.stars === 3) return;
        clearTimeout(timer);
        timer = setTimeout(() => dialog.close(), 500);
    }

    function show(earned, resume, replay) {
        const key = earned && bestKey?.();
        if (key) {
            try {
                const best = Number(localStorage.getItem(key)) || 0;
                if (earned > best) localStorage.setItem(key, String(earned));
            } catch { /* The current challenge works without storage. */ }
        }
        const ceremony = { stars: earned, resume, replay };
        current = ceremony;
        title.textContent = phrases[earned];
        icons.textContent = "★".repeat(earned) + "☆".repeat(3 - earned);
        message.textContent = nextTarget?.(earned) ?? (earned === 3
            ? "You completed Ray’s challenge! Ready for the next game?"
            : earned === 0
                ? `${action} ${goals()[0]} ${goals()[0] === 1 ? unit.slice(0, -1) : unit} to earn your first star!`
                : `${action} ${goals()[earned] - goals()[earned - 1]} more ${goals()[earned] - goals()[earned - 1] === 1 ? unit.slice(0, -1) : unit} to earn your next star!`);
        continueButton.textContent = earned ? "Keep Playing" : "Let’s Play";
        nextLink.hidden = replayButton.hidden = mapLink.hidden = earned !== 3;
        dialog.showModal();
        if (earned === 0) {
            globalThis.PenguinWin?.speak(dialog, message.textContent);
            return;
        }

        audio.src = `../ray-audio/star-${earned}.wav`;
        audio.onended = () => closeSoon(ceremony);
        const fallback = () => {
            if (current !== ceremony || !dialog.open || !audio.onerror) return;
            audio.onerror = null;
            globalThis.PenguinWin?.speak(dialog, title.textContent);
        };
        audio.onerror = fallback;
        if (earned < 3) timer = setTimeout(() => dialog.close(), 5500);
        audio.play().catch(fallback);
    }

    continueButton.addEventListener("click", () => dialog.close());
    replayButton.addEventListener("click", () => {
        if (current) current.resume = current.replay;
        dialog.close();
    });
    dialog.addEventListener("close", () => {
        clearTimeout(timer);
        audio.onended = audio.onerror = null;
        audio.pause();
        globalThis.PenguinWin?.stop();
        const ceremony = current;
        current = null;
        ceremony?.resume?.();
    });

    return {
        reset() {
            count = stars = 0;
            render();
        },
        finish(resume, replay) {
            count = goals().at(-1);
            stars = 3;
            render();
            show(stars, resume, replay);
        },
        record(total, rating, resume, replay) {
            count = total;
            const earned = rating > stars;
            stars = rating;
            render();
            if (earned) show(stars, resume, replay);
            else resume?.();
        },
        willAward() { return goals().includes(count + 1); },
        intro(resume) { show(0, resume); },
        advance(resume, replay) {
            count += 1;
            const earned = goals().indexOf(count) + 1;
            if (earned) stars = Math.max(stars, earned);
            render();
            if (earned) show(earned, resume, replay);
            else resume?.();
        }
    };
};
