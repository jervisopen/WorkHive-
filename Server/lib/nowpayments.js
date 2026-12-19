// NOWPayments hosted crypto invoices. The client pays in any coin on NOWPayments' page; NOWPayments
// calls our IPN URL as the payment moves, signed with the IPN secret.
// NOTE: written from NOWPayments' published API (POST /v1/invoice, x-api-key, IPN header
// x-nowpayments-sig = HMAC-SHA512 of the key-sorted JSON body). Their API reference did not render
// for our docs check on 14 Dec 2026, so confirm these against the sandbox before going live.
const axios = require('axios');
const crypto = require('crypto');

const env = () => ({
    key: process.env.NOWPAYMENTS_API_KEY || '',
    ipnSecret: process.env.NOWPAYMENTS_IPN_SECRET || '',
    base: (process.env.NOWPAYMENTS_API_BASE || (process.env.NOWPAYMENTS_SANDBOX === '1' ? 'https://api-sandbox.nowpayments.io/v1' : 'https://api.nowpayments.io/v1')).replace(/\/$/, ''),
});
const configured = () => Boolean(env().key && env().ipnSecret);

const sortDeep = (v) => Array.isArray(v) ? v.map(sortDeep) : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => { o[k] = sortDeep(v[k]); return o; }, {}) : v;

module.exports = {
    configured,
    createInvoice: ({ amountRupees, orderId, description, ipnUrl, successUrl, cancelUrl }) => {
        const e = env();
        return axios.post(e.base + '/invoice', {
            price_amount: amountRupees, price_currency: 'inr', order_id: orderId, order_description: description,
            ipn_callback_url: ipnUrl, success_url: successUrl, cancel_url: cancelUrl,
        }, { headers: { 'x-api-key': e.key }, timeout: 20000 }).then((r) => r.data).catch((err) => {
            const e2 = new Error((err.response && err.response.data && err.response.data.message) || err.message);
            e2.status = err.response ? err.response.status : 502; e2.provider = 'nowpayments'; throw e2;
        });
    },
    ipnSignatureOk: (body, signature) => {
        const s = env().ipnSecret; if (!s || !signature) return false;
        const want = crypto.createHmac('sha512', s).update(JSON.stringify(sortDeep(body))).digest('hex');
        const a = Buffer.from(want), b = Buffer.from(String(signature));
        return a.length === b.length && crypto.timingSafeEqual(a, b);
    },
    // "finished" is the only status that means the full amount arrived
    isPaid: (status) => status === 'finished',
};
