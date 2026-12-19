// Screenshots of the split Log in page: both halves, each side open, mid-switch, at three widths.
import { chromium } from "file:///C:/WorkHive/Freelansters/art/node_modules/playwright-core/index.mjs";
const OUT = process.argv[2], SITE = "http://localhost:3000";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const errs = [];
for (const [n, w, h, dpr] of [["desk", 1440, 900, 1], ["tab", 820, 1100, 1], ["phone", 390, 844, 2]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }); p.on("pageerror", (e) => errs.push(String(e)));
  await p.goto(SITE + "/Login", { waitUntil: "networkidle" }); await p.waitForTimeout(1600);
  await p.screenshot({ path: `${OUT}/${n}-1-both.png` });
  await p.click(".half[data-side=client] .go"); await p.waitForTimeout(260);
  await p.screenshot({ path: `${OUT}/${n}-2-mid.png` });
  await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/${n}-3-client.png`, fullPage: true });
  await p.click(".strip"); await p.waitForTimeout(1700); await p.screenshot({ path: `${OUT}/${n}-4-freelancer.png`, fullPage: true });
  await p.goBack(); await p.waitForTimeout(1500); console.log(n, "back returns to:", await p.evaluate(() => location.search), await p.locator(".half[data-state=open]").count());
  await p.close();
}
console.log(errs.length ? "ERRORS " + errs.join(" | ") : "no page errors"); await b.close();
