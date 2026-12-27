(() => {
    "use strict";
    const R=PictureRules;
    const ui=Object.fromEntries(Array.from(document.querySelectorAll("[id]"),e=>[e.id,e]));
    let puzzle, selected, outline, phase="menu", drag, deck=[], count=0, timer;
    const stars=RayStars({
        progress:ui.stars,goals:()=>R.goals,unit:"pictures",action:"Build",
        getMode:()=>puzzle.mode,bestKey:()=>"funumber:challenge:shape-picture-builder:"+puzzle.mode,
        nextGame:"../shape-escape/index.html",nextLabel:"Try Shape Escape"
    });
    const colors={red:"#e63f36",blue:"#168cd6",green:"#54ad3a",gold:"#ffc42f",orange:"#fa7624",
        brown:"#924921",cream:"#fff4d5",violet:"#904dc6",pink:"#f56496"};
    let lastCue;
    function say(key, caption=PictureVoice.lines[key]) {
        lastCue=key;
        ui.caption.textContent=caption;
        PictureVoice.play(key);
    }
    function vertices(p) {
        const a=p.w/2,b=p.h/2;
        if(p.kind==="triangle") return [[0,-b],[a,b],[-a,b]];
        if(p.kind==="sail") return [[-a,-b],[a,b],[-a,b]];
        if(["rectangle","square"].includes(p.kind)) return [[-a,-b],[a,-b],[a,b],[-a,b]];
        return [];
    }
    function path(p) {
        const corners=vertices(p), a=p.w/2,b=p.h/2;
        if(corners.length) return "M"+corners.join("L")+"Z";
        if(p.kind==="semicircle") return "M"+(-a)+" "+(-b)+"H"+a+"A"+a+" "+p.h+" 0 0 1 "+(-a)+" "+(-b)+"Z";
        return "M"+(-a)+" 0a"+a+" "+b+" 0 1 0 "+p.w+" 0a"+a+" "+b+" 0 1 0 "+(-p.w)+" 0Z";
    }
    function wood(p,id,scale=1,answer=false) {
        const d=path(p), fill=colors[p.paint];
        const hub=p.kind==="circle" && ["Bus","Circus Train"].includes(puzzle.pic.name) ?
            '<circle r="9" fill="#ffd365" stroke="#783d16"/><circle cy="-5" r="2" fill="#704021"/>' : "";
        const dots=answer ? vertices(p).map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="5" fill="#fff" stroke="#074c65" stroke-width="2"/>').join("") : "";
        return `<defs><linearGradient id="${id}" x2=".25" y2="1">
          <stop stop-color="white" stop-opacity=".38"/><stop offset=".13" stop-color="white" stop-opacity=".09"/>
          <stop offset=".78" stop-color="#502100" stop-opacity=".02"/><stop offset="1" stop-color="#512300" stop-opacity=".28"/>
        </linearGradient>
          <pattern id="${id}grain" width="64" height="15" patternUnits="userSpaceOnUse">
            <path d="M0 3 Q12 0 32 3 T64 3 M0 9 Q20 12 32 9 T64 9" fill="none" stroke="#773613" opacity=".12" stroke-width=".7"/>
          </pattern></defs>
        <g transform="scale(${scale})">
          <path transform="translate(0 3) rotate(${p.turn*90})" d="${d}" fill="#884720" stroke="#69310e" stroke-width="1.3"/>
          <g transform="rotate(${p.turn*90})">
            <path d="${d}" fill="${fill}" stroke="#713612" stroke-width="1.6"/>
            <path d="${d}" fill="url(#${id}grain)"/>
            <path d="${d}" fill="url(#${id})" stroke="${answer?"#02bd9d":"#fff5cf"}" stroke-opacity=".65" stroke-width="${answer?4:1}"/>
            ${hub}${dots}
          </g>
        </g>`;
    }
    function firstOpen() {return puzzle.targets.findIndex((_,i)=>!R.filled(puzzle,i));}
    function renderReference() {
        ui.reference.setAttribute("aria-label",puzzle.pic.name+" example");
        ui.reference.innerHTML=puzzle.targets.map((p,i)=>
            `<g transform="translate(${p.x} ${p.y})">${wood(p,"sample"+i)}</g>`
        ).join("");
    }
    function renderBoard() {
        const {targets,moves,mode,pic}=puzzle;
        const simple=mode==="simple";
        const open=firstOpen();
        ui.scene.innerHTML=targets.map((p,i)=>{
            const move=moves.find(m=>m.target===i);
            const lit=simple && i===open;
            const answer=phase==="answered" && R.label(p)===pic.ask;
            const desc=move ? "Placed "+R.label(p) : outline ? R.label(p)+" space" : "Position "+(i+1);
            const classes=phase==="celebrate" ? "dance "+(pic.id==="butterfly"?"wings":p.kind==="circle"?"wheels":"") : "";
            const pattern=outline ? `fill="${lit?"#fff1a1":colors[p.paint]}" fill-opacity="${lit?.9:.1}" stroke="${lit?"#008576":"#99764a"}" stroke-width="${lit?3:1.6}" stroke-dasharray="5 3"` : 'fill="transparent"';
            // Equal shapes can swap slots. Keep the target colour whichever piece was used.
            const drawing=move ? wood(p,"paint"+i,1,answer) :
                `<path d="${path(p)}" transform="rotate(${90*p.turn})" ${pattern}/>`;
            return `<g transform="translate(${p.x} ${p.y})" tabindex="0" role="button" data-slot="${i}" aria-label="${desc}, ${Math.round(p.x/3)}% across, ${Math.round(p.y/2.4)}% down"><g class="${classes}">${drawing}</g></g>`;
        }).join("");
    }
    function render() {
        // Replacing the tray removes the button that owns pointer capture.
        cancelDrag();
        renderBoard();
        const {choices,mode,moves}=puzzle;
        const building=phase==="build";
        ui.tray.hidden=!building;
        ui.tray.innerHTML=choices.map((p,i)=>{
            const size=Math.max(p.w,p.h);
            return `<button data-piece="${i}" aria-label="${p.paint} ${R.label(p)}, ${p.turn*90} degrees" aria-pressed="${selected===i}" ${R.used(puzzle,i)?"disabled":""}>
                <svg aria-hidden="true" viewBox="-50 -50 100 100">${wood(p,"tray"+i,83/size)}</svg></button>`;
        }).join("");
        ui.rotate.hidden=!building || mode==="simple";
        ui.rotate.disabled=ui.rotate.hidden || selected===null || R.period(choices[selected])===1;
        ui.undo.hidden=!building;
        ui.undo.disabled=!moves.length;
        ui.check.hidden=ui.outline.hidden=!building || mode!=="difficult";
        ui.outline.textContent=outline?"Hide Outline":"Show Outline";
        ui.next.hidden=phase!=="question" && phase!=="answered";
        ui.reset.disabled=!building;
        ui.shelf.hidden=phase==="celebrate";
    }
    function cancelDrag() {
        drag?.ghost?.remove();
        drag=null;
    }
    function begin(pic,mode,announce=true) {
        ui.help.disabled=false;
        cancelDrag();
        puzzle=R.create(pic,mode);
        selected=null;
        phase="build";
        outline=mode!=="difficult";
        renderReference();
        ui.level.textContent=mode[0].toUpperCase()+mode.slice(1);
        ui.name.textContent=pic.name;
        render();
        lastCue=pic.id;
        ui.caption.textContent=PictureVoice.lines[lastCue];
        if(announce) PictureVoice.play(lastCue);
    }
    function nextPicture(mode) {
        if(!deck.length) deck=R.shuffle(R.pictures);
        begin(deck.pop(),mode);
    }
    function start(mode) {
        count=0;
        deck=R.shuffle(R.pictures);
        ui.menu.hidden=true;
        ui.play.hidden=false;
        stars.reset();
        begin(deck.pop(),mode,false);
        stars.intro(()=>PictureVoice.play(lastCue));
    }
    document.querySelectorAll("[data-mode]").forEach(btn=>btn.onclick=()=>start(btn.dataset.mode));
    function choose(i, announce=true) {
        if(phase!=="build" || R.used(puzzle,i)) return;
        FuNumberProgress.start();
        selected=i;
        render();
        const p=puzzle.choices[i];
        if(announce) say(R.label(p),p.paint+" "+R.label(p)+". Tap its spot.");
    }
    function finish() {
        phase="celebrate";
        ui.help.disabled=true;
        render();
        say("done");
        count++;
        if(count===R.goals[2]) FuNumberProgress.complete();
        const showQuestion=()=>{
            phase="question";
            ui.help.disabled=false;
            render();
            say("ask-"+puzzle.pic.ask);
        };
        timer=setTimeout(()=>{
            PictureVoice.stop();
            phase="award";
            const mode=puzzle.mode;
            if(count>R.goals[2]) showQuestion();
            else stars.advance(showQuestion,()=>{count=0;stars.reset();nextPicture(mode);});
        },1500);
    }
    function hit(i,x,y) {
        const {targets,moves,pic,choices}=puzzle;
        const p=targets[i];
        if(phase==="question"){
            if(!p || R.label(p)!==pic.ask) return say("ask-"+pic.ask);
            phase="answered";
            render();
            say("fact-"+pic.ask);
            return;
        }
        if(phase!=="build") return;
        if(selected===null){
            const index=moves.findIndex(m=>m.target===i);
            if(index<0) return say("choose");
            moves.splice(index,1);
            render();
            return say("back");
        }
        const piece=choices[selected];
        if(p && !R.filled(puzzle,i) && R.fits(piece,p)){x=p.x;y=p.y;}
        if(!R.place(puzzle,selected,x,y)){
            const matches=targets.filter((t,j)=>!R.filled(puzzle,j) && R.same(piece,t));
            if(!matches.length) return say("extra");
            return say(matches.some(t=>R.fits(piece,t))?"spot":"turn");
        }
        selected=null;
        if(R.complete(puzzle)) finish();
        else {render();say(moves.length%2?"fit":"good");}
    }
    function point(x,y) {
        const pt=new DOMPoint(x,y).matrixTransform(ui.scene.getScreenCTM().inverse());
        // An empty window or door may sit on top of a placed wall.
        const layers=document.elementsFromPoint(x,y).map(e=>e.closest("[data-slot]")).filter(Boolean);
        const slot=phase==="build" && selected===null
            ? layers.find(g=>R.filled(puzzle,Number(g.dataset.slot))) : layers[0];
        hit(slot ? Number(slot.dataset.slot) : -1,pt.x,pt.y);
    }
    ui.scene.onclick=e=>point(e.clientX,e.clientY);
    ui.scene.onkeydown=e=>{
        if(!e.target.closest("[data-slot]") || e.repeat || !["Enter"," "].includes(e.key)) return;
        e.preventDefault();
        const i=Number(e.target.closest("[data-slot]").dataset.slot);
        hit(i,puzzle.targets[i].x,puzzle.targets[i].y);
        if(phase==="build" && selected===null) ui.tray.querySelector("button:not(:disabled)")?.focus({preventScroll:true});
    };
    ui.tray.onclick=e=>{
        const button=e.target.closest("button");
        if(!button) return;
        const i=Number(button.dataset.piece);
        choose(i);
        if(e.detail===0){
            const focus=ui.rotate.disabled ? ui.scene.querySelector('[data-slot="'+firstOpen()+'"]') : ui.rotate;
            focus?.focus({preventScroll:true});
        }
    };
    ui.tray.onpointerdown=e=>{
        const btn=e.target.closest("button");
        if(!e.isPrimary || e.button!==0 || !btn || btn.disabled) return;
        cancelDrag();
        drag={btn,i:Number(btn.dataset.piece),x:e.clientX,y:e.clientY,id:e.pointerId};
        btn.setPointerCapture(e.pointerId);
    };
    ui.tray.onpointermove=e=>{
        if(e.pointerId!==drag?.id) return;
        if(!drag.ghost){
            if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6) return;
            drag.ghost=drag.btn.firstElementChild.cloneNode(true);
            drag.ghost.classList.add("floating");
            drag.ghost.setAttribute("aria-hidden","true");
            document.body.append(drag.ghost);
        }
        drag.ghost.style.left=e.clientX+"px";
        drag.ghost.style.top=e.clientY+"px";
    };
    ui.tray.onpointerup=e=>{
        if(e.pointerId!==drag?.id) return;
        const {ghost,i}=drag;
        cancelDrag();
        if(!ghost) return;
        const onBoard=ui.scene.contains(document.elementFromPoint(e.clientX,e.clientY));
        choose(i,!onBoard);
        if(onBoard) point(e.clientX,e.clientY);
    };
    function interruptDrag(e) {
        if(e.pointerId===drag?.id) cancelDrag();
    }
    ui.tray.onpointercancel=interruptDrag;
    ui.tray.onlostpointercapture=interruptDrag;
    for(const event of ["resize","blur","pagehide"]) window.addEventListener(event,cancelDrag);
    document.addEventListener("visibilitychange",()=>{if(document.hidden) cancelDrag();});
    ui.rotate.onclick=()=>{
        if(selected===null) return;
        R.rotate(puzzle,selected);
        render();
        lastCue=R.label(puzzle.choices[selected]);
        ui.caption.textContent="Quarter turn. Try it now.";
    };
    ui.rotate.onkeydown=e=>{
        if(e.key==="Tab" && !e.shiftKey){
            e.preventDefault();
            ui.scene.querySelector('[data-slot="'+firstOpen()+'"]')?.focus({preventScroll:true});
        }
    };
    ui.undo.onclick=()=>{
        puzzle.moves.pop();
        selected=null;
        render();
        say("back");
    };
    ui.outline.onclick=()=>{outline=!outline;renderBoard();ui.outline.textContent=outline?"Hide Outline":"Show Outline";say(outline?"outline":"hide");};
    ui.check.onclick=()=>{
        const left=puzzle.targets.length-puzzle.moves.length;
        say(R.label(puzzle.targets[firstOpen()]),left+" more "+(left===1?"piece":"pieces")+". Try the "+R.label(puzzle.targets[firstOpen()])+".");
    };
    ui.reset.onclick=()=>begin(puzzle.pic,puzzle.mode);
    ui.next.onclick=()=>{if(!ui.next.hidden) nextPicture(puzzle.mode);};
    ui.change.onclick=()=>{
        clearTimeout(timer);
        cancelDrag();
        PictureVoice.stop();
        phase="menu";
        ui.help.disabled=false;
        ui.play.hidden=true;
        ui.menu.hidden=false;
    };
    ui.hear.onclick=()=>PictureVoice.play(lastCue);
    ui.help.onclick=()=>{cancelDrag();PictureVoice.stop();ui.guide.showModal();};
    ui.close.onclick=()=>ui.guide.close();
    ui.guide.onclose=PictureVoice.stop;
    const tutorial=ui.guide.querySelector("video");
    tutorial.addEventListener("play",PictureVoice.stop);
    ui.listen.onclick=()=>{
        tutorial.pause();
        PictureVoice.play("help",()=>{
            if(ui.guide.open && puzzle?.mode!=="simple") PictureVoice.play("rotate");
        });
    };
})();
