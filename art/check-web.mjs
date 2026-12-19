// Loads the bundled riso.js in a real page and photographs the pull and the loop.
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
const [piece = "home", width = "1160", mode = ""] = process.argv.slice(2);
const js = readFileSync("../Client/src/art/riso.js", "utf8");
const html = `<!doctype html><body style="margin:0;background:#faf9f7"><div style="width:${width}px;aspect-ratio:var(--ar)"><canvas id=c style="width:100%;display:block"></canvas></div>
<script type=module>${js.replace(/export\s*\{[^}]*\};?\s*$/, "")}
const P = ${"__PIECES__"}; window.go = () => { const p = P["${piece}"]; document.querySelector("div").style.setProperty("--ar", p.W + "/" + p.H); window.t0 = performance.now(); return mountRiso(document.getElementById("c"), p); }; window.ready = true;</script>`;
// re-export the bundle's names by reading its export clause
const exp = js.match(/export\s*\{([^}]*)\}/)[1].split(",").map((s) => s.trim().split(/\s+as\s+/));
const alias = Object.fromEntries(exp.map(([a, b]) => [b ?? a, a]));
const page_html = html.replace("mountRiso(", alias.mountRiso + "(").replace("__PIECES__", alias.PIECES);
const browser = await chromium.launch({ executablePath: process.env.ANIDOODLE_BROWSER });
const page = await browser.newPage({ viewport: { width: Number(width) + 40, height: 900 }, deviceScaleFactor: 1, reducedMotion: mode === "reduce" ? "reduce" : "no-preference" });
const errs = []; page.on("pageerror", (e) => errs.push(String(e))); page.on("console", (m) => (m.type() === "error" || m.text().startsWith("riso")) && errs.push(m.text()));
await page.setContent(page_html); await page.waitForFunction("window.ready");
await page.evaluate("window.go()");
for (const ms of mode === "reduce" ? [1500] : [600, 1400, 2600, 4000, 6000]) { await page.waitForTimeout(ms - (await page.evaluate("performance.now() - window.t0"))); await page.locator("canvas").screenshot({ path: `out/web/${piece}-${mode || "run"}-${ms}.png` }); }
const perf = await page.evaluate(async () => { const c = document.getElementById("c"); let n = 0; const t = performance.now(); await new Promise((r) => { const f = () => { n++; if (performance.now() - t < 2000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }); return { fpsRaf: n / 2, w: c.width, h: c.height }; });
console.log(JSON.stringify({ errs, perf }));
await browser.close();
