// The ONLY way a money status changes: apply what a provider confirmed. Every caller (the checkout
// return, a webhook, a resync, the reconciliation job) first fetches the object from the provider
// and passes the fetched fact here. Never a webhook body, never the browser, never a person.
//
// Each step is one conditional update (it only matches the state it moves from), so applying the
// same fact twice changes nothing the second time, and the ledger journal for it is posted once.
// The steps for one fact run in a MongoDB transaction where the server supports one (lib/db/tx.js).
const { Milestone, Payment, Refund, VendorAccount } = require('../../model/payments');
const Contract = require('../../model/contractSchema');
const { withTx } = require('../db/tx');
const { postJournal, audit } = require('./records');

const PROVIDER = { type: 'provider' };
const acct = {
    clearing: (p) => `provider_clearing:${p.provider}`,
    held: (p) => `held_for_vendor:${p.payeeVendorAccount}`,
    released: (p) => `released_to_vendor:${p.payeeVendorAccount}`,
    settled: (p) => `vendor_settled:${p.payeeVendorAccount}`,
    merchant: (p) => `paid_to_vendor_merchant:${p.payeeVendorAccount}`,
    collected: (p) => `workhive_test_collections:${p.provider}`,   // pay-in only, test mode
    commission: 'workhive_revenue_commission',
    fee: 'provider_fee_expense',
    refunds: 'client_refunds',
};

const PAYABLE = ['unpaid', 'payment_pending', 'payment_failed'];

const setMilestone = (m, from, set, session, extra = {}) => Milestone.updateOne(
    { _id: m._id || m, moneyStatus: { $in: from } },
    { $set: set, $inc: { version: 1 }, ...extra },
    { session: session || undefined },
);

// Does the fetched payment match what we asked for? Anything else is never applied.
const mismatch = (payment, fact, vendor) => {
    if (fact.orderId !== payment.providerOrderId) return 'order id';
    if (fact.amount !== payment.amount) return 'amount';
    if ((fact.currency || 'INR') !== 'INR') return 'currency';
    if (payment.onBehalfOf && fact.accountId !== payment.onBehalfOf) return 'merchant account';
    if (payment.paymentMode === 'd_split_hold' && ['captured', 'refunded', 'partially_refunded'].includes(fact.status)) {
        const s = (fact.splits || []).find((x) => x.providerAccountId === vendor.providerAccountId);
        const want = payment.splits[0];
        if (!s || !want) return 'split missing';
        if (s.amount > want.amount) return 'split amount';
    }
    return null;
};

