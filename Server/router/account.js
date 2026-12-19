// The person's own account: their wallet, and deleting the account.
const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const authenticate = require('../middleware/authenticate');
const User = require('../model/userSchema');
const Job = require('../model/FJSchema');
const Proposal = require('../model/proposalSchema');
const Contract = require('../model/contractSchema');
const WalletEntry = require('../model/walletSchema');
const testMoney = require('../lib/testMoney');
const wallet = require('../lib/wallet');
const assistant = require('../lib/assistant');
const jwt = require('jsonwebtoken');

const router = express.Router();
const fail = (res, status, error, extra) => res.status(status).json({ error, ...(extra || {}) });
const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((err) => {
    console.log('account error', err);
    if (!res.headersSent) fail(res, 500, 'Something went wrong on our side. Please try again.');
});
// contracts that are still going: older escrow ones, and new projects
const ACTIVE = ['awaiting_payment', 'in_escrow', 'submitted', 'active', 'delivered'];

// ------------------------------------------------------------ wallet
router.get('/wallet', authenticate, wrap(async (req, res) => {
    const u = req.rootUser;
    const money = 'test'; // the only money a wallet holds today (see lib/wallet.js)
    const [entries, held] = await Promise.all([
        WalletEntry.find({ user: u._id, money }).sort({ createdAt: -1 }).limit(50).lean(),
        Contract.find({ freelancer: u._id, status: { $in: ['in_escrow', 'submitted'] }, method: 'test' }).select('amount fee').lean(),
    ]);
    const withdrawn = await WalletEntry.aggregate([{ $match: { user: u._id, money, kind: 'withdrawal', status: { $ne: 'failed' } } }, { $group: { _id: null, n: { $sum: '$amount' } } }]);
    res.json({
        enabled: testMoney.on(),
        money,
        balance: (u.wallet && u.wallet[money]) || 0,
        held: held.reduce((s, c) => s + c.amount - (c.fee || 0), 0),
        withdrawn: (withdrawn[0] && withdrawn[0].n) || 0,
        minimum: wallet.MIN_WITHDRAWAL,
        entries: entries.map((e) => ({ _id: e._id, kind: e.kind, amount: e.amount, title: e.title, method: e.method, destination: e.destination, status: e.status, note: e.note, at: e.createdAt })),
    });
}));

router.post('/wallet/withdraw', authenticate, wrap(async (req, res) => {
    if (!testMoney.on()) return fail(res, 503, "Withdrawals aren't available right now. If money from an older project is owed to you, contact us and we'll sort it out.");
    const b = req.body || {};
    const amount = Math.round(Number(b.amount) * 100);
    if (!Number.isFinite(amount) || amount < wallet.MIN_WITHDRAWAL) return fail(res, 422, `Withdraw at least ₹${wallet.MIN_WITHDRAWAL / 100}.`, { field: 'amount' });
    const entry = await wallet.withdraw(req.userId, amount, 'test', wallet.TEST_DESTINATION);
    if (!entry) return fail(res, 409, "You don't have that much in your wallet.", { field: 'amount' });
    const u = await User.findById(req.userId).select('wallet').lean();
    res.json({ entry, balance: (u.wallet && u.wallet.test) || 0 });
}));

// ------------------------------------------------------------ deleting the account
// What would stop a deletion, so the page can say so before asking for the password.
const blockers = async (u) => {
    const contracts = await Contract.find({ $or: [{ client: u._id }, { freelancer: u._id }], status: { $in: ACTIVE } }).select('title status flow method razorpay.orderId crypto.invoiceId').lean();
    // a new project (no money in it) or an older hire nobody started paying for can simply be
    // called off; anything with money in it, or a checkout that may be paid any moment, has to be
    // finished first
    const open = contracts.filter((c) => c.flow !== 'direct' && (c.status !== 'awaiting_payment' || (c.razorpay && c.razorpay.orderId) || (c.crypto && c.crypto.invoiceId)));
    return {
        contracts: open.map((c) => ({ _id: c._id, title: c.title, status: c.status })),
        cancellable: contracts.length - open.length,
        realBalance: (u.wallet && u.wallet.real) || 0,
        testBalance: (u.wallet && u.wallet.test) || 0,
    };
};

router.get('/account/delete', authenticate, wrap(async (req, res) => {
    res.json(await blockers(req.rootUser));
}));

