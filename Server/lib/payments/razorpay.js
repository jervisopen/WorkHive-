// Milestone payments through Razorpay, in TEST MODE ONLY (keys starting rzp_test_): the checkout,
// signatures and Route transfers are Razorpay's real test environment, but no real money moves.
// A live key is refused, because live payments need Razorpay's approval for Route and the owner's
// written go-ahead (docs/PAYMENT-ARCHITECTURE.md).
//
// Docs read 20 Dec 2026:
//   Linked account, composite (account + bank in one call): razorpay.com/docs/api/payments/route/create-linked-account-composite
//     ("UPI (VPA) settlement accounts can be created only with live mode API keys", so test mode uses a bank account)
//   Hold / release a transfer: razorpay.com/docs/api/payments/route/modify-settlement-hold  (PATCH /v1/transfers/:id { on_hold })
//   Orders with transfers, payments, refunds (reverse_all), checkout and webhook signatures: lib/razorpay.js
//
// How the freelancer's share moves: the order carries a transfer of the share to their linked account
// with on_hold: true. Razorpay creates the transfer when the payment is captured and keeps it on hold
// until releaseSplit lifts the hold; Razorpay then settles it to the linked account's bank on its own
// schedule. A refund with reverse_all pulls the transfer back.
const crypto = require('crypto');
const rzp = require('../razorpay');
const { check, ProviderError } = require('./adapter');

const testKey = () => /^rzp_test_/.test(rzp.keyId());
const ready = () => {
    if (!rzp.configured()) throw new ProviderError('Razorpay keys are not set', { status: 503, provider: 'razorpay' });
    if (!testKey()) throw new ProviderError('Only Razorpay test keys are allowed for milestone payments', { status: 503, provider: 'razorpay' });
};
// Razorpay's errors, as ProviderErrors: a 5xx or a timeout can be tried again with the same key
const call = async (fn) => {
    ready();
    try { return await fn(); } catch (err) {
        const status = err.status || 502;
        throw new ProviderError(err.message || 'Razorpay error', { status: status >= 500 ? 502 : status, retryable: status >= 500 || status === 429, provider: 'razorpay' });
    }
};

