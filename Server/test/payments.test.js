// Milestone payments, end to end against the fake provider. Needs a throwaway MongoDB:
//   DATABASE=mongodb://127.0.0.1:27100/paytest?directConnection=true node --test test/payments.test.js
// The database named in DATABASE is wiped first, so never point this at a real one.
const test = require('node:test');
const assert = require('node:assert/strict');

if (!/127\.0\.0\.1|localhost/.test(String(process.env.DATABASE || ''))) throw new Error('Set DATABASE to a local throwaway database');
process.env.PAYMENTS_MODE = 'fake';
process.env.PAYMENTS_MODEL = 'd_split_hold';
process.env.SECRET_KEY = process.env.SECRET_KEY || 'local-test-only-secret';
process.env.CRON_SECRET = 'local-cron-test';
process.env.PAYMENTS_RATE_LIMIT = '1000';
delete process.env.VERCEL;
delete process.env.VERCEL_ENV;

const mongoose = require('mongoose');
const app = require('../server');
const { ensureDb } = require('../db/conn');
const User = require('../model/userSchema');
const Job = require('../model/FJSchema');
const Proposal = require('../model/proposalSchema');
const Contract = require('../model/contractSchema');
const P = require('../model/payments');
const money = require('../lib/money');
const { supportsTransactions } = require('../lib/db/tx');

