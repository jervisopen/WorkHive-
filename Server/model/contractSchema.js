const mongoose = require('mongoose');

// One hire: created when a client accepts a proposal.
//
// New projects (flow 'direct') take no money through WorkHive. See lib/lifecycle.js:
//   active -> delivered -> completed, delivered -> active (changes asked for), active -> cancelled
// `amount` is the agreed price, for information only; `fee` is 0.
//
// Older escrow contracts (no `flow`) keep their states until they close:
//   awaiting_payment -> in_escrow -> submitted -> released
//                                \-> refunded (before release)
// With Razorpay Route the freelancer's share sat in a transfer ON HOLD until release. In "tracked"
// mode and for crypto the platform held the money; `payout` says whether the freelancer was paid.
// Their history and provider IDs are never changed.
// A link the freelancer hands the work over with (a Drive folder, a repo, a live site). WorkHive
// stores no files: the work stays wherever the freelancer shared it.
const linkSchema = new mongoose.Schema({
    url: { type: String, maxlength: 500, required: true },
    label: { type: String, maxlength: 60 },
}, { _id: false });

const eventSchema = new mongoose.Schema({
    at: { type: Date, default: Date.now },
    by: { type: String, enum: ['client', 'freelancer', 'system'], default: 'system' },
    type: String,
    note: String,
    ref: String,          // the provider's payment / refund ID an event is about, so a repeated callback is recorded once
    links: { type: [linkSchema], default: undefined },   // a delivery's links, kept with each submission
}, { _id: false });

const contractSchema = new mongoose.Schema({
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Jobs', required: true },
    proposal: { type: mongoose.Schema.Types.ObjectId, ref: 'Proposals', required: true, unique: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true, index: true },
    freelancer: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true, index: true },
    title: String,
    amount: { type: Number, required: true },            // paise: the agreed price (older contracts: what the client paid)
    fee: { type: Number, default: 0 },                   // paise kept by the platform (older contracts only)
    currency: { type: String, default: 'INR' },
    status: {
        type: String,
        enum: ['offered', 'active', 'delivered', 'completed', 'cancelled', 'awaiting_payment', 'in_escrow', 'submitted', 'released', 'refunded'],
        default: 'active',
        index: true,
    },
    flow: { type: String, enum: ['direct', 'managed'] },
    // 'upfront': the client pays the whole price first and WorkHive holds it (test mode): the advance
    // is released at once, the rest when the client approves or AUTO_RELEASE_DAYS after delivery
    plan: { type: String, enum: ['milestones', 'upfront'] },
    advancePct: Number,  // 'direct' on every contract made from now on; absent on older ones
    // ---- milestone payments (flow 'managed', lib/payments; only while PAYMENTS_MODE is on) ----
    // offered -> active (both accepted) -> completed, or offered -> cancelled. Money lives on the
    // milestones and payments, never on the contract.
    paymentMode: { type: String, enum: ['f1_direct', 'd_split_hold', 'p_collect'] },
    provider: String,
    providerMode: { type: String, enum: ['test', 'live'] },
    terms: {
        version: String, scope: String, deliverables: String, revisionsAllowed: Number, deadline: Date,
        startRule: { type: String, enum: ['fund_then_work', 'pay_on_approval'] }, hash: String,
    },
    acceptance: {
        client: { at: Date, ip: String, ua: String, termsHash: String },
        freelancer: { at: Date, ip: String, ua: String, termsHash: String },
    },
    feeSchedule: { commissionBps: Number, commissionPayer: { type: String, enum: ['freelancer', 'client'] } },   // frozen at the offer
    totals: { price: Number, commission: Number, freelancerGross: Number },
    deliveredAt: Date,                                   // the latest time the freelancer delivered the work
    completedAt: Date,                                   // when the client marked it complete
    // the money fields below are only ever set on older escrow contracts
    method: { type: String, enum: ['razorpay', 'crypto', 'test', null] },
    escrow: { type: String, enum: ['route', 'tracked', 'test', null] },
    razorpay: {
        orderId: String,
        paymentId: String,
        transferId: String,
        refundId: String,
    },
    crypto: {
        invoiceId: String,
        invoiceUrl: String,
        paymentId: String,
        status: String,
        payCurrency: String,
    },
    payout: { type: String, enum: ['none', 'held', 'due', 'paid', 'refund_due', 'wallet'] },
    strayRefunds: { type: [String], default: undefined },   // Razorpay payment IDs already sent back automatically
    submission: String,                                  // the freelancer's note with the latest delivery
    submissionLinks: { type: [linkSchema], default: undefined }, // and its links
    // set while a money action (pay, release, refund, cancel) is talking to the provider, so two
    // clicks or two people can't act on the same older contract at once
    busy: { type: String },
    busyAt: Date,
    events: [eventSchema],
}, { timestamps: true });

// the Razorpay webhook looks contracts up by these, so they need indexes (not unique: older data
// was never checked for duplicates)
contractSchema.index({ 'razorpay.orderId': 1 }, { sparse: true });
contractSchema.index({ 'razorpay.paymentId': 1 }, { sparse: true });

module.exports = mongoose.model('Contracts', contractSchema);