// --------------------------------------------------------------- payments
// Returns { applied: [...what changed], mismatch?, stray? }
const applyPaymentFact = async (fact, { by = 'provider_fact' } = {}) => {
    const payment = await Payment.findOne({ providerOrderId: fact.orderId }).lean();
    if (!payment) return { applied: [], unknown: true };
    const vendor = await VendorAccount.findById(payment.payeeVendorAccount).lean();
    const bad = mismatch(payment, fact, vendor);
    if (bad) {
        await audit({ actor: PROVIDER, action: 'payment.mismatch', target: { type: 'payment', id: String(payment._id) }, after: { field: bad, providerPaymentId: fact.id, status: fact.status } });
        return { applied: [], mismatch: bad };
    }
    const captured = ['captured', 'refunded', 'partially_refunded'].includes(fact.status);

    // a second successful payment for a milestone that is already paid: it must go back
    if (captured && payment.providerPaymentId && payment.providerPaymentId !== fact.id && payment.capturedOnce) {
        return { applied: [], stray: { providerPaymentId: fact.id, amount: fact.amount } };
    }
    if (captured && !payment.capturedOnce) {
        const other = await Payment.findOne({ milestone: payment.milestone, capturedOnce: true, _id: { $ne: payment._id } }).lean();
        if (other) return { applied: [], stray: { providerPaymentId: fact.id, amount: fact.amount } };
    }

    const applied = [];
    await withTx(async (session) => {
        const opt = { session: session || undefined };
        const m = await Milestone.findById(payment.milestone).session(session || null).lean();

        if (captured) {
            const splits = payment.paymentMode === 'd_split_hold'
                ? payment.splits.map((s) => {
                    const f = (fact.splits || []).find((x) => x.providerAccountId === vendor.providerAccountId) || {};
                    return { ...s, providerSplitId: f.providerSplitId, state: f.state === 'held' ? 'held' : s.state };
                })
                : payment.splits;
            const r = await Payment.updateOne(
                { _id: payment._id, capturedOnce: { $ne: true } },
                { $set: { status: 'captured', capturedOnce: true, providerPaymentId: fact.id, method: fact.method, fee: fact.fee, tax: fact.tax, capturedAt: fact.capturedAt || new Date(), splits, lastFetchedAt: new Date(), failureReason: null } },
                opt,
            );
            if (r.modifiedCount) {
                applied.push('payment.captured');
                const held = payment.paymentMode === 'd_split_hold';
                const collect = payment.paymentMode === 'p_collect';
                const ct = collect ? await Contract.findById(payment.contract).select('plan freelancer').session(session || null).lean() : null;
                const upfront = Boolean(ct && ct.plan === 'upfront');
                const next = held ? 'held_by_provider' : upfront ? 'held_by_workhive' : collect ? 'collected' : 'paid_to_freelancer';
                // pay up front: the advance goes to the freelancer and the work starts, in the same step
                const extra = upfront ? { advanceReleasedAt: new Date(), ...(m.workStatus === 'not_started' ? { workStatus: 'in_progress' } : {}) } : {};
                const mr = await setMilestone(m, PAYABLE, { moneyStatus: next, activePayment: payment._id, ...extra }, session);
                if (mr.modifiedCount) applied.push(`milestone.${next}`);
                if (mr.modifiedCount && upfront && m.advanceAmount > 0) {
                    await postJournal({
                        mode: payment.mode, provider: payment.provider, providerRef: fact.id, contract: payment.contract, milestone: payment.milestone,
                        journalId: `release_advance:${payment.milestone}`, source: { type: 'advance_release', id: String(payment.milestone) }, memo: 'Advance released when the client paid',
                        legs: [{ account: acct.collected(payment), debit: m.advanceAmount }, { account: `released_to_freelancer:${ct.freelancer}`, credit: m.advanceAmount }],
                    }, session);
                    await audit({ actor: PROVIDER, action: 'milestone.advance_released', target: { type: 'milestone', id: String(payment.milestone) }, after: { amount: m.advanceAmount } }, session);
                }
                const base = { mode: payment.mode, provider: payment.provider, providerRef: fact.id, contract: payment.contract, milestone: payment.milestone };
                await postJournal({
                    ...base, journalId: `capture:${payment._id}`, source: { type: 'capture', id: String(payment._id) }, memo: held ? `Captured; ${payment.provider} holds the share` : collect ? `Captured into WorkHive's ${payment.provider} test account; nothing paid out` : `Captured on the freelancer's own ${payment.provider} account`,
                    legs: held
                        ? [{ account: acct.clearing(payment), debit: payment.amount }, { account: acct.held(payment), credit: m.freelancerShare }, { account: acct.commission, credit: m.commission }]
                        : [{ account: acct.clearing(payment), debit: payment.amount }, { account: collect ? acct.collected(payment) : acct.merchant(payment), credit: payment.amount }],
                }, session);
                const fee = (fact.fee || 0);
                if (held && fee > 0) {
                    // in the split model WorkHive is the merchant and bears the provider's fee (GST included in fee)
                    await postJournal({ ...base, journalId: `fee:${payment._id}`, source: { type: 'fee', id: String(payment._id) }, memo: 'Provider fee as reported', legs: [{ account: acct.fee, debit: fee }, { account: acct.clearing(payment), credit: fee }] }, session);
                }
                await audit({ actor: PROVIDER, action: 'payment.captured', target: { type: 'payment', id: String(payment._id) }, before: { status: payment.status }, after: { status: 'captured', providerPaymentId: fact.id, by } }, session);
            }
        } else if (fact.status === 'failed') {
            const r = await Payment.updateOne({ _id: payment._id, status: { $in: ['created', 'pending', 'authorized'] } }, { $set: { status: 'failed', providerPaymentId: payment.providerPaymentId || fact.id, failureReason: fact.failureReason || 'The payment did not go through', lastFetchedAt: new Date() } }, opt);
            if (r.modifiedCount) {
                applied.push('payment.failed');
                await setMilestone(m, ['payment_pending'], { moneyStatus: 'payment_failed' }, session);
                await audit({ actor: PROVIDER, action: 'payment.failed', target: { type: 'payment', id: String(payment._id) }, before: { status: payment.status }, after: { status: 'failed', by } }, session);
            }
        } else if (fact.status === 'authorized') {
            const r = await Payment.updateOne({ _id: payment._id, status: { $in: ['created', 'pending', 'authorized'] }, providerPaymentId: { $in: [null, fact.id] } }, { $set: { status: 'authorized', providerPaymentId: fact.id, lastFetchedAt: new Date() } }, opt);
            if (r.modifiedCount && payment.status !== 'authorized') applied.push('payment.authorized');
        }

        // the freelancer's share: released and settled, only as the provider reports
        if (payment.paymentMode === 'd_split_hold' && captured) {
            const f = (fact.splits || []).find((x) => x.providerAccountId === vendor.providerAccountId);
            let now = await Payment.findById(payment._id).session(session || null).lean();
            // some providers (Razorpay) create the held transfer a moment after the capture: fill it in
            // once a later fetch shows it
            if (f && f.providerSplitId && now.splits[0] && (now.splits[0].state === 'pending' || !now.splits[0].providerSplitId) && ['held', 'released', 'settled'].includes(f.state)) {
                await Payment.updateOne({ _id: payment._id, 'splits.0.state': now.splits[0].state }, { $set: { 'splits.0.providerSplitId': f.providerSplitId, 'splits.0.state': 'held' } }, opt);
                now = await Payment.findById(payment._id).session(session || null).lean();
            }
            const s = now.splits[0];
            const base = { mode: payment.mode, provider: payment.provider, providerRef: f && f.providerSplitId, contract: payment.contract, milestone: payment.milestone };
            if (f && ['released', 'settled'].includes(f.state) && ['held', 'release_requested'].includes(s.state)) {
                const r = await Payment.updateOne({ _id: payment._id, 'splits.0.state': { $in: ['held', 'release_requested'] } }, { $set: { 'splits.0.state': 'released', 'splits.0.releasedAt': new Date() } }, opt);
                if (r.modifiedCount) {
                    applied.push('split.released');
                    await setMilestone(m, ['held_by_provider', 'release_requested'], { moneyStatus: 'released' }, session);
                    await postJournal({ ...base, journalId: `release:${payment._id}`, source: { type: 'release', id: String(payment._id) }, memo: `${payment.provider} released the share`, legs: [{ account: acct.held(payment), debit: s.amount }, { account: acct.released(payment), credit: s.amount }] }, session);
                    await audit({ actor: PROVIDER, action: 'split.released', target: { type: 'payment', id: String(payment._id) }, after: { by } }, session);
                }
            }
            if (f && f.state === 'settled') {
                const r = await Payment.updateOne({ _id: payment._id, 'splits.0.state': 'released' }, { $set: { 'splits.0.state': 'settled', 'splits.0.settledAt': f.settledAt ? new Date(f.settledAt) : new Date(), 'splits.0.utr': f.utr || null } }, opt);
                if (r.modifiedCount) {
                    applied.push('split.settled');
                    await setMilestone(m, ['released'], { moneyStatus: 'settled' }, session);
                    await postJournal({ ...base, journalId: `settle:${payment._id}`, source: { type: 'settle', id: String(payment._id) }, memo: `Settled to the freelancer's bank, UTR ${f.utr || 'not given'}`, legs: [{ account: acct.released(payment), debit: s.amount }, { account: acct.settled(payment), credit: s.amount }] }, session);
                    await audit({ actor: PROVIDER, action: 'split.settled', target: { type: 'payment', id: String(payment._id) }, after: { utr: f.utr || null, by } }, session);
                }
            }
        }
    });
    if (applied.length) await maybeComplete(payment.contract);
    return { applied };
};

