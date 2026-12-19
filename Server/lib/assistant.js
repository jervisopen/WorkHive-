// Bee, the help chatbot: one AI call per question, no tools, nothing it can do on the site.
// Runs on NVIDIA NIM when NVIDIA_API_KEY is set (a second NIM model when the first is busy; never
// Gemini, whose free key kept hitting rate limits); else on Gemini; else on Claude (ANTHROPIC_API_KEY).
// Costs are kept in check by short answers, low thinking, a per-person hourly limit and a
// site-wide daily limit.
const Anthropic = require('@anthropic-ai/sdk');
const { GoogleGenAI, ApiError, ThinkingLevel } = require('@google/genai');
const mongoose = require('mongoose');
const PROMPT = require('./assistantPrompt');

const GEMINI_MODEL = () => process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const GEMINI_FALLBACK = 'gemini-flash-latest'; // Google's alias for its newest Flash model
// Rate limits are per model, so when the main model says "too many requests" the lighter Flash
// model usually still has room.
const GEMINI_BUSY_FALLBACK = () => process.env.GEMINI_BUSY_MODEL || 'gemini-flash-lite-latest';
// Bee must answer (or give up) well inside the 25 s the page waits. The SDK's own default is five
// attempts with back-off up to a minute, which on a busy free-tier key ran past a minute.
const BUDGET_MS = 16000;
const ATTEMPT_MS = 11000;
const RETRY = { attempts: 2, initialDelay: 0.6, maxDelay: 1.5 };
// NVIDIA NIM: OpenAI-style chat completions, https://docs.api.nvidia.com/nim/reference/llm-apis
const NIM_URL = () => `${(process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/+$/, '')}/chat/completions`;
// Free endpoints on build.nvidia.com, tried in its playground on 20 Dec 2026 with a Bee question:
// Super answered in 3.6 s, Lightning in 5.4 s. (Llama 3.x there is retired; Bolt and MiniMax were
// "unavailable due to high levels of interest"; Qwen4 has no free endpoint; GLM and Inkling were slow.)
const NIM_MODEL = () => process.env.NVIDIA_MODEL || 'nvidia/nemotron-3.5-super-vl-120b-a12b';
// the backup when the main one is busy or gone
const NIM_BUSY_MODEL = () => process.env.NVIDIA_BUSY_MODEL || 'nvidia/nemotron-3.5-lightning-30b-a3b';
const NIM_ATTEMPT_MS = 10000;
const TOTAL_MS = 20000; // everything, fallbacks included, inside the 25 s the page waits
const CLAUDE_MODEL = () => process.env.ASSISTANT_MODEL || 'claude-opus-5-5';
const PER_HOUR_MEMBER = 30;
const PER_HOUR_VISITOR = 12;
const PER_DAY_SITE = () => Math.max(1, Number(process.env.ASSISTANT_DAILY_LIMIT || 500));
const MAX_CHARS = 1500;   // one question
const MAX_TURNS = 12;     // history sent with each question

const provider = () => (process.env.NVIDIA_API_KEY ? 'nvidia' : process.env.GEMINI_API_KEY ? 'gemini' : process.env.ANTHROPIC_API_KEY ? 'claude' : null);
const configured = () => Boolean(provider());
let claudeClient = null, geminiClient = null;
const claude = () => claudeClient || (claudeClient = new Anthropic.Anthropic());
const gemini = () => geminiClient || (geminiClient = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    ...(process.env.GEMINI_BASE_URL ? { httpOptions: { baseUrl: process.env.GEMINI_BASE_URL } } : {}),
}));

// Counters for the limits, in the database so every server instance shares them. Old ones expire.
const Usage = mongoose.models.AssistantUsage || mongoose.model('AssistantUsage', new mongoose.Schema({
    key: { type: String, unique: true },
    n: { type: Number, default: 0 },
    expiresAt: { type: Date, index: { expireAfterSeconds: 0 } },
}));
const bump = async (key, ms) => {
    const doc = await Usage.findOneAndUpdate(
        { key },
        { $inc: { n: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + ms) } },
        { upsert: true, new: true },
    );
    return doc.n;
};
const hourKey = () => new Date().toISOString().slice(0, 13);
const dayKey = () => new Date().toISOString().slice(0, 10);
// Returns null when allowed, else what to tell the person.
const overLimit = async (who, member) => {
    if ((await bump(`h:${who}:${hourKey()}`, 2 * 3600e3)) > (member ? PER_HOUR_MEMBER : PER_HOUR_VISITOR)) {
        return member ? "You've asked a lot of questions this hour. Try again in a little while." : "You've asked a lot of questions this hour. Log in for more, or try again in a little while.";
    }
    if ((await bump(`d:site:${dayKey()}`, 2 * 86400e3)) > PER_DAY_SITE()) return 'Bee is resting for today. Try again tomorrow, or see /contact.';
    return null;
};

