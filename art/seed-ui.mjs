// Seeds a signed-in viewer with a posted job, a proposal on it and a hire, and saves the cookies.
import { chromium } from "playwright-core";
const SITE = "http://localhost:3000", run = Date.now() % 100000;
const browser = await chromium.launch({ executablePath: process.env.ANIDOODLE_BROWSER });
const mk = async (first, n) => { const ctx = await browser.newContext(); await ctx.request.post(SITE + "/register", { data: { firstName: first, lastName: "Sharma", email: `${first.toLowerCase()}.v${run}@example.com`, phone: `6${String(run).padStart(5, "0")}${n}333`.slice(0, 10), password: "pw-123456", cpassword: "pw-123456" } }); return ctx; };
const viewer = await mk("Swapnil", 1), other = await mk("Ananya", 2);
const job = await (await viewer.request.post(SITE + "/Jobs", { data: { title: "Brand identity for a Pune coffee roaster", category: "Design & Art", duration: "1 to 4 weeks", price: "18000", description: "We roast small-batch coffee in Pune and need a logo, a colour palette and packaging labels for three blends.\n\nPlease share similar work.", date: new Date().toISOString().slice(0, 10) } })).json();
await other.request.post(`${SITE}/jobs/${job._id}/proposals`, { data: { amount: 16500, duration: "1 to 4 weeks", coverLetter: "I've designed packaging for two specialty roasters; I'd start with a short workshop and three directions." } });
const ojob = await (await other.request.post(SITE + "/Jobs", { data: { title: "Landing page copy for a yoga studio", category: "Writing & Translation", duration: "Less than a week", price: "6000", description: "Five sections of warm, clear copy." } })).json();
await viewer.request.post(`${SITE}/jobs/${ojob._id}/proposals`, { data: { amount: 5500, duration: "Less than a week", coverLetter: "I write for wellness brands; two drafts and a final polish within five days." } });
await viewer.storageState({ path: "out/state.json" });
console.log(job._id); await browser.close();
