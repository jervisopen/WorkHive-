// Which adapter serves the current payments mode. Real providers are added here once their
// sandbox is approved (docs/PAYMENT-ARCHITECTURE.md H.6, phase 2).
const config = require('./config');

const ADAPTERS = {
    fake: () => require('./fake'),
    razorpay: () => require('./razorpay'),   // test keys only
    coinbase: () => require('./coinbase'),   // crypto: Coinbase's sandbox only
};

const current = () => {
    if (!config.on()) return null;
    const make = ADAPTERS[config.provider()];
    return make ? make() : null;
};

const byId = (id) => (ADAPTERS[id] ? ADAPTERS[id]() : null);

module.exports = { current, byId };