// Only alternating user/assistant text, ending with the new question; the newest turns kept.
const cleanHistory = (raw) => {
    if (!Array.isArray(raw)) return null;
    const msgs = raw
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map((m) => ({ role: m.role, content: m.content.trim().slice(0, m.role === 'user' ? MAX_CHARS : 4000) }))
        .filter((m) => m.content)
        .slice(-MAX_TURNS);
    while (msgs.length && msgs[0].role !== 'user') msgs.shift();
    const out = [];
    for (const m of msgs) {
        if (out.length && out[out.length - 1].role === m.role) out[out.length - 1] = m; // keep the later one
        else out.push(m);
    }
    if (!out.length || out[out.length - 1].role !== 'user') return null;
    return out;
};

// The live settings, after the cached block, so a change here doesn't break the cache. New projects
// take no payment and no fee, so the fee setting (live.feePercent) isn't quoted: it only ever
// applied to older escrow contracts, which keep the fee stored on each one. Test money now matters
// only for older projects.
const settings = ({ testMoney }) => `# Right now
- New projects: WorkHive takes no payment and charges no fee.
- ${testMoney
        ? 'Test money is on, and it applies only to older escrow projects: some of them were paid with pretend test money, so nothing real was charged for them, and withdrawing test money from a wallet sends nothing real. Mention this only when someone asks about an older project, a refund or a wallet.'
        : 'Test money is off. If someone asks about an older project paid with test money or a test-money wallet, say you are not sure and suggest /contact.'}`;

const SORRY_DECLINED = "Sorry, I can't help with that one. I can answer questions about using WorkHive.";
const SORRY_EMPTY = "Sorry, I didn't catch that. Could you ask it another way?";
// What went wrong, in a form the route can turn into a message.
const failure = (kind, cause) => Object.assign(new Error(kind), { kind, cause });

