const LetterGame = (A => {
    const goals={simple:[2,3,5],moderate:[3,5,8],difficult:[3,6,10]};
    const pairs=["FE","EF","PR","PB","BP","OQ","QO","CG","VA","LT"];
    const repairs="AHERBXQ";
    const families="LTIHEFVXOCWZAKMNYSBDGJPQRU";
    const pick=list=>list[Math.floor(Math.random()*list.length)];
    function shuffle(list){
        const copy=[...list];
        for(let i=copy.length-1;i>0;i--){
            const j=Math.floor(Math.random()*(i+1));
            [copy[i],copy[j]]=[copy[j],copy[i]];
        }
        return copy;
    }
    function session(mode,book,previous){
        const rounds=[], used=new Set();
        function add(letter,type="build",from){
            rounds.push({letter,type,from});
            used.add(letter);
        }
        const order=mode==="simple"?[...families]:shuffle(A.letters);
        const queue=[...order.filter(l=>!book.has(l)),...shuffle(order.filter(l=>book.has(l)))];
        if(queue[0]===previous) queue.push(queue.shift());
        function next(){add(queue.find(l=>!used.has(l)));}
        function repair(){
            add(pick([...repairs].filter(l=>!used.has(l))),"repair");
        }
        if(mode==="difficult"){
            const pair=pick(pairs.filter(p=>p[0]!==previous));
            add(pair[0]);
            add(pair[1],"magic",pair[0]);
            repair();
            const second=pairs.filter(p=>!used.has(p[0])&&!used.has(p[1]));
            const other=pick(second);
            add(other[0]);
            add(other[1],"magic",other[0]);
            repair();
        }else if(mode==="moderate"){
            next(); next(); repair(); next(); next(); repair();
        }
        while(rounds.length<goals[mode][2]) next();
        return rounds;
    }

    function create(round,mode) {
        const {letter,type,from}=round;
        const target=A.templates[letter];
        const source=from?A.templates[from]:[];
        let fixed=[],special="";
        if(type==="repair"){
            fixed=target.slice(0,-1);
        }else if(from){
            if(from==="V"){special="flip";fixed=target.slice(0,2);}
            else if(from==="L"){special="move";fixed=target;}
            else{
                fixed=target.filter(p=>source.includes(p));
                if(source.length>target.length) special="remove";
            }
        }
        const needed=target.filter(p=>!fixed.includes(p));
        const pieces=needed.map((part,i)=>({part,turn:mode==="simple"?0:
            i===0?part.period-1:mode==="moderate"?0:Math.floor(Math.random()*part.period)}));
        if(mode!=="simple" && needed.length){
            const extras=[A.templates.C[0],A.templates.O[0],A.templates.B[1],A.templates.U[2],
                A.templates.A[0],A.templates.H[0],A.templates.S[0],A.templates.Y[0]];
            // On small screens a few drawing units can be less than one pixel.
            // Avoid near-identical decoys even when the player turns them.
            const options=extras.filter(p=>!target.some(t=>t.key===p.key||
                (p.length && t.kind===p.kind && Math.abs(t.length-p.length)<10)));
            for(const part of shuffle(options).slice(0,mode==="moderate"?2:3)) pieces.push({part,turn:0});
        }
        return {letter,mode,type,from,target,source,special,fixed,pieces:mode==="simple"?pieces:shuffle(pieces),moves:[]};
    }
    const pending=s=>s.special&&!s.moves.some(m=>m.special);
    const used=(s,i)=>s.moves.some(m=>m.piece===i);
    const filled=(s,i)=>s.fixed.includes(s.target[i])||s.moves.some(m=>m.slot===i);
    const complete=s=>!pending(s)&&s.target.every((_,i)=>filled(s,i));
    function hint(s){
        if(pending(s)) return {special:s.special};
        const slot=s.target.findIndex((_,i)=>!filled(s,i));
        if(slot<0) return null;
        const piece=s.pieces.findIndex((p,i)=>!used(s,i)&&p.part.key===s.target[slot].key);
        return {slot,piece,turn:s.pieces[piece].turn};
    }
    function place(s,piece,slot){
        const p=s.pieces[piece];
        if(pending(s)||!p||p.turn||used(s,piece)||!s.target[slot]||filled(s,slot)||p.part.key!==s.target[slot].key)return false;
        s.moves.push({piece,slot});
        return true;
    }
    function transform(s,action){
        if(!pending(s)||action!==s.special)return false;
        s.moves.push({special:action});
        return true;
    }
    function rotate(s,i){
        const p=s.pieces[i];
        if(p&&s.mode!=="simple"&&!used(s,i)) p.turn=(p.turn+1)%p.part.period;
    }
    return {session,goals,pairs,repairs,create,pending,filled,used,complete,hint,place,rotate,transform};
})(typeof module!=="undefined"?require("./letters.js"):Alphabet);
if(typeof module!=="undefined") module.exports=LetterGame;
