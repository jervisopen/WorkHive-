// Milestone payments: offers, milestones, paying, approving, refunds. Everything here answers
// 404 "Payments are switched off" unless PAYMENTS_MODE is on (lib/payments/config.js), which it
// isn't by default. Design and rules: docs/PAYMENT-ARCHITECTURE.md (H) and lib/payments/*.
//
// The browser never decides a money status. It can start a payment, hand back what the checkout
// returned (checked against our stored order, then re-fetched from the provider), and ask for a
// re-check. Amounts and payees always come from the database.
const express = require('express');
const authenticate = require('../middleware/authenticate');
const Contract = require('../model/contractSchema');
const { Milestone, Payment, Refund } = require('../model/payments');
const config = require('../lib/payments/config');
const money = require('../lib/money');
const { deliveryLinks } = require('../lib/links');
const registry = require('../lib/payments/registry');
const svc = require('../lib/payments/service');
const history = require('../lib/payments/history');
const { moneyWords, providerName, WORK_WORDS } = require('../lib/payments/words');

const router = express.Router();
const isId = (id) => /^[a-f0-9]{24}$/i.test(String(id || ''));
const fail = (res, status, error, extra) => res.status(status).json({ error, ...(extra || {}) });
const meta = (req) => ({ ip: String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim(), ua: String(req.get('user-agent') || '').slice(0, 200) });

const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((err) => {
    if (err && err.refusal) return fail(res, err.status, err.message, { ...(err.code ? { code: err.code } : {}), ...(err.problems ? { problems: err.problems } : {}) });
    if (err && err.provider) {
        console.log('payments provider error', req.method, req.path, err.status, err.message);
        if (err.problems) return fail(res, 422, err.message, { problems: err.problems });
        if (err.status === 409) return fail(res, 409, err.message);
        // the provider turned the request down (a bad bank detail, say): say what it said
        if (err.status >= 400 && err.status < 500 && err.status !== 401 && err.status !== 429) return fail(res, 422, `${providerName(['fake', 'razorpay', 'coinbase'].includes(err.provider) ? err.provider : config.provider())} didn't accept this: ${String(err.message).replace(/^Coinbase: /, '').slice(0, 200)}`);
        return fail(res, 502, "The payment provider didn't answer properly. Nothing was changed; try again in a minute.");
    }
    console.log('payments error', req.method, req.path, err && err.message);
    return fail(res, 500, 'Something went wrong on our side. Please try again.');
});

// at most 20 money actions a minute per person (per server instance; PAYMENTS_RATE_LIMIT changes it)
const hits = new Map();
const limit = (req, res, next) => {
    const k = String(req.userId), now = Date.now();
    const max = Number(process.env.PAYMENTS_RATE_LIMIT) > 0 ? Number(process.env.PAYMENTS_RATE_LIMIT) : 20;
    const h = (hits.get(k) || []).filter((t) => t > now - 60000);
    if (h.length >= max) return fail(res, 429, 'Too many payment actions in a minute. Wait a moment and try again.');
    h.push(now); hits.set(k, h);
    if (hits.size > 5000) hits.clear();
    return next();
};

// ------------------------------------------------------------------ is it on? (always answers)
router.get('/payments/status', (req, res) => {
    if (!config.on()) return res.json({ on: false });
    res.json({ on: true, mode: config.mode(), provider: config.provider(), providerName: providerName(config.provider()), model: config.model(), crypto: config.cryptoOn() ? Object.entries(require('../lib/payments/coinbase').COINS).map(([id, x]) => ({ id, name: x.name, network: x.network, rate: x.rate })) : null, commissionBps: config.commissionBps(), maxMilestone: config.maxMilestonePaise(), testMoney: config.mode() === 'fake' });
});

// Payment history remains readable even if new payments are switched off.
router.get('/payments/history', authenticate, wrap(async (req, res) => {
    const side = req.query.side || req.rootUser.role;
    if (!['client', 'freelancer'].includes(side)) return fail(res, 422, 'Choose which account history to view.');
    if (req.rootUser.role && req.rootUser.role !== side) return fail(res, 403, 'This payment history is not available to your account.');
    res.set('Cache-Control', 'no-store').json(await history.historyFor(req.userId, side));
}));

router.post('/payments/wallet/withdraw', authenticate, limit, wrap(async (req, res) => {
    if (req.rootUser.role && req.rootUser.role !== 'freelancer') return fail(res, 403, 'Only freelancers can withdraw wallet earnings.');
    const entry = await history.withdraw(req.userId, req.body || {});
    res.set('Cache-Control', 'no-store').json(entry);
}));