router.post('/account/delete', authenticate, wrap(async (req, res) => {
    const u = await User.findById(req.userId);
    const password = String((req.body && req.body.password) || '');
    if (!password || !(await bcrypt.compare(password, u.password))) return fail(res, 403, "That password isn't right.", { field: 'password' });
    const b = await blockers(u);
    if (b.contracts.length) return fail(res, 409, 'Some older contracts still have money in them. Release, refund or call them off first, then try again.', { contracts: b.contracts });
    if (b.realBalance > 0) return fail(res, 409, 'Withdraw the money in your wallet first.');

    // new projects still in progress, and older hires nobody started paying for, are called off
    const now = new Date();
    const mine = { $or: [{ client: u._id }, { freelancer: u._id }] };
    const callOff = await Contract.find({ $and: [mine, { $or: [{ flow: 'direct', status: { $in: ['active', 'delivered'] } }, { flow: { $ne: 'direct' }, status: 'awaiting_payment' }] }] }).select('_id').lean();
    for (const { _id } of callOff) {
        const c = await Contract.findOneAndUpdate(
            { _id, $or: [{ flow: 'direct', status: { $in: ['active', 'delivered'] } }, { flow: { $ne: 'direct' }, status: 'awaiting_payment', 'razorpay.orderId': { $in: [null, ''] }, 'crypto.invoiceId': { $in: [null, ''] } }] },
            { $set: { status: 'cancelled', busy: null }, $push: { events: { by: 'system', type: 'cancelled', note: 'Called off: the account was deleted', at: now } } },
            { new: true },
        ).lean();
        // the other person's job opens again; a job of the deleted person's own is closed
        if (c) await Job.updateOne({ _id: c.job, status: 'hired' }, { $set: { status: String(c.client) === String(u._id) ? 'closed' : 'open' } });
    }
    await Job.updateMany({ postedBy: u._id, status: 'open' }, { $set: { status: 'closed' } });
    await Proposal.updateMany({ freelancer: u._id, status: 'pending' }, { $set: { status: 'withdrawn' } });

    // keep the record (other people's contracts and messages point at it), drop everything personal
    const id = String(u._id);
    await User.collection.updateOne({ _id: u._id }, {
        $set: {
            name: 'Deleted user', firstName: 'Deleted', lastName: 'user',
            email: `deleted-${id}@deleted.workhive.invalid`,
            phone: -parseInt(id.slice(-12), 16), // unique, and never a real number
            password: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12),
            cpassword: 'deleted', tokens: [], emailVerified: false, deleted: true, deletedAt: now,
            'wallet.test': 0,
        },
        $unset: { profile: 1, special: 1, time: 1, price: 1, description: 1, img: 1, reviews: 1, stars: 1, payout: 1, verify: 1, loginFails: 1, lockedUntil: 1 },
    });
    const opts = { httpOnly: true, sameSite: 'lax', secure: Boolean(process.env.VERCEL) || process.env.NODE_ENV === 'production', path: '/' };
    res.clearCookie('jwtoken1', opts);
    res.json({ deleted: true });
}));

// ------------------------------------------------------------ Bee, the help assistant
// Who is asking, for the limits: the signed-in member, else the visitor's address.
const whoAsks = async (req) => {
    try {
        const token = req.cookies && req.cookies.jwtoken1;
        if (token) {
            const { _id } = jwt.verify(token, process.env.SECRET_KEY);
            if (await User.exists({ _id, 'tokens.token': token })) return { who: `u:${_id}`, member: true };
        }
    } catch (e) { /* treated as a visitor */ }
    // Vercel sets x-real-ip itself, so a visitor can't pick their own address to dodge the limit
    const ip = String(req.headers['x-real-ip'] || req.headers['x-vercel-forwarded-for'] || req.ip || '').split(',')[0].trim() || 'unknown';
    return { who: `ip:${ip}`, member: false };
};

router.post('/assistant', wrap(async (req, res) => {
    if (!assistant.configured()) return fail(res, 503, "The help assistant isn't switched on yet.");
    const messages = assistant.cleanHistory(req.body && req.body.messages);
    if (!messages) return fail(res, 422, 'Ask a question first.');
    const { who, member } = await whoAsks(req);
    const limited = await assistant.overLimit(who, member);
    if (limited) return fail(res, 429, limited);
    const live = { feePercent: Math.min(50, Math.max(0, Number(process.env.PLATFORM_FEE_PERCENT || 0))), testMoney: testMoney.on() };
    try {
        const answer = await assistant.ask(messages, live);
        res.json({ reply: answer.text });
    } catch (err) {
        const why = { busy: 'Bee is busy right now. Try again in a minute.', unreachable: "Bee couldn't be reached. Try again in a minute.", auth: "The help assistant isn't available right now.", failed: "Bee couldn't answer that. Try asking another way." }[err.kind];
        if (!why) throw err;
        console.log(`assistant (${assistant.provider()}) ${err.kind}:`, err.cause && (err.cause.status || ''), err.cause && err.cause.message);
        // a short, non-secret reason so the cause can be seen without the server logs:
        // the AI service's HTTP status, or "timeout"
        const c = err.cause || {};
        const reason = c.status ? `upstream_${c.status}` : /abort|timeout/i.test(`${c.name} ${c.message}`) ? 'timeout' : 'other';
        return res.status(err.kind === 'failed' ? 502 : 503).json({ error: why, reason });
    }
}));

module.exports = router;
