(function () {
  const L = window.BuildNumberLogic;
  const byId = id => document.getElementById(id);
  const state = { mode:'simple', index:0, number:0, numberDeck:[], parts:[], pieces:[], placed:new Set(), selected:null, history:[], locked:false, roundId:0 };
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const board = byId('board'), tray = byId('tray'), caption = byId('caption');
  const starTargets = [3, 6, 10];
  const solved = new Set();
  const challenge = byId('build-challenge');
  const continueChallenge = byId('build-challenge-continue');
  const starAudio = new Audio();
  const welcome = byId('build-welcome');
  const pieceCompliments = ['Nice fit!', 'Well done!'];
  let nextCompliment = 0;
  let welcomeSpeaking = false;
  let challengeTimer;
  let resumeChallenge;
  let pendingStar = false;

  function renderStars() {
    const count = solved.size;
    const stars = starTargets.filter(target => count >= target).length;
    const goal = starTargets[stars] ?? starTargets.at(-1);
    byId('build-star-icons').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    byId('build-star-count').textContent = `${count} / ${goal}`;
    byId('build-star-summary').textContent = `${stars} of 3 stars. ${count} of ${goal} numbers built.`;
    return stars;
  }

  function showChallenge(stars, onClose) {
    const final = stars === 3;
    challenge.classList.toggle('ray-final', final);
    byId('build-challenge-copy').hidden = final;
    const lines = [
      ['Ray’s challenge', 'Build 3 numbers to earn your first star!'],
      ['Nice work! You earned your first star!', 'Build 3 more numbers to earn your second star!'],
      ['Brilliant building! You earned two stars!', 'Build 4 more numbers to earn your third star!'],
      ['Wow! Three stars!', 'You built all 10 numbers. You’re a number-building champion!']
    ];
    const [title, copy] = lines[stars];
    byId('build-challenge-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    byId('build-challenge-title').textContent = title;
    byId('build-challenge-copy').textContent = copy;
    byId('build-challenge-choices').hidden = !final;
    continueChallenge.hidden = final;
    continueChallenge.textContent = stars ? 'Keep Playing' : 'Let’s Build';
    resumeChallenge = onClose;
    if (final) {
      const link = challenge.querySelector('.build-challenge-next');
      link.href = RayStars.nextGameUrl(link.href, state.mode);
    }
    challenge.showModal();
    const effectsEnd = Date.now() + (stars >= 2 ? RayStarEffects.duration : 0);
    RayStarEffects.play(challenge, stars);
    if (!stars) {
      speak(copy);
      return;
    }

    const brief = !final;
    const recording = `../ray-audio/build-star-${stars}.wav`;
    const finishAward = () => {
      if (brief && challenge.open) {
        clearTimeout(challengeTimer);
        challengeTimer = setTimeout(() => challenge.close(), Math.max(500, effectsEnd - Date.now()));
      }
    };
    const fallback = () => {
      if (!challenge.open || starAudio.getAttribute('src') !== recording || !starAudio.onerror) return;
      starAudio.onerror = null;
      const announcement = speak(`${title} ${copy}`);
      announcement?.addEventListener('end', finishAward, { once: true });
      announcement?.addEventListener('error', finishAward, { once: true });
    };
    starAudio.onended = finishAward;
    starAudio.onerror = fallback;
    starAudio.src = recording;
    if (brief) challengeTimer = setTimeout(() => challenge.close(), 8500);
    starAudio.play().catch(fallback);
  }

  continueChallenge.addEventListener('click', () => challenge.close());
  challenge.addEventListener('close', () => {
    clearTimeout(challengeTimer);
    starAudio.onended = null;
    starAudio.onerror = null;
    starAudio.pause();
    starAudio.removeAttribute('src');
    starAudio.load();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    const resume = resumeChallenge;
    resumeChallenge = null;
    resume?.();
  });
  challenge.querySelector('.ray-continue').addEventListener('click', () => challenge.close());
  byId('build-challenge-replay').addEventListener('click', () => {
    resumeChallenge = undefined;
    challenge.close();
    byId('modeOverlay').hidden = false;
    byId('modeOverlay').querySelector('[data-mode]').focus();
  });

  const shapePath = { line:'M18 50 L82 50', curve:'M72 20 C30 3 18 32 18 50 C18 74 40 90 72 77', oval:'M50 14 C25 14 20 34 20 50 C20 72 31 86 50 86 C69 86 80 72 80 50 C80 28 69 14 50 14 Z' };

  function speak(text, { interrupt = true } = {}) {
    caption.textContent = text;
    if (!('speechSynthesis' in window)) return null;
    if (interrupt && !welcomeSpeaking) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.rate = .82; u.pitch = 1.12; speechSynthesis.speak(u);
    return u;
  }
  function svgEl(name, attrs={}) { const el=document.createElementNS(SVG_NS,name); Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v)); return el; }
  function shuffled(list) { return list.map(v=>[Math.random(),v]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]); }
  function rotationsFor(part) {
    if (state.mode === 'simple') return part.rotation;
    const offsets = part.kind === 'oval' ? [0,90] : [0,45,90,135];
    return (part.rotation + offsets[Math.floor(Math.random()*offsets.length)]) % 180;
  }
  function makePieces(parts) {
    const pieces = parts.map((p,i)=>({...p,pieceId:`${p.id}-${i}`,targetRotation:p.rotation,rotation:rotationsFor(p)}));
    if (state.mode === 'difficult') {
      const extras=['line','curve','oval'].map((kind,i)=>({id:`extra${i}`,pieceId:`extra-${i}`,kind,path:shapePath[kind],name:`extra ${kind}`,targetRotation:0,rotation:[0,45,90,135][i],extra:true}));
      pieces.push(...extras);
    }
    if (state.mode === 'difficult') {
      const required = shuffled(pieces.filter(piece => !piece.extra));
      const extras = shuffled(pieces.filter(piece => piece.extra));
      return shuffled([...required, ...extras.slice(0, Math.max(0, 5-required.length))]);
    }
    return shuffled(pieces);
  }
  function begin(number, announce=true) {
    state.roundId += 1;
    pendingStar = false;
    renderStars();
    state.number = number; state.parts=L.partsFor(number); state.pieces=makePieces(state.parts); state.placed.clear(); state.selected=null; state.history=[]; state.locked=false;
    byId('targetNumber').textContent=number; byId('celebration').hidden=true;
    render();
    const prompt=`Build the number ${number}. Choose a shape.`;
    caption.textContent=prompt;
    if (announce) requestAnimationFrame(()=>requestAnimationFrame(()=>speak(prompt)));
  }
  function render() { renderBoard(); renderTray(); }
  function renderBoard() {
    board.replaceChildren();
    const matchingId = state.selected ? matchingTarget(state.selected) : null;
    const openTargets = [];
    state.parts.forEach(part => {
      const placed = state.placed.has(part.id);
      const path = svgEl('path', { d: part.path, class: placed ? 'placed' : 'guide' });
      if (!placed && part.id === matchingId) path.classList.add('guide-active');
      else if (!placed && state.mode === 'difficult') path.setAttribute('visibility', 'hidden');
      board.append(path);
      if (!placed) openTargets.push(part);
    });
    const { x, y, width, height } = board.getBBox();
    board.setAttribute('viewBox', `${x + width / 2 - 50} ${y + height / 2 - 50} 100 100`);
    openTargets.sort((a,b)=>(a.id===matchingId)-(b.id===matchingId)).forEach(part=>{
      const hit=svgEl('path',{d:part.path,class:'target-hit','aria-label':`Place ${part.name}`,'data-id':part.id});
      hit.addEventListener('click',()=>placeSelected(part.id));
      board.append(hit);
    });
  }
  board.setAttribute('tabindex','0');
  board.addEventListener('keydown',event=>{
    if((event.key==='Enter'||event.key===' ')&&state.selected){
      event.preventDefault();
      const targetId=matchingTarget(state.selected);
      if(targetId) placeSelected(targetId); else speak('Turn this piece or choose another shape.');
    }
  });
  function renderTray() {
    tray.replaceChildren();
    tray.dataset.mode = state.mode;
    const slots=[...state.pieces]; while(slots.length<5) slots.push(null);
    slots.forEach(piece=>{
      const slot=document.createElement('span'); slot.className='piece-slot';
      if(!piece){ slot.classList.add('piece-slot-empty'); tray.append(slot); return; }
      const btn=document.createElement('button'); btn.type='button'; btn.className='piece'; btn.dataset.pieceId=piece.pieceId; btn.setAttribute('aria-label',piece.name);
      btn.dataset.kind=piece.kind;
      if(state.selected===piece.pieceId) btn.classList.add('selected'); if(piece.used){ btn.classList.add('used'); btn.disabled=true; }
      const visibleRotation=((piece.rotation-piece.targetRotation)%180+180)%180;
      btn.style.setProperty('--rotation',`${visibleRotation}deg`);
      const preview = svgEl('svg', { 'aria-hidden': 'true' });
      const shape = svgEl('path', { d: piece.path });
      preview.append(shape);
      btn.append(preview);
      btn.addEventListener('click',()=>selectPiece(piece.pieceId)); enableDrag(btn,piece);
      const rotate=document.createElement('button'); rotate.type='button'; rotate.className='piece-turn'; rotate.textContent='↻'; rotate.setAttribute('aria-label',`Turn ${piece.name}`);
      rotate.hidden=state.mode==='simple'||piece.used;
      rotate.addEventListener('click',event=>{event.stopPropagation();turnPiece(piece.pieceId);});
      slot.append(btn, rotate);
      tray.append(slot);
      const { x, y, width, height } = shape.getBBox();
      const size = Math.hypot(width, height) + 14;
      preview.setAttribute('viewBox', `${x + (width - size) / 2} ${y + (height - size) / 2} ${size} ${size}`);
    });
  }
  function selectPiece(id) { if(state.locked)return; state.selected=state.selected===id?null:id; render(); if(state.selected){const p=getPiece(id);speak(`Selected ${p.name}. Tap its place on the board.`);} }
  function getPiece(id){return state.pieces.find(p=>p.pieceId===id);}
  function matchingTarget(pieceId){ const p=getPiece(pieceId); const t=state.parts.find(part=>!state.placed.has(part.id)&&L.accepts(p,part)); return t&&t.id; }
  function placeSelected(targetId){
    if(!state.selected||state.locked){speak('Choose a shape first.');return;}
    const piece=getPiece(state.selected), target=state.parts.find(p=>p.id===targetId);
    if(!L.accepts(piece,target)){speak(`That piece needs a different place${piece.rotation!==target.rotation?' or turn':''}. Try again.`);return;}
    globalThis.FuNumberProgress?.start();
    state.history.push({type:'place',targetId,pieceId:piece.pieceId}); state.placed.add(targetId); piece.used=true; state.selected=null; render();
    if (L.isComplete(state.parts, [...state.placed])) {
      finish();
    } else {
      speak(pieceCompliments[nextCompliment]);
      nextCompliment = (nextCompliment + 1) % pieceCompliments.length;
    }
  }
  function turnPiece(pieceId){ if(state.locked)return; const p=getPiece(pieceId); if(!p||p.used)return; state.selected=pieceId; state.history.push({type:'turn',pieceId:p.pieceId,from:p.rotation}); p.rotation=(p.rotation+45)%180; render(); speak(`Turned ${p.name}.`); }
  function launchConfetti(){
    const colors=['#ff4d6d','#ffd166','#22c55e','#38bdf8','#a855f7','#fb923c'];
    for(let index=0;index<60;index+=1){
      const bit=document.createElement('i'); bit.className='build-confetti';
      bit.style.setProperty('--color',colors[index%colors.length]);
      bit.style.setProperty('--x',`${(Math.random()-.5)*78}vw`); bit.style.setProperty('--y',`${18+Math.random()*42}vh`);
      bit.style.setProperty('--spin',`${360+Math.random()*720}deg`); bit.style.setProperty('--delay',`${Math.random()*.2}s`);
      byId('celebration').parentElement.append(bit); setTimeout(()=>bit.remove(),1900);
    }
  }
  async function finish(){
    if (state.locked) return;
    state.locked=true; const completedRound=state.roundId; render();
    const previousSize = solved.size;
    solved.add(state.number);
    const milestone = solved.size !== previousSize ? starTargets.indexOf(solved.size) + 1 : 0;
    // Reset can cancel the celebration, but the milestone is already earned.
    if (milestone) {
      try {
        const key = `funumber:challenge:build-a-number:${state.mode}`;
        const best = Number(localStorage.getItem(key));
        if (!Number.isInteger(best) || best > 3 || milestone > best) {
          localStorage.setItem(key, String(milestone));
        }
      } catch { /* Challenge progress still works without storage. */ }
    }
    pendingStar = milestone > 0;
    if (!pendingStar) renderStars();
    globalThis.FuNumberProgress?.complete();
    await new Promise(resolve=>setTimeout(resolve,1000));
    if(completedRound!==state.roundId||!state.locked)return;

    const celebration = byId('celebration');
    byId('celebrationText').textContent=`You built the number ${state.number}!`;
    celebration.hidden=false;
    launchConfetti();
    const announcement = speak(`Fantastic! You built the number ${state.number}.`, { interrupt: false });
    globalThis.PenguinWin?.celebrate(celebration, true, true);
    if (!milestone) return;

    const narrationFinished = new Promise(resolve => {
      if (!announcement) { resolve(); return; }
      const timer = setTimeout(resolve, 4500);
      const finishNarration = () => { clearTimeout(timer); resolve(); };
      announcement.addEventListener('end', finishNarration, { once: true });
      announcement.addEventListener('error', finishNarration, { once: true });
    });
    await Promise.all([narrationFinished, new Promise(resolve => setTimeout(resolve, 1400))]);
    if (completedRound !== state.roundId) return;

    pendingStar = false;
    celebration.hidden = true;
    const stars = renderStars();
    showChallenge(stars, next);
  }
  function next(){
    if (pendingStar) return;
    if(!state.numberDeck.length) state.numberDeck=L.shuffledNumbers(Math.random,state.number);
    begin(state.numberDeck.shift());
  }
  function enableDrag(btn,piece){
    let start=null;
    btn.addEventListener('pointerdown',e=>{if(!e.isPrimary)return;start={x:e.clientX,y:e.clientY};btn.setPointerCapture(e.pointerId);});
    btn.addEventListener('pointermove',e=>{if(!e.isPrimary||!start)return;if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>8){btn.classList.add('dragging');btn.style.translate=`${e.clientX-start.x}px ${e.clientY-start.y}px`;}});
    btn.addEventListener('pointercancel', event => {
      if (!event.isPrimary) return;
      start = null;
      btn.classList.remove('dragging');
      btn.style.translate = '';
    });
    btn.addEventListener('pointerup',e=>{if(!e.isPrimary||!start)return;const dragged=btn.classList.contains('dragging');btn.classList.remove('dragging');btn.style.translate='';start=null;if(!dragged)return;state.selected=piece.pieceId;const targetId=targetNearPoint(e.clientX,e.clientY,piece.pieceId);if(targetId)placeSelected(targetId);else render();});
  }
  function targetNearPoint(clientX,clientY,pieceId){
    const targetId=matchingTarget(pieceId); if(!targetId)return null;
    const hit=board.querySelector(`.target-hit[data-id="${targetId}"]`); if(!hit)return null;
    const rect=hit.getBoundingClientRect(); const margin=Math.max(24,Math.min(board.clientWidth,board.clientHeight)*.07);
    return clientX>=rect.left-margin&&clientX<=rect.right+margin&&clientY>=rect.top-margin&&clientY<=rect.bottom+margin?targetId:null;
  }
  board.addEventListener('click',event=>{if(!state.selected||event.target.closest('.target-hit'))return;const targetId=targetNearPoint(event.clientX,event.clientY,state.selected);if(targetId)placeSelected(targetId);});
  document.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => {
    state.mode=button.dataset.mode; state.index=0; state.numberDeck=L.shuffledNumbers(); byId('modeOverlay').hidden=true;
    solved.clear();
    byId('build-star-progress').hidden=false;
    renderStars();
    begin(state.numberDeck.shift(),false);
    if (globalThis.FuNumberDirectPlay) {
      globalThis.FuNumberDirectPlay = false;
      welcome.showModal();
      return;
    }
    showChallenge(0, () => speak(`Build the number ${state.number}. Choose a shape.`));
  }));
  byId('build-welcome-play').addEventListener('click', () => {
    if (!welcome.open) return;
    welcome.close();
    const announcement = speak(`Welcome to Fun Number Games dot com! Let’s build the number ${state.number}. Choose a shape.`, { interrupt: false });
    if (announcement) {
      welcomeSpeaking = true;
      const finishWelcome = () => { welcomeSpeaking = false; };
      announcement.addEventListener('end', finishWelcome, { once: true });
      announcement.addEventListener('error', finishWelcome, { once: true });
    }
  });
  byId('changeModeBtn').addEventListener('click',()=>{state.roundId += 1; pendingStar = false; byId('modeOverlay').hidden=false; if('speechSynthesis' in window) speechSynthesis.cancel();});
  byId('hearBtn').addEventListener('click',()=>speak(`Build the number ${state.number}.`)); byId('nextBtn').addEventListener('click',next);
  byId('resetBtn').addEventListener('click',()=>begin(state.number));
  byId('helpBtn').addEventListener('click',()=>byId('helpDialog').showModal()); byId('closeHelp').addEventListener('click',()=>byId('helpDialog').close());
  begin(0,false);
})();
