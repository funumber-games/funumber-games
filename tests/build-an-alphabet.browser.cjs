// Serve docs locally and pass the base URL to this script. Requires Playwright.
const {chromium,webkit,firefox}=require("playwright");
const assert=require("node:assert/strict");
const base=process.argv[2],url=base+"build-an-alphabet/";
const output=process.env.a||".";
async function check(browser,engine,mode,width,height){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:engine!=="firefox"&&width<1000});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400)errors.push(r.url())});
    try{
        await page.addInitScript(()=>{
            window.lines=[];
            Object.defineProperty(window,"speechSynthesis",{value:{cancel(){},speak(u){
                lines.push(u.text);
                setTimeout(()=>u.dispatchEvent(new Event("end")),0);
            }}});
        });
        await page.goto(url+"?mode="+mode);
        await page.evaluate(()=>{
            const create=LetterGame.create;
            LetterGame.create=(...args)=>window.puzzle=create(...args);
            localStorage.setItem("funumber:challenge:build-a-number:simple","2");
        });
        await page.tap(".direct-play-welcome button");
        await page.waitForSelector("#play");
        assert.equal(await page.locator("#play #book").count(),1);
        assert.equal(await page.textContent("#reset"),"Start / Reset");
        await page.tap("#book");await page.tap("#album .instruction-close");
        await page.tap("#help");await page.tap("#guide button");
        const goals=await page.evaluate(m=>LetterGame.goals[m],mode);
        for(let n=1;n<=goals[2];n++){
            await page.waitForSelector("#play");
            const dims=await page.evaluate(()=>{
                const box=id=>document.querySelector(id).getBoundingClientRect();
                return {w:document.documentElement.scrollWidth-innerWidth,b:Math.ceil(box("#change").bottom-innerHeight),top:box(".status").top,nav:box("header").bottom};
            });
            assert(dims.w<=1&&dims.b<=1&&dims.top>=dims.nav-1,JSON.stringify(dims));
            if(n===1){
                const pieces=await page.locator("#tray [data-piece]").count();
                assert.equal(await page.locator(".piece-turn").count(),mode==="simple"?0:pieces);
                if(mode!=="simple"){
                    await page.tap('[data-turn="0"]');
                    assert.equal(await page.getAttribute('[data-piece="0"]',"aria-pressed"),"true");
                    await page.tap("#reset");
                }
            }
            if(n===1&&mode==="simple"){
                await page.tap("#tray button");
                const landscape = {width: Math.max(width, height), height: Math.min(width, height)};
                await page.setViewportSize(landscape);
                const pos=await page.evaluate(()=>{const p=new DOMPoint(23,46).matrixTransform(document.querySelector("#board").getScreenCTM());return [p.x,p.y]});
                await page.touchscreen.tap(...pos);
                assert.equal(await page.locator("#tray button:disabled").count(),1);
                await page.tap("#undo");
                assert.equal(await page.locator("#tray button:disabled").count(),0);
                await page.setViewportSize({width,height});
                await page.tap("#reset");
            }
            await page.evaluate(()=>{
                const q=s=>document.querySelector(s);
                for(let k=0;k<6&&!LetterGame.complete(puzzle);k++){
                    if(LetterGame.pending(puzzle)){q("#action").click();continue}
                    q("#hint").click();
                    for(let j=0;j<4&&LetterGame.hint(puzzle).turn;j++)q('#tray [aria-pressed="true"] + .piece-turn').click();
                    const t=puzzle.target[LetterGame.hint(puzzle).slot];
                    const pt=new DOMPoint(t.x,t.y).matrixTransform(q("#board").getScreenCTM());
                    q("#board").dispatchEvent(new MouseEvent("click",{clientX:pt.x,clientY:pt.y}));
                }
                if(!LetterGame.complete(puzzle))throw Error(puzzle.letter+" could not be placed");
                if(!q("#reward .act"))throw Error("Missing reward");
            });
            const rewardFits=await page.evaluate(()=>{
                const box=id=>document.getElementById(id).getBoundingClientRect();
                const art=box("reward"),board=box("board");
                return art.left>=board.right-1 && art.right<=document.querySelector(".stage").getBoundingClientRect().right &&
                    document.getElementById("reward").textContent.includes(Alphabet.word(puzzle.letter)) &&
                    box("change").bottom<=innerHeight+1;
            });
            assert(rewardFits,"Completed picture must sit beside the letter with all controls visible");
            // Chrome needs a short pause between cancellation and the next cue.
            await page.waitForFunction(()=>lines.at(-1)?.includes("You made the letter "+puzzle.letter+"! "+puzzle.letter+" for "+Alphabet.word(puzzle.letter)+"!"));
            if(goals.includes(n)){
                await page.waitForSelector("dialog.ray-star-dialog[open]");
                assert.equal(await page.evaluate(m=>FuNumberProgress.modeStars("build-an-alphabet",m),mode),goals.indexOf(n)+1);
                if(n===goals[2]){
                    assert((await page.getAttribute(".ray-star-next","href")).endsWith("/spell-the-number/?mode="+mode));
                    assert.equal(await page.locator(".parade .act").count(),n);
                    await page.waitForTimeout(900);
                    await page.screenshot({path:output+"/parade-"+mode+".png"});
                    break;
                }
                await page.click(".ray-continue");
            }
            await page.click("#next");
        }
        await page.getByRole("button",{name:"Alphabet Collection",exact:true}).click();
        await page.waitForSelector("#album[open]");
        await page.tap('#pages button[data-letter="L"]');
        await page.waitForSelector("#play:not([hidden]) #change");
        assert.equal(await page.textContent("#round"),"Letter L");
        await page.tap("#change");
        await page.goto(url);
        await page.tap("#collection");
        assert.equal(await page.locator("#pages button:not(.missing)").count(),goals[2]);
        await page.goto(base);
        await page.click("#open-star-card");
        const row=page.locator("#star-card tr").filter({hasText:"Build an Alphabet"});
        assert.equal((await row.locator("td").allTextContents()).slice(-3)[["simple","moderate","difficult"].indexOf(mode)],"★★★");
        assert.equal(await page.evaluate(()=>localStorage.getItem("funumber:challenge:build-a-number:simple")),"2");
        assert.deepEqual(errors,[]);
        console.log(engine,mode,"passed");
    }catch(e){console.error(engine,mode,e.message.slice(0,280),errors.slice(0,3));process.exitCode=1}
    finally{await page.close()}
}
(async()=>{
    for(const [name,engine] of Object.entries({chromium,webkit,firefox})){
        try{
            const browser=await engine.launch(name==="chromium"?{executablePath:process.env.CHROME_BIN||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"}:{});
            try{
                await Promise.all([check(browser,name,"simple",390,844),check(browser,name,"moderate",844,390),check(browser,name,"difficult",name==="chromium"?1280:768,name==="chromium"?800:1024)]);
            }finally{await browser.close()}
        }catch(e){console.error(name,e.message.slice(0,250));process.exitCode=1}
    }
})();
