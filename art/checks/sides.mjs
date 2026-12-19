// Checks the two account sides: the API rules, then the Log in page and each side's pages in a browser.
// Usage: node sides.mjs <outdir>   (API on :5000 against the local test database, site on :3000)
import { chromium } from "file:///C:/WorkHive/Freelansters/art/node_modules/playwright-core/index.mjs";
import { createRequire } from "node:module";
const require = createRequire("file:///C:/WorkHive/Freelansters/Server/");
const { MongoClient, ObjectId } = require("mongodb");
const API = "http://localhost:5000", SITE = "http://localhost:3000", OUT = process.argv[2];
let fails = 0; const ok = (c, m) => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) fails++; };
const tag = Date.now() % 1e7;
const person = (k) => ({ firstName: k[0].toUpperCase() + k.slice(1), lastName: "Test", email: `${k}${tag}@example.test`, phone: String(9000000000 + tag * 10 + ["noside", "client", "freelancer", "legacy", "uiclient"].indexOf(k)), password: "Testpass#123", cpassword: "Testpass#123" });

// a tiny cookie-keeping client
const agent = () => { let cookie = ""; return async (method, path, body) => {
  const r = await fetch(API + path, { method, headers: { "Content-Type": "application/json", Accept: "application/json", cookie }, body: body && JSON.stringify(body) });
  const set = r.headers.get("set-cookie"); if (set) cookie = set.split(";")[0];
  let data = {}; try { data = await r.json(); } catch (e) {}
  return { status: r.status, data };
}; };

// ---------------- API
const anon = agent();
ok((await anon("POST", "/register", person("noside"))).status === 422, "sign-up without a side is refused");
const C = agent(), F = agent(), client = person("client"), free = person("freelancer");
let r = await C("POST", "/register", { ...client, name: "Client Test", role: "client" });
ok(r.status === 201 && r.data.verify === true && /^\d{6}$/.test(r.data.devCode || ""), "client signs up and is asked for an emailed code");
const clientCode = r.data.devCode;
ok((await C("GET", "/getdata")).status === 401, "not signed in before confirming");
r = await agent()("POST", "/Login", { email: client.email, password: client.password, role: "client" });
ok(r.status === 403 && r.data.needsVerification === true, "log in before confirming is refused with needsVerification");
const wrong = clientCode === "000000" ? "111111" : "000000";
r = await C("POST", "/verify-email", { email: client.email, code: wrong });
ok(r.status === 400 && /tries left/.test(r.data.error || ""), `wrong code refused: "${r.data.error}"`);
r = await C("POST", "/resend-code", { email: client.email });
ok(r.status === 429 && r.data.wait > 0, "a new code can't be sent straight away");
r = await C("POST", "/verify-email", { email: client.email, code: clientCode });
ok(r.status === 200 && r.data.role === "client", "right code confirms and signs in");
ok((await C("GET", "/getdata")).data.role === "client", "signed in after confirming");
ok((await anon("POST", "/register", { ...client, role: "client" })).status === 422, "a confirmed email can't sign up again");
r = await F("POST", "/register", { ...free, name: "Freelancer Test", role: "freelancer" });
ok(r.status === 201 && r.data.verify === true, "freelancer signs up");
ok((await F("POST", "/verify-email", { email: free.email, code: r.data.devCode })).status === 200, "freelancer confirms");
r = await agent()("POST", "/Login", { email: free.email, password: free.password, role: "client" });
ok(r.status === 403 && r.data.role === "freelancer", `freelancer refused on the Client side: "${r.data.error}"`);
r = await F("POST", "/Login", { email: free.email, password: free.password, role: "freelancer" });
ok(r.status === 200 && r.data.role === "freelancer", "freelancer logs in on the Freelancer side");
ok((await F("GET", "/getdata")).data.role === "freelancer", "getdata reports the side");
const jobBody = { title: `Sides test job ${tag}`, description: "A job posted by the sides test, long enough to pass the job posting rules.", category: "Design & Art", price: "5000" };
ok((await F("POST", "/Jobs", jobBody)).status === 403, "freelancer can't post a job");
r = await C("POST", "/Jobs", jobBody); const jobId = r.data._id;
ok(r.status === 201, "client posts a job");
const prop = { amount: 4500, duration: "1 to 4 weeks", coverLetter: "I can do this well; here is how I would approach the work in detail." };
ok((await C("POST", `/jobs/${jobId}/proposals`, prop)).status === 403, "client can't send a proposal");
r = await F("POST", `/jobs/${jobId}/proposals`, prop); const propId = r.data._id;
ok(r.status === 201, "freelancer sends a proposal");
ok((await F("GET", `/jobs/${jobId}/me`)).data.role === "freelancer", "job page knows the side");
ok((await C("POST", "/payouts/account", {})).status === 403, "client can't set up payouts");
ok((await F("POST", "/payouts/account", {})).status !== 403, "freelancer may set up payouts");
r = await C("POST", `/proposals/${propId}/accept`); ok(r.status === 201 && r.data.status === "awaiting_payment", "client hires the freelancer");

