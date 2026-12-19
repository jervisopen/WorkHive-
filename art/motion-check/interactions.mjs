// Drives every new interaction in a real browser and checks the results (and that nothing errors).
import { chromium } from "file:///C:/WorkHive/Freelansters/art/node_modules/playwright-core/index.mjs";
const SITE = "http://localhost:3000", OUT = process.argv[2], STATE = process.argv[3];
let fails = 0; const ok = (c, m) => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) fails++; };
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const ctx = await browser.newContext({ storageState: STATE, viewport: { width: 1280, height: 860 } });
const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e)));

// Post a job: pills by mouse and keyboard, busy submit, drawn tick
await page.goto(SITE + "/FindJobs/PostJobs", { waitUntil: "networkidle" });
await page.click("label.og-opt:has-text('Design & Art')");
ok(await page.isChecked("input[name=category][value='Design & Art']"), "category pill selects by click");
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/postjob-pills.png`, clip: { x: 0, y: 380, width: 1280, height: 420 } });
await page.focus("input[name=category][value='Design & Art']"); await page.keyboard.press("ArrowRight");
ok(await page.isChecked("input[name=category][value='Business & Finance']"), "arrow keys move the selection");
ok((await page.locator(".og-pill").count()) >= 2, "selected pills carry the ink indicator");
await page.click("label.og-opt:has-text('1 to 4 weeks')");
await page.fill("#pj-title", `Motion test job ${Date.now() % 10000}`);
await page.fill("input[name=price]", "4200");
await page.fill("textarea[name=description]", "A quick test job posted while checking the new option pills.");
await page.click("button[type=submit]");
await page.waitForSelector("text=Your job is posted.", { timeout: 8000 }); ok(true, "the job posts with the chosen pills");

// Find jobs: duration pill, segmented sort, checkbox, cards glide
await page.goto(SITE + "/FindJobs", { waitUntil: "networkidle" });
const before = await page.locator(".list > li").count();
await page.click(".sort label.og-opt:has-text('Oldest')"); await page.waitForTimeout(500);
ok(page.url().includes("sort=oldest"), "segmented sort switches to oldest");
await page.click("label.check:has-text('Design & Art')"); await page.waitForTimeout(600);
const after = await page.locator(".list > li").count();
ok(after > 0 && after <= before, `category filter narrows the list (${before} → ${after})`);
await page.screenshot({ path: `${OUT}/findjobs.png`, clip: { x: 0, y: 300, width: 1280, height: 520 } });
const durPill = page.locator(".filters label.og-opt").nth(1);
if (await durPill.count()) { await durPill.click(); await page.waitForTimeout(400); ok(page.url().includes("duration="), "duration pill filters"); }

// Log in page: tab indicator + form swap (logged-out context)
const anon = await browser.newContext({ viewport: { width: 1280, height: 860 } }); const lp = await anon.newPage(); lp.on("pageerror", (e) => errs.push(String(e)));
await lp.goto(SITE + "/Login?as=freelancer", { waitUntil: "networkidle" });
await lp.click("button[role=tab]:has-text('Sign up')"); await lp.waitForTimeout(600);
ok(await lp.isVisible("#su-first"), "Sign up tab swaps in the sign-up form");
ok((await lp.locator(".tab-ink").count()) === 1, "one tab indicator");
await lp.screenshot({ path: `${OUT}/login-signup.png` });
await lp.click("button[role=tab]:has-text('Log in')"); await lp.waitForTimeout(600);
await lp.fill("#log-email", "nobody@example.com"); await lp.fill("#log-pass", "wrong-password");
await lp.route((u) => u.pathname === "/Login" && true, async (r) => { if (r.request().method() !== "POST") return r.continue(); await new Promise((x) => setTimeout(x, 900)); await r.continue(); }); if (0) await lp.route("**/x", async (r) => { await new Promise((x) => setTimeout(x, 900)); await r.continue(); });
await lp.click("button[type=submit]"); await lp.waitForTimeout(200);
ok(await lp.locator("button[type=submit][aria-busy=true] .ab-spin").count() === 1, "log in button shows a spinner while waiting");
await lp.screenshot({ path: `${OUT}/login-busy.png`, clip: { x: 640, y: 300, width: 640, height: 300 } });
await lp.waitForTimeout(1500);

// Dashboard: tabs slide, confirm swaps, toast
await page.goto(SITE + "/Dashboard", { waitUntil: "networkidle" });
await page.click("button[role=tab]:has-text('Working')"); await page.waitForTimeout(600);
ok(await page.isVisible("#panel-working"), "dashboard Working tab swaps in");
await page.click("button[role=tab]:has-text('Hiring')"); await page.waitForTimeout(600);
const close = page.locator("button:has-text('Close job')").first();
if (await close.count()) {
  await close.click(); await page.waitForTimeout(400);
  ok(await page.isVisible(".confirm .q"), "confirm question swaps in");
  await page.click(".confirm button:text-is('Close job')"); await page.waitForTimeout(900);
  ok(await page.isVisible(".toast"), "a toast reports the result");
  await page.screenshot({ path: `${OUT}/dash-toast.png` });
}

// Reduced motion: the board is finished straight away and sections are visible
const rm = await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: "reduce" }); const rp = await rm.newPage(); rp.on("pageerror", (e) => errs.push(String(e)));
await rp.goto(SITE + "/", { waitUntil: "networkidle" });
await rp.locator("#board-title").scrollIntoViewIfNeeded(); await rp.waitForTimeout(500);
ok((await rp.locator("[data-phase]").first().getAttribute("data-phase")) === "done", "reduced motion: board is finished at once");
ok((await rp.locator(".scene").count()) === 0, "reduced motion: no landing scene");
const op = await rp.evaluate(() => getComputedStyle(document.querySelector(".fb-row .cell")).opacity);
ok(op === "1", "reduced motion: board text fully visible");
await rp.locator(".way").first().scrollIntoViewIfNeeded(); await rp.waitForTimeout(800);
const wo = await rp.evaluate(() => getComputedStyle(document.querySelector(".way")).opacity);
ok(Number(wo) > 0.95, `reduced motion: revealed sections visible (${wo})`);

ok(errs.length === 0, "no page errors " + errs.join(" | "));
await browser.close(); console.log(fails ? `${fails} FAILED` : "ALL PASSED"); process.exit(fails ? 1 : 0);
