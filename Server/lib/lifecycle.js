// The project lifecycle, and how to tell an older escrow contract from a new one.
//
// New projects (flow 'direct') never take money through WorkHive:
//   active -> delivered -> completed          (the freelancer delivers, the client marks it complete)
//   delivered -> active                       (the client asks for changes)
//   active -> cancelled                       (either side calls it off before delivery)
//
// Older contracts (no `flow`) went through escrow and keep their own states until they close:
//   awaiting_payment -> in_escrow -> submitted -> released, or -> refunded, or awaiting_payment -> cancelled
// A legacy contract is never turned into a direct one, except an `awaiting_payment` one that
// provably never had a payment attempt (no order, no invoice, no method, no checkout events).

const LEGACY_STATUSES = ['awaiting_payment', 'in_escrow', 'submitted', 'released', 'refunded'];
const DIRECT_STATUSES = ['active', 'delivered', 'completed', 'cancelled'];
const MONEY_METHODS = ['razorpay', 'crypto', 'test'];
const MONEY_ESCROWS = ['route', 'tracked', 'test'];
// events that only exist because money was asked for, arrived, or was sent back
const MONEY_EVENTS = ['checkout', 'funded', 'stray_refund', 'mismatch', 'payment_failed', 'partial', 'stray_payment'];
const PROVIDER_IDS = ['razorpay.orderId', 'razorpay.paymentId', 'razorpay.transferId', 'razorpay.refundId', 'crypto.invoiceId', 'crypto.paymentId'];

const plain = (c) => (c && typeof c.toObject === 'function' ? c.toObject() : c) || {};
const get = (o, path) => path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), o);

// Does anything on this contract show that money was involved (or might have been)?
const moneyMarkers = (c) => {
    const o = plain(c);
    return MONEY_METHODS.includes(o.method)
        || MONEY_ESCROWS.includes(o.escrow)
        || PROVIDER_IDS.some((p) => Boolean(get(o, p)))
        || (Array.isArray(o.events) && o.events.some((e) => e && MONEY_EVENTS.includes(e.type)));
};

// An older escrow contract: keeps the escrow controls (pay, release, refund) until it closes.
const isLegacy = (c) => {
    const o = plain(c);
    if (o.flow === 'direct' || o.flow === 'managed') return false;   // 'managed': milestone payments, lib/payments
    return LEGACY_STATUSES.includes(o.status) || moneyMarkers(o);
};

// A contract's `busy` lock only means someone is acting on it right now if it is fresh. The routes
// treat a lock older than this as abandoned (CLAIM_MS in router/market.js); so do we. A lock with no
// time was never set by a live request.
const LOCK_MS = 2 * 60 * 1000;
const freshLock = (o) => Boolean(o.busy) && Boolean(o.busyAt) && new Date(o.busyAt).getTime() > Date.now() - LOCK_MS;

// An older contract that is waiting for a payment nobody ever started: safe to switch to direct.
const isUntouchedLegacy = (c) => {
    const o = plain(c);
    return o.status === 'awaiting_payment' && !o.flow && !moneyMarkers(o) && !freshLock(o);
};

// An older unpaid contract that can still be paid: only one that already has evidence of a payment
// being asked for (an order, an invoice, a checkout). One without that is switched to direct instead.
const isPayableLegacy = (c) => {
    const o = plain(c);
    return o.status === 'awaiting_payment' && !o.flow && moneyMarkers(o);
};

// The same rule as a database filter, so the switch is one atomic update that can't catch a
// contract which got an order a moment ago.
const untouchedFilter = () => ({
    status: 'awaiting_payment',
    flow: { $nin: ['direct', 'managed'] },
    method: { $nin: MONEY_METHODS },
    escrow: { $nin: MONEY_ESCROWS },
    ...Object.fromEntries(PROVIDER_IDS.map((p) => [p, { $in: [null, ''] }])),
    'events.type': { $nin: MONEY_EVENTS },
    $or: [{ busy: { $in: [null, ''] } }, { busyAt: { $exists: false } }, { busyAt: null }, { busyAt: { $lt: new Date(Date.now() - LOCK_MS) } }],
});
const switchUpdate = () => ({
    $set: { status: 'active', flow: 'direct', busy: null },
    $unset: { busyAt: 1 },
    $push: { events: { by: 'system', type: 'switched_to_direct', note: 'This hire never took a payment, so it now works like every new project: no payment goes through WorkHive.', at: new Date() } },
});

// Switch every untouched older contract matching `scope` (for example one person's contracts).
// Safe to run any number of times.
const switchUntouched = (Contract, scope) => Contract.updateMany({ ...scope, ...untouchedFilter() }, switchUpdate());

module.exports = {
    LEGACY_STATUSES, DIRECT_STATUSES, MONEY_EVENTS,
    isLegacy, isUntouchedLegacy, isPayableLegacy, untouchedFilter, switchUpdate, switchUntouched,
};