// --------------------------------------------------------------- refunds
const applyRefundFact = async (fact, { by = 'provider_fact' } = {}) => {
    const refund = await Refund.findOne({ providerRefundId: fact.id }).lean();
    if (!refund) return { applied: [], unknown: true };
    if (fact.amount !== refund.amount) {
        await audit({ actor: PROVIDER, action: 'refund.mismatch', target: { type: 'refund', id: String(refund._id) }, after: { amount: fact.amount } });
        return { applied: [], mismatch: 'amount' };
    }
    const applied = [];
    const payment = await Payment.findById(refund.payment).lean();
    await withTx(async (session) => {
        const opt = { session: session || undefined };
        if (fact.status === 'processed') {
            const r = await Refund.updateOne({ _id: refund._id, status: { $in: ['requested', 'submitted'] } }, { $set: { status: 'processed', processedAt: fact.processedAt || new Date() } }, opt);
            if (!r.modifiedCount) return;
            applied.push('refund.processed');
            const m = await Milestone.findOneAndUpdate({ _id: refund.milestone }, { $inc: { refundedAmount: refund.amount, version: 1 } }, { ...opt, new: true }).lean();
            const full = m.refundedAmount >= m.amount;
            await setMilestone(m, ['refund_pending'], { moneyStatus: full ? 'refunded' : 'partially_refunded' }, session);
            const ct = await Contract.findById(refund.contract).select('plan freelancer').session(session || null).lean();
            const split = ct && ct.plan === 'upfront' && m.dispute && m.dispute.outcome && m.dispute.outcome.toFreelancer > 0;
            if (split) {
                // a dispute split: the client's part is back, so the freelancer's part is released and the final files open
                const now = new Date();
                await Milestone.updateOne({ _id: m._id }, { $set: { workStatus: 'approved', approvedAt: now, finalReleasedAt: now, releasedBy: 'dispute', filesOpen: true } }, opt);
                await postJournal({
                    journalId: `dispute_release:${m._id}`, source: { type: 'dispute_release', id: String(m._id) }, mode: refund.mode, provider: refund.provider, providerRef: fact.id,
                    contract: refund.contract, milestone: refund.milestone, memo: 'Dispute split: the freelancer\'s part released',
                    legs: [{ account: acct.collected(payment), debit: m.dispute.outcome.toFreelancer }, { account: `released_to_freelancer:${ct.freelancer}`, credit: m.dispute.outcome.toFreelancer }],
                }, session);
            } else if (ct && ct.plan === 'upfront') {
                // the project is called off; a full refund (by the freelancer) takes back the advance too
                await Milestone.updateOne({ _id: m._id, workStatus: { $in: ['not_started', 'in_progress', 'submitted', 'changes_requested'] } }, { $set: { workStatus: 'cancelled' } }, opt);
                if (full && m.advanceReleasedAt && m.advanceAmount > 0) {
                    await postJournal({
                        journalId: `advance_back:${m._id}`, source: { type: 'advance_back', id: String(refund._id) }, mode: refund.mode, provider: refund.provider, providerRef: fact.id,
                        contract: refund.contract, milestone: refund.milestone, memo: 'The freelancer refunded the advance too',
                        legs: [{ account: `released_to_freelancer:${ct.freelancer}`, debit: m.advanceAmount }, { account: acct.collected(payment), credit: m.advanceAmount }],
                    }, session);
                }
            }
            // a fully refunded milestone's work ends with it (approved work keeps its record)
            if (full) await Milestone.updateOne({ _id: m._id, workStatus: { $in: ['not_started', 'in_progress', 'submitted', 'changes_requested'] } }, { $set: { workStatus: 'cancelled' } }, opt);
            await Payment.updateOne({ _id: payment._id }, { $set: { status: full ? 'refunded' : 'partially_refunded', ...(payment.paymentMode === 'd_split_hold' && full ? { 'splits.0.state': 'reversed' } : {}) } }, opt);
            const held = payment.paymentMode === 'd_split_hold';
            await postJournal({
                journalId: `refund:${refund._id}`, source: { type: 'refund', id: String(refund._id) }, mode: refund.mode, provider: refund.provider, providerRef: fact.id,
                contract: refund.contract, milestone: refund.milestone, memo: `${refund.provider} refunded the client`,
                legs: held
                    ? [{ account: acct.held(payment), debit: refund.fromShare }, { account: acct.commission, debit: refund.fromCommission }, { account: acct.refunds, credit: refund.amount }]
                    : [{ account: payment.paymentMode === 'p_collect' ? acct.collected(payment) : acct.merchant(payment), debit: refund.amount }, { account: acct.refunds, credit: refund.amount }],
            }, session);
            await audit({ actor: PROVIDER, action: 'refund.processed', target: { type: 'refund', id: String(refund._id) }, after: { by } }, session);
        } else if (fact.status === 'failed') {
            const r = await Refund.updateOne({ _id: refund._id, status: { $in: ['requested', 'submitted'] } }, { $set: { status: 'failed', failureReason: fact.failureReason || 'The refund failed' } }, opt);
            if (!r.modifiedCount) return;
            applied.push('refund.failed');
            const m = await Milestone.findById(refund.milestone).session(session || null).lean();
            // a dispute's refund that failed: the dispute is open again, money still frozen
            const reopen = m.moneyBefore === 'disputed' ? { 'dispute.status': 'open', 'dispute.outcome': null } : {};
            await setMilestone(m, ['refund_pending'], { moneyStatus: m.moneyBefore || 'held_by_provider', ...reopen }, session);
            await audit({ actor: PROVIDER, action: 'refund.failed', target: { type: 'refund', id: String(refund._id) }, after: { reason: fact.failureReason, by } }, session);
            console.log('payments: a refund failed and needs a person to look at it', String(refund._id));
        }
    });
    if (applied.length) await maybeComplete(refund.contract);
    return { applied };
};

