const rayStarsScriptUrl = document.currentScript.src;

globalThis.RayStarEffects = (() => {
    const duration = 4000;
    const layers = ["foot-left", "foot-right", "arm-left", "arm-right", "body", "head"];
    const colors = ["#ffd166", "#f56a7b", "#43dbc5", "#a584ed"];
    return {
        duration,
        play(dialog, stars) {
            if (stars < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
            const effects = document.createElement("div");
            effects.className = "ray-star-confetti";
            effects.setAttribute("aria-hidden", "true");
            const bursts = stars === 3 ? 7 : 3;
            for (let burst = 0; burst < bursts; burst++) {
                for (let index = 0; index < 12; index++) {
                    const piece = document.createElement("i");
                    piece.style.setProperty("--origin", burst % 2 === 0 ? "25%" : "75%");
                    piece.style.setProperty("--x", `${(Math.random() - .5) * 255}px`);
                    piece.style.setProperty("--color", colors[index % colors.length]);
                    piece.style.setProperty("--delay", `${burst * 3000 / (bursts - 1)}ms`);
                    effects.append(piece);
                }
            }
            dialog.append(effects);
            const ray = dialog.querySelector("img");
            let figure;
            if (stars === 3 && ray) {
                figure = document.createElement("span");
                figure.className = "ray-figure dancing";
                figure.setAttribute("role", "img");
                figure.setAttribute("aria-label", ray.alt);
                for (const layer of layers) {
                    const image = ray.cloneNode();
                    image.className = `ray-dance-${layer}`;
                    image.alt = "";
                    figure.append(image);
                }
                ray.replaceWith(figure);
            }
            const finish = () => {
                clearTimeout(timer);
                dialog.removeEventListener("close", finish);
                effects.remove();
                if (figure) figure.replaceWith(ray);
            };
            const timer = setTimeout(finish, duration);
            dialog.addEventListener("close", finish, { once: true });
        }
    };
})();

globalThis.RayStars = function createRayStars({ progress, goals, unit, nextGame, nextLabel, getMode, bestKey, action = "Complete", nextTarget, isMuted = () => false }) {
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
                <button type="button" class="ray-continue"></button>
                <a class="ray-star-next" hidden></a>
                <button type="button" hidden>Play Again</button>
                <a hidden>Return to Map</a>
            </div>
        </section>`;
    document.body.append(dialog);
    const title = dialog.querySelector("h2");
    const icons = dialog.querySelector("header div");
    const message = dialog.querySelector("p");
    const [continueButton, replayButton] = dialog.querySelectorAll("button");
    const [nextLink, mapLink] = dialog.querySelectorAll("a");
    dialog.querySelector("img").src = new URL("./map-art/penguin.png", rayStarsScriptUrl).href;
    const local = rayStarsScriptUrl.startsWith("file:");
    mapLink.href = new URL(local ? "./index.html#games" : "./#games", rayStarsScriptUrl).href;
    const destination = new URL(nextGame, document.baseURI);
    nextLink.textContent = nextLabel;
    const audio = new Audio();
    const phrases = [
        "Ray’s challenge",
        "Nice work! You earned your first star!",
        "Brilliant work! You earned two stars!",
        "Wow! Three stars!"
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
        timer = setTimeout(() => dialog.close(), Math.max(500, ceremony.effectsEnd - Date.now()));
    }

    function show(earned, resume, replay) {
        const key = earned && bestKey?.();
        if (key) {
            try {
                const best = Number(localStorage.getItem(key)) || 0;
                if (earned > best) localStorage.setItem(key, String(earned));
            } catch { /* The current challenge works without storage. */ }
        }
        const ceremony = { stars: earned, resume, replay, effectsEnd: Date.now() + (earned >= 2 ? RayStarEffects.duration : 0) };
        current = ceremony;
        const final = earned === 3;
        dialog.classList.toggle("ray-final", final);
        message.hidden = final;
        title.textContent = phrases[earned];
        icons.textContent = "★".repeat(earned) + "☆".repeat(3 - earned);
        message.textContent = final ? "" : nextTarget?.(earned) ?? (earned === 0
                ? `${action} ${goals()[0]} ${goals()[0] === 1 ? unit.slice(0, -1) : unit} to earn your first star!`
                : `${action} ${goals()[earned] - goals()[earned - 1]} more ${goals()[earned] - goals()[earned - 1] === 1 ? unit.slice(0, -1) : unit} to earn your next star!`);
        continueButton.textContent = final ? "Continue Playing" : earned ? "Keep Playing" : "Let’s Play";
        mapLink.hidden = !final;
        replayButton.hidden = !final || !resume || !replay || replay === resume;
        if (final) nextLink.href = RayStars.nextGameUrl(destination, getMode());
        nextLink.hidden = !final;
        dialog.showModal();
        RayStarEffects.play(dialog, earned);
        if (isMuted()) {
            if (earned) closeSoon(ceremony);
            return;
        }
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

    continueButton.addEventListener("click", () => {
        // A finished board has no remaining moves. Use its existing same-mode restart.
        if (current?.stars === 3 && !current.resume) current.resume = current.replay;
        dialog.close();
    });
    replayButton.addEventListener("click", () => {
        if (current) current.resume = current.replay;
        dialog.close();
    });
    dialog.addEventListener("cancel", event => {
        if (current?.stars === 3 && !current.resume) event.preventDefault();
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
        silence() {
            audio.onended = audio.onerror = null;
            audio.pause();
            globalThis.PenguinWin?.stop();
        },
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
        intro(resume) {
            if (globalThis.FuNumberDirectPlay) {
                globalThis.FuNumberDirectPlay = false;
                resume?.();
            } else {
                show(0, resume);
            }
        },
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

// Direct play accepts "simple" for both Simple and Easy. Resolve the mode
// when the banner opens, since the player can switch levels without navigating.
globalThis.RayStars.nextGameUrl = function nextGameUrl(destination, mode) {
    const url = new URL(destination, document.baseURI);
    if (url.protocol === "file:" && url.pathname.endsWith("/")) url.pathname += "index.html";
    if (url.protocol !== "file:") url.pathname = url.pathname.replace(/index\.html$/, "");
    url.searchParams.set("mode", mode === "easy" ? "simple" : mode);
    return url.href;
};
