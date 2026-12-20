// The records behind milestone payments (flow 'managed' contracts). Design: docs/payment-research/
// E-architecture.md §4.2. Every amount is integer paise in INR. Every money record carries `mode`
// ('test' or 'live') so test and real money can never mix.
//
// Provider payment records and the ledger record confirmed payments, releases and refunds.
// The simulated freelancer wallet reads test-mode release entries and records withdrawals
// separately. Never stored: card data, full bank account numbers, PAN images, secrets.
const mongoose = require('mongoose');
const payments = require('../lib/payments/config');
// While payments are off (the default) these collections and their indexes are never created, so
// switching the code in changes nothing in the database.
const BaseSchema = mongoose.Schema;
const Schema = function (def, opts) { const on = payments.on(); return new BaseSchema(def, { autoCreate: on, autoIndex: on, ...(opts || {}) }); };
Object.assign(Schema, BaseSchema);
Schema.Types = BaseSchema.Types;
const Id = Schema.Types.ObjectId;
const paise = { type: Number, required: true, min: 0, validate: { validator: Number.isSafeInteger, message: 'amounts are whole paise' } };
const MODE = { type: String, enum: ['test', 'live'], required: true };

// ---------------------------------------------------------------- the freelancer at a provider
const VENDOR_STATUSES = ['not_started', 'submitted', 'under_review', 'needs_info', 'active', 'suspended', 'rejected'];
const vendorAccountSchema = Schema({
    user: { type: Id, ref: 'Users', required: true },
    provider: { type: String, required: true },
    mode: MODE,
    kind: { type: String, enum: ['partner_submerchant', 'child_merchant', 'linked_account', 'vendor'], required: true },
    providerAccountId: { type: String, required: true },
    status: { type: String, enum: VENDOR_STATUSES, default: 'submitted' },   // beyond 'submitted' only from the provider
    requirements: [String],
    onboardingUrl: String,
    settlementDestinationMasked: String,   // '••1234' at most
    lastSyncedAt: Date,
    history: [{ _id: false, at: Date, from: String, to: String, source: String }],
}, { timestamps: true });
vendorAccountSchema.index({ provider: 1, mode: 1, providerAccountId: 1 }, { unique: true });
vendorAccountSchema.index({ user: 1, provider: 1, mode: 1 }, { unique: true });

// ---------------------------------------------------------------- milestones
// Work and money are two separate fields, so "the work is approved" never reads as "you are paid".
const WORK = ['not_started', 'in_progress', 'submitted', 'changes_requested', 'approved', 'cancelled'];
// collected: pay-in only, paid into WorkHive's own provider account in test mode; nothing is paid out
const MONEY = ['unpaid', 'payment_pending', 'payment_failed', 'paid_to_freelancer', 'held_by_provider', 'collected', 'release_requested',
    'released', 'settled', 'refund_pending', 'refunded', 'partially_refunded', 'disputed',
    // the "pay up front" plan: WorkHive holds the payment in its own test account and records releases
    'held_by_workhive', 'released_by_workhive'];
const milestoneSchema = Schema({
    contract: { type: Id, ref: 'Contracts', required: true },
    seq: { type: Number, required: true },
    title: { type: String, required: true, maxlength: 120 },
    description: { type: String, maxlength: 2000 },
    amount: paise,
    commission: paise,
    freelancerShare: paise,
    workStatus: { type: String, enum: WORK, default: 'not_started' },
    moneyStatus: { type: String, enum: MONEY, default: 'unpaid' },
    moneyBefore: String,           // the money status to go back to if a refund fails
    refundedAmount: { type: Number, default: 0 },
    // links: the client sees them at once; finalLinks: only once the payment is released to the freelancer
    submissions: [{ _id: false, at: Date, note: String, links: { type: [{ _id: false, url: { type: String, maxlength: 500, required: true }, label: { type: String, maxlength: 60 } }], default: undefined }, finalLinks: { type: [{ _id: false, url: { type: String, maxlength: 500, required: true }, label: { type: String, maxlength: 60 } }], default: undefined } }],
    advanceAmount: Number,         // pay-up-front plan: released to the freelancer when the client pays
    advanceReleasedAt: Date,
    finalReleasedAt: Date,
    releasedBy: { type: String, enum: ['client', 'auto', 'dispute'] },
    filesOpen: Boolean,            // the client may open the final files (released, or a dispute gave the freelancer a share)
    // pay up front: a disagreement over delivered work. The held part is frozen while it's open; the two
    // sides can agree a split, otherwise WorkHive's admin decides.
    dispute: {
        status: { type: String, enum: ['open', 'settled', 'decided'] },
        openedBy: { type: String, enum: ['client', 'freelancer'] },
        reason: { type: String, maxlength: 2000 },
        openedAt: Date,
        decideAfter: Date,         // when WorkHive steps in if they haven't agreed
        offers: [{ _id: false, by: { type: String, enum: ['client', 'freelancer'] }, toFreelancer: Number, note: { type: String, maxlength: 500 }, at: Date,
            status: { type: String, enum: ['pending', 'accepted', 'declined', 'replaced'] } }],
        outcome: { toFreelancer: Number, toClient: Number, at: Date, by: { type: String, enum: ['agreement', 'admin'] }, adminNote: { type: String, maxlength: 1000 } },
    },
    changeRequests: [{ _id: false, at: Date, note: String }],
    approvedAt: Date,
    activePayment: { type: Id, ref: 'Payment' },
    checkoutClaimAt: Date,         // one request at a time may open a checkout for this milestone
    version: { type: Number, default: 0 },
}, { timestamps: true });
milestoneSchema.index({ contract: 1, seq: 1 }, { unique: true });
milestoneSchema.index({ moneyStatus: 1 });

