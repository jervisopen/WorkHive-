// Account-wide payment receipts and the simulated wallet for upfront test payments.
const Contract = require('../../model/contractSchema');
const { Payment, Refund, LedgerEntry, ManagedWallet } = require('../../model/payments');
const config = require('./config');

const PROVIDERS = ['razorpay', 'coinbase', 'fake'];
const FINAL_CONTRACT = new Set(['completed', 'cancelled']);
const RELEASE_TYPES = {
    advance_release: 'Advance released',
    final_release: 'Balance released',
    dispute_release: 'Dispute release',
    advance_back: 'Advance refunded',
};

const contractsFor = (user, side) => Contract.find({ [side]: user })
    .select('title flow plan paymentMode status method payout amount fee events razorpay.paymentId crypto.paymentId crypto.invoiceId')
    .lean();

const releaseEntries = (contracts, user, side) => LedgerEntry.find({
    contract: { $in: contracts.filter((c) => c.flow === 'managed').map((c) => c._id) },
    account: side === 'freelancer' ? `released_to_freelancer:${user}` : /^released_to_freelancer:/,
    'source.type': { $in: Object.keys(RELEASE_TYPES) },
}).lean();

const balances = (contracts, releases, wallet) => {
    const eligible = new Map(contracts.filter((c) => c.plan === 'upfront' && c.paymentMode === 'p_collect').map((c) => [String(c._id), c]));
    return PROVIDERS.map((provider) => {
        let lifetime = 0;
        let finalized = 0;
        for (const entry of releases) {
            const contract = eligible.get(String(entry.contract));
            if (!contract || entry.provider !== provider || entry.mode !== 'test') continue;
            const net = entry.credit - entry.debit;
            lifetime += net;
            if (FINAL_CONTRACT.has(contract.status)) finalized += net;
        }
        const withdrawn = wallet?.withdrawn?.[provider] || 0;
        return {
            provider, lifetime, finalized, withdrawn,
            pending: Math.max(0, lifetime - finalized),
            available: Math.max(0, finalized - withdrawn),
        };
    });
};

const receipt = (w) => ({ ...w, id: w.requestId, status: 'simulated' });
const walletFor = async (user) => {
    const contracts = await contractsFor(user, 'freelancer');
    const [releases, wallet] = await Promise.all([
        releaseEntries(contracts, user, 'freelancer'),
        ManagedWallet.findById(user).lean(),
    ]);
    return { balances: balances(contracts, releases, wallet), withdrawals: (wallet?.withdrawals || []).map(receipt) };
};

