const PictureRules = (() => {
    // Coordinates are centres in the board's 300 by 240 viewBox. Turns are clockwise quarters.
    const piece = (kind,x,y,w,h,paint,turn=0) => ({kind,x,y,w,h,paint,turn});
    const box = (x,y,w,h,p) => piece(w===h ? "square" : "rectangle",x,y,w,h,p);
    const ball = (x,y,d,p) => piece("circle",x,y,d,d,p);
    const oval = (x,y,w,h,p) => piece("oval",x,y,w,h,p);
    const tri = (x,y,w,h,p,t) => piece("triangle",x,y,w,h,p,t);
    const pair = (offset,make) => [make(150-offset),make(150+offset)];
    const pictures = [
        ["House", "triangle", [
            box(150,153,166,126,"blue"), tri(150,50,180,80,"red"), box(150,181,45,70,"green")
        ],pair(48,x=>box(x,123,38,38,"gold"))],
        ["Bus","circle",[
            box(150,108,242,121,"gold"), ...pair(72,x=>ball(x,174,58,"red")),
            box(150,94,188,50,"blue")
        ],[box(118,94,12,50,"gold"),box(182,94,12,50,"gold")]],
        ["Circus Train","circle",[
            box(90,131,100,78,"blue"),box(200,141,114,58,"red"),tri(90,67,100,50,"red"),
            ...pair(66,x=>ball(x,181,50,"gold"))
        ],[box(90,123,40,40,"gold"),box(50,77,19,30,"gold"),ball(150,181,50,"green")]],
        ["Rocket","triangle",[
            box(150,139,94,132,"blue"),tri(150,40,94,66,"red"),ball(150,121,52,"gold"),
            tri(78,175,50,60,"green"),tri(222,175,50,60,"green")
        ],[tri(150,219,40,28,"orange",2)]],
        ["Sailboat","triangle",[
            piece("semicircle",150,179,202,86,"blue"),box(133,79,16,114,"gold"),
            piece("sail",192,87,102,98,"red")
        ],[tri(99,102,52,68,"green"),tri(159,26,30,36,"orange",1)]],
        ["Snowman","circle",[
            ball(150,184,90,"cream"),ball(150,105,68,"cream"),ball(150,47,48,"cream"),
            box(150,18,88,14,"blue")
        ],[ball(150,98,16,"red"),ball(150,119,16,"red"),ball(150,175,20,"red")]],
        ["Robot","square",[
            box(150,59,74,74,"blue"),box(150,138,84,84,"red"),box(150,201,78,42,"blue")
        ],[...pair(74,x=>box(x,132,64,28,"green")),...pair(20,x=>ball(x,58,22,"gold"))]],
        ["Butterfly","circle",[
            ...pair(54,x=>ball(x,77,90,x<150?"red":"blue")),
            ...pair(50,x=>ball(x,161,78,x<150?"green":"violet")),oval(150,119,50,164,"gold")
        ],[ball(150,31,42,"gold"),...pair(60,x=>ball(x,78,34,"cream"))]],
        ["Fish","triangle",[
            oval(129,120,180,122,"blue"),tri(242,120,130,64,"red",3),ball(84,112,34,"gold")
        ],[tri(155,129,60,47,"orange",3),tri(139,45,66,40,"green")]],
        ["Cat","triangle",[
            oval(150,166,106,124,"blue"),...pair(46,x=>tri(x,34,46,58,"orange")),ball(150,80,112,"gold")
        ],[...pair(23,x=>ball(x,74,18,"brown")),tri(150,94,24,18,"red",2)]],
        ["Owl","circle",[
            oval(150,131,162,192,"violet"),...pair(34,x=>ball(x,94,60,"cream")),tri(150,142,44,40,"gold",2)
        ],[...pair(34,x=>ball(x,94,28,"brown")),...pair(53,x=>tri(x,38,50,48,"violet"))]],
        ["Tree","rectangle",[
            box(150,177,48,98,"brown"),...pair(44,x=>ball(x,100,88,"green")),ball(150,54,86,"green")
        ],[...pair(52,x=>ball(x,100,34,"red")),ball(150,53,32,"red")]],
        ["Flower","circle",[
            box(150,174,22,106,"green"),...pair(54,x=>ball(x,93,72,x<150?"orange":"violet")),
            ball(150,48,72,"red"),ball(150,94,59,"gold")
        ],[...pair(50,x=>oval(x,184,78,36,"green"))]],
        ["Ice Cream","triangle",[
            tri(150,153,134,150,"orange",2),...pair(40,x=>ball(x,53,80,x<150?"pink":"gold"))
        ],[ball(150,51,48,"red"),ball(111,46,26,"cream")]],
        ["Circus Tent","triangle",[
            box(150,164,196,108,"gold"),tri(150,67,204,86,"red"),box(150,178,60,80,"blue")
        ],[...pair(69,x=>box(x,164,24,108,"red")),ball(150,24,32,"gold")]]
    ].map(([name,ask,base,details])=>({name,ask,base,details,id:name.toLowerCase().replaceAll(" ","-")}));

    const label = p => p.kind === "sail" ? "triangle" : p.kind;
    function period(p) {
        if (["circle","square"].includes(p.kind)) return 1;
        return ["rectangle","oval"].includes(p.kind) ? 2 : 4;
    }
    const same = (a,b) => a.kind===b.kind && a.w===b.w && a.h===b.h;
    const fits = (a,b) => same(a,b) && (a.turn-b.turn)%period(a)===0;
    function shuffle(items) {
        const result=items.slice();
        for(let i=result.length-1;i>0;i--){
            const j=Math.floor(Math.random()*(i+1));
            [result[i],result[j]]=[result[j],result[i]];
        }
        return result;
    }
    function create(pic,mode) {
        const targets=mode==="simple" ? pic.base : [...pic.base,...pic.details];
        const choices=targets.map(p=>({...p}));
        if(mode!=="simple"){
            const rotatable=choices.filter(p=>period(p)>1);
            rotatable.slice(0,mode==="moderate"?1:3).forEach(p=>p.turn=(p.turn+1)%4);
            const extras=[oval(0,0,80,37,"orange"),box(0,0,63,63,"orange"),ball(0,0,55,"pink"),
                tri(0,0,79,41,"pink"),box(0,0,85,32,"violet"),piece("semicircle",0,0,72,36,"blue")];
            choices.push(...extras.filter(e=>!targets.some(t=>label(e)===label(t))).slice(0,2));
        }
        return {pic,mode,targets,choices:shuffle(choices),moves:[]};
    }
    const used=(s,i)=>s.moves.some(m=>m.choice===i);
    const filled=(s,i)=>s.moves.some(m=>m.target===i);
    const complete=s=>s.moves.length===s.targets.length;
    function rotate(s,i) {
        if(s.mode==="simple" || !s.choices[i] || used(s,i)) return;
        const piece=s.choices[i];
        piece.turn=(piece.turn+1)%4;
    }
    function place(s,i,x,y) {
        const p=s.choices[i];
        if(!p || used(s,i)) return false;
        const matches=s.targets.map((t,target)=>({target,t,d:Math.hypot(x-t.x,y-t.y)}))
            .filter(({target,t,d})=>!filled(s,target) && fits(p,t) && d<=Math.max(30,Math.max(t.w,t.h)*.52))
            .sort((a,b)=>a.d-b.d);
        if(!matches.length) return false;
        s.moves.push({target:matches[0].target,choice:i});
        return true;
    }
    const goals=[2,4,6];
    return {pictures,create,shuffle,label,period,same,fits,used,filled,complete,rotate,place,goals};
})();
if(typeof module!=="undefined") module.exports=PictureRules;