router.use('/payments', (req, res, next) => (config.on() ? next() : fail(res, 404, 'Payments are switched off.', { code: 'payments_off' })));

// ------------------------------------------------------------------ loading, with the party check
const NOT_YOURS = "That project doesn't exist, or it isn't one of yours.";
const roleIn = (c, userId) => (String(c.client) === String(userId) ? 'client' : String(c.freelancer) === String(userId) ? 'freelancer' : null);

const loadContract = async (req, res, id) => {
    if (!isId(id)) { fail(res, 404, NOT_YOURS); return null; }
    const c = await Contract.findById(id).lean();
    const role = c && c.flow === 'managed' ? roleIn(c, req.userId) : null;
    if (!role) { fail(res, 404, NOT_YOURS); return null; }
    return { c, role };
};
const loadMilestone = async (req, res, need) => {
    if (!isId(req.params.id)) { fail(res, 404, NOT_YOURS); return null; }
    let m = await Milestone.findById(req.params.id).lean();
    if (!m) { fail(res, 404, NOT_YOURS); return null; }
    const r = await loadContract(req, res, m.contract); if (!r) return null;
    // a release that came due happens before anything else is done to the project
    if (await svc.autoReleaseDue(r.c)) { m = await Milestone.findById(m._id).lean(); r.c = await Contract.findById(r.c._id).lean(); }
    if (need && r.role !== need) { fail(res, 403, need === 'client' ? 'Only the client on this project can do this.' : 'Only the freelancer on this project can do this.'); return null; }
    return { ...r, m };
};

// ------------------------------------------------------------------ what each side sees
const publicPayment = (p) => ({
    _id: p._id, milestone: p.milestone, attempt: p.attempt, provider: p.provider, mode: p.mode, amount: p.amount, status: p.status, method: p.method || null,
    providerOrderId: p.providerOrderId || null, providerPaymentId: p.providerPaymentId || null, fee: p.fee == null ? null : p.fee, tax: p.tax == null ? null : p.tax,
    capturedAt: p.capturedAt || null, failureReason: p.failureReason || null,
    ...(p.provider === 'coinbase' && p.checkout ? { crypto: { coin: p.checkout.coin, coinName: p.checkout.coinName, coinAmount: p.checkout.coinAmount, network: p.checkout.network, address: p.checkout.address } } : {}),
    split: p.splits && p.splits[0] ? { amount: p.splits[0].amount, state: p.splits[0].state, releasedAt: p.splits[0].releasedAt || null, settledAt: p.splits[0].settledAt || null, utr: p.splits[0].utr || null } : null,
    createdAt: p.createdAt,
});
const publicRefund = (r) => ({ _id: r._id, milestone: r.milestone, amount: r.amount, status: r.status, providerRefundId: r.providerRefundId || null, processedAt: r.processedAt || null, failureReason: r.failureReason || null, createdAt: r.createdAt });

