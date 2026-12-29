// Serve docs/ locally, then pass its base URL. Set ENGINE=webkit to repeat in WebKit.
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const url = new URL("memory-box-team/", process.argv[2] || "http://127.0.0.1:8988/").href;
const screens = [[568,320],[320,568],[844,390],[390,844],[1366,768],[768,1024],[1024,768],[768,1366]];
const modes = ["easy","moderate","difficult","super"];

function checkLayout(stage) {
    const check = (ok, message) => { if (!ok) throw Error(stage + " " + message); };
    const box = node => node.getBoundingClientRect();
    const visible = node => {
        const b = box(node);
        check(b.width > 0 && b.height > 0 && b.top >= -1 && b.left >= -1 &&
            b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1, node.className + node.id + " " + JSON.stringify(b));
    };
    const doc = document.documentElement;
    check(!scrollY && doc.scrollHeight <= innerHeight + 1 && doc.scrollWidth <= innerWidth + 1,
        "page overflow " + [scrollY,doc.scrollWidth,doc.scrollHeight]);
    document.querySelectorAll(".game-title, #status, #hear, #help, #reset, #change, #action, #grid, .memory-tile, #scores li, #countdownBar:not([hidden]), #wheelFrame:has(#wheel:not([hidden])), #target:not(:empty)").forEach(visible);
    for (const node of document.querySelectorAll(".memory-tile, #scores li, #action, .prompt, .turn-panel")) {
        check(node.scrollWidth <= node.clientWidth + 2 && node.scrollHeight <= node.clientHeight + 2,
            node.className + node.id + " overflow " + [node.textContent,node.scrollWidth,node.clientWidth,node.scrollHeight,node.clientHeight]);
    }
    if (document.querySelector("#mode").value === "super") {
        const assignments = document.querySelectorAll("#scores .assignment");
        check(assignments.length === Number(document.querySelector("#teamCount").value), "missing assignment");
        for (const badge of assignments) {
            visible(badge);
            const score = badge.parentElement.querySelector("span");
            check(parseFloat(getComputedStyle(badge).fontSize) >= 1.5 * parseFloat(getComputedStyle(score).fontSize), "small assignment");
            check(box(badge).right <= box(score).left && score.scrollWidth <= score.clientWidth + 1, "crowded assignment");
        }
    }
    const cards = [...document.querySelectorAll(".memory-tile")];
    check(cards.length === ({easy:4,moderate:6,difficult:9,super:81})[document.querySelector("#mode").value], "card count");
    const b = box(cards.at(-1));
    check(cards.at(-1).contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)), "last card covered");
    return box(document.querySelector("#grid")).toJSON();
}

async function run() {
    const browser = process.env.ENGINE === "webkit" ? await webkit.launch()
        : await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {});
    const errors = [];
    try {
        const page = await browser.newPage({reducedMotion:"reduce"});
        page.on("pageerror", e => errors.push(e.message));
        await page.route("**/*", route => route.request().url().startsWith(new URL(url).origin + "/") ? route.continue() : route.abort());
        await page.addInitScript(() => {
            if (window.speechSynthesis) speechSynthesis.speak = () => {};
            const now = Date.now();
            window.offset = 0;
            Date.now = () => now + window.offset;
        });
        await page.goto(url);
        await page.click("#help");
        await page.click("#instructions button");
        let total = 0;
        for (const [width,height] of screens) {
            await page.setViewportSize({width,height});
            for (const mode of modes) for (const count of [2,3,4,5]) {
                const id = [width,height,mode,count].join("-");
                const capture = async stage => {
                    if (process.env.SHOTS && count === 5 && ["super","easy","difficult"].includes(mode))
                        await page.screenshot({path:process.env.SHOTS + "/" + id + "-" + stage + ".png"});
                };
                try {
                    await page.selectOption("#teamCount",String(count));
                    await page.selectOption("#mode",mode);
                    await page.click("#setup button");
                    assert.equal(await page.locator("#scores li").count(),count);
                    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
                    const initial = await page.evaluate(checkLayout,"ready");
                    const fullMatch = width === 1366 && count === 2;
                    for (let turn = 0; turn < (fullMatch && mode !== "super" ? count : 1); turn++) {
                        if (turn) await page.click("#action");
                        await page.click("#action");
                        const seconds = mode === "super" ? 20 : 10;
                        assert.equal(await page.textContent("#timeLeft"),String(seconds));
                        assert.deepEqual(await page.evaluate(checkLayout,"preview"),initial);
                        const cards = await page.locator(".memory-tile").allTextContents();
                        assert(!cards.includes("?"));
                        if (!turn) await capture("preview");
                        await page.evaluate(s => { window.offset += s * 1000; },seconds);
                        await page.waitForSelector("#action:enabled");
                        assert.deepEqual(await page.evaluate(checkLayout,"spin"),initial);
                        assert.equal(await page.locator(".memory-tile[data-concealed]").count(),cards.length);
                        for (let round = 0; round < (fullMatch ? (mode === "super" ? 9 : cards.length) : 1); round++) {
                            await page.click("#action");
                            await page.waitForSelector(".memory-tile:enabled");
                            for (let pick = 0; pick < (mode === "super" ? count : 1); pick++) {
                                assert.deepEqual(await page.evaluate(checkLayout,"guess"),initial);
                                assert.equal(await page.locator("#scores [aria-current]").count(),1);
                                if (!turn && !round && !pick) await capture("guess");
                                const target = await page.textContent("#target");
                                const row = mode === "super" ? Number(target.match(/Row (\d)/)[1])-1 : 0;
                                const index = cards.indexOf(target.split("Find ")[1],row*9);
                                assert(index >= 0);
                                await page.locator(".memory-tile").nth(index).click();
                                assert.equal(await page.locator(".memory-tile[data-recalled]").count(),round*(mode === "super" ? count : 1)+pick+1);
                            }
                        }
                    }
                    if (fullMatch) {
                        assert.match(await page.textContent("#resultTitle"),/Tie/);
                        await page.click("#replay");
                    } else {
                        await page.click("#reset");
                        assert.match(await page.textContent("#action"),/Start/);
                        await page.click("#change");
                    }
                    assert(await page.isVisible("#setup"));
                    total++;
                } catch (e) { console.error(id); throw e; }
            }
            console.log(width,height,total,"passed so far");
        }
        assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