// an account from before the split: no side until it logs in
const legacy = person("legacy"), L = agent();
await L("POST", "/register", { ...legacy, name: "Legacy Test", role: "client" });
const mongo = await MongoClient.connect("mongodb://127.0.0.1:27099"); const users = mongo.db("fltest").collection("users");
// an account made before sides and email codes existed: no role, no emailVerified field
await users.updateOne({ email: legacy.email }, { $unset: { role: "", emailVerified: "", verify: "" } });
ok((await L("POST", "/Login", { email: legacy.email, password: legacy.password })).status === 200, "old account logs in without a code");
ok((await L("GET", "/getdata")).data.role === null, "old account has no side");
ok((await L("POST", "/Jobs", { ...jobBody, title: "legacy account job" })).status === 201, "old account may still post a job");
r = await agent()("POST", "/Login", { email: legacy.email, password: legacy.password, role: "freelancer" });
ok(r.status === 200 && r.data.role === "freelancer", "old account takes the side it logs in on");
ok((await users.findOne({ email: legacy.email })).role === "freelancer", "and keeps it");

// ---------------- browser
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const errs = [];
const open = async (vw = 1280, vh = 860) => { const ctx = await browser.newContext({ viewport: { width: vw, height: vh } }); const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); return p; };

let p = await open();
await p.goto(SITE + "/Login?as=client&mode=signup", { waitUntil: "networkidle" });
ok((await p.locator(".half[data-side=client][data-state=open]").count()) === 1, "?as=client opens the client half");
ok((await p.locator(".half[data-side=freelancer] .strip").count()) === 1, "the freelancer half folds to a strip");
ok((await p.textContent(".half[data-state=open] h1")).includes("hiring"), "the open half speaks to clients");
await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/signup-client.png` });
const c2 = person("uiclient");
await p.fill("#su-first", c2.firstName); await p.fill("#su-last", "Test"); await p.fill("#su-email", c2.email); await p.fill("#su-phone", String(Number(c2.phone) + 7)); await p.fill("#su-pass", c2.password); await p.fill("#su-cpass", c2.password);
const regResp = p.waitForResponse((res) => res.url().endsWith("/register"));
await p.click("button[type=submit]");
const uiCode = (await (await regResp).json()).devCode;
await p.waitForSelector("#verify-code"); await p.waitForTimeout(400);
ok((await p.textContent(".confirm-step h2")).includes("Check your email"), "sign-up shows the code step");
await p.screenshot({ path: `${OUT}/confirm-step.png` });
await p.fill("#verify-code", "000000"); await p.click("button[type=submit]"); await p.waitForTimeout(700);
ok(uiCode === "000000" || (await p.isVisible("#verify-code-err")), "a wrong code shows an error");
await p.fill("#verify-code", uiCode); await p.click("button[type=submit]");
await p.waitForURL("**/Dashboard", { timeout: 10000 }); await p.waitForSelector(".stats");
ok(true, "the right code opens the client dashboard");
ok((await p.locator("[role=tab]").count()) === 0, "client dashboard has no tabs");
ok(await p.isVisible("#panel-hiring"), "client dashboard shows hiring");
ok((await p.textContent(".nav-cta")).trim() === "Post a job", "client navbar button is Post a job");
ok((await p.textContent(".nav-side")).trim() === "Client", "navbar shows the Client tag");
await p.screenshot({ path: `${OUT}/dash-client.png` });
await p.goto(SITE + `/FindJobs/${jobId}`, { waitUntil: "networkidle" }); await p.waitForTimeout(600);
ok(await p.isVisible("text=You're signed in as a client"), "client is told proposals come from freelancers");

p = await open();
await p.goto(SITE + "/Login?as=client", { waitUntil: "networkidle" });
await p.fill("#log-email", free.email); await p.fill("#log-pass", free.password); await p.click("button[type=submit]");
await p.waitForSelector(".fl-notice"); await p.waitForTimeout(300);
ok(await p.isVisible("button:has-text('Switch to Freelancer')"), "wrong side offers a switch");
await p.screenshot({ path: `${OUT}/wrong-side.png` });
await p.click("button:has-text('Switch to Freelancer')"); await p.waitForTimeout(500);
ok((await p.locator(".half[data-side=freelancer][data-state=open]").count()) === 1 && (await p.inputValue("#log-email")) === free.email, "switch opens the freelancer half, email kept");
await p.click("button[type=submit]"); await p.waitForURL("**/FindJobs", { timeout: 10000 });
ok(true, "freelancer lands on Find jobs");
ok((await p.textContent(".nav-cta")).trim() === "Find work", "freelancer navbar button is Find work");
await p.goto(SITE + "/FindJobs/PostJobs", { waitUntil: "networkidle" });
ok(await p.isVisible("text=Jobs are posted from client accounts."), "freelancer sees why they can't post");
await p.goto(SITE + "/Dashboard", { waitUntil: "networkidle" }); await p.waitForSelector(".stats");
ok(await p.isVisible("#panel-working") && (await p.locator("[role=tab]").count()) === 0, "freelancer dashboard shows only working");

// the split: both halves, pick one by keyboard, fold back with the strip and Back
p = await open();
await p.goto(SITE + "/Login", { waitUntil: "networkidle" });
ok((await p.locator(".half[data-state=idle]").count()) === 2, "both halves show first");
const first = await p.evaluate(() => [...document.querySelectorAll(".half")].map((h) => h.dataset.side).join(","));
ok(first === "freelancer,client", "freelancers on the left, clients on the right");
await p.focus(".half[data-side=freelancer] .ghost"); await p.keyboard.press("Enter"); await p.waitForTimeout(900);
ok((await p.locator(".half[data-side=freelancer][data-state=open]").count()) === 1 && (await p.locator("#su-first").count()) === 1, "keyboard opens the freelancer sign-up");
await p.keyboard.press("Tab"); // focus moves on without errors
await p.click(".strip"); await p.waitForTimeout(900);
ok((await p.locator(".half[data-side=client][data-state=open]").count()) === 1, "the strip switches to the client half");
await p.click("button.back"); await p.waitForTimeout(900);
ok((await p.locator(".half[data-state=idle]").count()) === 2, "Both options returns to the two halves");
await p.click(".half[data-side=client] .line"); await p.waitForTimeout(900);
ok((await p.locator(".half[data-side=client][data-state=open]").count()) === 1, "clicking anywhere on a half opens it");

const ph = await open(390, 844);
await ph.goto(SITE + "/Login?as=freelancer", { waitUntil: "networkidle" }); await ph.waitForTimeout(900);
ok(await ph.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scroll on a phone");
await ph.screenshot({ path: `${OUT}/login-phone.png`, fullPage: true });

ok(errs.length === 0, "no page errors " + errs.join(" | "));
await mongo.close(); await browser.close();
console.log(fails ? `${fails} FAILED` : "ALL PASSED"); process.exit(fails ? 1 : 0);