const askGemini = async (messages, live, budget = BUDGET_MS) => {
    const contents = messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    const started = Date.now();
    const left = () => budget - (Date.now() - started);
    const deadline = AbortSignal.timeout(budget);
    const call = (model, lowThinking) => gemini().models.generateContent({
        model,
        contents,
        config: {
            systemInstruction: `${PROMPT}\n\n${settings(live)}`,
            maxOutputTokens: 2048,
            ...(lowThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
            httpOptions: { timeout: Math.max(1000, Math.min(ATTEMPT_MS, left())), retryOptions: RETRY },
            // one deadline over every attempt and retry
            abortSignal: deadline,
        },
    });
    let res;
    try {
        res = await call(GEMINI_MODEL(), true);
    } catch (err) {
        // the default model name may have moved on: try Google's alias for the newest Flash once
        if (err instanceof ApiError && err.status === 404 && !process.env.GEMINI_MODEL) {
            console.log(`assistant: ${GEMINI_MODEL()} not found, using ${GEMINI_FALLBACK}`);
            res = await call(GEMINI_FALLBACK, false);
        } else if (err instanceof ApiError && err.status === 400 && !/api key/i.test(err.message)) {
            // a model that doesn't take the thinking setting: ask again without it
            console.log('assistant: retrying without the thinking setting:', err.message);
            res = await call(GEMINI_MODEL(), false);
        } else if (err instanceof ApiError && err.status === 429 && left() > 4000) {
            console.log(`assistant: ${GEMINI_MODEL()} is rate-limited, trying ${GEMINI_BUSY_FALLBACK()}`);
            res = await call(GEMINI_BUSY_FALLBACK(), false);
        } else throw err;
    }
    if (res.promptFeedback && res.promptFeedback.blockReason) return { text: SORRY_DECLINED, refused: true };
    const cand = (res.candidates || [])[0];
    const reason = cand && cand.finishReason;
    if (['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'RECITATION'].includes(reason)) return { text: SORRY_DECLINED, refused: true };
    const text = String(res.text || '').trim();
    if (!text) return { text: SORRY_EMPTY };
    return { text: reason === 'MAX_TOKENS' ? `${text}…` : text };
};

// An error from NIM, shaped so ask() can sort it like the SDKs' errors.
class NimError extends Error {
    constructor(status, message) { super(message); this.status = status; this.name = 'NimError'; }
}
const nimCall = async (model, messages, live, ms, plain = false) => {
    const started = Date.now();
    let res;
    try {
        res = await fetch(NIM_URL(), {
            method: 'POST',
            headers: { authorization: `Bearer ${process.env.NVIDIA_API_KEY}`, 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
                model,
                messages: [{ role: 'system', content: `${PROMPT}\n\n${settings(live)}` }, ...messages],
                temperature: 0.3,
                max_tokens: 1024,
                stream: false,
                // Nemotron reasons before answering unless told not to; Bee needs quick, short answers
                ...(plain ? {} : { chat_template_kwargs: { enable_thinking: false } }),
            }),
            signal: AbortSignal.timeout(Math.max(1000, ms)),
        });
    } catch (err) {
        if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) throw new NimError(504, 'NIM timed out');
        throw new NimError(0, `NIM unreachable: ${err && err.message}`);
    }
    // 202: NVIDIA queued it and wants polling; Bee can't wait for that, so treat it as busy
    if (res.status === 202) throw new NimError(503, 'NIM queued the request');
    if (!res.ok) {
        const body = await res.text().catch(() => '');
        // a model that doesn't take the thinking switch: ask again without it
        if (res.status === 400 && !plain && /chat_template|enable_thinking|kwargs/i.test(body) && ms - (Date.now() - started) > 2000) {
            return nimCall(model, messages, live, ms - (Date.now() - started), true);
        }
        throw new NimError(res.status, `NIM ${res.status}: ${body.slice(0, 200)}`);
    }
    const data = await res.json();
    const choice = (data.choices || [])[0] || {};
    // some models put their reasoning inline in <think> tags; Bee only shows the answer
    const text = String((choice.message && choice.message.content) || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    if (choice.finish_reason === 'content_filter') return { text: SORRY_DECLINED, refused: true };
    if (!text) return { text: SORRY_EMPTY };
    return { text: choice.finish_reason === 'length' ? `${text}…` : text };
};
// 404/410: the model name is wrong or the model was retired, so the other models are worth a try
const nimBusy = (err) => err instanceof NimError && (err.status === 0 || err.status === 404 || err.status === 410 || err.status === 429 || err.status >= 500);

const askNim = async (messages, live) => {
    const started = Date.now();
    const left = () => TOTAL_MS - (Date.now() - started);
    try {
        return await nimCall(NIM_MODEL(), messages, live, Math.min(NIM_ATTEMPT_MS, left()));
    } catch (err) {
        if (!nimBusy(err)) throw err;
        console.log(`assistant: ${NIM_MODEL()} failed (${err.status}), trying ${NIM_BUSY_MODEL()}`);
        if (err.status === 410) console.log(`assistant: ${NIM_MODEL()} is retired at NVIDIA; set NVIDIA_MODEL to a current model or remove it`);
        let last = err;
        if (left() > 4000 && NIM_BUSY_MODEL() !== NIM_MODEL()) {
            try {
                return await nimCall(NIM_BUSY_MODEL(), messages, live, Math.min(7000, left() - 500));
            } catch (err2) {
                if (!nimBusy(err2)) throw err2;
                last = err2;
            }
        }
        throw last;
    }
};

const askClaude = async (messages, live) => {
    const res = await claude().beta.messages.create({
        model: CLAUDE_MODEL(),
        max_tokens: 1200,
        output_config: { effort: 'low' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: [
            { type: 'text', text: PROMPT, cache_control: { type: 'ephemeral' } },
            { type: 'text', text: settings(live) },
        ],
        messages,
    });
    if (res.stop_reason === 'refusal') return { text: SORRY_DECLINED, refused: true };
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
    if (!text) return { text: SORRY_EMPTY };
    return { text: res.stop_reason === 'max_tokens' ? `${text}…` : text };
};

// Answers, or throws an error whose .kind is busy | auth | unreachable | failed.
const ask = async (messages, live) => {
    const which = provider();
    try {
        if (which === 'nvidia') return await askNim(messages, live);
        return which === 'gemini' ? await askGemini(messages, live) : await askClaude(messages, live);
    } catch (err) {
        // the time limit ran out (the SDK aborts the request)
        if (err && (err.name === 'AbortError' || err.name === 'TimeoutError' || /aborted/i.test(err.message || ''))) throw failure('busy', err);
        if (err instanceof NimError) {
            if (err.status === 0) throw failure('unreachable', err);
            if (err.status === 429 || err.status >= 500 || err.status === 404 || err.status === 410) throw failure('busy', err);
            if (err.status === 401 || err.status === 403) throw failure('auth', err);
            throw failure('failed', err);
        }
        if (err instanceof ApiError) {
            if (err.status === 429 || err.status >= 500) throw failure('busy', err);
            if (err.status === 401 || err.status === 403 || (err.status === 400 && /api key/i.test(err.message))) throw failure('auth', err);
            throw failure('failed', err);
        }
        const A = Anthropic.Anthropic;
        if (err instanceof A.RateLimitError || err instanceof A.InternalServerError) throw failure('busy', err);
        if (err instanceof A.AuthenticationError || err instanceof A.PermissionDeniedError) throw failure('auth', err);
        if (err instanceof A.APIConnectionError) throw failure('unreachable', err);
        if (err instanceof A.APIError) throw failure('failed', err);
        if (err instanceof TypeError && /fetch/i.test(err.message)) throw failure('unreachable', err); // network, from Gemini's fetch
        throw err;
    }
};

module.exports = { configured, provider, overLimit, cleanHistory, ask, GEMINI_MODEL, CLAUDE_MODEL, NIM_MODEL };
