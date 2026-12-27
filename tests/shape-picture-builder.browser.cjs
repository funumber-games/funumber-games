// Optional browser regression suite. Serve docs locally and run with Playwright and Chromium installed:
// node tests/shape-picture-builder.browser.cjs http://127.0.0.1:8000/
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const url = new URL("shape-picture-builder/", process.argv[2]).href;

async function checkControls(browser) {
    const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true});
    await page.addInitScript(() => {
        Math.random = () => 0; // Start with the house.
        window.cues = [];
        Object.defineProperty(window, "speechSynthesis", {value:{
            cancel(){},
            speak(line){
                window.cues.push(line.text);
                queueMicrotask(()=>line.dispatchEvent(new Event("end")));
            }
        }});
    });
    await page.goto(url + "?mode=simple");
    await page.tap(".direct-play-welcome button");
    const wall = page.locator('button[aria-label^="blue rectangle"]');
    const placed = () => page.locator("#tray button:disabled").count();
    const centre = () => page.evaluate(() => {
        const pt = new DOMPoint(150,149).matrixTransform(document.querySelector("#scene").getScreenCTM());
        return [pt.x,pt.y];
    });
    await page.waitForFunction(() => window.cues.includes("Let’s build a house!"));
    assert.deepEqual(await page.evaluate(() => window.cues), ["Welcome to Fun Number Games dot com! Let’s make pictures with shapes!", "Let’s build a house!"]);
    const box = await wall.boundingBox();
    const session = await page.context().newCDPSession(page);
    const touch = (type,x,y) => session.send("Input.dispatchTouchEvent", {
        type, touchPoints:type === "touchEnd" ? [] : [{x,y}]
    });
    const [x,y] = await centre();
    await touch("touchStart",box.x+20,box.y+20);
    await touch("touchMove",x,y+40);
    await touch("touchMove",x,y);
    await touch("touchEnd");
    assert.equal(await page.locator("svg.floating").count(),0);
    assert.equal(await placed(),1);
    await page.tap("#undo");
    assert.equal(await placed(),0);
    await wall.tap();
    await page.setViewportSize({width:844,height:390});
    await page.touchscreen.tap(...await centre());
    assert.equal(await placed(),1);
    await page.touchscreen.tap(...await centre());
    assert.equal(await placed(),0);
    await wall.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    assert.equal(await placed(),1);
    await page.click("#reset");
    assert.equal(await placed(),0);
    const start = await wall.boundingBox();
    await page.mouse.move(start.x+20,start.y+20);
    await page.mouse.down();
    await page.mouse.move(...await centre(),{steps:6});
    await page.mouse.up();
    assert.equal(await placed(),1);
    await page.click("#help");
    await page.click("#close");
    assert.equal(await placed(),1);
    await page.close();
}

async function checkBusDrag(browser) {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    await page.addInitScript(()=>Object.defineProperty(window,"speechSynthesis",{value:undefined}));
    await page.goto(url+"?mode=simple");
    await page.evaluate(()=>PictureRules.pictures.splice(0,15,PictureRules.pictures.find(p=>p.id==="bus")));
    await page.click(".direct-play-welcome button");
    const wheel=page.locator('#tray button[aria-label^="red circle"]:enabled').first();
    const floating=page.locator("svg.floating");
    const startWheel=async()=>{
        await wheel.hover();
        await page.mouse.down();
        const rect=await wheel.boundingBox();
        await page.mouse.move(rect.x+8,rect.y+8);
        assert.equal(await floating.count(),1);
    };
    // Simulate capture ending outside the tray before the mouse button is released.
    await page.evaluate(()=>document.addEventListener("gotpointercapture",e=>{
        window.releaseWheel=()=>e.target.releasePointerCapture(e.pointerId);
    },{once:true}));
    await startWheel();
    await page.evaluate(()=>window.releaseWheel());
    await page.mouse.move(5,5);
    await page.mouse.up();
    assert.equal(await floating.count(),0,"lost capture left a floating wheel");
    await startWheel();
    await page.evaluate(()=>window.dispatchEvent(new Event("blur")));
    assert.equal(await floating.count(),0,"blur left a floating wheel");
    await page.mouse.move(5,5);
    await page.mouse.up();
    for(const i of [0,3]){
        const colour=i===0?"gold":"blue";
        await page.click('#tray button[aria-label^="'+colour+' rectangle"]');
        await page.locator('[data-slot="'+i+'"]').press("Enter");
    }
    for(const i of [1,2]){
        await startWheel();
        const slot=await page.locator('[data-slot="'+i+'"]').boundingBox();
        await page.mouse.move(slot.x+slot.width/2,slot.y+slot.height/2);
        await page.mouse.up();
        assert.equal(await floating.count(),0);
    }
    await page.waitForSelector("#next",{timeout:5000});
    assert.equal(await floating.count(),0);
    assert.equal(await page.locator('[aria-label^="Placed circle"]').count(),2);
    await page.close();
}


