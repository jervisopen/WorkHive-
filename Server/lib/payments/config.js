// Is milestone payment switched on, and with which provider? Read from the environment each time,
// so a test can change it. Off unless someone deliberately switches it on.
//
//   PAYMENTS_MODE      off (default) | fake (local testing with lib/payments/fake.js) | sandbox (a real
//                      provider's test mode). There is no live mode yet: it needs the owner's written
//                      approval and a provider's written approval first (docs/PAYMENT-ARCHITECTURE.md H.6).
//   PAYMENTS_PROVIDER  which adapter sandbox mode uses (lib/payments/registry.js)
//   PAYMENTS_MODEL     d_split_hold (default: the provider holds the freelancer's share until the client
//                      approves) | f1_direct (the freelancer is the merchant; nothing is held) |
//                      p_collect (pay-in only: the client pays into WorkHive's own provider account in test
//                      mode and nothing is paid out; the default for Razorpay, whose Route payouts need
//                      a turnover this project doesn't have)
//   PAYMENTS_COMMISSION_BPS   WorkHive's commission in basis points (default 1000 = 10%, a test assumption)
//   PAYMENTS_MAX_MILESTONE    the most one milestone can be, in rupees (default 25000)

const MODES = ['off', 'fake', 'sandbox'];

const isProductionDeploy = () => process.env.VERCEL_ENV === 'production';

const mode = () => {
    const m = String(process.env.PAYMENTS_MODE || 'off').trim().toLowerCase();
    if (!MODES.includes(m)) return 'off';
    // pretend money must never be offered on the real site
    if (m === 'fake' && isProductionDeploy()) return 'off';
    return m;
};

const on = () => mode() !== 'off';

const provider = () => (mode() === 'fake' ? 'fake' : String(process.env.PAYMENTS_PROVIDER || '').trim().toLowerCase());

// which money: 'test' for fake and sandbox. Every payment record carries it.
const moneyMode = () => 'test';

const MODELS = ['d_split_hold', 'f1_direct', 'p_collect'];
const model = () => {
    const m = String(process.env.PAYMENTS_MODEL || '').trim();
    if (MODELS.includes(m)) return m;
    return provider() === 'razorpay' ? 'p_collect' : 'd_split_hold';
};
// pay-in only needs no account for the freelancer at the provider
const needsVendor = (paymentMode) => paymentMode !== 'p_collect';

const intEnv = (name, def, min, max) => {
    const n = Number(process.env[name]);
    return Number.isInteger(n) && n >= min && n <= max ? n : def;
};
const commissionBps = () => intEnv('PAYMENTS_COMMISSION_BPS', 1000, 0, 5000);
const maxMilestonePaise = () => intEnv('PAYMENTS_MAX_MILESTONE', 25000, 1, 10000000) * 100;

// Crypto through Coinbase's sandbox: a second way to pay on projects paid up front. On when the
// CDP sandbox key and account are set (lib/payments/coinbase.js), unless PAYMENTS_CRYPTO=off.
const cryptoOn = () => on() && model() === 'p_collect' && String(process.env.PAYMENTS_CRYPTO || '').trim().toLowerCase() !== 'off'
    && Boolean(process.env.CDP_API_KEY_ID && process.env.CDP_API_KEY_SECRET && process.env.CDP_ACCOUNT_ID);

module.exports = { mode, on, provider, cryptoOn, moneyMode, model, needsVendor, commissionBps, maxMilestonePaise, isProductionDeploy };
