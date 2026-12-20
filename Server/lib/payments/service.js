// What people can do with a milestone-payment contract, and the provider calls behind it.
// The routes (router/payments.js) check who is asking; this file checks what is allowed.
//
// Pattern for anything that moves money: (1) record the intent with a conditional update,
// (2) call the provider with a fixed idempotency key (records.callProvider), (3) FETCH the result
// from the provider and hand it to apply.js. Nothing here sets a money status from a provider's
// "accepted" answer alone.
const crypto = require('crypto');
const Contract = require('../../model/contractSchema');
const Proposal = require('../../model/proposalSchema');
const Job = require('../../model/FJSchema');
const { VendorAccount, Milestone, Payment, Refund } = require('../../model/payments');
const config = require('./config');
const registry = require('./registry');
const money = require('../money');
const { callProvider, audit, postJournal } = require('./records');
const { withTx } = require('../db/tx');
const { applyPaymentFact, applyRefundFact, applyVendorFact, maybeComplete, PAYABLE } = require('./apply');

class Refusal extends Error {
    constructor(status, message, code) { super(message); this.status = status; this.code = code; this.refusal = true; }
}
const no = (status, message, code) => { throw new Refusal(status, message, code); };

const adapter = () => registry.current() || no(404, 'Payments are switched off.', 'payments_off');
const userActor = (userId, role) => ({ type: 'user', id: String(userId), role });
const ORDER_TTL_MS = 30 * 60 * 1000;
const VENDOR_STALE_MS = 24 * 3600 * 1000;

// ------------------------------------------------------------------ the freelancer's provider account
const vendorFor = (userId) => VendorAccount.findOne({ user: userId, provider: config.provider(), mode: config.moneyMode() });

// `details` are the payout details a provider without its own onboarding pages needs (Razorpay
// Route: name, email, phone, bank account). They go straight to the provider and are not stored here.
const setUpVendor = async (userId, details) => {
    const a = adapter();
    const existing = await vendorFor(userId);
    if (existing) return existing;
    const kind = a.id === 'razorpay' ? 'linked_account' : config.model() === 'f1_direct' ? 'partner_submerchant' : 'child_merchant';
    if (a.vendorDetails) {
        const { problems } = a.vendorDetails(details);
        if (Object.keys(problems).length) throw Object.assign(new Refusal(422, 'Check your payout details.', 'bad_details'), { problems });
    }
    const v = await callProvider('createVendor', `vendor:${userId}:${a.id}:${config.moneyMode()}`, () => a.createVendor({ userId, kind, details, idempotencyKey: `vendor:${userId}:${a.id}` }));
    try {
        const doc = await VendorAccount.create({ user: userId, provider: a.id, mode: config.moneyMode(), kind, providerAccountId: v.providerAccountId, status: 'submitted', onboardingUrl: v.onboardingUrl || null, history: [{ at: new Date(), from: 'not_started', to: 'submitted', source: 'created' }] });
        await audit({ actor: userActor(userId, 'freelancer'), action: 'vendor.created', target: { type: 'vendor', id: String(doc._id) } });
        await syncVendor(doc);
        return vendorFor(userId);
    } catch (err) {
        if (err && err.code === 11000) return vendorFor(userId);
        throw err;
    }
};

const syncVendor = async (vendor) => {
    const fact = await adapter().getVendor(vendor.providerAccountId);
    return applyVendorFact(vendor, fact);
};

// active at the provider, checked again if our copy is older than a day
const requireActiveVendor = async (userId) => {
    let v = await vendorFor(userId);
    if (v && (!v.lastSyncedAt || Date.now() - new Date(v.lastSyncedAt).getTime() > VENDOR_STALE_MS)) { await syncVendor(v); v = await vendorFor(userId); }
    if (!v || v.status !== 'active') no(409, "The freelancer hasn't finished setting up payments with the provider yet, so this can't be paid.", 'vendor_not_active');
    return v;
};

// ------------------------------------------------------------------ offer and acceptance
const termsHash = (t, milestones, fee) => crypto.createHash('sha256').update(JSON.stringify({ t, milestones, fee })).digest('hex');

