import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {expect,it} from "vitest";
const load=createRequire(import.meta.url);
const A=load("../docs/build-an-alphabet/letters.js");
const R=load("../docs/build-an-alphabet/rules.js");
const read=name=>readFileSync(new URL("../docs/"+name,import.meta.url),"utf8");

function solve(s){
    for(let n=0;n<6&&!R.complete(s);n++){
        const clue=R.hint(s);
        if(clue.special){
            expect(R.transform(s,clue.special)).toBe(true);
            continue;
        }
        const {piece,slot}=clue;
        const target=s.target[slot];
        const wrong=s.pieces.findIndex(p=>p.part.key!==target.key);
        if(wrong>=0)expect(R.place(s,wrong,slot)).toBe(false);
        if(clue.turn)expect(R.place(s,piece,slot)).toBe(false);
        for(let k=0;k<4&&s.pieces[piece].turn;k++)R.rotate(s,piece);
        expect(R.place(s,piece,slot)).toBe(true);
        expect(R.place(s,piece,slot)).toBe(false);
        s.moves.pop();
        expect(R.filled(s,slot)).toBe(false);
        expect(R.place(s,piece,slot)).toBe(true);
    }
    expect(R.complete(s)).toBe(true);
    expect(R.hint(s)).toBeNull();
}
for(const mode of Object.keys(R.goals)){
    it.each(A.letters)("builds %s in "+mode,letter=>{
        const s=R.create({letter,type:"build"},mode);
        expect(A.word(letter)[0]).toBe(letter);
        expect(A.act(letter)).toContain('data-letter="'+letter+'"');
        expect(s.pieces.length-s.target.length).toBe({simple:0,moderate:2,difficult:3}[mode]);
        for(const {part} of s.pieces){
            if(!part.length||s.target.includes(part))continue;
            for(const target of s.target.filter(t=>t.kind===part.kind)){
                expect(Math.abs(target.length-part.length)).toBeGreaterThanOrEqual(10);
            }
        }
        if(mode==="simple") expect(s.pieces.every(p=>!p.turn)).toBe(true);
        solve(s);
        expect(R.create({letter},mode).moves).toEqual([]);
    });
    it("uses unique letters and reachable star goals in "+mode,()=>{
        const book=new Set();
        for(let i=0;i<40;i++){
            const rounds=R.session(mode,book);
            const letters=rounds.map(r=>r.letter);
            expect(new Set(letters).size).toBe(R.goals[mode][2]);
            if(mode==="simple"&&!i)expect(letters).toEqual([..."LTIHE"]);
            if(mode!=="simple")expect(rounds.some(r=>r.type==="repair")).toBe(true);
            if(mode==="difficult")expect(rounds.some(r=>r.type==="magic")).toBe(true);
            rounds.forEach((r,j)=>{
                if(r.from)expect(r.from).toBe(letters[j-1]);
                book.add(r.letter);
            });
        }
        expect(book.size).toBe(26);
    });
}
it.each(R.pairs)("transforms %s",pair=>{
    const s=R.create({from:pair[0],letter:pair[1],type:"magic"},"difficult");
    expect(s.fixed.length).toBeGreaterThan(0);
    solve(s);
});
it.each([...R.repairs])("repairs %s",letter=>{
    const s=R.create({letter,type:"repair"},"moderate");
    expect(s.fixed).toHaveLength(s.target.length-1);
    solve(s);
});
it("accepts interchangeable standing lines",()=>{
    const h=R.create({letter:"H"},"simple");
    expect(R.place(h,0,1)).toBe(true);
    expect(R.place(h,1,0)).toBe(true);
});
it("connects the map, direct URL and next game with on-demand video and text instructions",()=>{
    const url="https://www.funumbergames.com/build-an-alphabet/";
    const page=read("build-an-alphabet/index.html");
    expect(page).toContain('rel="canonical" href="'+url+'"');
    expect(page).toContain("direct-play.js");
    expect(page).not.toMatch(/noindex/i);
    expect(page).toContain("how-to-play-clip.js");
    expect(page).toContain('<source data-src="how-to-play.mp4?v=ray"');
    expect(page).toContain('src="how-to-play.vtt"');
    expect(read("build-an-alphabet/how-to-play.vtt")).toMatch(/Simple[\s\S]*Moderate[\s\S]*Difficult/);
    expect(read("sitemap.xml").split("<loc>"+url+"</loc>")).toHaveLength(2);
    expect(read("equation/equation-game.js")).toContain("../build-an-alphabet/");
    expect(read("build-an-alphabet/game.js")).toContain("../spell-the-number/");
});