let base, server, client, freelancer, stranger;
const call = async (who, method, path, body, headers = {}) => {
    const r = await fetch(base + path, {
        method, headers: { 'content-type': 'application/json', ...(who ? { cookie: `jwtoken1=${who.token}` } : {}), ...headers },
        body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    let data = null; try { data = await r.json(); } catch (e) { /* empty */ }
    return { status: r.status, data };
};
const makeUser = async (role, n) => {
    const u = await new User({ name: `${role} ${n}`, firstName: `${role}${n}`, email: `${role}${n}-${Date.now()}@test.local`, phone: String(9000000000 + Math.floor(Math.random() * 99999999)), password: 'test-pass-1', cpassword: 'test-pass-1', role }).save();
    u.token = await u.generateAuthToken();
    return u;
};
const makeProposal = async (amountRupees) => {
    const job = await Job.create({ title: `Test job ${Math.random()}`, description: 'A test job', client: client._id, postedBy: client._id });
    return Proposal.create({ job: job._id, freelancer: freelancer._id, client: client._id, amount: amountRupees * 100, coverLetter: 'I can do it' });
};
const ledgerBalanced = async () => {
    const bad = await P.LedgerEntry.aggregate([{ $group: { _id: '$journalId', d: { $sum: '$debit' }, c: { $sum: '$credit' } } }, { $match: { $expr: { $ne: ['$d', '$c'] } } }]);
    return bad.length === 0;
};
const view = (cid, who = client) => call(who, 'GET', `/payments/contracts/${cid}`);
const ms = async (cid, seq, who = client) => (await view(cid, who)).data.milestones.find((m) => m.seq === seq);

// pay a milestone through the fake checkout; returns the checkout result
const pay = async (m, { outcome = 'success', webhook = true, confirm = true } = {}) => {
    const start = await call(client, 'POST', `/payments/milestones/${m._id}/pay`);
    assert.equal(start.status, 200, JSON.stringify(start.data));
    const done = await call(null, 'POST', `/payments/fake/checkout/${start.data.providerOrderId}`, { outcome, webhook });
    assert.equal(done.status, 200, JSON.stringify(done.data));
    if (confirm) {
        const c = await call(client, 'POST', `/payments/milestones/${m._id}/confirm`, { providerOrderId: start.data.providerOrderId, params: done.data.returnParams });
        assert.equal(c.status, 200, JSON.stringify(c.data));
    }
    return { start: start.data, done: done.data };
};

let contractId;

test.before(async () => {
    await ensureDb();
    assert.equal(mongoose.connection.readyState, 1, 'database connected');
    for (const coll of await mongoose.connection.db.collections()) await coll.deleteMany({});
    for (const M of [...Object.values(P).filter((x) => x && x.modelName), Contract, Proposal, Job, User]) { await M.createCollection().catch(() => {}); await M.init(); }
    await new Promise((ok) => { server = app.listen(0, '127.0.0.1', ok); });
    base = `http://127.0.0.1:${server.address().port}`;
    client = await makeUser('client', 1);
    freelancer = await makeUser('freelancer', 1);
    stranger = await makeUser('client', 2);
    console.log('# transactions:', await supportsTransactions());
});
test.after(async () => { if (server) server.close(); await mongoose.disconnect(); });

test('money maths is exact', () => {
    assert.equal(money.toPaise('1,250.50'), 125050);
    assert.equal(money.toPaise('0'), null);
    assert.equal(money.toPaise('1.234'), null);
    assert.equal(money.toPaise(-5), null);
    for (const a of [1, 3, 99, 333, 50000, 1000001, 2500000]) {
        const s = money.splitMilestone(a, 1000);
        assert.equal(s.commission + s.freelancerShare, a);
        for (const r of [1, Math.floor(a / 3), a]) { const x = money.splitRefund(r, s); assert.equal(x.fromCommission + x.fromShare, r); }
    }
    assert.equal(money.splitMilestone(100000, 1000).commission, 10000);
});

test('switched off: every payment route says so, webhooks too', async () => {
    process.env.PAYMENTS_MODE = 'off';
    try {
        assert.deepEqual((await call(client, 'GET', '/payments/status')).data, { on: false });
        assert.equal((await call(client, 'POST', '/payments/offers', {})).status, 404);
        assert.equal((await call(null, 'POST', '/webhooks/fake', '{}')).status, 404);
        // and fake mode is refused on the production deployment
        process.env.PAYMENTS_MODE = 'fake'; process.env.VERCEL_ENV = 'production';
        assert.equal((await call(client, 'GET', '/payments/status')).data.on, false);
    } finally { process.env.PAYMENTS_MODE = 'fake'; delete process.env.VERCEL_ENV; }
});

test('offer, then acceptance needs the freelancer set up at the provider and the same terms', async () => {
    const p = await makeProposal(30000);
    const bad = await call(client, 'POST', '/payments/offers', { proposal: p._id, milestones: [{ title: 'A', amount: 10000 }] });
    assert.equal(bad.status, 422, 'milestones must add up to the proposal');
    const tooBig = await call(client, 'POST', '/payments/offers', { proposal: p._id, milestones: [{ title: 'A', amount: 30000 }] });
    assert.equal(tooBig.status, 422, 'over the ₹25,000 test cap');
    assert.equal((await call(freelancer, 'POST', '/payments/offers', { proposal: p._id, milestones: [] })).status, 403);
    const offer = await call(client, 'POST', '/payments/offers', { proposal: p._id, milestones: [{ title: 'Design', amount: 10000 }, { title: 'Build', amount: 15000 }, { title: 'Polish', amount: 5000 }], terms: { scope: 'A site' } });
    assert.equal(offer.status, 201, JSON.stringify(offer.data));
    contractId = offer.data._id;
    assert.equal(offer.data.status, 'offered');
    assert.equal(offer.data.totals.price, 3000000);
    assert.equal(offer.data.totals.commission, 300000);
    assert.equal(offer.data.milestones[0].money, 'Not paid yet.');
    assert.equal((await view(contractId, stranger)).status, 404, 'a stranger sees nothing');

    const hash = (await Contract.findById(contractId).lean()).terms.hash;
    let r = await call(freelancer, 'POST', `/payments/contracts/${contractId}/accept`, { termsHash: hash });
    assert.equal(r.status, 409); assert.equal(r.data.code, 'vendor_not_active');
    r = await call(freelancer, 'POST', '/payments/vendor');
    assert.equal(r.data.vendor.status, 'under_review');
    const v = await P.VendorAccount.findOne({ user: freelancer._id }).lean();
    r = await call(freelancer, 'POST', `/payments/contracts/${contractId}/accept`, { termsHash: hash });
    assert.equal(r.data.code, 'vendor_not_active', 'still under review');
    await call(null, 'POST', `/payments/fake/vendors/${v.providerAccountId}`, { status: 'active' });
    assert.equal((await P.VendorAccount.findById(v._id)).status, 'active', 'webhook + fetch activated it');
    assert.equal((await call(freelancer, 'POST', `/payments/contracts/${contractId}/accept`, { termsHash: 'other' })).data.code, 'terms_changed');
    assert.equal((await call(client, 'POST', `/payments/contracts/${contractId}/accept`, { termsHash: hash })).status, 403);
    r = await call(freelancer, 'POST', `/payments/contracts/${contractId}/accept`, { termsHash: hash });
    assert.equal(r.status, 200); assert.equal(r.data.status, 'active');
});

test('the old project routes refuse a milestone-payment project', async () => {
    const r = await call(freelancer, 'POST', `/contracts/${contractId}/submit`, { note: 'x' });
    assert.equal(r.status, 409); assert.equal(r.data.code, 'managed');
});

test('paying: one order per click, a forged return changes nothing, the fetched payment is applied once', async () => {
    const m1 = await ms(contractId, 1);
    assert.equal((await call(freelancer, 'POST', `/payments/milestones/${m1._id}/pay`)).status, 403, 'only the client pays');
    const a = await call(client, 'POST', `/payments/milestones/${m1._id}/pay`);
    const b = await call(client, 'POST', `/payments/milestones/${m1._id}/pay`);
    assert.equal(a.data.providerOrderId, b.data.providerOrderId, 'second click reuses the order');
    assert.equal(a.data.amount, 1000000, 'amount from the database');
    assert.equal((await ms(contractId, 1)).moneyStatus, 'payment_pending');
    assert.equal((await call(freelancer, 'POST', `/payments/milestones/${m1._id}/start`)).status, 409, "can't start before it is paid");

    const done = await call(null, 'POST', `/payments/fake/checkout/${a.data.providerOrderId}`, { outcome: 'success', webhook: false });
    const forged = await call(client, 'POST', `/payments/milestones/${m1._id}/confirm`, { providerOrderId: a.data.providerOrderId, params: { ...done.data.returnParams, signature: '0'.repeat(64) } });
    assert.equal(forged.status, 400);
    assert.equal((await ms(contractId, 1)).moneyStatus, 'payment_pending', 'a forged return changed nothing');

    const ok = await call(client, 'POST', `/payments/milestones/${m1._id}/confirm`, { providerOrderId: a.data.providerOrderId, params: done.data.returnParams });
    const m = ok.data.milestones[0];
    assert.equal(m.moneyStatus, 'held_by_provider');
    assert.match(m.money, /holding/);
    assert.doesNotMatch(JSON.stringify(ok.data), /escrow|secured|guarantee/i);
    // the same capture arriving again by webhook, twice, changes nothing
    const ev = { id: 'evt_dup_1', type: 'payment.captured', refs: { orderId: a.data.providerOrderId, paymentId: done.data.returnParams.paymentId } };
    const { body, signature } = require('../lib/payments/fake').sim.signWebhook(ev);
    for (let i = 0; i < 2; i++) assert.equal((await call(null, 'POST', '/webhooks/fake', body, { 'x-fake-signature': signature })).status, 200);
    assert.equal(await P.WebhookEvent.countDocuments({ providerEventId: 'evt_dup_1' }), 1);
    const legs = await P.LedgerEntry.find({ 'source.type': 'capture' }).lean();
    assert.equal(legs.reduce((n, l) => n + l.debit, 0), 1000000, 'captured once in the ledger');
    assert.ok(await ledgerBalanced());
});

test('a second successful payment for a paid milestone is refunded automatically', async () => {
    const pay1 = await P.Payment.findOne({ capturedOnce: true }).lean();
    const again = await call(null, 'POST', `/payments/fake/checkout/${pay1.providerOrderId}`, { outcome: 'success' });
    assert.equal(again.status, 200);
    const fakePay = await require('../lib/payments/fake').fetchPayment(again.data.returnParams.paymentId);
    assert.equal(fakePay.status, 'captured');
    const audit = await P.AuditLog.findOne({ action: 'payment.stray_refunded' }).lean();
    assert.ok(audit, 'stray refund recorded');
    assert.equal(await P.Payment.countDocuments({ capturedOnce: true }), 1);
});

test('bad webhook signature: refused, nothing stored', async () => {
    const r = await call(null, 'POST', '/webhooks/fake', JSON.stringify({ id: 'evt_forged', type: 'payment.captured', refs: {} }), { 'x-fake-signature': 'f'.repeat(64) });
    assert.equal(r.status, 401);
    assert.equal(await P.WebhookEvent.countDocuments({ providerEventId: 'evt_forged' }), 0);
    // a body changed after signing fails too: the signature covers the exact bytes
    const { body, signature } = require('../lib/payments/fake').sim.signWebhook({ id: 'evt_x', type: 'payment.captured', refs: {} });
    assert.equal((await call(null, 'POST', '/webhooks/fake', body.replace('evt_x', 'evt_y'), { 'x-fake-signature': signature })).status, 401);
});

test('work, approval, release and settlement come only from the provider', async () => {
    const m1 = await ms(contractId, 1, freelancer);
    assert.match(m1.money, /holding your share \(₹9,000\)/);
    assert.equal((await call(freelancer, 'POST', `/payments/milestones/${m1._id}/start`)).status, 200);
    assert.equal((await call(client, 'POST', `/payments/milestones/${m1._id}/approve`)).status, 409, 'nothing submitted yet');
    await call(freelancer, 'POST', `/payments/milestones/${m1._id}/submit`, { note: 'Done' });
    assert.equal((await call(client, 'POST', `/payments/milestones/${m1._id}/changes`, { note: 'Bigger logo' })).status, 200);
    await call(freelancer, 'POST', `/payments/milestones/${m1._id}/submit`, { note: 'Bigger' });
    const ap = await call(client, 'POST', `/payments/milestones/${m1._id}/approve`);
    assert.equal(ap.status, 200, JSON.stringify(ap.data));
    let m = ap.data.milestones[0];
    assert.equal(m.workStatus, 'approved');
    assert.equal(m.moneyStatus, 'released', 'the fake provider confirmed the release');
    assert.doesNotMatch(m.money, /bank account/, 'not "in your bank" before settlement');
    const pay1 = await P.Payment.findOne({ milestone: m1._id, capturedOnce: true }).lean();
    await call(null, 'POST', `/payments/fake/splits/${encodeURIComponent(pay1.splits[0].providerSplitId)}/settle`, {});
    m = await ms(contractId, 1, freelancer);
    assert.equal(m.moneyStatus, 'settled');
    assert.match(m.money, /reached your bank account.*UTRFAKE/);
    assert.ok(await ledgerBalanced());
});

test('a failed payment, then a successful retry', async () => {
    const m2 = await ms(contractId, 2);
    await pay(m2, { outcome: 'fail' });
    assert.equal((await ms(contractId, 2)).moneyStatus, 'payment_failed');
    const again = await pay(m2);
    assert.notEqual(again.start.providerOrderId, undefined);
    assert.equal((await ms(contractId, 2)).moneyStatus, 'held_by_provider');
});

test('refunds read "refund pending" until the provider processes them; a failed refund puts it back', async () => {
    const m2 = await ms(contractId, 2);
    assert.equal((await call(stranger, 'POST', `/payments/milestones/${m2._id}/refund`)).status, 404);
    let r = await call(client, 'POST', `/payments/milestones/${m2._id}/refund`, { reason: 'Changed plans' });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.milestones[1].moneyStatus, 'refund_pending');
    let rf = await P.Refund.findOne({ milestone: m2._id }).sort({ createdAt: -1 }).lean();
    assert.equal(rf.amount, 1500000); assert.equal(rf.fromCommission + rf.fromShare, rf.amount);
    await call(null, 'POST', `/payments/fake/refunds/${rf.providerRefundId}`, { outcome: 'failed' });
    assert.equal((await ms(contractId, 2)).moneyStatus, 'held_by_provider', 'back to held after a failed refund');
    r = await call(client, 'POST', `/payments/milestones/${m2._id}/refund`, { reason: 'Try again' });
    rf = await P.Refund.findOne({ milestone: m2._id, status: 'submitted' }).lean();
    // the webhook is lost this time: the reconciliation job picks it up
    await call(null, 'POST', `/payments/fake/refunds/${rf.providerRefundId}`, { outcome: 'processed', webhook: false });
    assert.equal((await ms(contractId, 2)).moneyStatus, 'refund_pending');
    const rec = await call(null, 'GET', '/payments/reconcile', undefined, { authorization: 'Bearer local-cron-test' });
    assert.equal(rec.status, 200);
    const m = await ms(contractId, 2);
    assert.equal(m.moneyStatus, 'refunded');
    assert.match(m.money, /refunded ₹15,000/);
    assert.equal(m.workStatus, 'cancelled', 'a fully refunded milestone ends its work');
    assert.ok(await ledgerBalanced());
    assert.equal((await call(null, 'GET', '/payments/reconcile', undefined, { authorization: 'Bearer wrong' })).status, 401);
});

test('a payment confirmed late by the bank is picked up without the browser', async () => {
    const m3 = await ms(contractId, 3);
    const { done } = await pay(m3, { outcome: 'pending', webhook: false, confirm: false });
    assert.equal((await ms(contractId, 3)).moneyStatus, 'payment_pending');
    await call(null, 'POST', `/payments/fake/payments/${done.returnParams.paymentId}/capture`, { webhook: false });
    await P.Payment.updateMany({ milestone: m3._id }, { $set: { updatedAt: new Date(Date.now() - 20 * 60000) } }, { timestamps: false });
    const rec = await call(null, 'GET', '/payments/reconcile', undefined, { authorization: 'Bearer local-cron-test' });
    assert.equal(rec.status, 200);
    assert.equal((await ms(contractId, 3)).moneyStatus, 'held_by_provider');
});

test('a fact that does not match what was ordered is never applied', async () => {
    const p = await makeProposal(2000);
    const offer = await call(client, 'POST', '/payments/offers', { proposal: p._id, milestones: [{ title: 'Only', amount: 2000 }] });
    const hash = (await Contract.findById(offer.data._id).lean()).terms.hash;
    await call(freelancer, 'POST', `/payments/contracts/${offer.data._id}/accept`, { termsHash: hash });
    const m = (await view(offer.data._id)).data.milestones[0];
    const start = await call(client, 'POST', `/payments/milestones/${m._id}/pay`);
    const done = await call(null, 'POST', `/payments/fake/checkout/${start.data.providerOrderId}`, { webhook: false });
    // tamper with the provider's record: it now says a different amount was paid
    const coll = mongoose.connection.collection('fake_provider_objects');
    await coll.updateOne({ _id: done.data.returnParams.paymentId }, { $set: { 'data.amount': 100 } });
    await call(client, 'POST', `/payments/milestones/${m._id}/confirm`, { providerOrderId: start.data.providerOrderId, params: done.data.returnParams });
    assert.equal((await view(offer.data._id)).data.milestones[0].moneyStatus, 'payment_pending');
    assert.ok(await P.AuditLog.findOne({ action: 'payment.mismatch' }).lean());
});

test('offers can be withdrawn or declined, reopening the job', async () => {
    const p = await makeProposal(1000);
    const offer = await call(client, 'POST', '/payments/offers', { proposal: p._id, milestones: [{ title: 'Only', amount: 1000 }] });
    assert.equal((await call(client, 'POST', `/payments/contracts/${offer.data._id}/decline`)).status, 403);
    const r = await call(freelancer, 'POST', `/payments/contracts/${offer.data._id}/decline`);
    assert.equal(r.data.status, 'cancelled');
    assert.equal((await Job.findById(p.job).lean()).status, 'open');
});

test('simultaneous clicks and callbacks count a payment once', async () => {
    const p = await makeProposal(3000);
    const offer = await call(client, 'POST', '/payments/offers', { proposal: p._id, milestones: [{ title: 'Only', amount: 3000 }] });
    await call(freelancer, 'POST', `/payments/contracts/${offer.data._id}/accept`, { termsHash: (await Contract.findById(offer.data._id).lean()).terms.hash });
    const m = (await view(offer.data._id)).data.milestones[0];
    const starts = await Promise.all([1, 2, 3, 4, 5].map(() => call(client, 'POST', `/payments/milestones/${m._id}/pay`)));
    const orders = new Set(starts.filter((x) => x.status === 200).map((x) => x.data.providerOrderId));
    assert.equal(orders.size, 1, `one order: ${starts.map((x) => x.status)}`);
    const orderId = [...orders][0];
    const done = await call(null, 'POST', `/payments/fake/checkout/${orderId}`, { webhook: false });
    const { body, signature } = require('../lib/payments/fake').sim.signWebhook(done.data.webhook);
    await Promise.all([
        ...[1, 2, 3, 4].map(() => call(client, 'POST', `/payments/milestones/${m._id}/confirm`, { providerOrderId: orderId, params: done.data.returnParams })),
        ...[1, 2, 3].map(() => call(null, 'POST', '/webhooks/fake', body, { 'x-fake-signature': signature })),
    ]);
    const pays = await P.Payment.find({ milestone: m._id, capturedOnce: true }).lean();
    assert.equal(pays.length, 1);
    const legs = await P.LedgerEntry.find({ 'source.type': 'capture', 'source.id': String(pays[0]._id) }).lean();
    assert.equal(legs.reduce((n, l) => n + l.debit, 0), 300000);
    assert.equal((await view(offer.data._id)).data.milestones[0].moneyStatus, 'held_by_provider');
    assert.ok(await ledgerBalanced());
});

test('too many money actions in a minute are refused', async () => {
    process.env.PAYMENTS_RATE_LIMIT = '3';
    try {
        const codes = [];
        for (let i = 0; i < 5; i++) codes.push((await call(stranger, 'POST', '/payments/offers', { proposal: '0'.repeat(24) })).status);
        assert.ok(codes.includes(429), codes.join(','));
    } finally { process.env.PAYMENTS_RATE_LIMIT = '1000'; }
});

test('the contract completes once every milestone is finished, and the books add up', async () => {
    // milestone 3: work, approve, settle
    const m3 = await ms(contractId, 3);
    await call(freelancer, 'POST', `/payments/milestones/${m3._id}/start`);
    await call(freelancer, 'POST', `/payments/milestones/${m3._id}/submit`, { note: 'Polished' });
    await call(client, 'POST', `/payments/milestones/${m3._id}/approve`);
    assert.equal((await Contract.findById(contractId).lean()).status, 'active', 'not settled yet');
    const pay3 = await P.Payment.findOne({ milestone: m3._id, capturedOnce: true }).lean();
    await call(null, 'POST', `/payments/fake/splits/${encodeURIComponent(pay3.splits[0].providerSplitId)}/settle`, {});
    assert.equal((await Contract.findById(contractId).lean()).status, 'completed');
    const rec = await require('../lib/payments/reconcile').run();
    // the only thing left for a person: the refund the test made fail on purpose
    assert.deepEqual(rec.problems.map((x) => x.type), ['refund_failed'], JSON.stringify(rec.problems));
    // ledger: commission kept only on the two milestones that were not refunded (₹1,000 + ₹500)
    const comm = await P.LedgerEntry.aggregate([{ $match: { account: 'workhive_revenue_commission', contract: new mongoose.Types.ObjectId(contractId) } }, { $group: { _id: null, c: { $sum: '$credit' }, d: { $sum: '$debit' } } }]);
    assert.equal(comm[0].c - comm[0].d, 150000);
    // ledger entries can't be edited
    await assert.rejects(P.LedgerEntry.updateOne({}, { $set: { debit: 1 } }));
});

test('upfront release requires review of the latest delivery and allows repeated revisions', async () => {
    process.env.PAYMENTS_MODEL = 'p_collect';
    try {
        const proposal = await makeProposal(880);
        const offer = await call(client, 'POST', '/payments/offers', { proposal: proposal._id, terms: { scope: 'A working demo', revisionsAllowed: 1 } });
        assert.equal(offer.status, 201);
        const cid = offer.data._id;
        assert.equal(offer.data.terms.revisionsAllowed, undefined);
        assert.equal((await call(freelancer, 'POST', `/payments/contracts/${cid}/accept`, { termsHash: offer.data.terms.hash })).status, 200);
        // Legacy offers with a stored revision limit also follow the unlimited revision flow.
        await Contract.updateOne({ _id: cid }, { $set: { 'terms.revisionsAllowed': 1 } });
        const mid = (await ms(cid, 1))._id;
        const action = (who, name, body) => call(who, 'POST', `/payments/milestones/${mid}/${name}`, body);
        await pay(await ms(cid, 1));
        const preview = [{ url: 'https://example.test/demo', label: 'Demo' }];
        const finalLinks = [{ url: 'https://example.test/final', label: 'Final files' }];
        const note = 'Please review the working demo and check the agreed features.';
        assert.equal((await action(freelancer, 'submit', { note, finalLinks })).data.code, 'preview_required');
        assert.equal((await action(freelancer, 'submit', { note, links: preview, finalLinks: [{ url: 'https://example.test/demo#same' }] })).data.code, 'same_delivery_link');
        assert.equal((await action(freelancer, 'submit', { links: preview })).status, 200);
        let delivery = await ms(cid, 1);
        assert.equal(delivery.submissionNumber, 1);
        assert.equal(delivery.submissions[0].links[0].url, preview[0].url);
        assert.equal(delivery.submissions[0].finalLinks, undefined);
        assert.equal(delivery.submissions[0].finalLinksLocked, 0);
        assert.ok(delivery.autoReleaseAt);
        assert.equal((await action(client, 'approve', { submissionNumber: 1 })).data.code, 'review_required');
        assert.equal((await action(client, 'changes', { submissionNumber: 1, note: 'No' })).data.code, 'review_note');
        assert.equal((await action(client, 'changes', { submissionNumber: 1, note: 'Please fix the missing feature in the demo.' })).status, 200);
        delivery = await ms(cid, 1);
        assert.equal(delivery.workStatus, 'changes_requested');
        assert.equal(delivery.autoReleaseAt, null);
        assert.equal((await action(client, 'refund', { reason: 'Changed my mind' })).status, 409);
        for (let submissionNumber = 2; submissionNumber <= 12; submissionNumber++) {
            assert.equal((await action(freelancer, 'submit', { links: [{ url: `https://example.test/demo-v${submissionNumber}` }] })).status, 200);
            delivery = await ms(cid, 1);
            assert.equal(delivery.submissionNumber, submissionNumber);
            assert.ok(delivery.autoReleaseAt);
            assert.equal((await action(client, 'approve', { reviewed: true, submissionNumber: submissionNumber - 1 })).data.code, 'delivery_changed');
            if (submissionNumber < 12) {
                assert.equal((await action(client, 'changes', { submissionNumber, note: 'Please make another revision.' })).status, 200);
                assert.equal((await ms(cid, 1)).autoReleaseAt, null);
            }
        }
        const approved = await action(client, 'approve', { reviewed: true, submissionNumber: 12 });
        assert.equal(approved.status, 200, JSON.stringify(approved.data));
        assert.equal(approved.data.status, 'completed');
        const released = approved.data.milestones[0];
        assert.equal(released.moneyStatus, 'released_by_workhive');
        assert.equal(released.submissions[11].links[0].url, 'https://example.test/demo-v12');
        assert.equal((await action(client, 'approve', { reviewed: true, submissionNumber: 12 })).status, 409);
        assert.equal(await P.Payment.countDocuments({ milestone: mid, capturedOnce: true }), 1);
        assert.equal(await P.LedgerEntry.countDocuments({ 'source.type': 'final_release', 'source.id': String(mid) }), 2);
        assert.ok(await ledgerBalanced());
    } finally { process.env.PAYMENTS_MODEL = 'd_split_hold'; }
});

test('upfront disputes freeze release; an expired untouched review releases once', async () => {
    process.env.PAYMENTS_MODEL = 'p_collect';
    try {
        const funded = async () => {
            const proposal = await makeProposal(880);
            const offer = await call(client, 'POST', '/payments/offers', { proposal: proposal._id, terms: {} });
            assert.equal(offer.status, 201);
            const cid = offer.data._id;
            assert.equal((await call(freelancer, 'POST', `/payments/contracts/${cid}/accept`, { termsHash: offer.data.terms.hash })).status, 200);
            const m = await ms(cid, 1);
            await pay(m);
            const submit = await call(freelancer, 'POST', `/payments/milestones/${m._id}/submit`, { note: 'Review the delivered mockup in the preview.', links: ['https://example.test/preview'], finalLinks: ['https://example.test/download'] });
            assert.equal(submit.status, 200);
            return { cid, mid: m._id, path: `/payments/milestones/${m._id}` };
        };
        const disputed = await funded();
        assert.equal((await call(client, 'POST', disputed.path + '/changes', { note: 'The preview is missing an agreed feature.', submissionNumber: 1 })).status, 200);
        assert.equal((await call(client, 'POST', disputed.path + '/dispute', { reason: 'The freelancer has not fixed the agreed feature.' })).status, 200);
        const frozen = await ms(disputed.cid, 1);
        assert.equal(frozen.moneyStatus, 'disputed');
        assert.equal(frozen.autoReleaseAt, null);
        assert.equal(frozen.submissions[0].finalLinks, undefined);
        assert.equal((await call(client, 'POST', disputed.path + '/approve', { reviewed: true, submissionNumber: 1 })).status, 409);
        const overdue = await funded();
        const cron = '/payments/release-due';
        assert.equal((await call(null, 'GET', cron)).status, 401);
        assert.equal((await call(null, 'GET', cron, undefined, { authorization: 'Bearer wrong' })).status, 401);
        assert.equal((await call(null, 'GET', cron, undefined, { authorization: 'local-cron-test' })).status, 401);
        const headers = { authorization: 'Bearer local-cron-test' };
        const early = await call(null, 'GET', cron, undefined, headers);
        assert.equal(early.status, 200);
        assert.equal(early.data.released, 0, 'fresh reviews and disputed reviews are skipped');
        await P.Milestone.updateOne({ _id: overdue.mid }, { $set: { 'submissions.0.at': new Date(Date.now() - 8 * 86400000) } });
        const report = await call(null, 'GET', cron, undefined, headers);
        assert.equal(report.status, 200, JSON.stringify(report.data));
        assert.equal(report.data.released, 1, 'scheduled release runs before anyone opens the project');
        const again = await call(null, 'GET', cron, undefined, headers);
        assert.equal(again.data.released, 0, 'a repeated scheduled invocation cannot release again');
        const released = await ms(overdue.cid, 1);
        assert.equal(released.moneyStatus, 'released_by_workhive');
        assert.equal(released.releasedBy, 'auto');
        assert.equal(released.submissions[0].finalLinks[0].url, 'https://example.test/download');
        await ms(overdue.cid, 1);
        assert.equal(await P.LedgerEntry.countDocuments({ 'source.type': 'final_release', 'source.id': String(overdue.mid) }), 2);
        assert.ok(await ledgerBalanced());
    } finally { process.env.PAYMENTS_MODEL = 'd_split_hold'; }
});

test('only the owner can delete an unfilled job and its listing disappears', async () => {
    const proposal = await makeProposal(880);
    const path = `/jobs/${proposal.job}`;
    assert.equal((await call(null, 'DELETE', path)).status, 401);
    assert.equal((await call(stranger, 'DELETE', path)).status, 403);
    assert.equal((await call(freelancer, 'DELETE', path)).status, 403);
    assert.equal((await call(client, 'DELETE', path)).status, 200);
    assert.equal((await call(client, 'DELETE', path)).status, 200, 'retry is safe');
    assert.equal((await call(null, 'GET', path)).status, 404);
    assert.equal((await call(client, 'GET', path + '/me')).status, 404);
    assert.equal((await call(freelancer, 'POST', path + '/proposals', { amount: 500, coverLetter: 'A valid proposal describing the work.' })).status, 404);
    const dashboard = await call(client, 'GET', '/dashboard');
    assert.equal(dashboard.status, 200);
    assert.ok(!dashboard.data.jobs.some((job) => job._id === String(proposal.job)));
    const listings = await call(null, 'GET', '/JobsFetch');
    assert.equal(listings.status, 200);
    assert.ok(!listings.data.data.some((job) => job._id === String(proposal.job)));
    const record = await Job.findById(proposal.job).lean();
    assert.ok(record.deletedAt);
    assert.equal(record.status, 'closed');
    assert.equal((await Proposal.findById(proposal._id).lean()).status, 'declined');
    const sent = await call(freelancer, 'GET', '/dashboard');
    const retained = sent.data.proposalsSent.find((p) => p._id === String(proposal._id));
    assert.equal(retained.status, 'declined');
    assert.ok(retained.job.deletedAt);
    assert.equal((await call(client, 'POST', `/proposals/${proposal._id}/accept`)).status, 409);
    assert.equal((await call(client, 'POST', '/payments/offers', { proposal: proposal._id, milestones: [{ title: 'Work', amount: 880 }] })).status, 409);
});

test('deleting a hired job is rejected while its project is active', async () => {
    const proposal = await makeProposal(880);
    const hired = await call(client, 'POST', `/proposals/${proposal._id}/accept`);
    assert.equal(hired.status, 201);
    assert.equal((await call(client, 'DELETE', `/jobs/${proposal.job}`)).status, 409);
    assert.equal((await call(client, 'POST', `/jobs/${proposal.job}/close`)).status, 409);
    assert.equal((await Job.findById(proposal.job).lean()).status, 'hired');
    assert.equal((await Contract.findById(hired.data._id).lean()).status, 'active');
});

test('payment history proves releases, and the wallet only withdraws finalized earnings once', async () => {
    process.env.PAYMENTS_MODEL = 'p_collect';
    try {
        const worker = await makeUser('freelancer', 8);
        const job = await Job.create({ title: 'Wallet proof project', description: 'Test project', postedBy: client._id });
        const proposal = await Proposal.create({ job: job._id, freelancer: worker._id, client: client._id, amount: 88000, coverLetter: 'Wallet test', advancePct: 30 });
        const offer = await call(client, 'POST', '/payments/offers', { proposal: proposal._id, terms: {} });
        assert.equal(offer.status, 201, JSON.stringify(offer.data));
        const cid = offer.data._id;
        assert.equal((await call(worker, 'POST', `/payments/contracts/${cid}/accept`, { termsHash: offer.data.terms.hash })).status, 200);
        const milestone = await ms(cid, 1);
        await pay(milestone);
        const getHistory = (who, side) => call(who, 'GET', `/payments/history?side=${side}`);
        let h = await getHistory(worker, 'freelancer');
        assert.equal(h.status, 200);
        let fake = h.data.wallet.balances.find((b) => b.provider === 'fake');
        assert.equal(fake.lifetime, 26400);
        assert.equal(fake.pending, 26400);
        assert.equal(fake.available, 0);
        const withdraw = (who, body) => call(who, 'POST', '/payments/wallet/withdraw', body);
        const firstId = '2c310abc-0000-4000-8000-000000000001';
        assert.equal((await withdraw(worker, { provider: 'fake', amount: 100, requestId: firstId })).status, 409);
        assert.equal((await withdraw(client, { provider: 'fake', amount: 100, requestId: firstId })).status, 403);
        assert.equal((await getHistory(stranger, 'freelancer')).status, 403);
        const jobPath = `/payments/milestones/${milestone._id}`;
        assert.equal((await call(worker, 'POST', jobPath + '/submit', { links: ['https://example.test/work'] })).status, 200);
        assert.equal((await call(client, 'POST', jobPath + '/approve', { reviewed: true, submissionNumber: 1 })).status, 200);
        h = await getHistory(worker, 'freelancer');
        fake = h.data.wallet.balances.find((b) => b.provider === 'fake');
        assert.equal(fake.lifetime, 88000);
        assert.equal(fake.available, 88000);
        assert.ok(h.data.items.some((r) => r.type === 'Balance released' && r.amount === 61600 && r.receipt && r.reference));
        const clientHistory = await getHistory(client, 'client');
        assert.ok(clientHistory.data.items.some((r) => r.contract === cid && r.type === 'Project payment' && r.status === 'captured' && r.reference));
        assert.ok(clientHistory.data.items.some((r) => r.contract === cid && r.type === 'Balance released'));
        assert.equal((await getHistory(stranger, 'client')).data.items.some((r) => r.contract === cid), false);
        // Two competing withdrawals cannot spend the same released amount.
        const first = { provider: 'fake', amount: 60000, requestId: firstId };
        const second = { provider: 'fake', amount: 60000, requestId: '2c310abc-0000-4000-8000-000000000002' };
        const results = await Promise.all([withdraw(worker, first), withdraw(worker, second)]);
        assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
        const winner = results[0].status === 200 ? first : second;
        const repeated = await withdraw(worker, winner);
        assert.equal(repeated.status, 200);
        assert.equal(repeated.data.requestId, winner.requestId);
        assert.equal((await withdraw(worker, { ...winner, amount: 100 })).status, 409);
        h = await getHistory(worker, 'freelancer');
        fake = h.data.wallet.balances.find((b) => b.provider === 'fake');
        assert.equal(fake.lifetime, 88000);
        assert.equal(fake.withdrawn, 60000);
        assert.equal(fake.available, 28000);
        assert.equal(h.data.items.filter((r) => r.type === 'Test withdrawal').length, 1);
        assert.equal((await withdraw(worker, { provider: 'coinbase', amount: 1, requestId: '2c310abc-0000-4000-8000-000000000003' })).status, 409);
        assert.equal((await P.ManagedWallet.findById(worker._id).lean()).withdrawals.length, 1);
        assert.ok(await ledgerBalanced());
    } finally { process.env.PAYMENTS_MODEL = 'd_split_hold'; }
});

test('Razorpay and Coinbase earnings and withdrawals stay separate; refunded advances are deducted', async () => {
    process.env.PAYMENTS_MODEL = 'p_collect';
    try {
        const worker = await makeUser('freelancer', 9);
        const { postJournal } = require('../lib/payments/records');
        const fixture = async (provider, credits, refunded = 0) => {
            const job = await Job.create({ title: provider + ' history fixture', description: 'Test project', postedBy: client._id });
            const proposal = await Proposal.create({ job: job._id, freelancer: worker._id, client: client._id, amount: credits, coverLetter: 'Test ledger fixture' });
            const contract = await Contract.create({ job: job._id, proposal: proposal._id, client: client._id, freelancer: worker._id, title: job.title, flow: 'managed', plan: 'upfront', paymentMode: 'p_collect', status: 'completed', amount: credits });
            const legs = [{ account: 'workhive_test_collections:' + provider, debit: credits }, { account: 'released_to_freelancer:' + worker._id, credit: credits }];
            await postJournal({ journalId: 'test-release:' + contract._id, source: { type: 'advance_release', id: String(contract._id) }, mode: 'test', provider, contract: contract._id, providerRef: 'test-' + provider, legs });
            if (refunded) await postJournal({ journalId: 'test-refund:' + contract._id, source: { type: 'advance_back', id: String(contract._id) }, mode: 'test', provider, contract: contract._id, legs: [{ account: 'released_to_freelancer:' + worker._id, debit: refunded }, { account: 'workhive_test_collections:' + provider, credit: refunded }] });
        };
        await fixture('razorpay', 70000, 20000);
        await fixture('coinbase', 88000);
        let h = await call(worker, 'GET', '/payments/history?side=freelancer');
        assert.equal(h.status, 200);
        const get = (provider) => h.data.wallet.balances.find((b) => b.provider === provider);
        assert.equal(get('razorpay').available, 50000);
        assert.equal(get('coinbase').available, 88000);
        assert.equal(get('razorpay').lifetime, 50000);
        const r = await call(worker, 'POST', '/payments/wallet/withdraw', { provider: 'coinbase', amount: 44000, requestId: '2c310abc-0000-4000-8000-000000000004' });
        assert.equal(r.status, 200, JSON.stringify(r.data));
        h = await call(worker, 'GET', '/payments/history?side=freelancer');
        assert.equal(get('razorpay').available, 50000);
        assert.equal(get('coinbase').available, 44000);
        assert.equal(get('coinbase').lifetime, 88000);
        assert.ok(h.data.items.some((x) => x.type === 'Advance refunded' && x.amount === 20000));
        assert.ok(await ledgerBalanced());
    } finally { process.env.PAYMENTS_MODEL = 'd_split_hold'; }
});