// ---------------------------------------------------------------- the freelancer's payout details
// Checked here before anything is sent. Only the last two digits are ever kept by WorkHive.
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const vendorDetails = (d = {}) => {
    const problems = {};
    const name = String(d.legalName || '').replace(/\s+/g, ' ').trim();
    const email = String(d.email || '').trim().toLowerCase();
    const phone = String(d.phone || '').replace(/[\s-]/g, '').replace(/^\+91/, '');
    const accountNumber = String(d.accountNumber || '').replace(/\s/g, '');
    const ifsc = String(d.ifsc || '').replace(/\s/g, '').toUpperCase();
    if (name.length < 4 || name.length > 200 || !/^[A-Za-z][A-Za-z .'-]+$/.test(name)) problems.legalName = 'Enter your full name as it is on your bank account (letters only, at least 4).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 132) problems.email = 'Enter a valid email address.';
    if (!/^[6-9]\d{9}$/.test(phone)) problems.phone = 'Enter a 10-digit Indian mobile number.';
    if (!/^\d{5,20}$/.test(accountNumber)) problems.accountNumber = 'Enter the bank account number: 5 to 20 digits.';
    if (!IFSC.test(ifsc)) problems.ifsc = 'Enter the 11-character IFSC, like HDFC0000123.';
    return { problems, clean: { name, email, phone, accountNumber, ifsc } };
};

const masked = (acct) => {
    const sa = acct && acct.product_config && acct.product_config.active_configuration && (acct.product_config.active_configuration.settlement_accounts || [])[0];
    const n = sa && sa.bank_account && sa.bank_account.account_number;
    return n ? `••${String(n).slice(-2)}` : null;
};
// Razorpay account status -> ours. Transfers can be made once the account is "created" (docs).
const vendorStatus = (acct) => {
    const s = String((acct && acct.status) || '').toLowerCase();
    if (['suspended'].includes(s)) return 'suspended';
    if (['rejected'].includes(s)) return 'rejected';
    if (['needs_clarification'].includes(s)) return 'needs_info';
    if (['under_review'].includes(s)) return 'under_review';
    if (['created', 'activated'].includes(s)) {
        const sa = acct.product_config && acct.product_config.active_configuration && (acct.product_config.active_configuration.settlement_accounts || [])[0];
        if (sa && sa.verification_status === 'failed') return 'needs_info';
        return 'active';
    }
    return 'submitted';
};

// ---------------------------------------------------------------- payments
const transferState = (t) => {
    if (t.status === 'reversed') return 'reversed';
    if (t.status === 'failed') return 'failed';
    if (t.status !== 'processed' && t.status !== 'partially_reversed') return 'pending';
    if (t.settlement_status === 'settled') return 'settled';
    if (t.on_hold) return 'held';
    return 'released';
};
const paymentStatus = (p) => {
    if (p.status === 'refunded') return 'refunded';
    if (p.status === 'captured') return p.refund_status === 'partial' ? 'partially_refunded' : 'captured';
    if (p.status === 'failed') return 'failed';
    if (p.status === 'authorized') return 'authorized';
    return 'created';
};
const toFact = async (p) => {
    const status = paymentStatus(p);
    // Route transfers exist only on accounts with Route switched on; without it Razorpay answers
    // "URL not found", which just means there are none (pay-in only)
    const transfers = ['captured', 'refunded', 'partially_refunded'].includes(status)
        ? await rzp.paymentTransfers(p.id).catch((err) => { if (err.status === 400 || err.status === 404) return []; throw err; })
        : [];
    return {
        id: p.id, orderId: p.order_id || null, status, amount: p.amount, currency: p.currency || 'INR', method: p.method || null,
        fee: Number.isInteger(p.fee) ? p.fee : null, tax: Number.isInteger(p.tax) ? p.tax : null,
        capturedAt: status !== 'created' && status !== 'failed' && status !== 'authorized' && p.created_at ? new Date(p.created_at * 1000) : null,
        accountId: null,
        failureReason: p.error_description || null,
        splits: transfers.map((t) => ({
            providerSplitId: t.id, providerAccountId: t.recipient, amount: t.amount, state: transferState(t),
            utr: null, settledAt: transferState(t) === 'settled' ? new Date() : null,
        })),
    };
};

const razorpay = {
    id: 'razorpay',
    capabilities: () => ({ split: true, hold: true, partialRefund: true, splitRefund: true, settlementWebhook: false }),
    vendorDetails,

    // a Route linked account with its bank account, in one call (reference_id keeps it to one per user)
    createVendor: ({ userId, details }) => call(async () => {
        const { problems, clean } = vendorDetails(details);
        if (Object.keys(problems).length) throw Object.assign(new ProviderError('Check your payout details', { status: 422, provider: 'razorpay' }), { problems });
        const acct = await rzp.createRouteAccount({
            type: 'route', tnc_accepted: true, reference_id: `wh_${userId}`,
            legal_business_name: clean.name, business_type: 'individual', email: clean.email, phone: clean.phone,
            settlement_accounts: [{ method: 'bank_account', bank_account: { account_number: clean.accountNumber, beneficiary_name: clean.name, code_type: 'ifsc', code: clean.ifsc, currency: 'INR', is_default: true } }],
        }, `wh_vendor_${userId}`);
        return { providerAccountId: acct.id, status: vendorStatus(acct), settlementDestinationMasked: masked(acct) };
    }),
    getVendor: (id) => call(async () => {
        const acct = await rzp.fetchRouteAccount(id);
        const status = vendorStatus(acct);
        return { status, requirements: status === 'needs_info' ? ['bank_account'] : [], settlementDestinationMasked: masked(acct) };
    }),

    createOrder: ({ amount, splits, receipt }) => call(async () => {
        const s = (splits || [])[0];
        const order = await rzp.createOrder({
            amount, receipt: String(receipt).slice(0, 40), notes: { app: 'workhive' },
            holdFor: s ? { account: s.providerAccountId, amount: s.amount, notes: { receipt: String(receipt).slice(0, 40) } } : undefined,
        });
        return { providerOrderId: order.id, checkout: { provider: 'razorpay', keyId: rzp.keyId(), orderId: order.id, amount: order.amount, currency: 'INR' } };
    }),

    // Razorpay's checkout hands back razorpay_payment_id and razorpay_signature; the signature is checked
    // against OUR stored order id, never the one the browser sends
    verifyCheckoutReturn: async ({ providerOrderId, params }) => {
        const p = params || {};
        const paymentId = p.razorpay_payment_id || p.paymentId;
        const signature = p.razorpay_signature || p.signature;
        return { ok: rzp.checkoutSignatureOk(providerOrderId, paymentId, signature), providerPaymentId: paymentId ? String(paymentId) : null };
    },

    fetchPayment: (id) => call(async () => toFact(await rzp.fetchPayment(id))),
    listOrderPayments: (orderId) => call(async () => Promise.all((await rzp.orderPayments(orderId)).map(toFact))),

    releaseSplit: ({ providerSplitId }) => call(async () => {
        const t = await rzp.releaseTransfer(providerSplitId);
        return { requestId: t.id };
    }),

    refund: ({ providerPaymentId, amount, reverseSplits }) => call(async () => {
        const r = await rzp.refund(providerPaymentId, amount, Boolean(reverseSplits && reverseSplits.length));
        return { providerRefundId: r.id, status: r.status === 'processed' ? 'processed' : r.status === 'failed' ? 'failed' : 'pending' };
    }),
    fetchRefund: (id) => call(async () => {
        const r = await rzp.fetchRefund(id);
        return {
            id: r.id, paymentId: r.payment_id, amount: r.amount,
            status: r.status === 'processed' ? 'processed' : r.status === 'failed' ? 'failed' : 'pending',
            processedAt: r.status === 'processed' && r.created_at ? new Date(r.created_at * 1000) : null,
            failureReason: r.status === 'failed' ? 'Razorpay could not process the refund' : null,
        };
    }),

    // X-Razorpay-Signature = hmac_sha256(raw body, webhook secret); the event id is in X-Razorpay-Event-Id
    verifyWebhook: (rawBody, headers) => rzp.webhookSignatureOk(Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody || '')), headers && (headers['x-razorpay-signature'] || headers['X-Razorpay-Signature'])),
    parseWebhook: (rawBody, headers) => {
        const b = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody));
        const p = b.payload || {};
        const pay = p.payment && p.payment.entity;
        const refund = p.refund && p.refund.entity;
        const transfer = p.transfer && p.transfer.entity;
        const order = p.order && p.order.entity;
        const eventId = (headers && (headers['x-razorpay-event-id'] || headers['X-Razorpay-Event-Id'])) || crypto.createHash('sha256').update(Buffer.isBuffer(rawBody) ? rawBody : String(rawBody)).digest('hex');
        return [{
            providerEventId: String(eventId), type: String(b.event || ''), livemode: false,
            refs: {
                orderId: (pay && pay.order_id) || (order && order.id) || null,
                paymentId: (pay && pay.id) || (refund && refund.payment_id) || (transfer && transfer.source && /^pay_/.test(transfer.source) ? transfer.source : null),
                refundId: (refund && refund.id) || null,
                splitId: (transfer && transfer.id) || null,
                accountId: (p.account && p.account.entity && p.account.entity.id) || null,
            },
        }];
    },
};

module.exports = check(razorpay);
