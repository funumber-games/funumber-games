(() => {
    const map = document.querySelector(".adventure-map");
    const stops = Array.from(map.querySelectorAll(".game-list-card"));
    const penguin = map.querySelector(".map-penguin");
    const art = [...penguin.querySelectorAll("img")];
    const resume = document.querySelector("#map-continue");
    const progress = document.querySelector("#map-progress");
    const welcome = document.querySelector("#map-welcome-text");
    const hearRay = document.querySelector("#map-hear-ray");
    const rayAudio = new Audio();
    const homeUrl = new URL(location.href);
    const linkedGame = homeUrl.searchParams.get("fromGame");
    const referrer = document.referrer ? new URL(document.referrer) : null;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const gameUrls = stops.map(stop => new URL(stop.href));
    const ids = gameUrls.map(url => url.pathname.split("/").at(-2));
    const fromGame = referrer && gameUrls.some(url => url.origin === referrer.origin
        && (url.pathname === referrer.pathname || url.pathname.replace(/index\.html$/, "") === referrer.pathname));
    let playbackAttempt = 0;
    let welcomePending = false;
    const store = globalThis.FuNumberProgress;
    const walkingSpeed = 200;
    let mainRoad;
    let branches = [];
    let position = { branch: null, fraction: 0 };
    let selected = null;
    let frame;
    let arrivalTimer;
    let artworkFailed = false;

    const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
    const between = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

    function refreshProgress() {
        const last = ids.indexOf(store.last());
        const stars = ids.map(id => store.hasStar(id));
        const suggested = last < 0 ? 0 : stars[last]
            ? stars.findIndex((star, index) => !star && index > last)
            : last;
        const target = suggested < 0 ? stars.indexOf(false) : suggested;
        resume.href = stops[target < 0 ? last : target].href;
        const complete = stars.filter(Boolean).length;
        progress.textContent = `${complete} of ${stops.length} games starred`;
        stops.forEach((stop, index) => { stop.querySelector(".map-star").hidden = !stars[index]; });
    }

    function greet(returning = false) {
        const hasProgress = ids.some(id => store.hasStar(id));
        welcome.textContent = returning
            ? "Thanks for playing! Pick your next stop on the map to keep going."
            : `Welcome to FuNumber Games! I’m Ray, your penguin guide. Pick a stop on the map to ${hasProgress ? "continue" : "begin"} your journey!`;
        const recording = returning ? "return" : hasProgress ? "continue" : "begin";
        rayAudio.src = `ray-audio/${recording}.m4a`;
    }

    function speakWelcome(automatic = false) {
        const attempt = ++playbackAttempt;
        welcomePending = automatic;
        rayAudio.currentTime = 0;
        rayAudio.play().then(() => {
            if (attempt === playbackAttempt) welcomePending = false;
        }).catch(error => {
            if (attempt === playbackAttempt) welcomePending = automatic && error.name === "NotAllowedError";
        });
    }

    function retryWelcome(event) {
        if (!welcomePending || !event.isTrusted || hearRay.contains(event.target)) return;
        if (event.type === "keydown" && (event.repeat || event.key === "Escape")) return;
        speakWelcome();
    }

    function makeRoad(points) {
        const distances = [0];
        for (let i = 1; i < points.length; i++) distances.push(distances.at(-1) + distance(points[i - 1], points[i]));
        return { points, distances, length: distances.at(-1) };
    }

    function roadPoint(road, fraction) {
        const distanceAlongRoad = fraction * road.length;
        const end = Math.max(1, road.distances.findIndex(mark => mark >= distanceAlongRoad));
        const start = road.distances[end - 1];
        const span = road.distances[end] - start;
        return between(road.points[end - 1], road.points[end], span ? (distanceAlongRoad - start) / span : 0);
    }

    function drawRoad() {
        const bounds = map.getBoundingClientRect();
        const center = element => {
            const rect = element.getBoundingClientRect();
            return { x: rect.left + rect.width / 2 - bounds.left - map.clientLeft,
                y: rect.top + rect.height / 2 - bounds.top - map.clientTop };
        };
        const middle = map.clientWidth / 2;
        const start = { x: middle, y: center(map.querySelector(".map-start strong")).y + 21 };
        const endpoints = stops.map(stop => center(stop.querySelector(".map-entrance")));
        const columns = matchMedia("(max-width: 620px)").matches ? 2 : 4;
        const junctions = endpoints.map((point, index) => {
            const lane = index % columns;
            const offset = columns === 2 ? (lane === 0 ? -8 : 8) : [-11, 8, -8, 11][lane];
            return { x: middle, y: point.y + offset };
        });
        const lastY = Math.max(...junctions.map(point => point.y));
        mainRoad = makeRoad([start, { x: middle, y: lastY }]);
        branches = endpoints.map((entrance, index) => {
            const junction = junctions[index];
            const points = [junction];
            const control = { x: between(junction, entrance, .5).x, y: junction.y };
            for (let step = 1; step <= 8; step++) {
                const t = step / 8;
                points.push(between(between(junction, control, t), between(control, entrance, t), t));
            }
            return { ...makeRoad(points), junction: (junction.y - start.y) / mainRoad.length };
        });
        const paths = [mainRoad, ...branches].map(road =>
            "M" + road.points.map(({ x, y }) => `${x},${y}`).join(" L"));
        map.querySelectorAll(".map-road path").forEach(path => path.setAttribute("d", paths.join(" ")));
        paint();
    }

    function paint(previous = null) {
        const road = position.branch === null ? mainRoad : branches[position.branch];
        const point = roadPoint(road, position.fraction);
        penguin.style.left = `${point.x}px`;
        penguin.style.top = `${point.y}px`;
        if (previous && Math.abs(point.x - previous.x) > .2) {
            penguin.style.setProperty("--facing", Math.sign(point.x - previous.x));
        }
        return point;
    }

    function nextLeg(target) {
        if (position.branch === target) return { road: branches[target], end: 1 };
        if (position.branch !== null) return { road: branches[position.branch], end: 0 };
        return { road: mainRoad, end: branches[target].junction };
    }

    function advance(target, budget) {
        while (budget > 0) {
            const { road, end } = nextLeg(target);
            const remaining = (end - position.fraction) * road.length;
            if (Math.abs(remaining) > budget) {
                position.fraction += Math.sign(remaining) * budget / road.length;
                return false;
            }
            budget -= Math.abs(remaining);
            if (position.branch === target) return true;
            position = position.branch === null
                ? { branch: target, fraction: 0 }
                : { branch: null, fraction: road.junction };
        }
        return false;
    }

    function stopJourney() {
        cancelAnimationFrame(frame);
        clearTimeout(arrivalTimer);
        selected?.removeAttribute("data-selected");
        selected?.removeAttribute("data-arrived");
        selected = null;
        penguin.removeAttribute("data-pose");
    }

    function openGame(stop) {
        if (selected !== stop) return;
        store.visit(ids[stops.indexOf(stop)]);
        stopJourney();
        location.assign(stop.href);
    }

    function arrive(stop, target, reduced) {
        if (selected !== stop) return;
        position = { branch: target, fraction: 1 };
        if (reduced) stop.scrollIntoView({ block: "nearest", behavior: "instant" });
        paint();
        stop.setAttribute("data-arrived", "");
        if (!reduced) penguin.dataset.pose = "wave";
        arrivalTimer = setTimeout(() => openGame(stop), reduced ? 170 : 540);
    }

    function walk(stop) {
        if (artworkFailed || art.some(part => !part.complete || !part.naturalWidth)) return false;
        if (selected === stop) {
            openGame(stop);
            return true;
        }
        stopJourney();
        selected = stop;
        stop.setAttribute("data-selected", "");
        const target = stops.indexOf(stop);
        if (reducedMotion.matches) {
            arrive(stop, target, true);
            return true;
        }
        penguin.dataset.pose = "walk";
        let previousTime;
        function step(now) {
            if (selected !== stop) return;
            previousTime ??= now;
            const previousPoint = paint();
            const arrived = advance(target, Math.min(now - previousTime, 50) * walkingSpeed / 1000);
            previousTime = now;
            paint(previousPoint);
            if (arrived) arrive(stop, target, false);
            else frame = requestAnimationFrame(step);
        }
        frame = requestAnimationFrame(step);
        return true;
    }

    function select(event, stop) {
        if (!stop || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (walk(stop)) event.preventDefault();
    }

    function restore() {
        stopJourney();
        refreshProgress();
        drawRoad();
        position = { branch: null, fraction: 0 };
        paint();
    }

    art.forEach(image => image.addEventListener("error", () => {
        artworkFailed = true;
        penguin.hidden = true;
        if (selected) openGame(selected);
    }));
    stops.forEach(stop => stop.addEventListener("click", event => select(event, stop)));
    resume.addEventListener("click", event => select(event, stops.find(stop => stop.href === resume.href)));
    new ResizeObserver(drawRoad).observe(map);
    hearRay.hidden = false;
    hearRay.addEventListener("click", () => speakWelcome());
    document.addEventListener("pointerup", retryWelcome);
    document.addEventListener("keydown", retryWelcome);
    window.addEventListener("pageshow", event => {
        restore();
        const viaHistory = event.persisted || performance.getEntriesByType("navigation")[0]?.type === "back_forward";
        const gameReturn = store.takeGameReturn();
        const returning = viaHistory ? ids.includes(gameReturn) : ids.includes(linkedGame) || fromGame;
        greet(returning);
        if (homeUrl.searchParams.has("fromGame")) {
            homeUrl.searchParams.delete("fromGame");
            window.history.replaceState(window.history.state, "", homeUrl);
        }
        speakWelcome(true);
    });
    window.addEventListener("pagehide", () => {
        stopJourney();
        playbackAttempt += 1;
        welcomePending = false;
        rayAudio.pause();
    });
    window.addEventListener("storage", refreshProgress);
    reducedMotion.addEventListener("change", () => {
        if (!selected || !reducedMotion.matches) return;
        cancelAnimationFrame(frame);
        clearTimeout(arrivalTimer);
        penguin.removeAttribute("data-pose");
        arrive(selected, stops.indexOf(selected), true);
    });
    restore();
    greet(ids.includes(linkedGame) || fromGame);
})();