// The client turns a proposal into an offer with milestones. Nothing is paid yet.
const createOffer = async ({ client, proposalId, milestones, terms, meta }) => {
    const a = adapter();
    const p = await Proposal.findById(proposalId).lean();
    if (!p || String(p.client) !== String(client)) no(404, "That proposal doesn't exist.");
    const upfront = config.model() === 'p_collect';
    // pay up front: one payment for the whole price, the advance as the freelancer set it in the proposal
    if (upfront) milestones = [{ title: (await Job.findById(p.job).select('title').lean() || {}).title || 'The work', amount: p.amount / 100, description: (terms && terms.scope) || '' }];
    if (!Array.isArray(milestones) || milestones.length < 1 || milestones.length > 10) no(422, 'Add between 1 and 10 milestones.', 'milestones');
    const max = config.maxMilestonePaise();
    const ms = milestones.map((m, i) => {
        const title = String((m && m.title) || '').trim().slice(0, 120);
        const amount = money.toPaise(m && m.amount);
        if (!title) no(422, `Give milestone ${i + 1} a title.`, 'milestones');
        if (!amount) no(422, `Enter a price for milestone ${i + 1}.`, 'milestones');
        if (amount > max) no(422, upfront ? `A project paid through WorkHive can be at most ${money.rupees(max)}.` : `A milestone can be at most ${money.rupees(max)}.`, 'milestones');
        return { title, description: String((m && m.description) || '').trim().slice(0, 2000), amount };
    });
    const price = ms.reduce((n, m) => n + m.amount, 0);
    if (price !== p.amount) no(422, `The milestones add up to ${money.rupees(price)}, but the proposal is for ${money.rupees(p.amount)}.`, 'milestones');
    const bps = upfront ? 0 : config.commissionBps();
    const split = ms.map((m) => money.splitMilestone(m.amount, bps));
    const advancePct = upfront ? Math.min(50, Math.max(10, Number(p.advancePct) || 30)) : undefined;
    // the advance in whole rupees, so neither part has paise in it
    if (upfront) ms[0].advanceAmount = Math.round((ms[0].amount * advancePct) / 10000) * 100;
    const revisionsAllowed = terms && terms.revisionsAllowed != null ? Number(terms.revisionsAllowed) : 1;
    if (!Number.isInteger(revisionsAllowed) || revisionsAllowed < 0 || revisionsAllowed > 10) no(422, 'Choose between 0 and 10 included revision rounds.', 'revisions');
    const t = {
        version: 'test-1', scope: String((terms && terms.scope) || '').slice(0, 4000), deliverables: String((terms && terms.deliverables) || '').slice(0, 4000),
        revisionsAllowed,
        startRule: 'fund_then_work',
    };
    const fee = { commissionBps: bps, commissionPayer: 'freelancer' };
    t.hash = termsHash(t, ms, fee);

    const claimed = await Proposal.findOneAndUpdate({ _id: p._id, status: 'pending' }, { $set: { status: 'accepted' } }, { new: true });
    if (!claimed) no(409, 'This proposal is no longer open.');
    const job = await Job.findOneAndUpdate({ _id: p.job, status: { $nin: ['hired', 'closed'] } }, { $set: { status: 'hired' } }, { new: true });
    if (!job) { await Proposal.updateOne({ _id: p._id, status: 'accepted' }, { $set: { status: 'pending' } }); no(409, 'This job has already been filled or closed.'); }
    let c;
    try {
        c = await Contract.create({
            job: job._id, proposal: p._id, client: p.client, freelancer: p.freelancer, title: job.title,
            amount: price, fee: 0, status: 'offered', flow: 'managed', paymentMode: config.model(), provider: a.id, providerMode: config.moneyMode(),
            plan: upfront ? 'upfront' : 'milestones', advancePct,
            terms: t, feeSchedule: fee,
            totals: { price, commission: split.reduce((n, s) => n + s.commission, 0), freelancerGross: split.reduce((n, s) => n + s.freelancerShare, 0) },
            acceptance: { client: { at: new Date(), ip: meta.ip, ua: meta.ua, termsHash: t.hash } },
            events: [{ by: 'client', type: 'offered', note: 'Offer with milestones sent' }],
        });
        await Milestone.insertMany(ms.map((m, i) => ({ contract: c._id, seq: i + 1, ...m, commission: split[i].commission, freelancerShare: split[i].freelancerShare })));
    } catch (err) {
        if (c) await Contract.deleteOne({ _id: c._id, status: 'offered' });
        await Job.updateOne({ _id: job._id, status: 'hired' }, { $set: { status: 'open' } });
        await Proposal.updateOne({ _id: p._id, status: 'accepted' }, { $set: { status: 'pending' } });
        throw err;
    }
    await audit({ actor: userActor(client, 'client'), action: 'contract.offered', target: { type: 'contract', id: String(c._id) }, after: { price, termsHash: t.hash } });
    return c;
};

const acceptOffer = async ({ c, userId, termsHashSeen, meta }) => {
    if (c.status !== 'offered') no(409, 'This offer is no longer open.');
    if (termsHashSeen !== c.terms.hash) no(409, 'The offer changed since you opened it. Refresh and read it again.', 'terms_changed');
    if (config.needsVendor(c.paymentMode)) await requireActiveVendor(userId);
    const r = await Contract.updateOne({ _id: c._id, status: 'offered' }, { $set: { status: 'active', 'acceptance.freelancer': { at: new Date(), ip: meta.ip, ua: meta.ua, termsHash: c.terms.hash } }, $push: { events: { by: 'freelancer', type: 'accepted', note: 'Offer accepted' } } });
    if (!r.modifiedCount) no(409, 'This offer is no longer open.');
    await audit({ actor: userActor(userId, 'freelancer'), action: 'contract.accepted', target: { type: 'contract', id: String(c._id) } });
};

// either side backs out before anything was paid
const endOffer = async ({ c, role, userId }) => {
    const r = await Contract.updateOne({ _id: c._id, status: 'offered' }, { $set: { status: 'cancelled' }, $push: { events: { by: role, type: 'cancelled', note: role === 'client' ? 'Offer withdrawn' : 'Offer declined' } } });
    if (!r.modifiedCount) no(409, 'This offer is no longer open.');
    await Milestone.updateMany({ contract: c._id }, { $set: { workStatus: 'cancelled' } });
    await Job.updateOne({ _id: c.job, status: 'hired' }, { $set: { status: 'open' } });
    await Proposal.updateOne({ _id: c.proposal, status: 'accepted' }, { $set: { status: 'declined' } });
    await audit({ actor: userActor(userId, role), action: 'contract.offer_ended', target: { type: 'contract', id: String(c._id) } });
};

// ------------------------------------------------------------------ paying a milestone
const publicCheckout = (pay, checkout) => ({ paymentId: String(pay._id), providerOrderId: pay.providerOrderId, provider: pay.provider, amount: pay.amount, checkout });

const findOpen = (mid) => Payment.findOne({ milestone: mid, status: { $in: ['created', 'pending', 'authorized'] }, providerOrderId: { $type: 'string' }, expiresAt: { $gt: new Date() } }).sort({ attempt: -1 });
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const CLAIM_MS = 30 * 1000;

