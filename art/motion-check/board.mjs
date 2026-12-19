// Films the arrivals board landing frame by frame on a fake clock, at three widths.
import { chromium } from "file:///C:/WorkHive/Freelansters/art/node_modules/playwright-core/index.mjs";
const OUT = process.argv[2];
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
for (const [name, w, h, dpr] of [["desk", 1440, 900, 1], ["tab", 820, 1100, 1], ["phone", 390, 844, 2]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
  await page.clock.install();
  await page.goto("http://localhost:3000/", { waitUntil: "domcontentloaded" });
  await page.clock.runFor(1500); await page.waitForTimeout(1500); await page.clock.runFor(500);
  const board = page.locator("#board-title").locator("xpath=../..").locator("> div").last();
  await board.scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, -40));
  await page.waitForTimeout(300);
  const times = [0, 400, 900, 1250, 1450, 1700, 2100, 2600, 3200, 4200];
  let prev = 0;
  for (const t of times) {
    await page.clock.runFor(Math.max(1, t - prev)); prev = t; await page.waitForTimeout(60);
    await board.screenshot({ path: `${OUT}/${name}-${String(t).padStart(4, "0")}.png` });
  }
  const phase = await board.getAttribute("data-phase");
  const text = (await board.innerText()).slice(0, 300).replace(/\n+/g, " | ");
  console.log(name, "phase:", phase, errs.length ? "ERR " + errs.join(";") : "ok", "\n  ", text);
  await page.close();
}
await browser.close();