const contractView = async (c, role) => {
    const [ms, pays, refunds, vendor] = await Promise.all([
        Milestone.find({ contract: c._id }).sort({ seq: 1 }).lean(),
        Payment.find({ contract: c._id }).sort({ createdAt: 1 }).lean(),
        Refund.find({ contract: c._id }).sort({ createdAt: 1 }).lean(),
        svc.vendorFor(c.freelancer),
    ]);
    const User = require('../model/userSchema');
    const fl = await User.findById(c.freelancer).select('firstName name').lean();
    const flName = (fl && (fl.name || fl.firstName)) || 'the freelancer';
    return {
        _id: c._id, title: c.title, status: c.status, role, plan: c.plan || 'milestones', advancePct: c.advancePct || null, autoReleaseDays: svc.AUTO_RELEASE_DAYS, paymentMode: c.paymentMode, provider: c.provider, providerName: providerName(c.provider), providerMode: c.providerMode,
        client: c.client, freelancer: c.freelancer, terms: c.terms, feeSchedule: c.feeSchedule, totals: c.totals,
        acceptance: { client: c.acceptance && c.acceptance.client ? c.acceptance.client.at : null, freelancer: c.acceptance && c.acceptance.freelancer ? c.acceptance.freelancer.at : null },
        freelancerPaymentsReady: !config.needsVendor(c.paymentMode) || Boolean(vendor && vendor.status === 'active'),
        milestones: ms.map((m) => {
            const payment = m.activePayment ? pays.find((p) => String(p._id) === String(m.activePayment)) : null;
            // the checkout this milestone is paid (or being paid) through: Razorpay or the crypto test checkout
            const latest = payment || pays.filter((p) => String(p.milestone) === String(m._id)).sort((x, y) => y.attempt - x.attempt)[0];
            const via = (latest && latest.provider) || c.provider;
            return {
                _id: m._id, seq: m.seq, title: m.title, description: m.description, amount: m.amount, commission: m.commission, freelancerShare: m.freelancerShare,
                workStatus: m.workStatus, work: WORK_WORDS[m.workStatus], moneyStatus: m.moneyStatus, refundedAmount: m.refundedAmount || 0,
                via, viaName: providerName(via),
                money: moneyWords({ m, payment, provider: via, side: role, freelancerName: flName, startRule: c.terms && c.terms.startRule,
                    refundAmount: (refunds.filter((x) => String(x.milestone) === String(m._id) && ['requested', 'submitted'].includes(x.status)).slice(-1)[0] || {}).amount }),
                // final files reach the client only once the payment is released to the freelancer
                submissions: (m.submissions || []).map((s) => {
                    const open = role === 'freelancer' || m.filesOpen === true || m.moneyStatus === 'released_by_workhive';
                    const { finalLinks, ...rest } = s;
                    return { ...rest, finalLinks: open ? finalLinks : undefined, finalLinksLocked: !open && finalLinks ? finalLinks.length : 0 };
                }),
                changeRequests: m.changeRequests, approvedAt: m.approvedAt || null,
                submissionNumber: (m.submissions || []).length,
                advanceAmount: m.advanceAmount || 0, advanceReleasedAt: m.advanceReleasedAt || null, finalReleasedAt: m.finalReleasedAt || null, releasedBy: m.releasedBy || null,
                autoReleaseAt: svc.autoReleaseAt(m),
                held: c.plan === 'upfront' ? svc.heldOf(m) : null,
                dispute: m.dispute && m.dispute.status ? {
                    status: m.dispute.status, openedBy: m.dispute.openedBy, reason: m.dispute.reason, openedAt: m.dispute.openedAt, decideAfter: m.dispute.decideAfter,
                    offers: m.dispute.offers || [], outcome: m.dispute.outcome && m.dispute.outcome.at ? m.dispute.outcome : null,
                } : null,
                canRefund: !svc.canRefund(c, m, role),
            };
        }),
        payments: pays.map(publicPayment),
        refunds: refunds.map(publicRefund),
        events: c.events,
    };
};

// ------------------------------------------------------------------ the freelancer's provider account
const vendorView = (v) => (v ? { status: v.status, provider: v.provider, providerName: providerName(v.provider), kind: v.kind, requirements: v.requirements, onboardingUrl: v.status === 'active' ? null : v.onboardingUrl, settlementDestinationMasked: v.settlementDestinationMasked || null, ...(config.mode() === 'fake' && v.status !== 'active' ? { testAccountId: v.providerAccountId } : {}) } : null);

router.get('/payments/vendor', authenticate, wrap(async (req, res) => {
    const v = await svc.vendorFor(req.userId);
    if (v) await svc.syncVendor(v);
    res.json({ vendor: vendorView(await svc.vendorFor(req.userId)) });
}));
router.post('/payments/vendor', authenticate, limit, wrap(async (req, res) => {
    if (req.rootUser.role && req.rootUser.role !== 'freelancer') return fail(res, 403, 'Only freelancer accounts set up payments.');
    res.json({ vendor: vendorView(await svc.setUpVendor(req.userId, (req.body && req.body.details) || {})) });
}));

// ------------------------------------------------------------------ offers
router.post('/payments/offers', authenticate, limit, wrap(async (req, res) => {
    if (req.rootUser.role && req.rootUser.role !== 'client') return fail(res, 403, 'Only client accounts can make offers.');
    const b = req.body || {};
    if (!isId(b.proposal)) return fail(res, 404, "That proposal doesn't exist.");
    const c = await svc.createOffer({ client: req.userId, proposalId: b.proposal, milestones: b.milestones, terms: b.terms, meta: meta(req) });
    res.status(201).json(await contractView(c.toObject(), 'client'));
}));

router.get('/payments/contracts/:id', authenticate, wrap(async (req, res) => {
    const r = await loadContract(req, res, req.params.id); if (!r) return;
    if (await svc.autoReleaseDue(r.c)) return res.json(await contractView(await Contract.findById(r.c._id).lean(), r.role));
    res.json(await contractView(r.c, r.role));
}));