// --------------------------------------------------------------- the freelancer's provider account
const applyVendorFact = async (vendorAccount, fact) => {
    const from = vendorAccount.status;
    if (!fact || !fact.status || fact.status === from) {
        await VendorAccount.updateOne({ _id: vendorAccount._id }, { $set: { lastSyncedAt: new Date() } });
        return { applied: [] };
    }
    const r = await VendorAccount.updateOne(
        { _id: vendorAccount._id, status: from },
        { $set: { status: fact.status, requirements: fact.requirements || [], settlementDestinationMasked: fact.settlementDestinationMasked || null, lastSyncedAt: new Date() }, $push: { history: { at: new Date(), from, to: fact.status, source: 'provider' } } },
    );
    if (r.modifiedCount) await audit({ actor: PROVIDER, action: 'vendor.status', target: { type: 'vendor', id: String(vendorAccount._id) }, before: { status: from }, after: { status: fact.status } });
    return { applied: r.modifiedCount ? [`vendor.${fact.status}`] : [] };
};

// --------------------------------------------------------------- finishing a contract
// Complete once every milestone is approved (or cancelled) and its money is in a final state.
const FINAL = { d_split_hold: ['settled', 'refunded', 'unpaid'], f1_direct: ['paid_to_freelancer', 'settled', 'refunded', 'unpaid'], p_collect: ['collected', 'released_by_workhive', 'partially_refunded', 'refunded', 'unpaid'] };
const maybeComplete = async (contractId) => {
    const c = await Contract.findById(contractId).select('status paymentMode').lean();
    if (!c || c.status !== 'active') return false;
    const ms = await Milestone.find({ contract: contractId }).lean();
    const done = ms.length > 0 && ms.every((m) => {
        if (m.workStatus === 'cancelled') return ['unpaid', 'payment_failed', 'refunded', 'partially_refunded'].includes(m.moneyStatus);
        if (m.moneyStatus === 'refunded') return true;
        return m.workStatus === 'approved' && FINAL[c.paymentMode].includes(m.moneyStatus) && m.moneyStatus !== 'unpaid';
    });
    if (!done) return false;
    if (ms.every((m) => m.workStatus === 'cancelled')) {
        const r = await Contract.updateOne({ _id: contractId, status: 'active' }, { $set: { status: 'cancelled' }, $push: { events: { by: 'system', type: 'cancelled', note: 'Called off and refunded' } } });
        return r.modifiedCount > 0;
    }
    const r = await Contract.updateOne({ _id: contractId, status: 'active' }, { $set: { status: 'completed', completedAt: new Date() }, $push: { events: { by: 'system', type: 'completed', note: 'Every milestone is finished' } } });
    return r.modifiedCount > 0;
};

module.exports = { applyPaymentFact, applyRefundFact, applyVendorFact, maybeComplete, PAYABLE };
