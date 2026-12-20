// The daily check (and the sweeper for stuck payments). It never edits an amount or a status by
// hand: anything it fixes, it fixes by fetching from the provider and applying that (apply.js).
// It also applies the agreed review deadline to upfront projects. What it can't explain, it reports.
//
//   1. payments still pending after 10 minutes, or past their expiry: fetch and apply
//   2. refunds submitted but not confirmed: fetch and apply; flag any older than 7 days
//   3. holds released but not settled after 3 days, releases requested over 24 hours ago: flag
//   4. every ledger journal balances; each captured milestone's ledger matches its payment
const { Payment, Refund, Milestone, LedgerEntry } = require('../../model/payments');
const Contract = require('../../model/contractSchema');
const svc = require('./service');

const MIN = 60 * 1000, HOUR = 60 * MIN, DAY = 24 * HOUR;

// The release-only sweep avoids waiting for provider calls in the scheduled job.
const runDueReleases = async ({ now = new Date() } = {}) => {
    const report = { at: now, released: 0, problems: [] };
    const cutoff = new Date(now.getTime() - svc.AUTO_RELEASE_DAYS * DAY);
    const due = await Milestone.find({
        workStatus: 'submitted', moneyStatus: 'held_by_workhive',
        $expr: { $lte: [{ $arrayElemAt: ['$submissions.at', -1] }, cutoff] },
    }).select('contract').sort({ _id: 1 }).limit(200).lean();
    for (const c of await Contract.find({ _id: { $in: due.map((m) => m.contract) }, plan: 'upfront', status: 'active' }).lean()) {
        try { if (await svc.autoReleaseDue(c, now)) report.released++; }
        catch (e) { report.problems.push({ type: 'review_release_failed', ref: String(c._id), detail: e.message }); }
    }
    report.ok = report.problems.length === 0;
    return report;
};

const run = async ({ now = new Date() } = {}) => {
    const report = { at: now, resynced: { payments: 0, refunds: 0, releases: 0 }, problems: [] };
    const flag = (type, ref, detail) => report.problems.push({ type, ref: String(ref), detail });
    const releases = await runDueReleases({ now });
    report.resynced.releases = releases.released;
    report.problems.push(...releases.problems);

    const pending = await Payment.find({ status: { $in: ['created', 'pending', 'authorized'] }, updatedAt: { $lt: new Date(now - 10 * MIN) } }).limit(200).lean();
    for (const p of pending) {
        try { await svc.resyncPayment(p, 'reconcile'); report.resynced.payments++; } catch (e) { flag('payment_fetch_failed', p._id, e.message); }
    }
    // captured ones too, so a second payment on the same order or a provider-side release is noticed
    const live = await Payment.find({ status: 'captured', 'splits.0.state': { $in: ['held', 'release_requested', 'released'] } }).limit(200).lean();
    for (const p of live) {
        try { await svc.resyncPayment(p, 'reconcile'); report.resynced.payments++; } catch (e) { flag('payment_fetch_failed', p._id, e.message); }
    }

    const refunds = await Refund.find({ status: 'submitted' }).limit(200).lean();
    for (const r of refunds) {
        try { await svc.resyncRefund(r); report.resynced.refunds++; } catch (e) { flag('refund_fetch_failed', r._id, e.message); }
        if (now - new Date(r.createdAt) > 7 * DAY) flag('refund_slow', r._id, 'submitted more than 7 days ago');
    }
    for (const r of await Refund.find({ status: 'failed' }).lean()) flag('refund_failed', r._id, r.failureReason);

    for (const m of await Milestone.find({ moneyStatus: 'release_requested', updatedAt: { $lt: new Date(now - DAY) } }).lean()) flag('release_slow', m._id, 'release requested over 24 hours ago');
    for (const m of await Milestone.find({ moneyStatus: 'released', updatedAt: { $lt: new Date(now - 3 * DAY) } }).lean()) flag('settlement_slow', m._id, 'released over 3 days ago and not settled');
    for (const m of await Milestone.find({ moneyStatus: 'payment_pending', updatedAt: { $lt: new Date(now - HOUR) } }).lean()) flag('payment_stuck', m._id, 'pending for over an hour');

    // the ledger: every journal balances
    const journals = await LedgerEntry.aggregate([{ $group: { _id: '$journalId', d: { $sum: '$debit' }, c: { $sum: '$credit' } } }, { $match: { $expr: { $ne: ['$d', '$c'] } } }]);
    for (const j of journals) flag('journal_unbalanced', j._id, `${j.d} != ${j.c}`);
    // and each confirmed capture is in it, for exactly the amount
    for (const p of await Payment.find({ capturedOnce: true }).lean()) {
        const legs = await LedgerEntry.find({ 'source.type': 'capture', 'source.id': String(p._id) }).lean();
        const debit = legs.reduce((n, l) => n + l.debit, 0);
        if (debit !== p.amount) flag('ledger_capture_mismatch', p._id, `ledger ${debit} vs payment ${p.amount}`);
    }
    report.ok = report.problems.length === 0;
    return report;
};

module.exports = { run, runDueReleases };
