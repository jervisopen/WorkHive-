// A pretend payment provider for building and testing milestone payments without any real
// provider or money. It behaves like a marketplace provider that can hold a freelancer's share
// until release, and keeps its own state in the `fake_provider_objects` collection so it works
// across server restarts. It only runs when PAYMENTS_MODE=fake, which config.js refuses on the
// production deployment.
//
// Its fees (2% + 18% GST) are made up for testing, like everything else here.
const crypto = require('crypto');
const mongoose = require('mongoose');
const { check, ProviderError } = require('./adapter');

const SECRET = 'fake-provider-local-only';   // not a secret: the fake provider never runs on the real site
const FEE_BPS = 200;

const objSchema = new mongoose.Schema({ _id: String, type: String, data: mongoose.Schema.Types.Mixed }, { collection: 'fake_provider_objects', timestamps: true, autoCreate: false, autoIndex: false });
const Obj = mongoose.models.FakeProviderObject || mongoose.model('FakeProviderObject', objSchema);

const newId = (prefix) => `${prefix}_fake_${crypto.randomBytes(8).toString('hex')}`;
const get = async (id, type) => {
    const o = await Obj.findById(id).lean();
    if (!o || o.type !== type) throw new ProviderError(`No such ${type}`, { status: 404, provider: 'fake' });
    return o.data;
};
const put = (id, type, data) => Obj.updateOne({ _id: id }, { $set: { type, data } }, { upsert: true });
const hmac = (s) => crypto.createHmac('sha256', SECRET).update(s).digest('hex');
const safeEqual = (a, b) => {
    const x = Buffer.from(String(a)), y = Buffer.from(String(b));
    return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// the same idempotency key always gets the same answer, like a real provider's idempotency header
const once = async (key, make) => {
    if (!key) throw new ProviderError('idempotency key required', { status: 400, provider: 'fake' });
    const id = `idem_${key}`;
    const seen = await Obj.findById(id).lean();
    if (seen) return seen.data;
    const out = await make();
    await Obj.updateOne({ _id: id }, { $setOnInsert: { type: 'idem', data: out } }, { upsert: true });
    return (await Obj.findById(id).lean()).data;
};

const paymentFact = (p) => ({
    id: p.id, orderId: p.orderId, status: p.status, amount: p.amount, currency: 'INR', method: p.method,
    fee: p.fee, tax: p.tax, capturedAt: p.capturedAt ? new Date(p.capturedAt) : null, accountId: p.accountId,
    splits: (p.splits || []).map((s) => ({ ...s })),
});

const fake = {
    id: 'fake',
    capabilities: () => ({ split: true, hold: true, partialRefund: true, splitRefund: true, settlementWebhook: true }),

    createVendor: ({ userId, kind, idempotencyKey }) => once(idempotencyKey, async () => {
        const id = newId('acc');
        await put(id, 'vendor', { id, userId: String(userId), kind, status: 'under_review', requirements: ['identity', 'bank_account'], masked: '••4321' });
        return { providerAccountId: id, onboardingUrl: `/payments/fake/onboarding/${id}`, status: 'under_review' };
    }),
    getVendor: async (id) => {
        const v = await get(id, 'vendor');
        return { status: v.status, requirements: v.status === 'active' ? [] : v.requirements, settlementDestinationMasked: v.status === 'active' ? v.masked : null };
    },

    createOrder: ({ amount, onBehalfOf, splits, receipt, expiresAt, idempotencyKey }) => once(idempotencyKey, async () => {
        if (!Number.isSafeInteger(amount) || amount <= 0) throw new ProviderError('bad amount', { status: 400, provider: 'fake' });
        const id = newId('order');
        await put(id, 'order', { id, amount, onBehalfOf: onBehalfOf || null, splits: splits || [], receipt, expiresAt, status: 'created', payments: [] });
        return { providerOrderId: id, checkout: { provider: 'fake', orderId: id, amount, url: `/payments/fake/checkout/${id}` } };
    }),

    verifyCheckoutReturn: async ({ providerOrderId, params }) => {
        const p = params || {};
        if (!providerOrderId || !p.paymentId || !p.signature) return { ok: false };
        return { ok: safeEqual(hmac(`${providerOrderId}|${p.paymentId}`), p.signature), providerPaymentId: String(p.paymentId) };
    },

    fetchPayment: async (id) => paymentFact(await get(id, 'payment')),
    listOrderPayments: async (orderId) => {
        const o = await get(orderId, 'order');
        return Promise.all(o.payments.map((pid) => fake.fetchPayment(pid)));
    },

    releaseSplit: ({ providerSplitId, idempotencyKey }) => once(idempotencyKey, async () => {
        const [pid] = String(providerSplitId).split(':');
        const p = await get(pid, 'payment');
        const s = p.splits.find((x) => x.providerSplitId === providerSplitId);
        if (!s) throw new ProviderError('No such split', { status: 404, provider: 'fake' });
        if (s.state !== 'held') throw new ProviderError(`Split is ${s.state}, not held`, { status: 409, provider: 'fake' });
        s.state = 'released';
        await put(pid, 'payment', p);
        return { requestId: newId('rel') };
    }),

    refund: ({ providerPaymentId, amount, reverseSplits, idempotencyKey }) => once(idempotencyKey, async () => {
        const p = await get(providerPaymentId, 'payment');
        const already = (p.refunds || []).reduce((n, r) => n + (r.status === 'failed' ? 0 : r.amount), 0);
        if (p.status !== 'captured' && p.status !== 'partially_refunded') throw new ProviderError('Payment is not refundable', { status: 409, provider: 'fake' });
        if (!(amount > 0) || already + amount > p.amount) throw new ProviderError('Refund is more than the payment', { status: 400, provider: 'fake' });
        for (const r of reverseSplits || []) {
            const s = p.splits.find((x) => x.providerSplitId === r.providerSplitId);
            if (!s || s.state !== 'held' || r.amount > s.amount) throw new ProviderError('Split cannot be reversed', { status: 409, provider: 'fake' });
        }
        const id = newId('rfnd');
        p.refunds = [...(p.refunds || []), { id, amount, status: 'pending', reverseSplits: reverseSplits || [] }];
        await put(providerPaymentId, 'payment', p);
        await put(id, 'refund', { id, paymentId: providerPaymentId, amount, status: 'pending' });
        return { providerRefundId: id, status: 'pending' };
    }),
    fetchRefund: async (id) => {
        const r = await get(id, 'refund');
        return { id: r.id, paymentId: r.paymentId, amount: r.amount, status: r.status, processedAt: r.processedAt ? new Date(r.processedAt) : null, failureReason: r.failureReason || null };
    },

    verifyWebhook: (rawBody, headers) => {
        const sig = headers && (headers['x-fake-signature'] || headers['X-Fake-Signature']);
        if (!rawBody || !sig) return false;
        return safeEqual(hmac(Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody))), sig);
    },
    parseWebhook: (rawBody) => {
        const b = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody));
        return [{ providerEventId: String(b.id), type: String(b.type), livemode: false, refs: b.refs || {} }];
    },

    // ------------------------------------------------------------ the pretend outside world
    // What a person or the provider would do. Each returns the signed webhook the provider would send.
    sim: {
        signWebhook: (event) => { const body = JSON.stringify(event); return { body, signature: hmac(body) }; },

        // the client finishes (or fails) the checkout; returns what the browser gets back
        completeCheckout: async (orderId, outcome = 'success') => {
            const o = await get(orderId, 'order');
            const id = newId('pay');
            const captured = outcome === 'success';
            const fee = captured ? Math.floor((o.amount * FEE_BPS + 5000) / 10000) : 0;
            const p = {
                id, orderId, amount: o.amount, method: 'upi',
                status: captured ? 'captured' : outcome === 'pending' ? 'authorized' : 'failed',
                fee, tax: Math.floor((fee * 18 + 50) / 100), capturedAt: captured ? new Date().toISOString() : null,
                accountId: o.onBehalfOf || 'workhive_fake',
                splits: captured ? o.splits.map((s, i) => ({ providerSplitId: `${id}:${i}`, providerAccountId: s.providerAccountId, amount: s.amount, state: s.hold ? 'held' : 'released' })) : [],
                refunds: [],
            };
            await put(id, 'payment', p);
            o.payments.push(id); o.status = captured ? 'paid' : o.status;
            await put(orderId, 'order', o);
            const type = captured ? 'payment.captured' : outcome === 'pending' ? 'payment.authorized' : 'payment.failed';
            return {
                returnParams: { orderId, paymentId: id, signature: hmac(`${orderId}|${id}`) },
                webhook: { id: newId('evt'), type, refs: { orderId, paymentId: id } },
            };
        },
        // a pending payment the bank later confirms
        capturePending: async (paymentId) => {
            const p = await get(paymentId, 'payment');
            const o = await get(p.orderId, 'order');
            p.status = 'captured'; p.capturedAt = new Date().toISOString();
            p.fee = Math.floor((p.amount * FEE_BPS + 5000) / 10000); p.tax = Math.floor((p.fee * 18 + 50) / 100);
            p.splits = o.splits.map((s, i) => ({ providerSplitId: `${paymentId}:${i}`, providerAccountId: s.providerAccountId, amount: s.amount, state: s.hold ? 'held' : 'released' }));
            await put(paymentId, 'payment', p);
            return { id: newId('evt'), type: 'payment.captured', refs: { orderId: p.orderId, paymentId } };
        },
        processRefund: async (refundId, outcome = 'processed') => {
            const r = await get(refundId, 'refund');
            const p = await get(r.paymentId, 'payment');
            const pr = p.refunds.find((x) => x.id === refundId);
            r.status = outcome === 'processed' ? 'processed' : 'failed';
            if (r.status === 'processed') {
                r.processedAt = new Date().toISOString();
                for (const rs of pr.reverseSplits) {
                    const s = p.splits.find((x) => x.providerSplitId === rs.providerSplitId);
                    s.amount -= rs.amount; if (s.amount === 0) s.state = 'reversed';
                }
            } else r.failureReason = 'Bank rejected the refund (fake)';
            pr.status = r.status;
            const done = p.refunds.reduce((n, x) => n + (x.status === 'processed' ? x.amount : 0), 0);
            if (done > 0) p.status = done === p.amount ? 'refunded' : 'partially_refunded';
            await put(refundId, 'refund', r);
            await put(r.paymentId, 'payment', p);
            return { id: newId('evt'), type: `refund.${r.status}`, refs: { refundId, paymentId: r.paymentId } };
        },
        settleSplit: async (providerSplitId) => {
            const [pid] = String(providerSplitId).split(':');
            const p = await get(pid, 'payment');
            const s = p.splits.find((x) => x.providerSplitId === providerSplitId);
            if (!s || s.state !== 'released') throw new ProviderError('Only a released split can settle', { status: 409, provider: 'fake' });
            s.state = 'settled'; s.utr = `UTRFAKE${crypto.randomBytes(5).toString('hex').toUpperCase()}`; s.settledAt = new Date().toISOString();
            await put(pid, 'payment', p);
            return { id: newId('evt'), type: 'settlement.processed', refs: { paymentId: pid, splitId: providerSplitId } };
        },
        setVendorStatus: async (accountId, status) => {
            const v = await get(accountId, 'vendor');
            v.status = status; await put(accountId, 'vendor', v);
            return { id: newId('evt'), type: 'vendor.status_changed', refs: { accountId } };
        },
    },
};

module.exports = check(fake);