const startPayment = async ({ c, m: m0, userId, via, coin }) => {
    let m = m0;
    const isCrypto = via === 'crypto';
    if (isCrypto && !(config.cryptoOn() && c.plan === 'upfront')) no(409, 'Crypto payment is only for projects paid up front.', 'no_crypto');
    if (isCrypto && !require('./coinbase').COINS[coin]) no(422, 'Pick a coin to pay with.', 'coin');
    const a = isCrypto ? registry.byId('coinbase') : adapter();
    if (c.status !== 'active') no(409, 'Both of you have to accept the offer before anything can be paid.');
    if (m.workStatus === 'cancelled') no(409, 'This milestone was cancelled.');

    // an open, unexpired order for this milestone is reused, so two clicks open one checkout
    const open = await findOpen(m._id);
    const same = (p) => p.provider === a.id && (!isCrypto || (p.checkout && p.checkout.coin === coin));
    if (open && same(open)) return publicCheckout(open, open.checkout);
    if (open) {
        // the client switched how to pay: ask about the old checkout first, and drop it only if nothing came in
        await resyncPayment(open.toObject ? open.toObject() : open, 'switch_method');
        const now = await Payment.findById(open._id).lean();
        if (['created', 'pending'].includes(now.status)) {
            await Payment.updateOne({ _id: open._id, status: { $in: ['created', 'pending'] } }, { $set: { status: 'expired', failureReason: 'The client chose another way to pay' } });
            if (!(await findOpen(m._id))) await Milestone.updateOne({ _id: m._id, moneyStatus: 'payment_pending' }, { $set: { moneyStatus: 'unpaid' }, $inc: { version: 1 } });
        }
        m = await Milestone.findById(m._id).lean();
    }
    if (m.moneyStatus === 'payment_pending') {
        // its order may have expired: ask the provider, which also expires it if nothing was paid
        for (const p of await Payment.find({ milestone: m._id, status: { $in: ['created', 'pending', 'authorized'] } }).lean()) await resyncPayment(p, 'pay_click');
        m = await Milestone.findById(m._id).lean();
    }
    if (!PAYABLE.includes(m.moneyStatus)) no(409, m.moneyStatus === 'payment_pending' ? 'A payment for this milestone is already being confirmed. Don\'t pay again.' : 'This milestone is already paid.', 'not_payable');
    const vendor = config.needsVendor(c.paymentMode) ? await requireActiveVendor(c.freelancer) : null;

    // only one request at a time may open a checkout; the others get the one it opens
    const now = new Date();
    const claimed = await Milestone.findOneAndUpdate(
        { _id: m._id, moneyStatus: { $in: PAYABLE }, $or: [{ checkoutClaimAt: null }, { checkoutClaimAt: { $lt: new Date(now - CLAIM_MS) } }] },
        { $set: { checkoutClaimAt: now } }, { new: true },
    );
    if (!claimed) {
        for (let i = 0; i < 30; i++) { await sleep(100); const o = await findOpen(m._id); if (o) return publicCheckout(o, o.checkout); }
        no(409, 'A payment is already being started for this milestone. Refresh in a moment.', 'busy');
    }
    try {
        return await openCheckout({ a, c, m, userId, vendor, extra: isCrypto ? { coin } : {} });
    } finally {
        await Milestone.updateOne({ _id: m._id, checkoutClaimAt: now }, { $set: { checkoutClaimAt: null } });
    }
};

const openCheckout = async ({ a, c, m, userId, vendor, extra = {} }) => {

    const attempt = (await Payment.countDocuments({ milestone: m._id })) + 1;
    const key = `pay:${m._id}:${attempt}`;
    const splits = c.paymentMode === 'd_split_hold' ? [{ vendorAccount: vendor._id, amount: m.freelancerShare, state: 'pending' }] : [];
    let pay;
    try {
        pay = await Payment.create({
            contract: c._id, milestone: m._id, payer: userId, payeeVendorAccount: vendor ? vendor._id : undefined, provider: a.id, mode: config.moneyMode(), paymentMode: c.paymentMode,
            onBehalfOf: c.paymentMode === 'f1_direct' ? vendor.providerAccountId : undefined,
            attempt, idempotencyKey: key, amount: m.amount, splits, expiresAt: new Date(Date.now() + ORDER_TTL_MS),
        });
    } catch (err) {
        if (err && err.code === 11000) no(409, 'A payment is already being started for this milestone. Refresh in a moment.', 'busy');
        throw err;
    }
    // the amount and the payee come from the database, never from the request
    const order = await callProvider('createOrder', key, () => a.createOrder({
        amount: m.amount,
        onBehalfOf: pay.onBehalfOf,
        splits: c.paymentMode === 'd_split_hold' ? [{ providerAccountId: vendor.providerAccountId, amount: m.freelancerShare, hold: true }] : undefined,
        receipt: `m${m._id}a${attempt}`, expiresAt: pay.expiresAt, idempotencyKey: key, ...extra,
    }));
    await Payment.updateOne({ _id: pay._id }, { $set: { providerOrderId: order.providerOrderId, checkout: order.checkout, status: 'pending' } });
    await Milestone.updateOne({ _id: m._id, moneyStatus: { $in: PAYABLE } }, { $set: { moneyStatus: 'payment_pending' }, $inc: { version: 1 } });
    await audit({ actor: userActor(userId, 'client'), action: 'payment.started', target: { type: 'payment', id: String(pay._id) }, after: { amount: m.amount, providerOrderId: order.providerOrderId } });
    pay.providerOrderId = order.providerOrderId;
    return publicCheckout(pay, order.checkout);
};

