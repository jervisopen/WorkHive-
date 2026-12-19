// Coinbase Developer Platform (CDP) sandbox: the crypto way to pay on projects paid up front.
//
// SANDBOX ONLY. Every request goes to https://sandbox.cdp.coinbase.com, which isn't connected to any
// blockchain: deposit addresses are placeholders and deposits are simulated by Coinbase's sandbox.
// The key must be a CDP *sandbox* secret API key (CDP_API_KEY_ID, CDP_API_KEY_SECRET), and
// CDP_ACCOUNT_ID the sandbox account that receives the test USDC.
//
//   pay:     a deposit destination (USDC on Base) per invoice; the price in rupees is converted at a
//            fixed demo rate. The client's "send" asks the sandbox to simulate the deposit.
//   confirm: WorkHive fetches the transfer from Coinbase and checks its account, destination, asset
//            and amount before anything is marked paid. Nothing the browser says is trusted.
//   refund:  a sandbox transfer out of the account to Coinbase's reserved test address.
//
// Docs: docs.cdp.coinbase.com/payments/crypto-deposit-destinations/quickstart,
// /payments/transfers/sandbox-transfer-simulations, /get-started/authentication/jwt-authentication.
const crypto = require('crypto');
const axios = require('axios');
const mongoose = require('mongoose');
const { check, ProviderError } = require('./adapter');

const HOST = 'sandbox.cdp.coinbase.com';   // never the live host
const P = 'coinbase';
const RUPEES_PER_USDC = 88;   // fixed demo rate, not a market price
const NETWORK = 'base';
const ASSET = 'usdc';
// Coinbase's reserved sandbox address that always accepts a transfer; refunds go here, standing in
// for the client's wallet (docs: sandbox-transfer-simulations)
const REFUND_ADDRESS = '0x1111111111111111111111111111111111111111';
const COINS = { USDC: { name: 'USD Coin', network: 'Base (Coinbase sandbox)', rate: RUPEES_PER_USDC } };

const env = () => ({
    keyId: String(process.env.CDP_API_KEY_ID || '').trim(),
    secret: String(process.env.CDP_API_KEY_SECRET || '').trim().replace(/\\n/g, '\n'),
    accountId: String(process.env.CDP_ACCOUNT_ID || '').trim(),
});
const configured = () => { const e = env(); return Boolean(e.keyId && e.secret && e.accountId); };