router.post('/payments/contracts/:id/accept', authenticate, limit, wrap(async (req, res) => {
    const r = await loadContract(req, res, req.params.id); if (!r) return;
    if (r.role !== 'freelancer') return fail(res, 403, 'Only the freelancer accepts the offer.');
    await svc.acceptOffer({ c: r.c, userId: req.userId, termsHashSeen: String((req.body || {}).termsHash || ''), meta: meta(req) });
    res.json(await contractView(await Contract.findById(r.c._id).lean(), r.role));
}));
router.post('/payments/contracts/:id/:end(withdraw|decline)', authenticate, wrap(async (req, res) => {
    const r = await loadContract(req, res, req.params.id); if (!r) return;
    if ((req.params.end === 'withdraw') !== (r.role === 'client')) return fail(res, 403, req.params.end === 'withdraw' ? 'Only the client can withdraw the offer.' : 'Only the freelancer can decline the offer.');
    await svc.endOffer({ c: r.c, role: r.role, userId: req.userId });
    res.json(await contractView(await Contract.findById(r.c._id).lean(), r.role));
}));

// ------------------------------------------------------------------ milestones
const after = async (res, r) => res.json(await contractView(await Contract.findById(r.c._id).lean(), r.role));

router.post('/payments/milestones/:id/pay', authenticate, limit, wrap(async (req, res) => {
    const r = await loadMilestone(req, res, 'client'); if (!r) return;
    const b = req.body || {};
    res.json(await svc.startPayment({ c: r.c, m: r.m, userId: req.userId, via: b.via === 'crypto' ? 'crypto' : 'card', coin: String(b.coin || '').toUpperCase() }));
}));
// crypto: "send" the test USDC for this milestone's open invoice (Coinbase's sandbox simulates it)
router.post('/payments/milestones/:id/crypto/send', authenticate, limit, wrap(async (req, res) => {
    const r = await loadMilestone(req, res, 'client'); if (!r) return;
    await svc.sendCrypto({ m: r.m, providerOrderId: (req.body || {}).providerOrderId });
    await after(res, r);
}));
router.post('/payments/milestones/:id/confirm', authenticate, limit, wrap(async (req, res) => {
    const r = await loadMilestone(req, res, 'client'); if (!r) return;
    const b = req.body || {};
    await svc.confirmReturn({ m: r.m, providerOrderId: b.providerOrderId, params: b.params });
    await after(res, r);
}));
router.post('/payments/milestones/:id/resync', authenticate, limit, wrap(async (req, res) => {
    const r = await loadMilestone(req, res); if (!r) return;
    const pays = await Payment.find({ milestone: r.m._id }).lean();
    for (const p of pays) if (p.providerOrderId) await svc.resyncPayment(p, 'resync');
    for (const rf of await Refund.find({ milestone: r.m._id, status: 'submitted' }).lean()) await svc.resyncRefund(rf);
    await after(res, r);
}));
router.post('/payments/milestones/:id/start', authenticate, wrap(async (req, res) => {
    const r = await loadMilestone(req, res, 'freelancer'); if (!r) return;
    await svc.startWork({ c: r.c, m: r.m, userId: req.userId }); await after(res, r);
}));
router.post('/payments/milestones/:id/submit', authenticate, wrap(async (req, res) => {
    const r = await loadMilestone(req, res, 'freelancer'); if (!r) return;
    const got = deliveryLinks((req.body || {}).links);
    if (got.error) return fail(res, 422, got.error, { field: 'links', index: got.index });
    const fin = deliveryLinks((req.body || {}).finalLinks);
    if (fin.error) return fail(res, 422, fin.error.replace(/^Link /, 'Final link '), { field: 'finalLinks', index: fin.index });
    await svc.submitWork({ c: r.c, m: r.m, userId: req.userId, note: (req.body || {}).note, links: got.links, finalLinks: fin.links }); await after(res, r);
}));
router.post('/payments/milestones/:id/changes', authenticate, wrap(async (req, res) => {
    const r = await loadMilestone(req, res, 'client'); if (!r) return;
    const note = String((req.body || {}).note || '').trim();
    if (!note) return fail(res, 422, 'Say what needs changing.', { field: 'note' });
    await svc.askChanges({ c: r.c, m: r.m, userId: req.userId, note, submissionNumber: (req.body || {}).submissionNumber }); await after(res, r);
}));
router.post('/payments/milestones/:id/approve', authenticate, limit, wrap(async (req, res) => {
    const r = await loadMilestone(req, res, 'client'); if (!r) return;
    await svc.approve({ c: r.c, m: r.m, userId: req.userId, reviewed: (req.body || {}).reviewed, submissionNumber: (req.body || {}).submissionNumber }); await after(res, r);
}));
// disputes (pay up front): open one, offer a split, answer the other side's offer
router.post('/payments/milestones/:id/dispute', authenticate, limit, wrap(async (req, res) => {
    const r = await loadMilestone(req, res); if (!r) return;
    await svc.openDispute({ c: r.c, m: r.m, role: r.role, userId: req.userId, reason: (req.body || {}).reason }); await after(res, r);
}));
router.post('/payments/milestones/:id/dispute/offer', authenticate, limit, wrap(async (req, res) => {
    const r = await loadMilestone(req, res); if (!r) return;
    const b = req.body || {};
    const toFreelancer = money.rupeesOrZero(b.toFreelancer);
    if (toFreelancer == null) return fail(res, 422, 'Enter the amount in rupees.', { field: 'amount' });
    await svc.offerSplit({ c: r.c, m: r.m, role: r.role, userId: req.userId, toFreelancer, note: b.note }); await after(res, r);
}));
router.post('/payments/milestones/:id/dispute/answer', authenticate, limit, wrap(async (req, res) => {
    const r = await loadMilestone(req, res); if (!r) return;
    await svc.answerOffer({ c: r.c, m: r.m, role: r.role, userId: req.userId, accept: (req.body || {}).accept === true }); await after(res, r);
}));
router.post('/payments/milestones/:id/refund', authenticate, limit, wrap(async (req, res) => {
    const r = await loadMilestone(req, res); if (!r) return;
    await svc.refundMilestone({ c: r.c, m: r.m, userId: req.userId, role: r.role, reason: (req.body || {}).reason }); await after(res, r);
}));