// The browser came back from the checkout. Its word is not enough: the signature must match OUR
// stored order, and then the payment is fetched from the provider and only that is applied.
const confirmReturn = async ({ m, providerOrderId, params }) => {
    const a = adapter();
    const pay = await Payment.findOne({ milestone: m._id, providerOrderId: String(providerOrderId || '') }).lean();
    if (!pay) no(404, "That payment doesn't belong to this milestone.");
    const v = await a.verifyCheckoutReturn({ providerOrderId: pay.providerOrderId, params });
    if (!v.ok) no(400, "The payment confirmation didn't check out. If you were charged, it will show here once the provider confirms it.", 'bad_signature');
    return resyncPayment(pay, 'checkout_return');
};

// Ask the provider what happened to an order and apply it. Used by the checkout return, webhooks,
// the "check again" button and the reconciliation job.
const resyncPayment = async (pay, by = 'resync', hintPaymentId = null) => {
    const a = registry.byId(pay.provider) || adapter();
    // every payment made against the order, so a second successful one is caught too
    const facts = pay.providerOrderId ? await a.listOrderPayments(pay.providerOrderId) : [];
    if (hintPaymentId && !facts.some((f) => f.id === hintPaymentId)) facts.push(await a.fetchPayment(hintPaymentId));
    // a captured one wins over failed attempts on the same order
    const ordered = facts.sort((x, y) => (y.status === 'captured') - (x.status === 'captured'));
    const out = [];
    for (const f of ordered) {
        const r = await applyPaymentFact(f, { by });
        if (r.stray) r.strayRefund = await refundStray(pay, r.stray);
        out.push(r);
    }
    if (!facts.length && pay.expiresAt && new Date(pay.expiresAt) < new Date()) {
        const r = await Payment.updateOne({ _id: pay._id, status: { $in: ['created', 'pending'] } }, { $set: { status: 'expired' } });
        if (r.modifiedCount) {
            await Milestone.updateOne({ _id: pay.milestone, moneyStatus: 'payment_pending' }, { $set: { moneyStatus: 'unpaid' }, $inc: { version: 1 } });
            out.push({ applied: ['payment.expired'] });
        }
    }
    return out;
};

// A second successful payment for an already-paid milestone goes straight back to the client.
const refundStray = async (pay, stray) => {
    const a = registry.byId(pay.provider) || adapter();
    const r = await callProvider('refundStray', `stray:${stray.providerPaymentId}`, () => a.refund({ providerPaymentId: stray.providerPaymentId, amount: stray.amount, idempotencyKey: `stray:${stray.providerPaymentId}` }));
    await audit({ actor: { type: 'system' }, action: 'payment.stray_refunded', target: { type: 'payment', id: String(pay._id) }, after: { providerPaymentId: stray.providerPaymentId, providerRefundId: r.providerRefundId } });
    return r.providerRefundId;
};

// Crypto: the client "sends" the USDC for its open invoice, which asks Coinbase's sandbox to simulate
// the deposit. What happened is then fetched from Coinbase and applied like any provider's payment.
const sendCrypto = async ({ m, providerOrderId }) => {
    const pay = await Payment.findOne({ milestone: m._id, provider: 'coinbase', providerOrderId: String(providerOrderId || '') }).lean();
    if (!pay) no(404, "That invoice doesn't belong to this project.");
    if (!['created', 'pending', 'authorized', 'captured'].includes(pay.status)) no(409, 'This invoice is closed. Start the payment again.', 'closed');
    await callProvider('cryptoSend', `cryptosend:${pay._id}`, () => registry.byId('coinbase').sim.send(pay.providerOrderId, String(pay._id)));
    return resyncPayment(pay, 'crypto_send');
};

// ------------------------------------------------------------------ the work
const work = async (m, from, set, actor, action, extra = {}) => {
    const r = await Milestone.updateOne({ _id: m._id, workStatus: { $in: from }, ...extra.filter }, { $set: set, $inc: { version: 1 }, ...(extra.push ? { $push: extra.push } : {}) });
    if (!r.modifiedCount) no(409, extra.why || "That can't be done at this stage. Refresh the page.", 'work_state');
    await audit({ actor, action, target: { type: 'milestone', id: String(m._id) }, before: { workStatus: m.workStatus }, after: set });
};

const PAID = ['paid_to_freelancer', 'held_by_provider', 'collected', 'held_by_workhive'];

const startWork = ({ c, m, userId }) => work(m, ['not_started'], { workStatus: 'in_progress' }, userActor(userId, 'freelancer'), 'milestone.started',
    c.terms.startRule === 'fund_then_work' ? { filter: { moneyStatus: { $in: PAID } }, why: "Don't start yet: the client hasn't paid this milestone." } : {});

