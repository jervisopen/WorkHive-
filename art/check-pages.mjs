// Photographs every page of the running site with its riso piece, at desktop and phone width.
import { chromium } from "playwright-core";
const SEED = process.env.SEED_JOB || "j1";
const ROUTES = [["home", "/"], ["jobs", "/FindJobs"], ["job", "/FindJobs/" + SEED], ["dash", "/Dashboard"], ["dashw", "/Dashboard?tab=working"], ["post", "/FindJobs/PostJobs"], ["people", "/FindFreelancer"], ["profile", "/FindFreelancer/Profile"], ["hired", "/FindFreelancer/GetHired"], ["login", "/Login"], ["logout", "/Logout"], ["lost", "/no-such-page"]];
const only = process.argv[2]?.split(",");
const browser = await chromium.launch({ executablePath: process.env.ANIDOODLE_BROWSER });
for (const [label, vw, vh, reduce, wait] of [["desk", 1440, 900, false, 3600], ["phone", 375, 812, true, 1500]]) {
  const ctx = await browser.newContext({ storageState: process.env.STATE || undefined, viewport: { width: vw, height: vh }, deviceScaleFactor: label === "phone" ? 2 : 1, reducedMotion: reduce ? "reduce" : "no-preference" });
  for (const [name, path] of ROUTES) {
    if (only && !only.includes(name)) continue;
    const page = await ctx.newPage(); const errs = [];
    page.on("pageerror", (e) => errs.push(String(e).slice(0, 160)));
    await page.route("**/Logout", async (r) => { if (r.request().resourceType() === "fetch" || r.request().resourceType() === "xhr") { await new Promise((ok) => setTimeout(ok, 8000)); } await r.continue(); });
    await page.goto("http://localhost:3000" + path, { waitUntil: "domcontentloaded" });
    if (name === "home") await page.evaluate(() => window.scrollTo(0, 360));
    await page.waitForTimeout(wait);
    const info = await page.evaluate(() => [...document.querySelectorAll("figure canvas")].map((c) => { const r = c.getBoundingClientRect(); return `${c.width}x${c.height}@${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}css`; }));
    await page.screenshot({ path: `out/pages/${label}-${name}.png` });
    console.log(label, name, info.join(" | ") || "NO ART", errs.length ? "ERR " + errs.join(";") : "");
    await page.close();
  }
  await ctx.close();
}
await browser.close();