// ------------------------------------------------------------ auth: a short-lived JWT per request
const b64url = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
const signingKey = (secret) => {
    if (secret.includes('BEGIN')) return { alg: 'ES256', key: crypto.createPrivateKey(secret) };
    const raw = Buffer.from(secret, 'base64');
    if (raw.length !== 64) throw new ProviderError('CDP_API_KEY_SECRET is not a CDP key', { status: 500, provider: P });
    // Ed25519: the first 32 bytes are the seed; wrap it as PKCS#8 for Node
    const der = Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), raw.subarray(0, 32)]);
    return { alg: 'EdDSA', key: crypto.createPrivateKey({ key: der, format: 'der', type: 'pkcs8' }) };
};
const jwtFor = (method, path) => {
    const e = env();
    const { alg, key } = signingKey(e.secret);
    const now = Math.floor(Date.now() / 1000);
    const head = b64url({ alg, kid: e.keyId, typ: 'JWT', nonce: crypto.randomBytes(16).toString('hex') });
    const body = b64url({ sub: e.keyId, iss: 'cdp', aud: ['cdp_service'], nbf: now, exp: now + 120, uri: `${method} ${HOST}${path}`, uris: [`${method} ${HOST}${path}`] });
    const data = Buffer.from(`${head}.${body}`);
    const sig = alg === 'EdDSA' ? crypto.sign(null, data, key) : crypto.sign('sha256', data, { key, dsaEncoding: 'ieee-p1363' });
    return `${head}.${body}.${sig.toString('base64url')}`;
};
// a stable UUID from our own idempotency key, so a retried request is the same request to Coinbase
const uuidFrom = (s) => {
    const h = crypto.createHash('sha256').update(String(s)).digest('hex');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${'89ab'[parseInt(h[16], 16) % 4]}${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

const api = async (method, path, body, idem) => {
    if (!configured()) throw new ProviderError('Coinbase sandbox is not set up', { status: 503, provider: P });
    try {
        const r = await axios({
            method, url: `https://${HOST}${path}`, data: body, timeout: 20000,
            headers: { Authorization: `Bearer ${jwtFor(method, path)}`, 'Content-Type': 'application/json', ...(idem ? { 'X-Idempotency-Key': uuidFrom(idem) } : {}) },
        });
        return r.data;
    } catch (err) {
        const st = err.response ? err.response.status : 502;
        const d = (err.response && err.response.data) || {};
        throw new ProviderError(`Coinbase: ${d.errorMessage || d.message || d.error || err.message}`, { status: st, retryable: !err.response || st >= 500 || st === 429, provider: P });
    }
};

// our own notes: which transfers belong to which invoice, and what each invoice asked for
const objSchema = new mongoose.Schema({ _id: String, type: String, data: mongoose.Schema.Types.Mixed }, { collection: 'coinbase_objects', timestamps: true });
const Obj = mongoose.models.CoinbaseObject || mongoose.model('CoinbaseObject', objSchema);
const get = async (id, type) => {
    const o = await Obj.findById(id).lean();
    if (!o || o.type !== type) throw new ProviderError(`No such ${type}`, { status: 404, provider: P });
    return o.data;
};
const put = (id, type, data) => Obj.updateOne({ _id: id }, { $set: { type, data } }, { upsert: true });

const usdcFor = (paise) => (Math.round(paise / RUPEES_PER_USDC) / 100).toFixed(2);   // rupees -> USDC, 2 decimals
const cents = (s) => Math.round(Number(s) * 100);

// a transfer as Coinbase reports it, checked against the invoice it should pay
const paymentFact = async (inv, t) => {
    const ok = t && t.target && t.target.accountId === env().accountId
        && String(t.targetAsset || (t.target && t.target.asset) || '').toLowerCase() === ASSET
        && cents(t.targetAmount) === cents(inv.usdc)
        && t.details && t.details.depositDestination && t.details.depositDestination.id === inv.id;
    const p = await Obj.findById(`pay_${t.transferId}`).lean();
    const refunded = ((p && p.data.refunds) || []).filter((r) => r.status === 'processed').reduce((n, r) => n + r.amount, 0);
    const base = t.status === 'completed' ? 'captured' : t.status === 'failed' ? 'failed' : 'authorized';
    const status = base !== 'captured' || refunded === 0 ? base : refunded >= inv.amount ? 'refunded' : 'partially_refunded';
    const tx = ((t.details && t.details.onchainTransactions) || [])[0];
    return {
        id: t.transferId, orderId: inv.id, status, amount: ok ? inv.amount : -1, currency: 'INR', method: 'crypto_usdc',
        fee: 0, tax: 0, capturedAt: t.status === 'completed' ? new Date(t.updatedAt || Date.now()) : null, accountId: 'coinbase_sandbox', splits: [],
        failureReason: t.status === 'failed' ? 'Coinbase reported the transfer as failed' : null,
        crypto: { coin: 'USDC', amount: t.targetAmount, txHash: tx ? tx.transactionHash : null },
    };
};

const coinbase = {
    id: P,
    COINS,
    configured,
    capabilities: () => ({ split: false, hold: false, partialRefund: true, splitRefund: false, settlementWebhook: false }),

    createVendor: async () => { throw new ProviderError('No freelancer accounts at Coinbase', { status: 400, provider: P }); },
    getVendor: async () => { throw new ProviderError('No freelancer accounts at Coinbase', { status: 400, provider: P }); },

    // a deposit address for this invoice
    createOrder: async ({ amount, receipt, expiresAt, idempotencyKey, coin }) => {
        if (!Number.isSafeInteger(amount) || amount <= 0) throw new ProviderError('bad amount', { status: 400, provider: P });
        if (coin !== 'USDC') throw new ProviderError('Only USDC is offered', { status: 400, provider: P });
        const usdc = usdcFor(amount);
        const d = await api('POST', '/platform/v2/deposit-destinations', {
            accountId: env().accountId, type: 'crypto', crypto: { network: NETWORK }, metadata: { reference: uuidFrom(`workhive:${receipt}`) },
        }, `dest:${idempotencyKey}`);
        const inv = { id: d.depositDestinationId, address: d.crypto && d.crypto.address, amount, usdc, transfers: [] };
        if (!inv.id || !inv.address) throw new ProviderError("Coinbase didn't return a deposit address", { status: 502, provider: P });
        await put(inv.id, 'order', inv);
        return {
            providerOrderId: inv.id,
            checkout: {
                provider: P, orderId: inv.id, amount, coin: 'USDC', coinName: COINS.USDC.name, network: COINS.USDC.network, rate: RUPEES_PER_USDC,
                coinAmount: usdc, address: inv.address, uri: `ethereum:${inv.address}?amount=${usdc}`, expiresAt,
            },
        };
    },

    verifyCheckoutReturn: async () => ({ ok: false }),

    fetchPayment: async (transferId) => {
        const p = await get(`pay_${transferId}`, 'payment');
        const t = await api('GET', `/platform/v2/transfers/${encodeURIComponent(transferId)}`);
        return paymentFact(await get(p.orderId, 'order'), t);
    },
    listOrderPayments: async (orderId) => {
        const inv = await get(orderId, 'order');
        return Promise.all(inv.transfers.map((tid) => coinbase.fetchPayment(tid)));
    },

    releaseSplit: async () => { throw new ProviderError('Nothing is held at Coinbase', { status: 400, provider: P }); },

    // send the client's part back: a sandbox transfer to Coinbase's reserved test address
    refund: async ({ providerPaymentId, amount, idempotencyKey }) => {
        const p = await get(`pay_${providerPaymentId}`, 'payment');
        const inv = await get(p.orderId, 'order');
        if (!(amount > 0) || amount > inv.amount) throw new ProviderError('Refund is more than the payment', { status: 400, provider: P });
        const usdc = (Math.floor((cents(inv.usdc) * amount) / inv.amount) / 100).toFixed(2);
        const t = await api('POST', '/platform/v2/transfers', {
            source: { accountId: env().accountId, asset: ASSET }, target: { network: NETWORK, address: REFUND_ADDRESS, asset: ASSET },
            amount: usdc, asset: ASSET, execute: true,
        }, `refund:${idempotencyKey}`);
        const id = t.transferId;
        p.refunds = [...(p.refunds || []).filter((r) => r.id !== id), { id, amount, usdc, status: t.status === 'completed' ? 'processed' : t.status === 'failed' ? 'failed' : 'pending' }];
        await put(`pay_${providerPaymentId}`, 'payment', p);
        await put(`rfnd_${id}`, 'refund', { id, paymentId: providerPaymentId, amount });
        return { providerRefundId: id, status: t.status === 'completed' ? 'processed' : 'pending' };
    },
    fetchRefund: async (id) => {
        const r = await get(`rfnd_${id}`, 'refund');
        const t = await api('GET', `/platform/v2/transfers/${encodeURIComponent(id)}`);
        const status = t.status === 'completed' ? 'processed' : t.status === 'failed' ? 'failed' : 'pending';
        const p = await get(`pay_${r.paymentId}`, 'payment');
        p.refunds = (p.refunds || []).map((x) => (x.id === id ? { ...x, status } : x));
        await put(`pay_${r.paymentId}`, 'payment', p);
        return { id, paymentId: r.paymentId, amount: r.amount, status, processedAt: status === 'processed' ? new Date(t.updatedAt || Date.now()) : null, failureReason: status === 'failed' ? 'Coinbase reported the refund transfer as failed' : null };
    },

    // no webhook subscription: every state is fetched from Coinbase instead
    verifyWebhook: () => false,
    parseWebhook: () => [],

    sim: {
        // Coinbase's sandbox-only deposit simulation, for the invoice's exact amount
        send: async (orderId, idempotencyKey) => {
            const inv = await get(orderId, 'order');
            if (inv.transfers.length) return { paymentId: inv.transfers[0] };
            const r = await api('POST', '/fake/deposit/crypto', { deposit_address: inv.address, amount: inv.usdc, asset_symbol: ASSET, network: NETWORK }, `deposit:${idempotencyKey}`);
            const tid = r.transfer_id || r.transferId;
            if (!tid) throw new ProviderError("Coinbase didn't return a transfer", { status: 502, provider: P });
            await put(`pay_${tid}`, 'payment', { id: tid, orderId, refunds: [] });
            inv.transfers.push(tid);
            await put(orderId, 'order', inv);
            return { paymentId: tid };
        },
    },
};

coinbase.internal = { jwtFor, uuidFrom, usdcFor };   // for tests

module.exports = check(coinbase);
