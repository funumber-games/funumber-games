const Alphabet = (() => {
    // All pieces live in the same 100 × 100 coordinate space, including the small sample.
    function line(x,y,u,v) {
        const kind=x===u?"standing line":y===v?"sleeping line":"slanting line";
        return {d:`M${x} ${y}L${u} ${v}`,kind,x:(x+u)/2,y:(y+v)/2,
            length:Math.hypot(u-x,v-y),key:[u-x,v-y].join(","),period:2};
    }
    function curve(d,x,y,kind="curve",key=d,period=4) {
        return {d,x,y,kind,key,period};
    }
    const post=line(23,10,23,90), right=line(77,10,77,90), centre=line(50,10,50,90);
    const top=line(23,10,77,10), middle=line(23,50,69,50), base=line(23,90,77,90);
    const loop=y=>curve(`M23 ${y}h27c35 0 35 40 0 40H23`,49,y+20,"rounded piece","bowl");
    const upper=loop(10), lower=loop(50);
    const ring=curve("M50 10a30 40 0 1 1 0 80a30 40 0 1 1 0 -80Z",50,50,"oval","oval",2);
    const open=curve("M78 23C60 -3 19 8 19 50S60 103 78 74V56",48,50,"large curve");
    const templates={
        A:[line(18,90,50,10),line(50,10,82,90),line(28,65,72,65)],
        B:[post,upper,lower], C:[open],
        D:[post,curve("M23 10H39C94 10 94 90 39 90H23",52,50,"large rounded piece")],
        E:[post,top,middle,base], F:[post,top,middle],
        G:[open,line(54,56,78,56)],
        H:[post,right,line(23,50,77,50)], I:[centre,top,base],
        J:[top,line(64,10,64,68),curve("M64 68C64 98 20 98 20 68",42,79,"bottom curve")],
        K:[post,line(23,55,75,10),line(42,39,78,90)], L:[post,base],
        M:[post,right,line(23,10,50,54),line(50,54,77,10)],
        N:[post,right,line(23,10,77,90)], O:[ring], P:[post,upper],
        Q:[ring,line(57,66,83,92)], R:[post,upper,line(46,50,78,90)],
        S:[curve("M75 21C60 1 22 9 24 30Q25 44 50 50",49,30,"upper curve"),
           curve("M50 50Q77 56 77 71C77 92 39 98 22 78",50,70,"lower curve")],
        T:[centre,top], U:[line(23,10,23,63),line(77,10,77,63),curve("M23 63a27 27 0 0 0 54 0",50,76,"bottom curve")],
        V:[line(18,10,50,90),line(50,90,82,10)],
        W:[line(9,10,29,90),line(29,90,50,35),line(50,35,71,90),line(71,90,91,10)],
        X:[line(21,10,79,90),line(21,90,79,10)],
        Y:[line(20,10,50,50),line(50,50,80,10),line(50,50,50,90)],
        Z:[top,base,line(23,90,77,10)]
    };
    const words="Apple Balloon Cat Dog Elephant Fish Giraffe Hat Igloo Jelly Kite Lion Monkey Nest Orange Penguin Queen Rocket Sun Tiger Umbrella Van Whale X-ray Yo-yo Zebra".split(" ");
    const icons="🍎 🎈 🐱 🐶 🐘 🐠 🦒 🎩 🧊 🍮 🪁 🦁 🐒 🪺 🍊 🐧 👸 🚀 ☀️ 🐯 ☂️ 🚐 🐳 🩻 🪀 🦓".split(" ");
    const letters=Object.keys(templates);
    const word=l=>words[letters.indexOf(l)];
    const icon=l=>icons[letters.indexOf(l)];
    // Draw these in SVG so the pictures also work on phones missing newer emoji.
    const pictures={
        X:`<svg viewBox="0 0 100 100">
            <rect x="7" y="3" width="86" height="94" rx="10" fill="#102f55" stroke="#477da1" stroke-width="4"/>
            <rect x="14" y="10" width="72" height="80" rx="5" fill="#135781"/>
            <g fill="none" stroke="#a7f4ff" stroke-width="5" stroke-linecap="round">
                <path d="M50 16V83M21 30Q31 17 44 22M79 30Q69 17 56 22"/>
                ${[32,43,54,65].map(y=>`<path d="M44 ${y}q-18 -4 -22 10M56 ${y}q18 -4 22 10"/>`).join("")}
            </g>
        </svg>`,
        F:`<svg viewBox="0 0 100 100" stroke="#094978" stroke-width="3" stroke-linejoin="round">
            <path d="M64 51Q74 32 96 28Q88 49 96 72Q78 70 64 51M27 32Q37 8 64 14L55 36M36 67Q47 87 66 84L55 62" fill="#ffad20"/>
            <path d="M5 51Q33 -4 76 51Q34 106 5 51Z" fill="#28cfd2"/>
            <path d="M36 27Q48 51 36 75M52 32Q61 51 52 70" stroke="#fff4bc" stroke-width="6" fill="none"/>
            <circle cx="25" cy="45" r="8" fill="white"/><circle cx="23" cy="45" r="3"/>
            <path d="M11 60Q20 63 23 57" fill="none" stroke-linecap="round"/>
        </svg>`
    };
    function act(l) {
        const igloo='<svg viewBox="0 0 100 80"><path d="M5 70a45 54 0 0 1 90 0Z" fill="#c9efff" stroke="#2474ab" stroke-width="4"/><path d="M10 48h80M18 31h64M50 16v15M35 31v17M65 31v17M22 48v22M78 48v22" stroke="#529fc7" stroke-width="3"/><path d="M34 71V58a16 16 0 0 1 32 0v13" fill="#12395b" stroke="#70bde4" stroke-width="5"/></svg>';
        return `<span class="act" data-letter="${l}" aria-hidden="true"><b>${l==="I"?igloo:pictures[l]||icon(l)}</b></span>`;
    }
    const ink=(p)=>`<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${p.d}" stroke="#092957" stroke-width="9"/><path d="${p.d}" stroke="#0961a3" stroke-width="7"/><path d="${p.d}" stroke="#71c8f4" stroke-opacity=".53" stroke-width="1.6" transform="translate(0 -1.9)"/></g>`;
    const joined=parts=>parts.length?ink({d:parts.map(p=>p.d).join(" ")}):"";
    const sample=l=>`<svg aria-hidden="true" viewBox="0 3 100 94">${joined(templates[l])}</svg>`;
    return {letters,templates,word,icon,act,ink,joined,sample};
})();
if(typeof module!=="undefined") module.exports=Alphabet;