// The client gets review material immediately. Final URLs stay unavailable until release.
const reviewLinkIdentity = (link) => { const url = new URL(link.url); url.hash = ''; return url.href; };
const remainingRevisions = (c, m) => {
    const agreed = c.terms && Number.isInteger(c.terms.revisionsAllowed) ? c.terms.revisionsAllowed : 1;
    return Math.max(0, agreed - (m.changeRequests || []).length);
};
const requireCurrentDelivery = (m, submissionNumber) => {
    const current = (m.submissions || []).length;
    if (!current || submissionNumber !== current) no(409, 'The delivery has changed or is not selected. Refresh and review the latest submission.', 'delivery_changed');
};
const submitWork = ({ c, m, userId, note, links, finalLinks }) => {
    const text = String(note || '').trim().slice(0, 4000);
    const upfront = c && c.plan === 'upfront';
    if (upfront) {
        if (!(links && links.length)) no(422, 'Add a reviewable preview link, such as a demo, screenshot, or watermarked sample.', 'preview_required');
        if (!(finalLinks && finalLinks.length)) no(422, 'Add at least one link to the final files.', 'final_links');
        const previewUrls = new Set(links.map(reviewLinkIdentity));
        if (finalLinks.some((link) => previewUrls.has(reviewLinkIdentity(link)))) no(422, 'Use separate preview and final file links.', 'same_delivery_link');
        if (text.length < 10) no(422, 'Describe what you delivered and what the client should review.', 'review_note');
    }
    if (!text && !(links && links.length) && !(finalLinks && finalLinks.length)) no(422, 'Add a link to the work, or a note saying where to find it.', 'empty');
    return work(m, ['in_progress', 'changes_requested'], { workStatus: 'submitted' }, userActor(userId, 'freelancer'), 'milestone.submitted',
        { push: { submissions: { at: new Date(), note: text, ...(links && links.length ? { links } : {}), ...(upfront && finalLinks && finalLinks.length ? { finalLinks } : {}) } }, filter: upfront ? { moneyStatus: 'held_by_workhive', version: m.version } : { moneyStatus: { $ne: 'disputed' } }, why: 'The project must still be funded and available for delivery. Refresh the page.' });
};

const askChanges = ({ c, m, userId, note, submissionNumber }) => {
    const upfront = c.plan === 'upfront';
    const reason = String(note || '').trim().slice(0, 4000);
    if (upfront) {
        requireCurrentDelivery(m, submissionNumber);
        if (reason.length < 10) no(422, 'Describe the specific changes needed in the agreed work.', 'review_note');
        if (remainingRevisions(c, m) === 0) no(409, 'The agreed revision rounds are used. If the work still does not meet the agreement, open a dispute.', 'revision_limit');
    }
    return work(m, ['submitted'], { workStatus: 'changes_requested' }, userActor(userId, 'client'), 'milestone.changes_requested',
        { push: { changeRequests: { at: new Date(), note: reason } }, filter: upfront ? { moneyStatus: 'held_by_workhive', version: m.version } : { moneyStatus: { $ne: 'disputed' } }, why: 'The delivery is no longer available for review. Refresh the page.' });
};

// The client approves the work. In the hold model that asks the provider to release the share;
// the milestone only reads "released" once the provider confirms it.
const approve = async ({ c, m, userId, reviewed, submissionNumber }) => {
    if (c.plan === 'upfront') {
        requireCurrentDelivery(m, submissionNumber);
        if (reviewed !== true) no(422, 'Confirm that you reviewed the delivery and are satisfied with the agreed work.', 'review_required');
        return releaseUpfront({ c, m, actor: userActor(userId, 'client'), by: 'client' });
    }
    await work(m, ['submitted'], { workStatus: 'approved', approvedAt: new Date() }, userActor(userId, 'client'), 'milestone.approved', { filter: { moneyStatus: { $in: [...PAID, 'released', 'settled'] } }, why: 'Only submitted work on a paid milestone can be approved.' });
    if (c.paymentMode === 'd_split_hold') await requestRelease({ m: await Milestone.findById(m._id).lean(), actor: userActor(userId, 'client') });
    await maybeComplete(c._id);
};

const requestRelease = async ({ m, actor }) => {
    const a = adapter();
    if (m.workStatus !== 'approved') no(409, 'Only approved work can be released.');
    let pay = await Payment.findById(m.activePayment).lean();
    // the held transfer may not have been fetched yet (Razorpay makes it just after the capture)
    if (pay && pay.splits[0] && !pay.splits[0].providerSplitId) { await resyncPayment(pay, 'release'); pay = await Payment.findById(m.activePayment).lean(); }
    if (!pay || !pay.splits[0] || !pay.splits[0].providerSplitId) no(409, 'There is no held payment to release yet. Wait a minute and try again.');
    // nothing may be released while a refund or dispute is open
    const r = await Milestone.updateOne({ _id: m._id, moneyStatus: 'held_by_provider' }, { $set: { moneyStatus: 'release_requested' }, $inc: { version: 1 } });
    if (r.modifiedCount) {
        await Payment.updateOne({ _id: pay._id, 'splits.0.state': 'held' }, { $set: { 'splits.0.state': 'release_requested', 'splits.0.releaseRequestedAt': new Date() } });
        await audit({ actor, action: 'split.release_requested', target: { type: 'payment', id: String(pay._id) } });
    } else if (m.moneyStatus !== 'release_requested') return;
    await callProvider('releaseSplit', `release:${pay._id}`, () => a.releaseSplit({ providerSplitId: pay.splits[0].providerSplitId, idempotencyKey: `release:${pay._id}` }));
    await resyncPayment(await Payment.findById(pay._id).lean(), 'release');
};

// ------------------------------------------------------------------ pay up front: releases
const AUTO_RELEASE_DAYS = 7;
const DAY_MS = 24 * 3600 * 1000;
// when the rest is released without the client: AUTO_RELEASE_DAYS after the latest delivery
const autoReleaseAt = (m) => {
    if (m.workStatus !== 'submitted' || m.moneyStatus !== 'held_by_workhive') return null;
    const last = m.submissions && m.submissions[m.submissions.length - 1];
    return last ? new Date(new Date(last.at).getTime() + AUTO_RELEASE_DAYS * DAY_MS) : null;
};