// ---------------------------------------------------------------- one provider payment attempt
const PAYMENT_STATUSES = ['created', 'pending', 'authorized', 'captured', 'failed', 'expired', 'refunded', 'partially_refunded', 'disputed'];
const SPLIT_STATES = ['pending', 'held', 'release_requested', 'released', 'settled', 'reversed', 'failed'];
const paymentSchema = Schema({
    kind: { type: String, enum: ['milestone'], default: 'milestone' },
    contract: { type: Id, ref: 'Contracts', required: true },
    milestone: { type: Id, ref: 'Milestone', required: true, index: true },
    payer: { type: Id, ref: 'Users', required: true },
    payeeVendorAccount: { type: Id, ref: 'VendorAccount', required: function () { return this.paymentMode !== 'p_collect'; } },
    provider: { type: String, required: true },
    mode: MODE,
    paymentMode: { type: String, enum: ['f1_direct', 'd_split_hold', 'p_collect'], required: true },
    onBehalfOf: String,            // F1: the freelancer's provider account the client pays into
    attempt: { type: Number, required: true },
    idempotencyKey: { type: String, required: true, unique: true },
    providerOrderId: String,
    providerPaymentId: String,
    amount: paise,
    currency: { type: String, default: 'INR' },
    method: String,
    status: { type: String, enum: PAYMENT_STATUSES, default: 'created' },
    capturedOnce: Boolean,         // set at the first confirmed capture; at most one per milestone
    splits: [{
        _id: false,
        vendorAccount: { type: Id, ref: 'VendorAccount' },
        amount: Number,
        providerSplitId: String,
        state: { type: String, enum: SPLIT_STATES, default: 'pending' },
        releaseRequestedAt: Date, releasedAt: Date, settledAt: Date, utr: String,
    }],
    fee: Number, tax: Number,      // as the provider reported them, never estimated
    capturedAt: Date,
    failureReason: String,
    expiresAt: Date,
    checkout: Schema.Types.Mixed,  // the public checkout fields the provider gave for this order (no secrets)
    lastFetchedAt: Date,
}, { timestamps: true });
paymentSchema.index({ provider: 1, mode: 1, providerOrderId: 1 }, { unique: true, partialFilterExpression: { providerOrderId: { $type: 'string' } } });
paymentSchema.index({ provider: 1, mode: 1, providerPaymentId: 1 }, { unique: true, partialFilterExpression: { providerPaymentId: { $type: 'string' } } });
// one confirmed payment per milestone, however many arrive
paymentSchema.index({ milestone: 1 }, { unique: true, name: 'one_capture_per_milestone', partialFilterExpression: { capturedOnce: true } });
paymentSchema.index({ status: 1, updatedAt: 1 });

// ---------------------------------------------------------------- refunds
const refundSchema = Schema({
    payment: { type: Id, ref: 'Payment', required: true },
    milestone: { type: Id, ref: 'Milestone', required: true },
    contract: { type: Id, ref: 'Contracts', required: true },
    provider: { type: String, required: true },
    mode: MODE,
    amount: paise,
    fromCommission: paise,
    fromShare: paise,
    reason: { type: String, maxlength: 500 },
    initiatedBy: { user: { type: Id, ref: 'Users' }, role: String },
    idempotencyKey: { type: String, required: true, unique: true },
    providerRefundId: String,
    status: { type: String, enum: ['requested', 'submitted', 'processed', 'failed'], default: 'requested' },   // processed/failed only from the provider
    processedAt: Date,
    failureReason: String,
}, { timestamps: true });
refundSchema.index({ provider: 1, mode: 1, providerRefundId: 1 }, { unique: true, partialFilterExpression: { providerRefundId: { $type: 'string' } } });
refundSchema.index({ status: 1, updatedAt: 1 });

