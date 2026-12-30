// Serve docs locally and pass its URL. Set CHROME_PATH to use an installed Chrome.
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const url = process.argv[2] || "http://127.0.0.1:8986/";

async function checkRoutes(page) {
    // Step just the walk frames synchronously, checking every stop before navigation.
    const count = await page.evaluate(() => {
        const road = document.querySelector(".map-road-sand");
        const ray = document.querySelector(".map-penguin");
        const stops = [...document.querySelectorAll(".game-list-card")];
        const origin = road.ownerSVGElement.getBoundingClientRect();
        const raf = window.requestAnimationFrame;
        const queue = [];
        let now = performance.now();
        window.requestAnimationFrame = callback => queue.push(callback);
        try {
            for (const stop of stops) {
                stop.click();
                const end = stop.querySelector(".map-entrance").getBoundingClientRect();
                for (let i = 0; i < 800 && !stop.hasAttribute("data-arrived"); i++) {
                    if (!queue.length) throw Error("No walk to " + stop.href);
                    queue.shift()(now += 40);
                    const x = parseFloat(ray.style.left), y = parseFloat(ray.style.top);
                    if (!road.isPointInStroke(new DOMPoint(x, y))) throw Error("Off path " + stop.href);
                }
                const dx = parseFloat(ray.style.left) - (end.left + end.width / 2 - origin.left);
                const dy = parseFloat(ray.style.top) - (end.top + end.height / 2 - origin.top);
                if (!stop.hasAttribute("data-arrived") || Math.hypot(dx,dy) > 1)
                    throw Error("Missed " + stop.href);
            }
            window.dispatchEvent(new Event("pagehide"));
        } finally { window.requestAnimationFrame = raf; }
        return stops.length;
    });
    assert.equal(count, 23);
}

async function run(engine) {
    const browser = await engine.launch(engine === chromium && process.env.CHROME_PATH
        ? {executablePath:process.env.CHROME_PATH} : {});
    try {
        const errors = [];
        const page = await browser.newPage({isMobile:true,hasTouch:true});
        page.setDefaultTimeout(4000);
        page.on("pageerror",e => errors.push(e.message));
        await page.route("**/*",r => r.request().url().startsWith(url) ? r.continue() : r.abort());
        async function resize(width,height) {
            await page.setViewportSize({width,height});
            await page.waitForTimeout(250);
        }
        async function shot(name) {
            if(process.env.SHOTS && engine === chromium)
                await page.screenshot({path:process.env.SHOTS+"/"+name+".png"});
        }
        for (const [width,height] of [[812,289],[667,320],[740,360],[375,667],[390,844],[844,390],[320,568],[568,320],[430,932],[932,430]]) {
            await resize(width,height);
            await page.goto(url);
            await page.waitForTimeout(350);
            await shot("mobile"+width);
            assert(await page.isVisible("#quick-match"));
            assert.equal(await page.locator(".bend").count(),width>height?3:0);
            assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
            const overlaps = await page.evaluate(()=>{
                const boxes = [...document.querySelectorAll("#quick-match,#start-playing,#map-hear-ray,#open-star-card,.game-list-card,.mini")]
                    .map(el=>el.getBoundingClientRect());
                return boxes.some((a,i)=>boxes.slice(i+1).some(b=>a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top));
            });
            assert(!overlaps,"Overlapping cards at "+width);
            await page.tap("#quick-match");
            await page.waitForSelector("#match-dialog[open]");
            assert(await page.evaluate(()=>document.querySelector("#grid").getBoundingClientRect().bottom <= innerHeight));
            await page.tap("#match-dialog form button");
            await checkRoutes(page);
            console.log(engine.name(),width,"all stops passed");
        }
        await resize(390,844);
        await page.goto(url);
        await page.tap("#quick-match");
        const targets=page.locator("#grid td").filter({hasText:"5"});
        await targets.first().tap();
        await resize(844,390);
        assert.equal(await page.locator("#grid [aria-selected=true]").count(),1);
        await targets.nth(1).tap();
        await targets.nth(2).tap();
        await page.waitForSelector(".quest .result a");
        await page.tap(".quest .result button");
        await page.tap("#match-dialog form button");
        await page.tap("#open-star-card");
        await page.waitForSelector("#star-card[open]");
        await page.keyboard.press("Escape");
        await page.locator(".pieces button").evaluateAll(buttons=>buttons.forEach(b=>b.click()));
        await page.waitForSelector("#try-build-a-number [data-win]");
        await page.tap(".word-choice[data-value='8']");
        await page.waitForSelector("#try-spell-the-number [data-win]");
        for(const n of [2,4,6]){
            await page.tap('[aria-label="Hop to '+n+'"]');
            await page.waitForTimeout(600);
        }
        await page.waitForSelector("#try-skipping-frog [data-win]");
        await resize(390,844);
        await resize(844,390);
        assert.equal(await page.locator(".mini [data-win]").count(),3);
        await resize(390,844);
        await page.locator(".game-list-card").last().tap();
        await resize(844,390);
        await page.waitForURL("**/memory-box-team/");
        assert.deepEqual(errors,[]);
        console.log(engine.name(),"rotation, puzzles, Star Card and navigation passed");
    } finally { await browser.close(); }
}
Promise.all([run(chromium),run(webkit)]).catch(e=>{console.error(e);process.exitCode=1});
