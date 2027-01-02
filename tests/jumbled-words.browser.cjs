// Serve docs locally. Pass the base URL and optionally CHROME_PATH and SCREENSHOTS.
const assert = require("node:assert/strict");
const { chromium, webkit, firefox } = require("playwright");
const base = process.argv[2] || "http://127.0.0.1:8986/";
const route = new URL("jumbled-words/", base).href;

async function run(engine) {
    const browser = await engine.launch(engine === chromium && process.env.CHROME_PATH ?
        { executablePath: process.env.CHROME_PATH } : {});
    try {
        const page = await browser.newPage({ hasTouch: true, reducedMotion: "reduce" });
        const errors = [];
        page.setDefaultTimeout(5000);
        page.on("pageerror", err => errors.push(err.message));
        page.on("response", res => { if (res.status() >= 400) errors.push(res.url()); });
        await page.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
        const resize = (width,height) => page.setViewportSize({width,height});
        const capture = async name => {
            if (process.env.SCREENSHOTS && engine === chromium)
                await page.screenshot({path: process.env.SCREENSHOTS + "/" + name + ".png"});
        };
        async function open(mode) {
            await page.goto(route + "?mode=" + mode);
            await page.evaluate(() => {
                window.lines = [];
                FuNumberNarration.speak = (text, options) => { lines.push(text); options?.onFinish?.(true); };
                window.played = 0;
                const complete = FuNumberProgress.complete;
                FuNumberProgress.complete = () => { played++; complete(); };
                const timeout = window.setTimeout;
                window.setTimeout = (fn, delay, ...args) => timeout(fn, delay >= 300 ? 40 : delay, ...args);
            });
            await page.tap(".direct-play-welcome button");
            await page.waitForSelector("#tray button");
        }
        await resize(390,844);
        await page.goto(route);
        assert(await page.isVisible("#setup"));
        const video = page.locator("#guide video");
        assert.equal(await video.evaluate(v => v.currentSrc), "");
        await page.tap("#help");
        assert(await video.isVisible());
        assert(await video.locator("source").getAttribute("src"));
        if (engine === chromium && process.env.CHROME_PATH) {
            await video.evaluate(v => v.play());
            await page.waitForFunction(() => document.querySelector("video").currentTime > .25);
            assert(await video.evaluate(v => v.duration <= 20 && !v.muted && v.webkitAudioDecodedByteCount > 0));
        }
        await page.tap(".guide-heading button");
        await page.waitForFunction(() => {
            const v = document.querySelector("video");
            return v.paused && v.currentTime === 0;
        });
        await page.evaluate(() => localStorage.setItem("funumber:challenge:word-wheels:simple", "2"));
        await page.tap('[data-mode="simple"]');
        await page.tap(".ray-continue");
        await open("simple");
        assert.equal(await page.textContent("#tray"), "TAC");
        await page.tap("#hear");
        assert.match(await page.evaluate(() => lines.at(-1)), /spell cat/i);
        await page.tap("#mute");
        const length = await page.evaluate(() => lines.length);
        await page.tap("#tray button");
        await page.tap("#tray button");
        assert.equal(await page.textContent(".marked"), "C");
        assert.equal(await page.evaluate(() => lines.length), length);
        await page.tap("#reset");
        await page.tap("#mute");
        await capture("simple");
        await page.locator("#tray button").last().press("Enter");
        assert.equal(await page.textContent("#slots"), "C");
        await page.tap("#undo");
        assert.equal(await page.textContent("#slots"), "");
        const box = await page.locator("#tray button").last().boundingBox();
        await page.mouse.move(box.x+12,box.y+12);
        await page.mouse.down();
        await page.mouse.move(2,2,{steps:5});
        await page.mouse.up();
        assert.equal(await page.textContent("#slots"), "");
        await page.mouse.move(box.x+12,box.y+12);
        await page.mouse.down();
        await page.mouse.move(100,150,{steps:5});
        await page.dispatchEvent("#stage","pointercancel");
        await page.mouse.up();
        assert.equal(await page.locator(".ghost").count(),0);
        assert.equal(await page.textContent("#slots"), "");
        await page.tap("#reset");

        for (const [mode,count] of [["simple",5],["moderate",8],["difficult",10]]) {
            if (mode !== "simple") await open(mode);
            if (mode === "difficult") {
                const original = await page.textContent("#tray");
                for (const size of [[320,568],[390,844],[568,320],[844,390],[768,1024],[1280,800]]) {
                    await resize(...size);
                    await page.waitForTimeout(80);
                    assert.equal(await page.textContent("#tray"),original);
                    const outside = await page.evaluate(() => [...document.querySelectorAll("#clue,#hear,#slots .place,#tray button,.actions button:not([hidden])")].filter(el => {
                        const r = el.getBoundingClientRect();
                        return r.width < 47.9 || r.height < 47.9 || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight;
                    }).map(el => [el.outerHTML.slice(0,60),el.getBoundingClientRect().toJSON()]));
                    assert.deepEqual(outside,[],engine.name()+" "+size+" "+JSON.stringify(outside));
                    await capture("difficult-"+size[0]);
                }
                await resize(844,390);
                while (await page.locator("#tray button").count()) await page.tap("#tray button");
                await page.tap("#check");
                await page.tap("#hint");
                assert(await page.isVisible(".marked"));
                await page.tap("#reset");
            }
            if (mode === "moderate") {
                await resize(1280,800);
                await capture("moderate");
                await page.locator("#tray button").first().dragTo(page.locator("#slots .place").last());
                assert.equal((await page.textContent("#slots")).length,1);
                await page.tap("#reset");
            }
            const seen = new Set();
            for (let i=1;i<=count;i++) {
                await page.waitForFunction(n => document.querySelector("#round").textContent.startsWith("Word "+n+" of "),i);
                const target = (await page.getAttribute("#clue", "alt")).toUpperCase();
                assert(!seen.has(target), mode + " repeated " + target + " in round " + i);
                seen.add(target);
                await page.evaluate(({mode, target}) => {
                    for (const letter of target) {
                        const block = [...document.querySelectorAll("#tray button")].find(b => b.textContent === letter);
                        block.click();
                        if (!document.querySelector("#tray button")) block.click();
                    }
                    if (mode === "difficult") {
                        document.querySelector("#check").click();
                        document.querySelector("#check").click();
                    }
                },{mode, target});
            }
            await page.waitForSelector(".ray-final[open]");
            assert.deepEqual(await page.locator(".review button").allTextContents(), [...seen]);
            assert.equal(await page.evaluate(() => played),1);
            assert.equal(await page.locator(".ray-star-next").getAttribute("href"),base+"memory-box/?mode="+mode);
            assert(await page.evaluate(() => [...document.querySelectorAll(".ray-final .ray-star-actions > :not([hidden]), .review")].every(el => el.getBoundingClientRect().bottom <= innerHeight)));
            await page.tap(".review button");
            assert.equal(await page.evaluate(() => lines.at(-1)), (await page.textContent(".review button")).toLowerCase());
            await capture("review-"+mode);
            await page.reload();
            assert.equal(await page.evaluate(level => FuNumberProgress.modeStars("jumbled-words",level),mode),3);
            await page.tap(".direct-play-welcome button");
            await page.tap("#change", {timeout: 13000}); // Shared welcome has a 10s speech fallback after reload.
            await page.click(".main-nav a");
            await page.waitForURL(url => url.pathname === new URL(base).pathname);
            await page.click("#open-star-card");
            const row = page.locator("#star-card tr").filter({hasText:"Jumbled Words"});
            assert((await row.textContent()).includes("★★★"));
            assert.equal(await page.evaluate(() => FuNumberProgress.modeStars("word-wheels","simple")),2);
            console.log(engine.name(), mode, "passed");
        }
        assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
}
for (const engine of [chromium, webkit, firefox]) run(engine).catch(error => { console.error(engine.name(), error.stack); process.exitCode = 1; });