// The client approves (or the time runs out): the work is approved, the rest of the payment is
// released to the freelancer, and the final files open for the client. All in one database step.
const releaseUpfront = async ({ c, m, actor, by }) => {
    const now = new Date();
    const rest = heldOf(m);
    if (rest < 0) no(409, 'The held amount needs to be checked before release.', 'payment_state');
    await withTx(async (session) => {
        const opt = { session: session || undefined };
        const pay = await Payment.findOne({ _id: m.activePayment, milestone: m._id, capturedOnce: true, status: 'captured', amount: m.amount }).session(session || null).lean();
        if (!pay) no(409, 'The upfront payment must be confirmed before release.', 'payment_state');
        const r = await Milestone.updateOne(
            { _id: m._id, version: m.version, workStatus: 'submitted', moneyStatus: 'held_by_workhive' },
            { $set: { workStatus: 'approved', approvedAt: now, moneyStatus: 'released_by_workhive', finalReleasedAt: now, releasedBy: by }, $inc: { version: 1 } },
            opt,
        );
        if (!r.modifiedCount) no(409, 'Only the latest delivered work on a paid project can be approved. Refresh the page.', 'work_state');
        if (rest > 0) {
            await postJournal({
                journalId: `release_final:${m._id}`, source: { type: 'final_release', id: String(m._id) }, mode: pay.mode, provider: pay.provider, providerRef: pay.providerPaymentId,
                contract: c._id, milestone: m._id, memo: by === 'auto' ? `Released automatically ${AUTO_RELEASE_DAYS} days after delivery` : "Released on the client's approval",
                legs: [{ account: `workhive_test_collections:${pay.provider}`, debit: rest }, { account: `released_to_freelancer:${c.freelancer}`, credit: rest }],
            }, session);
        }
        await audit({ actor, action: 'milestone.released', target: { type: 'milestone', id: String(m._id) }, after: { by, amount: rest, submissionNumber: (m.submissions || []).length, reviewed: by === 'client' } }, session);
        await Contract.updateOne({ _id: c._id }, { $push: { events: { by: by === 'auto' ? 'system' : 'client', type: 'released', note: by === 'auto' ? `Payment released automatically, ${AUTO_RELEASE_DAYS} days after the work was sent` : 'Work reviewed, approved and payment released' } } }, opt);
    });
    await maybeComplete(c._id);
};

// run whenever a project is looked at: releases anything whose time ran out
const autoReleaseDue = async (c, now = new Date()) => {
    if (c.plan !== 'upfront' || c.status !== 'active') return false;
    let done = false;
    for (const m of await Milestone.find({ contract: c._id, workStatus: 'submitted', moneyStatus: 'held_by_workhive' }).lean()) {
        const at = autoReleaseAt(m);
        if (at && at <= now) {
            try { await releaseUpfront({ c, m, actor: { type: 'system', id: 'auto_release' }, by: 'auto' }); done = true; } catch (err) { if (!err.refusal || err.code !== 'work_state') throw err; }
        }
    }
    return done;
};

// ------------------------------------------------------------------ pay up front: disputes
// After delivery either side can open a dispute. The held part (price - advance) is frozen: no
// release, no refund, no changes. The two sides can agree a split; otherwise WorkHive's admin decides.
const DISPUTE_DAYS = 7;
const heldOf = (m) => m.amount - (m.advanceAmount || 0) - (m.refundedAmount || 0);

const openDispute = async ({ c, m, role, userId, reason }) => {
    if (c.plan !== 'upfront') no(409, 'Disputes are for projects paid up front through WorkHive.');
    const why = String(reason || '').trim();
    if (why.length < 10) no(422, 'Say what is wrong, in a sentence or two.', 'reason');
    const can = ['submitted', 'changes_requested'];
    const now = new Date();
    const r = await Milestone.updateOne(
        { _id: m._id, version: m.version, moneyStatus: 'held_by_workhive', workStatus: { $in: can } },
        { $set: { moneyStatus: 'disputed', moneyBefore: 'held_by_workhive', dispute: { status: 'open', openedBy: role, reason: why.slice(0, 2000), openedAt: now, decideAfter: new Date(now.getTime() + DISPUTE_DAYS * DAY_MS), offers: [] } }, $inc: { version: 1 } },
    );
    if (!r.modifiedCount) no(409, role === 'client' ? 'A dispute can be opened once the work is delivered and before the payment is released.' : 'A dispute can be opened after you deliver the work and before the payment is released.', 'dispute_state');
    await audit({ actor: userActor(userId, role), action: 'dispute.opened', target: { type: 'milestone', id: String(m._id) }, after: { reason: why.slice(0, 200) } });
    await Contract.updateOne({ _id: c._id }, { $push: { events: { by: role, type: 'dispute', note: 'Dispute opened' } } });
};

// one side offers how to split the held part; a new offer replaces that side's earlier one
const offerSplit = async ({ c, m, role, userId, toFreelancer, note }) => {
    if (!m.dispute || m.dispute.status !== 'open' || m.moneyStatus !== 'disputed') no(409, 'There is no open dispute on this project.', 'dispute_state');
    const held = heldOf(m);
    if (!Number.isInteger(toFreelancer) || toFreelancer < 0 || toFreelancer > held) no(422, `Enter an amount from ₹0 to ${money.rupees(held)}.`, 'amount');
    const offers = (m.dispute.offers || []).map((o) => (o.status === 'pending' ? { ...o, status: 'replaced' } : o));
    offers.push({ by: role, toFreelancer, note: String(note || '').trim().slice(0, 500), at: new Date(), status: 'pending' });
    const r = await Milestone.updateOne({ _id: m._id, version: m.version, 'dispute.status': 'open' }, { $set: { 'dispute.offers': offers }, $inc: { version: 1 } });
    if (!r.modifiedCount) no(409, 'This dispute just changed. Refresh the page.', 'busy');
    await audit({ actor: userActor(userId, role), action: 'dispute.offer', target: { type: 'milestone', id: String(m._id) }, after: { toFreelancer } });
};