// ---------------------------------------------------------------- webhooks, stored before processing
const webhookEventSchema = Schema({
    provider: { type: String, required: true },
    mode: MODE,
    providerEventId: { type: String, required: true },
    type: String,
    receivedAt: { type: Date, default: Date.now },
    rawBody: String,
    refs: Schema.Types.Mixed,
    status: { type: String, enum: ['received', 'processed', 'ignored', 'failed'], default: 'received' },
    attempts: { type: Number, default: 0 },
    lastError: String,
    processedAt: Date,
}, { timestamps: true });
webhookEventSchema.index({ provider: 1, mode: 1, providerEventId: 1 }, { unique: true });

// a request whose signature failed: logged without its body, and forgotten after 30 days
const webhookRejectSchema = Schema({
    provider: String, at: { type: Date, default: Date.now }, reason: String, ip: String,
});
webhookRejectSchema.index({ at: 1 }, { expireAfterSeconds: 30 * 24 * 3600 });

// ---------------------------------------------------------------- the ledger
// Append-only and double entry: every journal's debits equal its credits. It records what a
// provider confirmed happened to money and how WorkHive allocated it in test mode.
// Payment history and the test wallet read these immutable entries. Corrections are new
// reversing journals, never edits.
const ledgerEntrySchema = Schema({
    journalId: { type: String, required: true, index: true },
    at: { type: Date, default: Date.now },
    account: { type: String, required: true },
    leg: { type: Number, required: true },
    debit: { type: Number, default: 0 },
    credit: { type: Number, default: 0 },
    currency: { type: String, default: 'INR' },
    mode: MODE,
    provider: String,
    providerRef: String,
    contract: { type: Id, ref: 'Contracts' },
    milestone: { type: Id, ref: 'Milestone' },
    source: { type: { type: String, required: true }, id: { type: String, required: true } },
    memo: String,
});
// a fact applied twice can't post twice
ledgerEntrySchema.index({ 'source.type': 1, 'source.id': 1, leg: 1 }, { unique: true });
ledgerEntrySchema.index({ milestone: 1 });
ledgerEntrySchema.index({ contract: 1, account: 1 });
const noChange = function () { throw new Error('Ledger entries are append-only'); };
['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany', 'findOneAndDelete', 'replaceOne'].forEach((op) => ledgerEntrySchema.pre(op, noChange));

// ---------------------------------------------------------------- audit trail
const auditLogSchema = Schema({
    at: { type: Date, default: Date.now },
    actor: { type: { type: String, enum: ['user', 'system', 'provider'], required: true }, id: String, role: String },
    action: { type: String, required: true },
    target: { type: { type: String }, id: String },
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
    reason: String,
    ip: String,
});
auditLogSchema.index({ 'target.id': 1, at: -1 });
['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany', 'findOneAndDelete', 'replaceOne'].forEach((op) => auditLogSchema.pre(op, noChange));

// ---------------------------------------------------------------- one record per provider call
const idempotencyRecordSchema = Schema({
    key: { type: String, required: true, unique: true },
    operation: { type: String, required: true },
    status: { type: String, enum: ['in_flight', 'succeeded', 'failed'], default: 'in_flight' },
    lockedUntil: Date,
    result: Schema.Types.Mixed,     // a short normalised summary, never a raw provider payload
    error: String,
}, { timestamps: true });

// Simulated withdrawals of pay-in-only test earnings. The counter and receipt are
// changed together in a single document, including on standalone MongoDB.
const managedWalletSchema = Schema({
    _id: { type: Id, ref: 'Users' },
    withdrawn: {
        razorpay: { type: Number, default: 0 },
        coinbase: { type: Number, default: 0 },
        fake: { type: Number, default: 0 },
    },
    withdrawals: [{
        _id: false,
        requestId: { type: String, required: true },
        provider: { type: String, enum: ['razorpay', 'coinbase', 'fake'], required: true },
        amount: paise,
        at: { type: Date, required: true },
    }],
}, { timestamps: true });

const model = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);
module.exports = {
    VENDOR_STATUSES, WORK, MONEY, PAYMENT_STATUSES, SPLIT_STATES,
    VendorAccount: model('VendorAccount', vendorAccountSchema),
    Milestone: model('Milestone', milestoneSchema),
    Payment: model('Payment', paymentSchema),
    Refund: model('Refund', refundSchema),
    WebhookEvent: model('WebhookEvent', webhookEventSchema),
    WebhookReject: model('WebhookReject', webhookRejectSchema),
    LedgerEntry: model('LedgerEntry', ledgerEntrySchema),
    AuditLog: model('AuditLog', auditLogSchema),
    IdempotencyRecord: model('IdempotencyRecord', idempotencyRecordSchema),
    ManagedWallet: model('ManagedWallet', managedWalletSchema),
};
