// Razorpay over its REST API (no SDK). Docs checked 14 Dec 2026:
// razorpay.com/docs/api/payments/route/* and .../web-integration/standard/integration-steps.
//
// Used by OLDER escrow contracts and, in test mode only, by milestone payments (lib/payments/razorpay.js).
// Two separate things live here:
//   Standard Checkout: an ordinary INR order on the merchant account the key belongs to (WorkHive),
//     the checkout signature, fetching payments/orders, refunds, webhook signatures. The money
//     settles to WorkHive's own Razorpay balance; nothing here pays anyone else.
//   Route (only when an order is made with `holdFor`): a transfer of the freelancer's share to their
//     linked account, created on capture and kept ON HOLD until releaseTransfer lifts it; refunds
//     with reverse_all pull it back. Linked-account onboarding (createLinkedAccount) is no longer
//     reachable from the API; productStatus still refreshes existing accounts.
const axios = require('axios');
const crypto = require('crypto');

const env = () => ({
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
    base: (process.env.RAZORPAY_API_BASE || 'https://api.razorpay.com').replace(/\/$/, ''),
});
const configured = () => { const e = env(); return Boolean(e.keyId && e.keySecret); };

const api = (method, path, data, headers) => {
    const e = env();
    return axios({ method, url: e.base + path, data, headers, auth: { username: e.keyId, password: e.keySecret }, timeout: 20000 })
        .then((r) => r.data)
        .catch((err) => {
            const d = err.response && err.response.data && err.response.data.error;
            const e2 = new Error((d && d.description) || err.message);
            e2.status = err.response ? err.response.status : 502; e2.provider = 'razorpay'; e2.detail = d;
            throw e2;
        });
};

const safeEqual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

module.exports = {
    configured,
    keyId: () => env().keyId,
    // Standard Checkout order: amount in paise, INR, for the merchant (WorkHive). With `holdFor` it
    // becomes a Route order: the freelancer's share is a transfer held indefinitely (released later
    // by releaseTransfer). Without it, no transfer is made to anyone.
    createOrder: ({ amount, receipt, notes, holdFor }) => api('post', '/v1/orders', {
        amount, currency: 'INR', receipt, notes,
        ...(holdFor ? { transfers: [{ account: holdFor.account, amount: holdFor.amount, currency: 'INR', notes: holdFor.notes, on_hold: true }] } : {}),
    }),
    paymentTransfers: (paymentId) => api('get', `/v1/payments/${paymentId}/transfers`).then((r) => r.items || []),
    releaseTransfer: (transferId) => api('patch', `/v1/transfers/${transferId}`, { on_hold: false }),
    refund: (paymentId, amount, reverseTransfers) => api('post', `/v1/payments/${paymentId}/refund`, { amount, ...(reverseTransfers ? { reverse_all: true } : {}) }),
    fetchPayment: (paymentId) => api('get', `/v1/payments/${paymentId}`),
    fetchOrder: (orderId) => api('get', `/v1/orders/${orderId}`),
    fetchRefund: (refundId) => api('get', `/v1/refunds/${refundId}`),
    // Route linked account with its settlement bank account in one call (the composite API); the
    // Idempotency-Key makes a repeat of the same request return the same account
    createRouteAccount: (body, idempotencyKey) => api('post', '/v2/accounts', body, idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined),
    fetchRouteAccount: (accountId) => api('get', `/v2/accounts/${accountId}`),
    orderPayments: (orderId) => api('get', `/v1/orders/${orderId}/payments`).then((r) => r.items || []),

    // checkout: hmac_sha256(order_id + "|" + payment_id, key_secret), using OUR stored order id.
    // Never true without a key secret (an empty HMAC key would be guessable).
    checkoutSignatureOk: (orderId, paymentId, signature) => {
        const s = env().keySecret; if (!s || !orderId || !paymentId || !signature) return false;
        return safeEqual(crypto.createHmac('sha256', s).update(`${orderId}|${paymentId}`).digest('hex'), signature);
    },
    // webhooks: X-Razorpay-Signature = hmac_sha256(raw body, webhook secret)
    webhookSignatureOk: (rawBody, signature) => {
        const s = env().webhookSecret; if (!s || !signature || !rawBody) return false;
        return safeEqual(crypto.createHmac('sha256', s).update(rawBody).digest('hex'), signature);
    },

    // Route linked account, the four documented steps: account, stakeholder, product, settlements.
    // Kept for reference only: POST /payouts/account no longer calls it (new payout accounts are off).
    createLinkedAccount: async (p) => {
        const account = await api('post', '/v2/accounts', {
            email: p.email, phone: p.phone, type: 'route', legal_business_name: p.legalName, business_type: 'individual', contact_name: p.legalName,
            profile: { category: p.category, subcategory: p.subcategory, addresses: { registered: { street1: p.street1, street2: p.street2 || p.city, city: p.city, state: p.state, postal_code: p.postalCode, country: 'IN' } } },
        });
        await api('post', `/v2/accounts/${account.id}/stakeholders`, { name: p.legalName, email: p.email });
        const product = await api('post', `/v2/accounts/${account.id}/products`, { product_name: 'route', tnc_accepted: true });
        const updated = await api('patch', `/v2/accounts/${account.id}/products/${product.id}`, {
            settlements: { account_number: p.accountNumber, ifsc_code: p.ifsc, beneficiary_name: p.beneficiaryName }, tnc_accepted: true,
        });
        return { accountId: account.id, productId: product.id, status: updated.activation_status || product.activation_status || 'requested' };
    },
    productStatus: (accountId, productId) => api('get', `/v2/accounts/${accountId}/products/${productId}`).then((r) => r.activation_status),
};
