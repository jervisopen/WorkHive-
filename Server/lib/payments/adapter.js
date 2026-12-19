// The one interface every payment provider adapter implements, so the rest of WorkHive never
// talks to a provider directly. Design: docs/payment-research/E-architecture.md §4.1.
//
// All amounts are integer paise, INR. Every call that changes something takes an idempotencyKey.
// Every object returned is normalised (below); raw provider payloads never reach the browser.
//
//   id                          'fake' | later 'payu', 'cashfree', 'pinelabs', 'razorpay'
//   capabilities()              { split, hold, partialRefund, splitRefund, settlementWebhook }
//
//   createVendor({ userId, kind, idempotencyKey })        -> { providerAccountId, onboardingUrl?, status }
//   getVendor(providerAccountId)                          -> { status, requirements[], settlementDestinationMasked }
//
//   createOrder({ amount, onBehalfOf?, splits?: [{ providerAccountId, amount, hold }], receipt, expiresAt, idempotencyKey })
//                                                         -> { providerOrderId, checkout: { ...public fields only } }
//   verifyCheckoutReturn({ providerOrderId, params })     -> { ok, providerPaymentId }   (checked against OUR stored order id)
//   fetchPayment(providerPaymentId)                       -> PaymentFact
//   listOrderPayments(providerOrderId)                    -> PaymentFact[]
//   releaseSplit({ providerSplitId, idempotencyKey })     -> { requestId }
//   refund({ providerPaymentId, amount, reverseSplits?: [{ providerSplitId, amount }], idempotencyKey })
//                                                         -> { providerRefundId, status }
//   fetchRefund(providerRefundId)                         -> RefundFact
//   verifyWebhook(rawBody: Buffer, headers)               -> boolean   (HMAC over the raw bytes; false without a secret)
//   parseWebhook(rawBody)                                 -> [{ providerEventId, type, refs: { orderId, paymentId, refundId, splitId, accountId } }]
//
// PaymentFact = { id, orderId, status: created|authorized|captured|failed|refunded|partially_refunded,
//                 amount, currency, method, fee, tax, capturedAt, accountId,
//                 splits: [{ providerSplitId, providerAccountId, amount, state: held|released|settled|reversed|failed, utr? }] }
// RefundFact  = { id, paymentId, amount, status: pending|processed|failed, processedAt, failureReason }
//
// Rules for adapters:
// - A webhook is only a hint. After verifying its signature, the caller re-fetches the object and
//   applies what the fetch says (lib/payments/apply.js), never what the webhook body says.
// - Never return or log a secret. Never put PII in errors.

const REQUIRED = ['createVendor', 'getVendor', 'createOrder', 'verifyCheckoutReturn', 'fetchPayment', 'listOrderPayments',
    'releaseSplit', 'refund', 'fetchRefund', 'verifyWebhook', 'parseWebhook', 'capabilities'];

const check = (adapter) => {
    const missing = REQUIRED.filter((m) => typeof adapter[m] !== 'function');
    if (!adapter.id || missing.length) throw new Error(`Payment adapter ${adapter.id || '?'} is missing: ${missing.join(', ')}`);
    return adapter;
};

// An error a provider call raised. `retryable` says whether trying again with the same key is safe.
class ProviderError extends Error {
    constructor(message, { status = 502, retryable = false, provider } = {}) {
        super(message); this.status = status; this.retryable = retryable; this.provider = provider || true;
    }
}

module.exports = { REQUIRED, check, ProviderError };
