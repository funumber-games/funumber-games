(() => {
    'use strict';
    const R = LineUpRules;
    const ui = Object.fromEntries([
        'scene', 'stageCabinet', 'tray', 'animals', 'feedback',
        'gamePanel', 'compactBoardActions', 'boardDock', 'placedStatus', 'checkButton',
        'nextButton', 'confetti', 'celebration', 'modePanel', 'finishPanel',
        'roundStatus', 'modeStatus', 'celebrationText', 'playAgainButton', 'resetButton',
        'changeModeButton', 'finishModeButton', 'hearButton', 'openHelp', 'helpDialog',
        'closeHelp'
    ].map(id => [id, document.getElementById(id)]));
    const TOTAL_ROUNDS = 6, SUCCESS_SPEECH_PAUSE_MS = 900, ns = 'http://www.w3.org/2000/svg';
    const cardColors = ['#ffdb54', '#f57fae', '#ca91f7', '#b4df39', '#65caf0', '#ffab6d', '#7de5bc'];
    const animalNames = name => name.charAt(0).toUpperCase() + name.slice(1);
    let mode = null, round = null, roundIndex = 0, firstDirection = 'ascending', selected = null, solved = false;
    let dragging = null, suppressClickUntil = 0, celebrationTimer = null, prompt = '', sessionVersion = 0;
    const scene = ui.scene, cabinet = ui.stageCabinet, tray = ui.tray, animals = ui.animals;
    const heads = [], art = [], cards = new Map();
    let introductionPlayed = false, speechTimer = null, speechVersion = 0, activeUtterance = null, activeSpeechKey = null;
    const stars = RayStars({
        progress: document.getElementById('challengeProgress'),
        goals: () => [2, 4, TOTAL_ROUNDS], unit: 'rounds',
        getMode: () => mode,
        bestKey: () => `funumber:challenge:number-line-up:${mode}`,
        nextGame: '../balance-the-scale/index.html', nextLabel: 'Try Balance the Scale'
    });

    function cancelSpeech() {
        speechVersion++; clearTimeout(speechTimer); speechTimer = null; activeUtterance = null; activeSpeechKey = null;
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    }
    function speak(message, replay = false, onFinish) {
        if (!('speechSynthesis' in window) || !message) { onFinish?.(); return; }
        const lines = Array.isArray(message) ? message : [message], key = lines.join('\n');
        if (!replay && activeSpeechKey === key) return;
        // A new game state supersedes old guidance, including queued speech.
        cancelSpeech(); activeSpeechKey = key;
        const version = speechVersion;
        function play(index) {
            if (version !== speechVersion) return;
            speechTimer = null;
            const utterance = new SpeechSynthesisUtterance(lines[index]);
            utterance.rate = .83; utterance.pitch = 1.08; activeUtterance = utterance;
            utterance.onend = () => {
                if (version !== speechVersion || activeUtterance !== utterance) return;
                activeUtterance = null;
                if (index + 1 < lines.length) speechTimer = setTimeout(() => play(index + 1), SUCCESS_SPEECH_PAUSE_MS);
                else { activeSpeechKey = null; onFinish?.(); }
            };
            utterance.onerror = () => {
                if (version !== speechVersion || activeUtterance !== utterance) return;
                activeUtterance = null; activeSpeechKey = null; onFinish?.();
            };
            window.speechSynthesis.speak(utterance);
        }
        // Let cancellation settle before starting the replacement. Context changes
        // invalidate both this callback and any pause between success lines.
        speechTimer = setTimeout(() => play(0), 0);
    }
    function feedback(message, announce = false) { ui.feedback.textContent = message; if (announce) { prompt = message; speak(message); } }
    function roundPrompt() { return 'Put smaller numbers on shorter animals and bigger numbers on taller animals. Place each number in the box above an animal. Drag it, or tap the number and then its box.'; }
    function makeSprite(id) {
        const a = R.ANIMALS[id], element = document.createElement('div'), svg = document.createElementNS(ns, 'svg'), image = document.createElementNS(ns, 'image');
        element.className = 'animal-art'; element.setAttribute('aria-hidden', 'true');
        svg.setAttribute('viewBox', `${a.x} ${a.y} ${a.w} ${a.h}`);
        image.setAttribute('href', 'circus-animals.png'); image.setAttribute('width', '2172'); image.setAttribute('height', '724');
        // The shared transparent strip is cropped by the browser, without
        // raster edits. These masks keep the neighbouring tails separate.
        if (a.name === 'lion' || a.name === 'pony') {
            const defs = document.createElementNS(ns, 'defs'), clip = document.createElementNS(ns, 'clipPath'), polygon = document.createElementNS(ns, 'polygon');
            clip.id = `lineup-clip-${a.name}`; clip.setAttribute('clipPathUnits', 'userSpaceOnUse');
            polygon.setAttribute('points', a.name === 'lion' ? '784,282 1122,282 1122,445 1090,445 1090,682 784,682' : '1124,241 1396,241 1396,682 1090,682 1090,448 1124,448');
            clip.append(polygon); defs.append(clip); svg.append(defs); image.setAttribute('clip-path', `url(#${clip.id})`);
        }
        svg.append(image); element.append(svg); return element;
    }
    function buildAnimals() {
        animals.replaceChildren(); heads.length = 0; art.length = 0;
        round.animals.forEach((id, index) => {
            const sprite = makeSprite(id), head = document.createElement('button');
            head.type = 'button'; head.className = 'head-drop'; head.dataset.slot = String(index);
            head.addEventListener('click', () => {
                if (performance.now() < suppressClickUntil || solved) return;
                if (selected !== null) move(selected, index);
                else if (round.placed[index] !== null) select(round.placed[index]);
                else feedback('Choose a number card, then tap an animal’s head.');
            });
            animals.append(sprite, head); heads.push(head); art.push(sprite);
        });
    }
    function buildCards() {
        tray.replaceChildren(); cards.clear();
        round.cards.forEach((number, index) => {
            const card = document.createElement('button'); card.type = 'button'; card.className = 'number-card'; card.dataset.number = String(number); card.textContent = String(number);
            card.style.setProperty('--card-color', cardColors[index % cardColors.length]); card.setAttribute('aria-label', `Number ${number}`);
            card.addEventListener('click', event => { event.stopPropagation(); if (performance.now() >= suppressClickUntil && !solved) select(number); });
            cards.set(number, card); tray.append(card);
        });
    }
    function resize() {
        if (!round || ui.gamePanel.hidden) return;
        if (dragging) cancelDrag();
        const width = scene.clientWidth, height = scene.clientHeight; if (!width || !height) return;
        const compact = !tray.hidden && matchMedia('(orientation: landscape) and (max-height: 550px) and (min-width: 560px) and (max-width: 700px)').matches;
        const controls = compact ? ui.compactBoardActions : ui.boardDock;
        for (const id of ['hearButton', 'checkButton', 'nextButton']) {
            if (ui[id].parentElement !== controls) controls.append(ui[id]);
        }
        const sizes = R.layout(width, height, round.animals);
        scene.style.setProperty('--scene-width', `${width}px`); cabinet.style.setProperty('--card-size', `${sizes.card}px`); tray.style.gap = `${sizes.gap}px`;
        const trayWidth = tray.clientWidth || undefined;
        const fitted = R.layout(width, height, round.animals, trayWidth);
        cabinet.style.setProperty('--card-size', `${fitted.card}px`);
        const layout = fitted;
        layout.positions.forEach((position, i) => {
            Object.assign(art[i].style, { left: `${position.x}px`, top: `${position.top}px`, width: `${position.width}px`, height: `${position.height}px` });
            Object.assign(heads[i].style, { left: `${position.x}px`, top: `${position.headTop}px`, width: `${layout.badge}px`, height: `${layout.badge}px` });
        });
    }
    function render() {
        const placed = new Set(round.placed.filter(n => n !== null));
        for (const [number, card] of cards) {
            card.hidden = placed.has(number); card.disabled = solved; card.classList.toggle('selected', selected === number); card.setAttribute('aria-pressed', String(selected === number));
        }
        heads.forEach((head, index) => {
            const number = round.placed[index], name = animalNames(R.ANIMALS[round.animals[index]].name);
            head.textContent = number === null ? '' : String(number); head.setAttribute('aria-label', `${name} head: ${number === null ? 'empty' : number}`);
            head.setAttribute('aria-pressed', String(number !== null && number === selected)); head.classList.toggle('selected', number !== null && number === selected); head.disabled = solved;
            if (number === null) delete head.dataset.number; else head.dataset.number = String(number);
        });
        tray.hidden = placed.size === round.cards.length;
        ui.boardDock.classList.toggle('empty-tray', tray.hidden);
        ui.placedStatus.textContent = `${placed.size} / ${round.cards.length} placed`;
        ui.checkButton.disabled = solved; ui.checkButton.hidden = solved; ui.nextButton.hidden = !solved;
        resize();
        ui.nextButton.textContent = roundIndex === TOTAL_ROUNDS - 1 ? 'Final Bow!' : 'Next Round';
    }
    function select(number) {
        selected = selected === number ? null : number; render();
        feedback(selected === null ? 'Choose a card and place it on an animal’s head.' : `${number} selected. Tap a head, or tap the tray to bring it back.`);
    }
    function clearMarks() { heads.forEach(head => head.classList.remove('incorrect', 'correct')); }
    function move(number, slot) {
        if (!round || solved) return;
        globalThis.FuNumberProgress?.start();
        round = R.place(round, number, slot); selected = null; clearMarks(); render();
        feedback('Arrange the numbers in the same order as the animals’ heights. Check when you are ready.');
    }
    function backToTray(number) {
        if (!round || solved) return;
        round = R.returnToTray(round, number); selected = null; clearMarks(); render(); feedback('Number returned. Choose where it belongs.');
    }
    function cancelDrag() {
        if (!dragging) return; const old = dragging; dragging = null;
        old.ghost?.remove(); old.source.classList.remove('drag-source');
        try { if (old.source.hasPointerCapture(old.pointerId)) old.source.releasePointerCapture(old.pointerId); } catch { /* Pointer already released. */ }
        heads.forEach(head => head.classList.remove('drop-hover')); tray.classList.remove('tray-hover');
    }
    function launchConfetti() {
        const layer = ui.confetti; layer.replaceChildren();
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const width = scene.clientWidth, height = scene.clientHeight, edge = width < 820 ? 10 : 22;
        for (let index = 0; index < 48; index++) {
            const bit = document.createElement('i'), fromLeft = index < 24;
            bit.className = 'lineup-confetti'; bit.style.left = `${fromLeft ? edge : 100 - edge}%`;
            bit.style.setProperty('--confetti-color', cardColors[index % cardColors.length]);
            bit.style.setProperty('--confetti-x', `${(fromLeft ? 1 : -1) * width * (.05 + Math.random() * .4)}px`);
            bit.style.setProperty('--confetti-rise', `${-height * (.22 + Math.random() * .24)}px`);
            bit.style.setProperty('--confetti-fall', `${height * (.18 + Math.random() * .2)}px`);
            bit.style.setProperty('--confetti-spin', `${(fromLeft ? 1 : -1) * (240 + Math.random() * 900)}deg`);
            bit.style.setProperty('--confetti-delay', `${Math.random() * 160}ms`);
            if (index % 3 === 0) bit.style.borderRadius = '50%';
            layer.append(bit);
        }
    }
    function clearContext() { sessionVersion++; clearTimeout(celebrationTimer); cancelDrag(); selected = null; cancelSpeech(); ui.celebration.hidden = true; ui.confetti.replaceChildren(); }
    function startGame(chosenMode) {
        clearContext(); mode = chosenMode; roundIndex = 0; firstDirection = Math.random() < .5 ? 'ascending' : 'descending';
        document.body.classList.add('playing'); ui.modePanel.hidden = true; ui.finishPanel.hidden = true; ui.gamePanel.hidden = false;
        stars.reset();
        const directPlay = Boolean(globalThis.FuNumberDirectPlay);
        stars.intro(() => startRound({ directPlay }));
    }
    function startRound({ directPlay = false } = {}) {
        clearContext(); ui.nextButton.disabled = false; solved = false; round = R.createRound(mode, R.directionForRound(firstDirection, roundIndex));
        ui.roundStatus.textContent = `Round ${roundIndex + 1} of ${TOTAL_ROUNDS}`; ui.modeStatus.textContent = animalNames(mode);
        const introduce = !introductionPlayed; introductionPlayed = true;
        buildAnimals(); buildCards(); render(); resize();
        prompt = introduce ? roundPrompt() : 'Look at the new line-up. Arrange the numbers in the same order as the animals’ heights.';
        feedback('Look at the heights. Give each animal its number.');
        speak(introduce && !directPlay ? `Welcome to Number Line-Up! ${prompt}` : prompt);
    }
    function showModes() {
        clearContext(); round = null; solved = false; document.body.classList.remove('playing');
        ui.modePanel.hidden = false; ui.gamePanel.hidden = true; ui.finishPanel.hidden = true;
        document.querySelector(`[data-mode="${mode || 'simple'}"]`)?.focus();
    }
    function checkOrder() {
        if (!round || solved) return;
        const result = R.check(round); clearMarks();
        if (!result.complete) { feedback('Place every number in an animal’s box first.', true); return; }
        if (!result.correct) {
            result.incorrect.forEach(i => heads[i].classList.add('incorrect'));
            feedback('Not quite. Smaller numbers go on shorter animals. Try changing the glowing cards.', true); return;
        }
        solved = true; selected = null; heads.forEach(head => head.classList.add('correct')); art.forEach(a => a.classList.add('bowing')); render();
        const message = ['Fantastic!', `${round.placed.join(', ')}. You arranged the numbers in ${round.direction === 'ascending' ? 'ascending' : 'descending'} order!`];
        ui.celebrationText.textContent = round.direction === 'ascending' ? 'Your numbers get bigger!' : 'Your numbers get smaller!';
        ui.celebration.hidden = false; launchConfetti(); prompt = message; feedback('Well done! Your animals are taking a bow.');
        globalThis.PenguinWin?.celebrate(ui.celebration, true, true);
        const version = sessionVersion;
        const award = stars.willAward();
        ui.nextButton.disabled = award;
        const narration = new Promise(resolve => {
            const deadline = setTimeout(resolve, 12000);
            speak(message, false, () => { clearTimeout(deadline); resolve(); });
        });
        const banner = new Promise(resolve => {
            celebrationTimer = setTimeout(() => {
                ui.celebration.hidden = true;
                ui.confetti.replaceChildren();
                resolve();
            }, 2200);
        });
        if (award) Promise.all([banner, narration]).then(() => {
            if (version !== sessionVersion) return;
            if (roundIndex + 1 === TOTAL_ROUNDS) globalThis.FuNumberProgress?.complete();
            stars.advance(() => { ui.nextButton.disabled = false; }, () => startGame(mode));
        });
        else stars.advance();
    }
    function nextRound() {
        if (!solved || ui.nextButton.disabled) return;
        if (roundIndex < TOTAL_ROUNDS - 1) { roundIndex++; startRound(); return; }
        globalThis.FuNumberProgress?.complete();
        clearContext(); ui.gamePanel.hidden = true; ui.finishPanel.hidden = false; document.body.classList.remove('playing');
        speak('What a wonderful parade! You put numbers in ascending and descending order. Well done!');
        globalThis.PenguinWin?.celebrate(ui.finishPanel);
        ui.playAgainButton.focus();
    }
    document.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => startGame(button.dataset.mode)));
    ui.checkButton.addEventListener('click', checkOrder); ui.nextButton.addEventListener('click', nextRound);
    ui.resetButton.addEventListener('click', () => startGame(mode)); ui.changeModeButton.addEventListener('click', showModes);
    ui.playAgainButton.addEventListener('click', () => startGame(mode)); ui.finishModeButton.addEventListener('click', showModes);
    ui.hearButton.addEventListener('click', () => { if (!ui.nextButton.disabled) speak(prompt, true); });
    ui.openHelp.addEventListener('click', () => { cancelDrag(); cancelSpeech(); ui.helpDialog.showModal(); });
    const closeHelp = () => ui.helpDialog.close(); ui.closeHelp.addEventListener('click', closeHelp);
    tray.addEventListener('click', event => { if (event.target === tray && selected !== null && performance.now() >= suppressClickUntil) backToTray(selected); });
    cabinet.addEventListener('pointerdown', event => {
        const source = event.target.closest('.number-card, .head-drop[data-number]');
        if (!source || solved || source.disabled || event.button !== 0 || !event.isPrimary) return;
        dragging = { number: Number(source.dataset.number), source, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, active: false, ghost: null };
    });
    document.addEventListener('pointermove', event => {
        if (!dragging || event.pointerId !== dragging.pointerId) return;
        if (!dragging.active && Math.hypot(event.clientX - dragging.startX, event.clientY - dragging.startY) > 7) {
            dragging.active = true; const ghost = document.createElement('div'); ghost.className = 'drag-ghost'; ghost.textContent = String(dragging.number); ghost.setAttribute('aria-hidden', 'true'); document.body.append(ghost); dragging.ghost = ghost;
            dragging.source.classList.add('drag-source'); try { dragging.source.setPointerCapture(event.pointerId); } catch { /* Document listeners still handle dragging. */ }
        }
        if (!dragging.active) return; event.preventDefault();
        Object.assign(dragging.ghost.style, { left: `${event.clientX}px`, top: `${event.clientY}px` });
        const hit = document.elementFromPoint(event.clientX, event.clientY), head = hit?.closest('.head-drop');
        heads.forEach(h => h.classList.toggle('drop-hover', h === head)); tray.classList.toggle('tray-hover', !!hit?.closest('.number-tray'));
    }, { passive: false });
    document.addEventListener('pointerup', event => {
        if (!dragging || event.pointerId !== dragging.pointerId) return;
        const { number, active } = dragging, hit = document.elementFromPoint(event.clientX, event.clientY), head = hit?.closest('.head-drop');
        cancelDrag(); if (!active) return;
        suppressClickUntil = performance.now() + 300; event.preventDefault();
        if (head) move(number, Number(head.dataset.slot));
        else if (hit?.closest('.number-tray')) backToTray(number);
        else feedback('Try dropping the number onto an animal’s head.');
    });
    document.addEventListener('pointercancel', event => { if (dragging?.pointerId === event.pointerId) cancelDrag(); });
    window.addEventListener('blur', cancelDrag);
    window.addEventListener('pagehide', cancelSpeech);
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancelSpeech(); });
    document.addEventListener('keydown', event => {
        if (!round || ui.helpDialog.open) return;
        if (event.key === 'Escape') { cancelDrag(); selected = null; render(); }
        if (['Delete', 'Backspace'].includes(event.key) && selected !== null) { event.preventDefault(); backToTray(selected); }
    });
    new ResizeObserver(resize).observe(scene);
    ui.scene.querySelector('.stage-art').addEventListener('load', resize);
    const sprites = new Image(); sprites.src = 'circus-animals.png';
})();
