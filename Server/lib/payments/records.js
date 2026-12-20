// Small helpers shared by the payment code: the provider-call guard, the ledger and the audit log.
const { IdempotencyRecord, LedgerEntry, AuditLog } = require('../../model/payments');
const { ProviderError } = require('./adapter');

const LOCK_MS = 60 * 1000;

// Call a provider at most once per key. A second call with the same key gets the first call's
// result. Two at once: the second is told to wait. A failed or abandoned call can be retried with
// the same key, which providers treat as the same request.
const callProvider = async (operation, key, fn) => {
    const now = Date.now();
    let rec;
    try {
        rec = await IdempotencyRecord.create({ key, operation, status: 'in_flight', lockedUntil: new Date(now + LOCK_MS) });
    } catch (err) {
        if (!err || err.code !== 11000) throw err;
        const seen = await IdempotencyRecord.findOne({ key }).lean();
        if (seen && seen.status === 'succeeded') return seen.result;
        rec = await IdempotencyRecord.findOneAndUpdate(
            { key, $or: [{ status: 'failed' }, { status: 'in_flight', lockedUntil: { $lt: new Date(now) } }] },
            { $set: { status: 'in_flight', lockedUntil: new Date(now + LOCK_MS), error: null } },
            { new: true },
        );
        if (!rec) throw new ProviderError('This is already being done. Wait a moment and refresh.', { status: 409, retryable: true, provider: 'workhive' });
    }
    try {
        const result = await fn();
        await IdempotencyRecord.updateOne({ _id: rec._id }, { $set: { status: 'succeeded', result, lockedUntil: null } });
        return result;
    } catch (err) {
        await IdempotencyRecord.updateOne({ _id: rec._id }, { $set: { status: 'failed', error: String((err && err.message) || err).slice(0, 300), lockedUntil: null } });
        throw err;
    }
};

// Post one balanced journal, once. `legs` is [{ account, debit } | { account, credit }].
const postJournal = async ({ journalId, source, legs, mode, provider, providerRef, contract, milestone, memo }, session) => {
    const d = legs.reduce((n, l) => n + (l.debit || 0), 0);
    const c = legs.reduce((n, l) => n + (l.credit || 0), 0);
    if (d !== c || legs.some((l) => !Number.isSafeInteger(l.debit || l.credit || 0) || (l.debit || 0) < 0 || (l.credit || 0) < 0)) {
        throw new Error(`Unbalanced journal ${journalId}: ${d} != ${c}`);
    }
    const live = legs.filter((l) => (l.debit || 0) + (l.credit || 0) > 0);
    if (!live.length) return false;
    const exists = await LedgerEntry.findOne({ 'source.type': source.type, 'source.id': source.id }).session(session || null).lean();
    if (exists) return false;
    const at = new Date();
    try {
        await LedgerEntry.insertMany(live.map((l, i) => ({
            journalId, at, account: l.account, leg: i, debit: l.debit || 0, credit: l.credit || 0,
            mode, provider, providerRef, contract, milestone, source, memo,
        })), { session: session || undefined, ordered: true });
    } catch (err) {
        if (err && err.code === 11000 && !session) return false;   // posted by a parallel run
        throw err;
    }
    return true;
};

// Every audited action also tells the other person (lib/notify.js). That runs outside the
// transaction and never throws, so a notification can't block or undo the action.
const audit = async (entry, session) => {
    const out = await AuditLog.create([{ ...entry, at: new Date() }], { session: session || undefined });
    await require('../notify').fromAudit({ ...entry, _id: out && out[0] && out[0]._id });
    return out;
};

module.exports = { callProvider, postJournal, audit };
