(() => {
    const map = document.querySelector(".adventure-map");
    const stops = Array.from(map.querySelectorAll(".game-list-card"));
    const penguin = map.querySelector(".map-penguin");
    const art = [...penguin.querySelectorAll("img")];
    const startPlaying = document.querySelector("#start-playing");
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
        && url.pathname.replace(/index\.html$/, "") === referrer.pathname.replace(/index\.html$/, ""));
    const store = globalThis.FuNumberProgress;
    const walkingSpeed = 200;
    const desktopWalkingSpeed = 1200;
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
        startPlaying.href = stops[last < 0 ? 0 : last].href;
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

    function speakWelcome() {
        rayAudio.currentTime = 0;
        rayAudio.play().catch(() => {});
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
                if (split.classList.contains('trail')) {
          const startPoint=center(map.querySelector('.map-start'));
          let point={x:startPoint.x,y:startPoint.y+21};
          const nodes=[point], lengths=[], turns=[];
          let distanceSoFar=0;
          function add(p){distanceSoFar+=distance(point,p);point=p;nodes.push(p)}
          const stages=Array.from(map.querySelectorAll('.bend'));
          stages.forEach((stage,i)=>{
            const x=center(stage.querySelector('.stops')).x;
            if(i){
              const a=stages[i-1].getBoundingClientRect().bottom-bounds.top+33;
              const b=stage.getBoundingClientRect().top-bounds.top-18;
              const prev=point.x;
              add({x:prev,y:a});
              for(let k=1;k<=60;k++){
                const t=k/60;
                add({x:prev+(x-prev)*t*t*(3-2*t),y:a+(b-a)*(t*t*t+3*t*(1-t)*.52)});
              }
            }
            for(const list of stage.querySelectorAll('.game-list')){const cards=Array.from(list.querySelectorAll('.game-list-card'));
            for(let n=0;n<cards.length;n+=4){
              const row=cards.slice(n,n+4);
              const ends=row.map(s=>center(s.querySelector('.map-entrance')));
              const y=Math.max(...ends.map(p=>p.y));
              add({x,y});
              ends.forEach((end,j)=>{
                const index=stops.indexOf(row[j]);
                lengths[index]=distanceSoFar;
                turns[index]=[point,{x:end.x,y},end];
              })
            }
          }});
          mainRoad=makeRoad(nodes);
          branches=turns.map((pts,i)=>({...makeRoad(pts),junction:lengths[i]/mainRoad.length}));
          const path=[mainRoad,...branches].map(road=>'M'+road.points.map(p=>p.x+','+p.y).join(' L')).join(' ');
          map.querySelectorAll('.map-road path').forEach(p=>p.setAttribute('d',path));
          paint();return;
        }

const middle = map.clientWidth / 2;
        const start = { x: middle, y: center(map.querySelector(".map-start")).y + 21 };
        const endpoints = stops.map(stop => center(stop.querySelector(".map-entrance")));
        const columns = matchMedia("(max-width: 950px) and (min-height: 551px), (max-width: 620px) and (orientation:portrait)").matches ? 2 : 4;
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
            const speed = split.classList.contains("trail") ? desktopWalkingSpeed : walkingSpeed;
            const arrived = advance(target, Math.min(now - previousTime, 50) * speed / 1000);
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

    const split = map.closest(".split");
    const original = map.querySelector(":scope > .game-list");
    const team = map.querySelector(".map-team");
    const portrait = matchMedia("(max-width: 620px) and (orientation: portrait)");
    const shortScreen = matchMedia("(orientation: landscape) and (max-height: 550px)");
    const phone = matchMedia("(max-width: 979px), (pointer: coarse)");
    const hero = split.querySelector(".hero");
    const quest = split.querySelector(".quest");
    const trigger = document.getElementById("quick-match");
    const dialog = document.getElementById("match-dialog");
    trigger.addEventListener("click", () => dialog.showModal());

    // Keep the same playable grid and its progress when rotating the phone.
    function arrangeChallenge() {
        const mobile = portrait.matches || (shortScreen.matches && phone.matches);
        trigger.hidden = !mobile;
        if (mobile) {
            if (!dialog.contains(quest)) dialog.append(quest);
        } else {
            if (dialog.open) dialog.close();
            if (dialog.contains(quest)) hero.after(quest);
        }
    }

    const single = Array.from(original.children);
    const desktop = matchMedia('(min-width: 980px) and (hover:hover) and (pointer:fine) and (min-height:551px)');
    const stages = [];

    function createStage(title, index) {
        const stage = document.createElement("div");
        const holder = document.createElement("div");
        const group = document.createElement("div");
        stage.className = index === 1 ? "bend reverse" : "bend";
        holder.className = "stops";
        group.className = "game-list";
        group.append(...single.slice(index * 8, index * 8 + 8));
        holder.append(group);
        if (index === 2) holder.append(team);
        stage.append(holder);
        // Build the SVG puzzles while visible so their piece bounds can be measured.
        map.append(stage);
        miniBoard(title, index, stage);
        stages.push({ stage, holder, group });
    }

    function arrange() {
        arrangeChallenge();
        const wide = desktop.matches || (shortScreen.matches && phone.matches);
        split.classList.toggle("trail", wide);
        if (wide && original.isConnected) {
            original.remove();
            if (!stages.length) {
                ["Build a Number", "Spell the Number", "Skipping Frog"].forEach(createStage);
            } else {
                stages.forEach(({ stage, group }, index) => {
                    group.append(...single.slice(index * 8, index * 8 + 8));
                    map.append(stage);
                });
                stages.at(-1).holder.append(team);
            }
        } else if (!wide && !original.isConnected) {
            original.append(...single);
            map.append(original, team);
            // Detach the puzzles without resetting them when returning to portrait.
            stages.forEach(({ stage }) => stage.remove());
        }
        drawRoad();
    }
    for (const query of [desktop, portrait, shortScreen, phone]) query.addEventListener("change", arrange);
    arrange();

 new ResizeObserver(drawRoad).observe(map);
    hearRay.hidden = false;
    hearRay.addEventListener("click", speakWelcome);
    window.addEventListener("pageshow", event => {
        restore();
        const navigationType = performance.getEntriesByType("navigation")[0]?.type;
        const viaHistory = event.persisted || navigationType === "back_forward";
        const gameReturn = store.takeGameReturn();
        const returning = viaHistory ? ids.includes(gameReturn)
            : navigationType !== "reload" && (ids.includes(linkedGame) || fromGame);
        greet(returning);
        if (returning) speakWelcome();
        if (homeUrl.searchParams.has("fromGame")) {
            homeUrl.searchParams.delete("fromGame");
            window.history.replaceState(window.history.state, "", homeUrl);
        }
    });
    window.addEventListener("pagehide", () => {
        stopJourney();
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