async function checkSession(browser,mode,width,height) {
    const page = await browser.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:true,reducedMotion:"reduce"});
    const errors = [];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{ if(r.status()>=400) errors.push(r.url()); });
    await page.addInitScript(()=>Object.defineProperty(window,"speechSynthesis",{value:undefined}));
    const response = await page.goto(url+"?mode="+mode);
    assert.equal(response.status(),200);
    assert.doesNotMatch(response.headers()["x-robots-tag"] || "", /noindex/i);
    await page.reload();
    // Observe shuffled puzzles without exposing test state in the shipped game.
    await page.evaluate(()=>{
        const create = PictureRules.create;
        PictureRules.create = (...args) => window.puzzleUnderTest = create(...args);
    });
    await page.tap(".direct-play-welcome button");
    await page.waitForSelector("[data-piece]");
    const names = new Set();
    for(let n=1; n<=15; n++){
        names.add(await page.evaluate(()=>window.puzzleUnderTest.pic.id));
        const sample = await page.locator("#reference").evaluate(el =>
            Array.from(el.children,g=>[g.getAttribute("transform"),g.innerHTML]));
        assert(sample.length>0);
        if(mode==="difficult"){
            await page.tap("#check");
            await page.tap("#outline");
        }
        await page.evaluate(()=>{
            const state = window.puzzleUnderTest;
            const q = s => document.querySelector(s);
            if(document.documentElement.scrollWidth>innerWidth+1) throw Error("Horizontal overflow");
            for(const [j,t] of state.targets.entries()){
                const i = state.choices.findIndex((p,k)=>!PictureRules.used(state,k) && PictureRules.same(p,t));
                q('[data-piece="'+i+'"]').click();
                for(let k=0; k<4 && !PictureRules.fits(state.choices[i],t); k++) q("#rotate").click();
                const pt = new DOMPoint(t.x,t.y).matrixTransform(q("#scene").getScreenCTM());
                q("#scene").dispatchEvent(new MouseEvent("click",{clientX:pt.x,clientY:pt.y}));
                if(!PictureRules.filled(state,j)) throw Error(state.pic.name+" piece "+j);
            }
            if(!PictureRules.complete(state)) throw Error("Incomplete picture");
        });
        const built = await page.locator("#scene").evaluate(el =>
            Array.from(el.children,g=>[g.getAttribute("transform"),g.firstElementChild.innerHTML.replaceAll("paint","sample")]));
        assert.deepEqual(built,sample,mode+" sample differs from completed board");
        if([2,4,6].includes(n)){
            await page.waitForSelector("dialog.ray-star-dialog[open]");
            const key="funumber:challenge:shape-picture-builder:"+mode;
            assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),String(n/2));
            if(n===6) assert((await page.getAttribute(".ray-star-next","href")).endsWith("/shape-escape/?mode="+mode));
            await page.click(".ray-continue");
        }
        await page.waitForSelector("#next");
        await page.evaluate(()=>{
            const state=window.puzzleUnderTest;
            const t=state.targets.find(t=>PictureRules.label(t)===state.pic.ask);
            const scene=document.querySelector("#scene");
            const pt=new DOMPoint(t.x,t.y).matrixTransform(scene.getScreenCTM());
            scene.dispatchEvent(new MouseEvent("click",{clientX:pt.x,clientY:pt.y}));
            if(document.querySelector("#caption").textContent!==PictureVoice.lines["fact-"+state.pic.ask]) throw Error(state.pic.name+" quiz");
        });
        if(n<15) await page.evaluate(()=>{
            document.querySelector("#next").click();
            document.querySelector("#next").click();
        });
    }
    assert.equal(names.size,15);
    await page.click("#change");
    await page.click('[data-mode="simple"]');
    await page.click(".ray-continue");
    assert.equal(await page.innerText("#level"),"Simple");
    await page.goto(url+"../");
    await page.click("#open-star-card");
    const row=page.locator("#star-card tr").filter({hasText:"Shape Picture Builder"});
    const cells=await row.locator("td").allTextContents();
    assert.equal(cells.slice(-3)[["simple","moderate","difficult"].indexOf(mode)],"★★★");
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(mode,names.size,"pictures passed");
}

(async()=>{
    const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
    try {
        await checkControls(browser);
        await checkBusDrag(browser);
        await Promise.all([checkSession(browser,"simple",390,844),checkSession(browser,"moderate",844,390),
            checkSession(browser,"difficult",1280,800)]);
    } finally {
        await browser.close();
    }
})();