// the other side accepts or turns down the pending offer
const answerOffer = async ({ c, m, role, userId, accept }) => {
    if (!m.dispute || m.dispute.status !== 'open' || m.moneyStatus !== 'disputed') no(409, 'There is no open dispute on this project.', 'dispute_state');
    const offers = m.dispute.offers || [];
    const i = offers.map((o) => o.status).lastIndexOf('pending');
    if (i < 0 || offers[i].by === role) no(409, 'There is no offer from the other side to answer.', 'no_offer');
    if (!accept) {
        const next = offers.map((o, j) => (j === i ? { ...o, status: 'declined' } : o));
        const r = await Milestone.updateOne({ _id: m._id, version: m.version }, { $set: { 'dispute.offers': next }, $inc: { version: 1 } });
        if (!r.modifiedCount) no(409, 'This dispute just changed. Refresh the page.', 'busy');
        await audit({ actor: userActor(userId, role), action: 'dispute.offer_declined', target: { type: 'milestone', id: String(m._id) } });
        return;
    }
    const fresh = await Milestone.findOneAndUpdate({ _id: m._id, version: m.version }, { $set: { [`dispute.offers.${i}.status`]: 'accepted' }, $inc: { version: 1 } }, { new: true }).lean();
    if (!fresh) no(409, 'This dispute just changed. Refresh the page.', 'busy');
    await settleDispute({ c, m: fresh, toFreelancer: offers[i].toFreelancer, by: 'agreement', userId, role });
};

// Carry out a split of the held part: the client's part is refunded through the provider, the
// freelancer's part is released (and the final files open) once that refund has gone through.
const settleDispute = async ({ c, m, toFreelancer, by, userId, role, adminNote }) => {
    if (!m.dispute || m.dispute.status !== 'open' || m.moneyStatus !== 'disputed') no(409, 'There is no open dispute on this project.', 'dispute_state');
    const held = heldOf(m);
    if (!Number.isInteger(toFreelancer) || toFreelancer < 0 || toFreelancer > held) no(422, `Enter an amount from ₹0 to ${money.rupees(held)}.`, 'amount');
    const toClient = held - toFreelancer;
    const now = new Date();
    const outcome = { toFreelancer, toClient, at: now, by, ...(adminNote ? { adminNote: String(adminNote).slice(0, 1000) } : {}) };
    const status = by === 'admin' ? 'decided' : 'settled';
    const actor = userActor(userId, role);
    if (toClient > 0) {
        await submitRefund({
            c, m, amount: toClient, userId, role, reason: by === 'admin' ? 'Dispute decided by WorkHive' : 'Dispute settled by agreement',
            set: { 'dispute.status': status, 'dispute.outcome': outcome }, undo: { 'dispute.status': 'open', 'dispute.outcome': null },
        });
    } else {
        const r = await Milestone.updateOne(
            { _id: m._id, version: m.version, moneyStatus: 'disputed' },
            { $set: { 'dispute.status': status, 'dispute.outcome': outcome, moneyStatus: 'released_by_workhive', workStatus: 'approved', approvedAt: now, finalReleasedAt: now, releasedBy: 'dispute', filesOpen: true }, $inc: { version: 1 } },
        );
        if (!r.modifiedCount) no(409, 'This dispute just changed. Refresh the page.', 'busy');
        const pay = await Payment.findById(m.activePayment).lean();
        await postJournal({
            journalId: `dispute_release:${m._id}`, source: { type: 'dispute_release', id: String(m._id) }, mode: pay.mode, provider: pay.provider, providerRef: pay.providerPaymentId,
            contract: c._id, milestone: m._id, memo: `Dispute ${status}: all of the held part to the freelancer`,
            legs: [{ account: `workhive_test_collections:${pay.provider}`, debit: toFreelancer }, { account: `released_to_freelancer:${c.freelancer}`, credit: toFreelancer }],
        });
    }
    await audit({ actor, action: `dispute.${status}`, target: { type: 'milestone', id: String(m._id) }, after: { toFreelancer, toClient } });
    await Contract.updateOne({ _id: c._id }, { $push: { events: { by: by === 'admin' ? 'system' : role, type: 'dispute', note: by === 'admin' ? 'Dispute decided by WorkHive' : 'Dispute settled by agreement' } } });
    await maybeComplete(c._id);
};

// ------------------------------------------------------------------ refunds
// Full refund of a paid milestone (rules in canRefund). The milestone reads "refund pending" until
// the provider says the refund was processed; only then "refunded".
const canRefund = (c, m, role) => {
    if (c.plan === 'upfront') {
        if (m.moneyStatus !== 'held_by_workhive') return 'Only a payment WorkHive is still holding can be refunded.';
        // the client can call it off before anything is delivered and gets back all but the advance;
        // the freelancer can hand everything back, advance included, until the rest is released
        if (role === 'client' && m.workStatus !== 'in_progress') return 'The work has been delivered, so approve it or ask for changes. Talk to the freelancer if something is wrong.';
        return null;
    }
    if (c.paymentMode === 'd_split_hold') {
        if (m.moneyStatus !== 'held_by_provider') return 'Only a payment the provider is still holding can be refunded here.';
        if (role === 'client' && !['not_started', 'in_progress'].includes(m.workStatus)) return 'The work has been submitted, so only the freelancer can refund you now. Talk to them, or contact us.';
        return null;
    }
    if (c.paymentMode === 'p_collect') {
        if (m.moneyStatus !== 'collected') return 'Only a paid milestone can be refunded.';
        if (m.workStatus === 'approved') return "This milestone's work is approved, so it can't be refunded here.";
        if (role === 'client' && !['not_started', 'in_progress'].includes(m.workStatus)) return 'The work has been submitted, so only the freelancer can refund you now. Talk to them, or contact us.';
        return null;
    }
    if (m.moneyStatus !== 'paid_to_freelancer') return 'Only a paid milestone can be refunded.';
    if (role !== 'freelancer') return 'The payment went to the freelancer\'s own account, so only they can refund it. WorkHive can\'t take it back.';
    return null;
};

