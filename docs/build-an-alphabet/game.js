(() => {
    "use strict";
    const A=Alphabet, R=LetterGame;
    const ui=Object.fromEntries([...document.querySelectorAll("[id]")].map(el=>[el.id,el]));
    const key="funumber:alphabet:collection";
    const collected=new Set();
    try{
        for(const l of localStorage.getItem(key)||"") if(A.letters.includes(l)) collected.add(l);
    }catch{ /* A private session still has a collection. */ }

    let mode,rounds,index,state,selected,outline,drag,tip,misses,finished;
    let practice=false,saved,added,lastLine="",timer,audio,previous;
    const stars=RayStars({
        progress:ui.stars,goals:()=>R.goals[mode],unit:"letters",action:"Build",
        getMode:()=>mode,bestKey:()=>"funumber:challenge:build-an-alphabet:"+mode,
        nextGame:"../spell-the-number/",nextLabel:"Try Spell the Number"
    });
    const ceremony=document.querySelector(".ray-star-dialog");
    const parade=document.createElement("div");
    parade.className="parade";
    ceremony.querySelector(".ray-star-actions").before(parade);

    function stop(){FuNumberNarration.stop();}
    function say(text,spoken=text){
        ui.cue.textContent=text;
        lastLine=spoken;
        FuNumberNarration.speak(spoken);
    }
    function clickSound(){
        try{
            audio??=new AudioContext();
            if(audio.state==="suspended") audio.resume().catch(()=>{});
            const tone=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
            tone.frequency.setValueAtTime(880,now);
            tone.frequency.exponentialRampToValueAtTime(240,now+.06);
            gain.gain.setValueAtTime(.095,now);
            gain.gain.exponentialRampToValueAtTime(.001,now+.08);
            tone.connect(gain).connect(audio.destination);
            tone.start();tone.stop(now+.08);
        }catch{ /* All feedback also appears on screen. */ }
    }
    function partName(p){
        if(!p)return "";
        if(p.turn%2 && p.part.kind==="standing line")return "sleeping line";
        if(p.turn%2 && p.part.kind==="sleeping line")return "standing line";
        return p.part.kind;
    }
    function intro(){
        const {letter,from,type,target}=state;
        if(type==="repair"){
            ui.reward.innerHTML=A.act("M");
            timer=setTimeout(()=>ui.reward.replaceChildren(),1800);
            return say("Fix the letter "+letter+"!","Oh dear! The monkey took a piece. Can you fix the letter "+letter+"?");
        }
        if(from){
            const move={flip:"Flip the V, then add a line.",move:"Move the lines to make T.",remove:"Tap the extra piece to remove it."};
            const hint=move[state.special]||"Add the missing piece.";
            return say(from+" → "+letter+" · "+hint,"Can you turn "+from+" into "+letter+"? "+hint);
        }
        const names=target.map(p=>p.kind);
        const parts=[...new Set(names)].map(name=>{
            const n=names.filter(v=>v===name).length;
            return n+" "+name+(n>1?"s":"");
        });
        const instruction=mode==="simple"?"We need "+parts.join(" and ")+".":"Choose the pieces you need.";
        say(mode==="simple"?"Build "+letter+". Follow the glow.":"Build "+letter+". "+instruction,"Let’s build the letter "+letter+". "+instruction);
    }
    function cancelDrag(){
        drag?.ghost?.remove();
        drag=null;
    }
    function drawBoard(latest=-1){
        ui.board.classList.remove("move","flip");
        const pending=R.pending(state);
        const parts=pending?state.source:state.target;
        const glow=tip?.slot??(mode==="simple"?R.hint(state)?.slot:-1);
        // Paint connected strokes together while keeping each hit path independently selectable.
        const filled=parts.filter((p,i)=>pending||R.filled(state,i));
        const moving=state.special==="move"&&finished;
        ui.board.innerHTML=parts.map((p,i)=>{
            const full=pending||R.filled(state,i);
            const lit=i===glow || (tip?.special==="remove"&&!state.target.includes(p));
            const ink=moving&&full?A.ink(p):"";
            const guide=lit||(!full&&outline)?`<path d="${p.d}" fill="none" stroke="${lit?"#05a592":"#176e91"}" stroke-width="${lit?7:5}" opacity="${lit?1:.74}" stroke-dasharray="3 8" stroke-linecap="round"/>`:"";
            const spark=i===latest?`<text class="spark" x="${p.x}" y="${p.y}" font-size="13" fill="#ffad00">✦</text>`:"";
            return `<g data-slot="${i}" class="${latest===i?"fitted":""}">${ink}${guide}<path d="${p.d}" stroke="transparent" fill="none" stroke-width="16"/>${spark}</g>`;
        }).join("");
        if(!moving&&filled.length)ui.board.insertAdjacentHTML("beforeend",`<g pointer-events="none">${A.joined(filled)}</g>`);
        ui.board.setAttribute("aria-label","Build "+state.letter+". "+(finished?"Complete.":"Press Enter to place the selected piece."));
        ui.board.classList.toggle("won",finished);
    }
    function render(latest){
        cancelDrag();
        const pending=R.pending(state);
        ui.sample.innerHTML=A.sample(state.letter);
        ui.sample.setAttribute("aria-label","Letter "+state.letter);
        ui.mode.textContent=practice?"Practice":mode[0].toUpperCase()+mode.slice(1);
        ui.round.textContent=practice?"Letter "+state.letter:"Letter "+(index+1)+" of "+rounds.length;
        ui.stars.hidden=practice;
        drawBoard(latest);
        ui.play.classList.toggle("complete",finished);
        ui.reward.innerHTML=finished?A.act(state.letter)+"<span>"+state.letter+" for "+A.word(state.letter)+"!</span>":"";
        ui.tray.hidden=pending||finished;
        ui.tray.innerHTML=state.pieces.map((p,i)=>{
            const {x,y}=p.part;
            const turn=mode==="simple"||R.used(state,i)?"":`<button class="piece-turn" data-turn="${i}" aria-label="Turn ${partName(p)}">↻</button>`;
            return `<div class="piece-slot"><button data-piece="${i}" aria-label="${partName(p)}" aria-pressed="${i===selected}" class="${tip?.piece===i?"suggest":""}" ${R.used(state,i)?"disabled":""}>
                <svg aria-hidden="true" viewBox="-50 -50 100 100"><g transform="rotate(${90*p.turn}) translate(${-x} ${-y})">${A.ink(p.part)}</g></svg></button>${turn}</div>`;
        }).join("");
        ui.action.hidden=!pending;
        ui.action.textContent={flip:"↻ Flip V",move:"Move lines ↑",remove:"Remove extra piece"}[state.special]||"";
        ui.next.hidden=!finished;
        ui.next.textContent=practice?"Practise Again":index===rounds.length-1?"See Parade →":"Next Letter →";
        ui.undo.disabled=!state.moves.length;
        ui.outline.hidden=mode!=="difficult"||finished;
        ui.outline.textContent=outline?"Hide Outline":"Show Outline";
        for(const button of [ui.undo,ui.hint,ui.reset])button.hidden=finished;
        ui.change.textContent=practice&&saved?"Resume Game":"Change Mode";
    }
    function begin(round){
        clearTimeout(timer);
        state=R.create(round,mode);
        outline=mode!=="difficult";
        ui.reward.replaceChildren();
        selected=tip=null;misses=0;finished=false;
        render();
    }
    function start(level){
        mode=level;practice=false;saved=null;
        rounds=R.session(mode,collected,previous);
        index=0;added=[];
        ui.menu.hidden=true;ui.play.hidden=false;
        parade.replaceChildren();stars.reset();
        begin(rounds[index]);
        stars.intro(intro);
    }
    for(const button of document.querySelectorAll("[data-mode]")){
        button.insertAdjacentHTML("afterbegin",A.sample({simple:"L",moderate:"B",difficult:"R"}[button.dataset.mode]));
        button.onclick=()=>start(button.dataset.mode);
    }
    function showMenu(){
        cancelDrag();stop();clearTimeout(timer);
        ui.play.hidden=true;ui.menu.hidden=false;
        practice=false;saved=null;
    }
    function openBook(){
        cancelDrag();stop();
        ui.total.textContent=collected.size+" of 26 collected. Choose any letter to practise.";
        ui.pages.innerHTML=A.letters.map(l=>`<button data-letter="${l}" aria-label="Practise ${l}, ${collected.has(l)?"collected":"missing"}" class="${collected.has(l)?"":"missing"}">${A.sample(l)}</button>`).join("");
        ui.album.showModal();
    }
    ui.book.onclick=ui.collection.onclick=openBook;
    ui.pages.onclick=e=>{
        const l=e.target.closest("button")?.dataset.letter;
        if(!l)return;
        ui.album.close();
        if(!practice&&!ui.play.hidden)saved={state,mode,finished,outline,selected,lastLine,caption:ui.cue.textContent};
        practice=true;mode="simple";
        ui.menu.hidden=true;ui.play.hidden=false;
        begin({letter:l,type:"build"});
        intro();
    };
    ui.change.onclick=()=>{
        if(!practice||!saved)return showMenu();
        clearTimeout(timer);stop();
        ({state,mode,finished,outline,selected,lastLine}=saved);
        ui.cue.textContent=saved.caption;
        practice=false;saved=null;tip=null;misses=0;
        render();
    };
    ui.help.onclick=()=>{cancelDrag();stop();ui.guide.showModal();};
    for(const close of document.querySelectorAll(".instruction-close"))close.onclick=()=>close.closest("dialog").close();
    ui.hear.onclick=()=>say(ui.cue.textContent,lastLine);
    ui.reset.onclick=()=>{begin(state);intro();};
    ui.undo.onclick=()=>{
        if(finished)return;
        state.moves.pop();tip=selected=null;
        render();say("Try again!");
    };
    ui.outline.onclick=()=>{outline=!outline;tip=null;render();};
    function turn(i){
        if(finished||R.pending(state)||R.used(state,i))return;
        FuNumberProgress.start();
        selected=i;
        if(tip?.piece!==i)tip=null;
        R.rotate(state,selected);
        render();
        say("Try the piece now.",partName(state.pieces[selected]));
    }
    function hint(){
        if(finished)return;
        tip=R.hint(state);
        if(tip.special){render();say(ui.action.textContent.replace(/[↻↑]/g,""));return;}
        selected=tip.piece;
        render();
        say(tip.turn?"Tap the arrow to match the glowing line.":"Tap the glowing spot.");
    }
    ui.hint.onclick=hint;
    function fail(message){
        if(++misses>=2){misses=0;hint();return;}
        ui.tray.children[selected]?.classList.add("retry");
        say(message);
    }
    function choose(i,announce=true){
        if(finished||R.pending(state)||R.used(state,i))return;
        FuNumberProgress.start();
        selected=i;tip=null;render();
        const name=partName(state.pieces[i]);
        if(announce)say("Place the "+name+".",name);
    }
    function celebrate(slot){
        clickSound();
        misses=0;tip=selected=null;
        ui.ray.classList.remove("happy");
        void ui.ray.offsetWidth;
        ui.ray.classList.add("happy");
        finished=R.complete(state);
        render(slot);
        if(!finished){
            const name=state.target[slot]?.kind;
            say(name?"Nice fit! That’s a "+name+".":"Now add the middle line.");
            return;
        }
        clearTimeout(timer);
        const l=state.letter;
        if(!collected.has(l)){
            collected.add(l);
            if(!practice)added.push(l);
            try{localStorage.setItem(key,[...collected].join(""));}catch{ /* Session only. */ }
        }
        say(l+" for "+A.word(l)+"!","You made the letter "+l+"! "+l+" for "+A.word(l)+"!");
        if(practice)return;
        previous=l;
        const final=index+1===rounds.length;
        if(final)FuNumberProgress.complete();
        if(stars.willAward()){
            ui.next.hidden=true;
            ui.book.disabled=ui.help.disabled=ui.change.disabled=true;
            // Let the letter and its example finish before Ray's award.
            // A stalled voice must never leave the board locked.
            const deadline=Date.now()+6000;
            timer=setTimeout(function award(){
                if(FuNumberNarration.busy&&Date.now()<deadline){
                    timer=setTimeout(award,100);
                    return;
                }
                ui.book.disabled=ui.help.disabled=ui.change.disabled=false;
                stop();
                if(final)showParade();
                else stars.advance(()=>{ui.next.hidden=false;});
            },2800);
        }else stars.advance();
    }
    function showParade(){
        parade.innerHTML=`<div>${rounds.map(({letter})=>`<span>${A.act(letter)}${letter}</span>`).join("")}</div>
            <p>${rounds.length} letters built! ${added.length?"New in My ABC · "+added.join(" "):"You practised them all!"}</p>`;
        const actions=ceremony.querySelector(".ray-star-actions");
        const again=actions.querySelector(".ray-continue");
        for(const [label,fn] of [["Change Mode",showMenu],["Alphabet Collection",()=>{showMenu();openBook();}]]){
            const button=document.createElement("button");
            button.textContent=label;
            button.onclick=()=>{after=fn;ceremony.close();};
            actions.append(button);
            ceremony.addEventListener("close",()=>button.remove(),{once:true});
        }
        let after=()=>start(mode);
        stars.advance(()=>after());
        const praise=setTimeout(()=>{
            if(ceremony.open) PenguinWin.speak(ceremony,"Wonderful! Look at all the letters you built today!");
        },4200);
        ceremony.addEventListener("close",()=>clearTimeout(praise),{once:true});
        again.textContent="Play Again";
    }
    ui.next.onclick=()=>{
        if(!finished||ui.next.hidden)return;
        if(practice)begin(state);
        else begin(rounds[++index]);
        intro();
    };
    function magic(){
        if(!R.transform(state,state.special))return;
        FuNumberProgress.start();
        celebrate(state.special==="flip"?-1:0);
        // Animate the two shared strokes from the previous letter into their new positions.
        if(state.special==="move"||state.special==="flip"){
            ui.board.classList.add(state.special);
        }
    }
    ui.action.onclick=magic;
    function place(pt,slot){
        if(finished)return;
        if(R.pending(state)){
            if(state.special==="remove"&&slot!==undefined&&!state.target.includes(state.source[slot]))magic();
            else hint();
            return;
        }
        if(selected===null)return say("Choose a piece first.");
        const piece=state.pieces[selected];
        const candidates=state.target.map((p,i)=>({p,i})).filter(({p,i})=>!R.filled(state,i)&&p.key===piece.part.key);
        if(!candidates.length)return fail("Try a different piece.");
        if(piece.turn)return fail("Tap the arrow under this piece.");
        // Measure distance to the whole stroke, including the ends of long lines and curves.
        for(const c of candidates){
            const path=ui.board.children[c.i].querySelector("path");
            c.distance=0;
            if(pt&&slot!==c.i){
                c.distance=Infinity;
                const length=path.getTotalLength();
                for(let k=0;k<=20;k++){
                    const at=path.getPointAtLength(length*k/20);
                    c.distance=Math.min(c.distance,Math.hypot(pt.x-at.x,pt.y-at.y));
                }
            }
        }
        const best=candidates.sort((a,b)=>a.distance-b.distance)[0];
        if(best.distance>{simple:46,moderate:37,difficult:32}[mode])return fail("Try another spot.");
        if(R.place(state,selected,best.i))celebrate(best.i);
    }
    function point(x,y){
        const slot=document.elementFromPoint(x,y)?.closest("[data-slot]");
        const pt=new DOMPoint(x,y).matrixTransform(ui.board.getScreenCTM().inverse());
        place(pt,slot?Number(slot.dataset.slot):undefined);
    }
    ui.board.onclick=e=>point(e.clientX,e.clientY);
    ui.board.onkeydown=e=>{
        if(e.key==="Enter"||e.key===" "){e.preventDefault();place();if(!finished)ui.tray.querySelector("button:enabled")?.focus();}
    };
    ui.tray.onclick=e=>{
        const btn=e.target.closest("button");
        if(!btn)return;
        if(btn.hasAttribute("data-turn")){
            turn(Number(btn.dataset.turn));
            if(!e.detail)ui.tray.querySelector(`[data-turn="${selected}"]`)?.focus();
        }else{
            choose(Number(btn.dataset.piece));
            if(!e.detail)ui.board.focus();
        }
    };
    ui.tray.onpointerdown=e=>{
        const btn=e.target.closest("[data-piece]");
        if(!btn||btn.disabled||!e.isPrimary||e.button!==0)return;
        cancelDrag();
        drag={id:e.pointerId,btn,x:e.clientX,y:e.clientY};
        btn.setPointerCapture(e.pointerId);
    };
    ui.tray.onpointermove=e=>{
        if(e.pointerId!==drag?.id)return;
        if(!drag.ghost){
            if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
            drag.ghost=drag.btn.firstElementChild.cloneNode(true);
            drag.ghost.classList.add("float-piece");
            document.body.append(drag.ghost);
        }
        drag.ghost.style.left=e.clientX+"px";
        drag.ghost.style.top=e.clientY+"px";
    };
    ui.tray.onpointerup=e=>{
        if(e.pointerId!==drag?.id)return;
        const {ghost,btn}=drag;
        cancelDrag();
        if(!ghost)return;
        const onBoard=ui.board.contains(document.elementFromPoint(e.clientX,e.clientY));
        choose(Number(btn.dataset.piece),!onBoard);
        if(onBoard)point(e.clientX,e.clientY);
    };
    ui.tray.onlostpointercapture=ui.tray.onpointercancel=e=>{if(e.pointerId===drag?.id)cancelDrag();};
    for(const event of ["resize","blur","pagehide"])window.addEventListener(event,cancelDrag);
    window.addEventListener("pagehide",stop);
})();
