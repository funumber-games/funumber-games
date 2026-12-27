import {runInNewContext} from "node:vm";
import {createRequire} from "node:module";
import {existsSync,readFileSync} from "node:fs";
import {it,expect} from "vitest";
const R=createRequire(import.meta.url)("../docs/shape-picture-builder/rules.js");
const file=name=>new URL("../docs/"+name,import.meta.url);
const read=name=>readFileSync(file(name),"utf8");

it("exposes 15 references, a canonical route, direct modes and the next game",()=>{
    expect(new Set(R.pictures.map(p=>p.id)).size).toBe(15);
    for(const p of R.pictures) expect(existsSync(file("shape-picture-builder/web/"+p.id+".jpg"))).toBe(true);
    const url="https://www.funumbergames.com/shape-picture-builder/";
    expect(read("sitemap.xml").split("<loc>"+url+"</loc>")).toHaveLength(2);
    const page=read("shape-picture-builder/index.html");
    expect(page).toContain('rel="canonical" href="'+url+'"');
    expect(page).not.toMatch(/noindex/i);
    expect(page).toContain("../direct-play.js");
    expect(read("spell-the-number/index.html")).toContain("../shape-picture-builder/index.html");
    expect(read("shape-picture-builder/game.js")).toContain("../shape-escape/index.html");
    expect(R.goals).toEqual([2,4,6]);
});

for(const mode of ["simple","moderate","difficult"]){
    it.each(R.pictures.map(p=>[p.name,p]))("solves "+mode+" %s with only its tray pieces",(_,pic)=>{
        const s=R.create(pic,mode);
        if(mode==="simple"){
            expect(s.targets.length).toBeGreaterThanOrEqual(3);
            expect(s.targets.length).toBeLessThanOrEqual(5);
        }
        expect(s.choices.length-s.targets.length).toBe(mode==="simple"?0:2);
        expect(s.targets.some(p=>R.label(p)===pic.ask)).toBe(true);
        expect(["triangle","circle","square","rectangle"]).toContain(pic.ask);
        const extras=s.choices.filter(p=>!s.targets.some(t=>R.same(t,p)));
        for(const e of extras) for(const t of s.targets) expect(R.place(s,s.choices.indexOf(e),t.x,t.y)).toBe(false);
        let turns=0;
        for(const t of s.targets){
            const i=s.choices.findIndex((p,k)=>!R.used(s,k)&&R.same(p,t));
            expect(i).toBeGreaterThanOrEqual(0);
            for(let n=0;n<4&&!R.fits(s.choices[i],t);n++){
                expect(R.place(s,i,t.x,t.y)).toBe(false);
                R.rotate(s,i);turns++;
            }
            expect(R.place(s,i,-300,500)).toBe(false);
            expect(R.place(s,i,t.x+5,t.y-4)).toBe(true);
            expect(R.place(s,i,t.x,t.y)).toBe(false);
        }
        expect(turns>0).toBe(mode!=="simple");
        expect(R.complete(s)).toBe(true);
        const last=s.moves.pop();
        expect(R.used(s,last.choice)).toBe(false);
        expect(R.filled(s,last.target)).toBe(false);
        expect(R.complete(s)).toBe(false);
        expect(R.create(pic,mode).moves).toEqual([]);
    });
}
it("accepts both bus wheels in either position and ignores rotation on simple",()=>{
    const s=R.create(R.pictures[1],"simple");
    const wheels=s.choices.map((p,i)=>p.kind==="circle"?i:-1).filter(i=>i>=0);
    const body=s.choices.findIndex(p=>p.kind==="rectangle");
    R.rotate(s,body);
    expect(s.choices[body].turn).toBe(0);
    expect(R.place(s,wheels[1],78,174)).toBe(true);
    expect(R.place(s,wheels[0],222,174)).toBe(true);
});

it("provides spoken cues for every picture, question and tray shape",()=>{
    const lines=runInNewContext(read("shape-picture-builder/voice.js")+"\nPictureVoice.lines",{
        window:{addEventListener(){}}
    });
    for(const pic of R.pictures){
        expect(lines[pic.id]).toBeTruthy();
        expect(lines["ask-"+pic.ask]).toBeTruthy();
        const fact=lines["fact-"+pic.ask];
        expect(fact).toContain("A "+pic.ask+" ");
        const count={circle:"no",triangle:"3",rectangle:"4",square:"4"}[pic.ask];
        expect(fact).toContain(count+" corners");
        expect(fact).toContain(count+(pic.ask==="square"?" equal":" straight")+" sides");
        for(const mode of ["simple","moderate","difficult"]){
            for(const piece of R.create(pic,mode).choices) expect(lines[R.label(piece)]).toBeTruthy();
        }
    }
});

it("matches Shape Escape speech and cancels stale instructions",()=>{
    const spoken=[];
    const window={addEventListener(){},SpeechSynthesisUtterance:class {
        constructor(text){this.text=text;}
    },speechSynthesis:{speak:line=>spoken.push(line),cancel(){}}};
    const voice=runInNewContext(read("shape-picture-builder/voice.js")+"\nPictureVoice",{
        window,document:{hidden:false},SpeechSynthesisUtterance:window.SpeechSynthesisUtterance
    });
    voice.play("help",()=>voice.play("rotate"));
    const previous=spoken[0].onend;
    voice.play("circle");
    previous();
    expect(spoken).toHaveLength(2);
    expect(spoken[1]).toMatchObject({text:"Circle.",rate:.84,pitch:1.08});
});