const refundMilestone = async ({ c, m, userId, role, reason }) => {
    const why = canRefund(c, m, role);
    if (why) no(409, why, 'not_refundable');
    const owed = c.plan === 'upfront' && role === 'client' ? m.amount - (m.advanceAmount || 0) - (m.refundedAmount || 0) : m.amount - (m.refundedAmount || 0);
    if (!(owed > 0)) no(409, 'There is nothing left to refund.', 'not_refundable');
    return submitRefund({ c, m, amount: owed, userId, role, reason });
};

// Send a refund of `amount` to the provider. The milestone reads "refund pending" until the provider
// processes it. `set` is written in the same step; `undo` puts things back if the provider refuses.
const submitRefund = async ({ c, m, amount, userId, role, reason, set = {}, undo = {} }) => {
    const pay = await Payment.findById(m.activePayment).lean();
    const a = registry.byId(pay.provider) || adapter();
    const parts = money.splitRefund(amount, m);
    const r = await Milestone.updateOne({ _id: m._id, moneyStatus: m.moneyStatus, version: m.version }, { $set: { moneyStatus: 'refund_pending', moneyBefore: m.moneyStatus, ...set }, $inc: { version: 1 } });
    if (!r.modifiedCount) no(409, 'This milestone just changed. Refresh the page.', 'busy');
    const n = (await Refund.countDocuments({ milestone: m._id })) + 1;
    const key = `refund:${m._id}:${n}`;
    const doc = await Refund.create({ payment: pay._id, milestone: m._id, contract: c._id, provider: pay.provider, mode: pay.mode, amount: parts.fromCommission + parts.fromShare, fromCommission: parts.fromCommission, fromShare: parts.fromShare, reason: String(reason || '').slice(0, 500), initiatedBy: { user: userId, role }, idempotencyKey: key });
    try {
        const out = await callProvider('refund', key, () => a.refund({
            providerPaymentId: pay.providerPaymentId, amount: doc.amount, idempotencyKey: key,
            reverseSplits: c.paymentMode === 'd_split_hold' ? [{ providerSplitId: pay.splits[0].providerSplitId, amount: parts.fromShare }] : undefined,
        }));
        await Refund.updateOne({ _id: doc._id, status: 'requested' }, { $set: { status: 'submitted', providerRefundId: out.providerRefundId } });
        await audit({ actor: userActor(userId, role), action: 'refund.submitted', target: { type: 'refund', id: String(doc._id) }, after: { amount: doc.amount, providerRefundId: out.providerRefundId } });
        if (out.status === 'processed') await resyncRefund(await Refund.findById(doc._id).lean());
    } catch (err) {
        // the provider refused: nothing was refunded, so the milestone goes back to how it was
        if (!err.retryable) {
            await Refund.updateOne({ _id: doc._id, status: 'requested' }, { $set: { status: 'failed', failureReason: String(err.message).slice(0, 300) } });
            await Milestone.updateOne({ _id: m._id, moneyStatus: 'refund_pending' }, { $set: { moneyStatus: m.moneyStatus, ...undo }, $inc: { version: 1 } });
        }
        throw err;
    }
    return Refund.findById(doc._id).lean();
};

const resyncRefund = async (refund) => {
    if (!refund.providerRefundId) return { applied: [] };
    const a = registry.byId(refund.provider) || adapter();
    return applyRefundFact(await a.fetchRefund(refund.providerRefundId));
};

// ------------------------------------------------------------------ webhooks
// The event is only a hint: fetch what it points at and apply that.
const processEvent = async (a, ev) => {
    const refs = ev.refs || {};
    const out = [];
    if (refs.refundId) {
        const refund = await Refund.findOne({ provider: a.id, providerRefundId: refs.refundId }).lean();
        if (refund) out.push(await resyncRefund(refund));
    }
    if (refs.paymentId || refs.orderId) {
        let pay = refs.orderId ? await Payment.findOne({ provider: a.id, providerOrderId: refs.orderId }).lean() : null;
        if (!pay && refs.paymentId) pay = await Payment.findOne({ provider: a.id, providerPaymentId: refs.paymentId }).lean();
        if (pay) out.push(...(await resyncPayment(pay, 'webhook', refs.paymentId || null)));
    }
    if (refs.accountId) {
        const v = await VendorAccount.findOne({ provider: a.id, providerAccountId: refs.accountId });
        if (v) out.push(await syncVendor(v));
    }
    return out;
};

module.exports = {
    sendCrypto, openDispute, offerSplit, answerOffer, settleDispute, heldOf, remainingRevisions, DISPUTE_DAYS,
    Refusal, setUpVendor, syncVendor, vendorFor, createOffer, acceptOffer, endOffer, startPayment, confirmReturn, autoReleaseAt, autoReleaseDue, AUTO_RELEASE_DAYS,
    resyncPayment, resyncRefund, startWork, submitWork, askChanges, approve, requestRelease, refundMilestone, canRefund, processEvent,
};
