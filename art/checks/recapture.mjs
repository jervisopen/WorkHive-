// Full-page captures for the design review: scroll through first so every scroll-triggered
// reveal has fired, then shoot from the top.
import { chromium } from "file:///C:/WorkHive/Freelansters/art/node_modules/playwright-core/index.mjs";
const OUT = process.argv[2] || "../../.impeccable/review";
const URL = process.argv[3] || "http://localhost:3000/";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
for (const [name, w, h, mobile] of [["desktop", 1440, 900, false], ["mobile", 390, 844, true]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  await p.goto(URL, { waitUntil: "networkidle" });
  await p.waitForTimeout(800);
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += Math.round(h * 0.6)) {
    await p.evaluate((yy) => window.scrollTo(0, yy), y);
    await p.waitForTimeout(350);
  }
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  console.log("saved", name, H);
  await p.close();
}
await b.close();
