// Provider webhooks for milestone payments: POST /webhooks/:provider. Mounted in server.js BEFORE
// the JSON body parser, so the signature is checked over the exact bytes the provider sent.
//
// 1. Signature over the raw body (timing-safe; no secret means no pass). A failure is logged
//    without the body and answered 401.
// 2. The event is stored once (unique provider event id); a repeat answers 200 and does nothing.
// 3. It is only a hint: what it points at is fetched from the provider and that is applied.
// 4. A processing error answers 500, so the provider sends it again later.
// The older Razorpay escrow webhook (/payments/webhook in router/market.js) is separate and unchanged.
const express = require('express');
const crypto = require('crypto');
const config = require('../lib/payments/config');
const registry = require('../lib/payments/registry');
const svc = require('../lib/payments/service');
const { WebhookEvent, WebhookReject } = require('../model/payments');

const router = express.Router();
const MAX = 256 * 1024;

router.post('/webhooks/:provider', express.raw({ type: '*/*', limit: MAX }), async (req, res) => {
    try {
        if (!config.on()) return res.status(404).json({ error: 'Payments are switched off.' });
        const a = registry.current();
        if (!a || a.id !== req.params.provider) return res.status(404).json({ error: 'Unknown provider.' });
        const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        if (!raw.length || !a.verifyWebhook(raw, req.headers)) {
            await WebhookReject.create({ provider: a.id, reason: raw.length ? 'bad signature' : 'empty body', ip: String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0] }).catch(() => {});
            return res.status(401).json({ error: 'Bad signature.' });
        }
        let events;
        try { events = a.parseWebhook(raw, req.headers); } catch (e) { return res.status(400).json({ error: 'Unreadable event.' }); }
        let failed = false;
        for (const ev of events) {
            if (ev.livemode === true && config.moneyMode() !== 'live') continue;   // a live event never touches test records
            const eventId = ev.providerEventId || crypto.createHash('sha256').update(`${a.id}|${ev.type}|${JSON.stringify(ev.refs)}`).digest('hex');
            let doc;
            try {
                doc = await WebhookEvent.create({ provider: a.id, mode: config.moneyMode(), providerEventId: eventId, type: ev.type, rawBody: raw.toString('utf8').slice(0, 20000), refs: ev.refs });
            } catch (err) {
                if (err && err.code === 11000) {
                    const seen = await WebhookEvent.findOne({ provider: a.id, mode: config.moneyMode(), providerEventId: eventId });
                    if (seen.status !== 'failed') continue;   // already handled: nothing to do
                    doc = seen;                                // it failed last time: try again
                } else throw err;
            }
            try {
                const out = await svc.processEvent(a, ev);
                const applied = out.flatMap((o) => (o && o.applied) || []);
                await WebhookEvent.updateOne({ _id: doc._id }, { $set: { status: applied.length || out.length ? 'processed' : 'ignored', processedAt: new Date(), lastError: null }, $inc: { attempts: 1 } });
            } catch (err) {
                failed = true;
                await WebhookEvent.updateOne({ _id: doc._id }, { $set: { status: 'failed', lastError: String((err && err.message) || err).slice(0, 300) }, $inc: { attempts: 1 } });
            }
        }
        return failed ? res.status(500).json({ error: 'Will retry.' }) : res.json({ ok: true });
    } catch (err) {
        console.log('webhook error', req.params.provider, err && err.message);
        return res.status(500).json({ error: 'Will retry.' });
    }
});

module.exports = router;