// ------------------------------------------------------------------ the daily check
// Vercel sends Authorization: Bearer <CRON_SECRET> to scheduled GET routes.
const cronAuth = (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const want = String(process.env.CRON_SECRET || '');
    const match = /^Bearer (.+)$/i.exec(String(req.get('authorization') || ''));
    const got = match ? match[1] : '';
    const crypto = require('crypto');
    const same = want && got && crypto.timingSafeEqual(crypto.createHash('sha256').update(want).digest(), crypto.createHash('sha256').update(got).digest());
    if (!same) return fail(res, 401, 'Not allowed.');
    next();
};

router.get('/payments/release-due', cronAuth, wrap(async (req, res) => {
    const report = await require('../lib/payments/reconcile').runDueReleases();
    if (!report.ok) console.log('scheduled review releases found problems', JSON.stringify(report.problems).slice(0, 2000));
    res.status(report.ok ? 200 : 500).json(report);
}));

router.get('/payments/reconcile', cronAuth, wrap(async (req, res) => {
    const report = await require('../lib/payments/reconcile').run();
    if (!report.ok) console.log('payments reconcile found problems', JSON.stringify(report.problems).slice(0, 2000));
    res.json(report);
}));

// ------------------------------------------------------------------ the pretend provider (PAYMENTS_MODE=fake only)
// Stands in for the provider's own checkout page and back office, so the whole flow can be tried
// locally. config.js never allows fake mode on the production deployment.
const fakeOnly = (req, res, next) => (config.mode() === 'fake' ? next() : fail(res, 404, 'Not found.'));
const selfBase = (req) => `${req.protocol}://${req.get('host')}${process.env.VERCEL ? '/api' : ''}`;
const sendFakeWebhook = async (req, event) => {
    const { body, signature } = registry.byId('fake').sim.signWebhook(event);
    const r = await fetch(`${selfBase(req)}/webhooks/fake`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-fake-signature': signature }, body });
    return r.status;
};
const simulate = (fn) => wrap(async (req, res) => {
    const out = await fn(req, registry.byId('fake').sim);
    const event = out.webhook || out;
    const b = req.body || {};
    const sent = [];
    if (b.webhook !== false) {
        sent.push(await sendFakeWebhook(req, event));
        if (b.duplicate) sent.push(await sendFakeWebhook(req, event));
    }
    res.json({ ...out, webhookStatus: sent });
});

router.post('/payments/fake/checkout/:orderId', fakeOnly, simulate((req, sim) => sim.completeCheckout(req.params.orderId, (req.body || {}).outcome || 'success')));
router.post('/payments/fake/payments/:paymentId/capture', fakeOnly, simulate((req, sim) => sim.capturePending(req.params.paymentId)));
router.post('/payments/fake/refunds/:refundId', fakeOnly, simulate((req, sim) => sim.processRefund(req.params.refundId, (req.body || {}).outcome || 'processed')));
router.post('/payments/fake/splits/:splitId/settle', fakeOnly, simulate((req, sim) => sim.settleSplit(req.params.splitId)));
router.post('/payments/fake/vendors/:accountId', fakeOnly, simulate((req, sim) => sim.setVendorStatus(req.params.accountId, (req.body || {}).status || 'active')));

module.exports = router;