const historyFor = async (user, side) => {
    const contracts = await contractsFor(user, side);
    const byId = new Map(contracts.map((c) => [String(c._id), c]));
    const managed = contracts.filter((c) => c.flow === 'managed').map((c) => c._id);
    const [payments, refunds, releases, wallet] = await Promise.all([
        Payment.find({ contract: { $in: managed } }).select('contract milestone provider mode amount status providerOrderId providerPaymentId capturedAt createdAt splits').lean(),
        Refund.find({ contract: { $in: managed } }).select('contract provider mode amount status providerRefundId processedAt createdAt').lean(),
        releaseEntries(contracts, user, side),
        side === 'freelancer' ? ManagedWallet.findById(user).lean() : null,
    ]);
    const title = (id) => byId.get(String(id))?.title || 'Project';
    const items = payments.map((p) => ({
        id: String(p._id), contract: p.contract, title: title(p.contract),
        type: 'Project payment', provider: p.provider, mode: p.mode, amount: p.amount,
        status: p.status, at: p.capturedAt || p.createdAt, reference: p.providerPaymentId || p.providerOrderId || null,
    }));
    for (const p of payments) {
        const split = p.splits?.[0];
        if (split?.releasedAt) items.push({
            id: `${p._id}-release`, contract: p.contract, title: title(p.contract),
            type: 'Provider release', provider: p.provider, mode: p.mode, amount: split.amount,
            status: 'released', at: split.releasedAt, reference: split.providerSplitId || p.providerPaymentId,
        });
        if (split?.settledAt) items.push({
            id: `${p._id}-settlement`, contract: p.contract, title: title(p.contract),
            type: 'Provider settlement', provider: p.provider, mode: p.mode, amount: split.amount,
            status: 'settled', at: split.settledAt, reference: split.utr || split.providerSplitId,
        });
    }
    for (const r of refunds) items.push({
        id: String(r._id), contract: r.contract, title: title(r.contract),
        type: 'Refund', provider: r.provider, mode: r.mode, amount: r.amount,
        status: r.status, at: r.processedAt || r.createdAt, reference: r.providerRefundId || null,
    });
    for (const e of releases) items.push({
        id: String(e._id), contract: e.contract, title: title(e.contract),
        type: RELEASE_TYPES[e.source.type], provider: e.provider, mode: e.mode,
        amount: e.credit || e.debit, status: 'recorded', at: e.at,
        // A dispute release's provider reference is the client's refund; the release itself is the ledger entry.
        reference: e.source.type === 'dispute_release' ? e.journalId : (e.providerRef || e.journalId), receipt: e.journalId,
    });
    // Older projects have their own payment records. Keep them visible without
    // treating an older provider payout as available in this wallet.
    for (const c of contracts) {
        if (c.flow === 'managed' || !c.method) continue;
        const provider = c.method === 'crypto' ? 'nowpayments' : c.method;
        for (const event of c.events || []) {
            if (!['funded', 'released', 'refunded'].includes(event.type)) continue;
            items.push({
                id: `${c._id}-${event._id || event.type}-${new Date(event.at).getTime()}`,
                contract: c._id, title: c.title, type: { funded: 'Project payment', released: 'Older project release', refunded: 'Refund' }[event.type],
                provider, mode: c.method === 'test' ? 'test' : 'legacy',
                amount: event.type === 'released' ? c.amount - (c.fee || 0) : c.amount,
                status: event.type === 'funded' ? 'captured' : event.type,
                at: event.at, reference: event.ref || c.razorpay?.paymentId || c.crypto?.paymentId || c.crypto?.invoiceId || null,
            });
        }
    }
    for (const w of wallet?.withdrawals || []) items.push({
        id: w.requestId, title: 'Wallet', type: 'Test withdrawal', provider: w.provider, mode: 'test',
        amount: w.amount, status: 'simulated', at: w.at, reference: w.requestId,
    });
    items.sort((a, b) => new Date(b.at) - new Date(a.at));
    return {
        items,
        ...(side === 'freelancer' ? { wallet: { balances: balances(contracts, releases, wallet), withdrawalsEnabled: config.on() } } : {}),
    };
};

const refuse = (status, message) => Object.assign(new Error(message), { refusal: true, status });

// Finalized projects cannot refund these releases through the payment service.
// Use their net credits as the upper bound; the wallet's counter and receipt
// update atomically, so parallel requests cannot spend the same balance.
const withdraw = async (user, { provider, amount, requestId }) => {
    if (!config.on()) throw refuse(409, 'Test withdrawals are switched off.');
    if (!PROVIDERS.includes(provider) || !Number.isSafeInteger(amount) || amount < 1 ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(String(requestId || ''))) {
        throw refuse(422, 'Choose a wallet and enter a valid withdrawal amount.');
    }
    const snapshot = await walletFor(user);
    const existing = snapshot.withdrawals.find((w) => w.requestId === requestId);
    const same = (w) => {
        if (w.provider !== provider || w.amount !== amount) throw refuse(409, 'This withdrawal reference was already used.');
        return receipt(w);
    };
    if (existing) return same(existing);
    const balance = snapshot.balances.find((b) => b.provider === provider);
    if (amount > balance.available) throw refuse(409, 'This wallet does not have enough available balance.');
    try {
        await ManagedWallet.updateOne({ _id: user }, { $setOnInsert: { withdrawn: { razorpay: 0, coinbase: 0, fake: 0 }, withdrawals: [] } }, { upsert: true });
    } catch (err) {
        if (err.code !== 11000) throw err;
    }
    const counter = `withdrawn.${provider}`;
    const entry = { requestId, provider, amount, at: new Date() };
    const result = await ManagedWallet.updateOne(
        { _id: user, [counter]: { $lte: balance.finalized - amount }, 'withdrawals.requestId': { $ne: requestId } },
        { $inc: { [counter]: amount }, $push: { withdrawals: entry } },
    );
    if (result.modifiedCount) return receipt(entry);
    const current = await ManagedWallet.findById(user).lean();
    const retry = current?.withdrawals?.find((w) => w.requestId === requestId);
    if (retry) return same(retry);
    throw refuse(409, 'Your available balance changed. Refresh your wallet and try again.');
};

module.exports = { historyFor, withdraw };
