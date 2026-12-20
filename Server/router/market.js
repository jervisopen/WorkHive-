// The marketplace: jobs, proposals, contracts (projects), and what is left of escrow payments.
// Every route answers JSON; errors are { error } in plain words, sometimes with a `code`.
//
// New projects (flow 'direct', see lib/lifecycle.js) never take money through WorkHive:
//   accept proposal -> active -> (freelancer submits) delivered -> (client completes) completed.
// Older escrow contracts keep working until they close (pay if they already have a provider
// order or invoice, release, refund, cancel, webhook, crypto IPN). Escrow modes for those:
//   route   (default) Razorpay Route. The freelancer's share sat in a transfer ON HOLD until release.
//   tracked The payment landed in the platform's Razorpay account and the app records who is owed.
// Crypto (NOWPayments) is always "tracked".
const express = require('express');
const jwt = require('jsonwebtoken');
const authenticate = require('../middleware/authenticate');
const User = require('../model/userSchema');
const { looksAbusive } = require('../lib/moderation');
const Job = require('../model/FJSchema');
const Proposal = require('../model/proposalSchema');
const Contract = require('../model/contractSchema');
const razorpay = require('../lib/razorpay');
const nowpayments = require('../lib/nowpayments');
const testMoney = require('../lib/testMoney'); // TEMPORARY
const wallet = require('../lib/wallet');
const { notify, nameOf, q } = require('../lib/notify');
const { isLegacy, isUntouchedLegacy, isPayableLegacy, untouchedFilter, switchUpdate, switchUntouched } = require('../lib/lifecycle');

const router = express.Router();

// ------------------------------------------------------------ helpers
const escrowMode = () => (process.env.ESCROW_MODE === 'tracked' ? 'tracked' : 'route');
const feePercent = () => Math.min(50, Math.max(0, Number(process.env.PLATFORM_FEE_PERCENT || 0)));
const siteUrl = (req) => (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const apiUrl = (req) => (process.env.API_PUBLIC_URL || siteUrl(req) + (process.env.VERCEL ? '/api' : '')).replace(/\/$/, '');
const toPaise = (rupees) => Math.round(Number(rupees) * 100);
const isId = (id) => /^[a-f0-9]{24}$/i.test(String(id || ''));
const fail = (res, status, error, extra) => res.status(status).json({ error, ...(extra || {}) });
const PEOPLE = 'name firstName lastName special stars img';
const PROFILE_GLANCE = 'profile.headline profile.skills profile.rate profile.rateType profile.availability profile.location profile.portfolio.title';

const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((err) => {
    console.log('market error', req.method, req.path, err && (err.detail || err.message));
    if (err && err.provider) return fail(res, 502, `The payment provider said: ${err.message}`);
    return fail(res, 500, "Something went wrong on our side. Please try again.");
});
const optionalUser = async (req) => {
    try {
        const token = req.cookies && req.cookies.jwtoken1; if (!token) return null;
        const v = jwt.verify(token, process.env.SECRET_KEY);
        return await User.findOne({ _id: v._id, 'tokens.token': token });
    } catch (e) { return null; }
};
const roleIn = (contract, userId) => {
    const id = String(userId), c = String(contract.client._id || contract.client), f = String(contract.freelancer._id || contract.freelancer);
    return id === c ? 'client' : id === f ? 'freelancer' : null;
};
const log = (contract, by, type, note) => contract.events.push({ by, type, note });
// Each side does its own things. An account with no side yet (made before the split) may do both.
const SIDE_RULES = {
    client: "Only client accounts can do this. Log in with a client account to hire.",
    freelancer: "Only freelancer accounts can do this. Log in with a freelancer account to find work.",
};
const onSide = (user, side) => !user.role || user.role === side;
const needSide = (side) => (req, res, next) => (onSide(req.rootUser, side) ? next() : fail(res, 403, SIDE_RULES[side], { role: req.rootUser.role }));

// Money arrived (from checkout, a webhook or an IPN, whichever is first). One atomic update that
// only matches an unpaid contract, so two arrivals at the same moment can't both count.
// Returns the contract as it now is.
const markFunded = async (contract, method, by = 'system', extra = {}) => {
    // say where the money actually is: only Route holds it at Razorpay for the freelancer
    // (Route's hold exists only once Razorpay has made the transfer, which the webhook records)
    const note = method === 'test' ? 'Paid with test money (pretend money, nothing was charged)'
        : method === 'crypto' ? "Paid in crypto to WorkHive's NOWPayments account; WorkHive settles the payout by hand after release"
        : contract.escrow === 'route' ? "Paid with Razorpay; Razorpay holds the freelancer's share once it confirms the transfer"
        : "Paid to WorkHive's own Razorpay account; WorkHive settles the payout by hand after release";
    const updated = await Contract.findOneAndUpdate(
        { _id: contract._id, status: 'awaiting_payment' },
        { $set: { status: 'in_escrow', method, payout: 'held', ...extra }, $push: { events: { by, type: 'funded', note, at: new Date() } } },
        { new: true },
    );
    return updated || Contract.findById(contract._id);
};
// Is this captured Razorpay payment really the full price of this contract?
const paymentMatches = (pay, contract) => pay && Number(pay.amount) === Number(contract.amount) && String(pay.currency || 'INR') === 'INR';
// the Route transfer that holds the freelancer's share, once Razorpay has made it
const findTransfer = async (contract) => {
    if (contract.razorpay.transferId || !contract.razorpay.paymentId) return contract.razorpay.transferId;
    const items = await razorpay.paymentTransfers(contract.razorpay.paymentId);
    const t = items.find((x) => x.notes && x.notes.contract === String(contract._id)) || items[0];
    if (t) { contract.razorpay.transferId = t.id; await contract.save(); }
    return t && t.id;
};
// Money actions claim the contract first, in one database step, so a double click, or a release
// and a refund at the same moment, can't both go through. A claim older than two minutes is taken
// to be from a request that died, and can be taken over.
const CLAIM_MS = 2 * 60 * 1000;
const claim = (id, statuses, action) => Contract.findOneAndUpdate(
    { _id: id, status: { $in: statuses }, $or: [{ busy: null }, { busy: { $exists: false } }, { busyAt: { $lt: new Date(Date.now() - CLAIM_MS) } }] },
    { $set: { busy: action, busyAt: new Date() } },
    { new: true },
).populate('client freelancer', PEOPLE + ' email phone payout');
const unclaim = (id) => Contract.updateOne({ _id: id }, { $set: { busy: null }, $unset: { busyAt: 1 } });
// Run `work` while holding the claim; the claim is always given back, even if the provider fails.
const withClaim = async (res, id, statuses, action, busyMessage, work) => {
    const c = await claim(id, statuses, action);
    if (!c) {
        const now = await Contract.findById(id).lean();
        if (now && statuses.includes(now.status) && now.busy) return fail(res, 409, busyMessage);
        return null; // the caller explains why the status no longer allows it
    }
    try {
        return await work(c);
    } finally {
        await unclaim(id);
    }
};
// A captured payment for a contract that can no longer take it (called off, already paid by
// another payment, or a project that takes no payments) is sent straight back, so nobody is ever
// charged for nothing. Each payment is sent back once, however many times its callback arrives.
const strayWhy = (c) => (c.flow === 'direct' ? 'for a project that takes no payments through WorkHive' : c.status === 'cancelled' ? 'after the contract was called off' : c.status === 'awaiting_payment' ? 'for a contract that never opened a checkout' : 'after the contract was already paid');
const refundStray = async (c, pay) => {
    if (!pay || !pay.id || pay.id === (c.razorpay && c.razorpay.paymentId) || pay.status !== 'captured') return false;
    const mine = await Contract.updateOne({ _id: c._id, strayRefunds: { $ne: pay.id } }, { $addToSet: { strayRefunds: pay.id } });
    if (!mine.modifiedCount) return false;   // already sent back (or being sent back) by an earlier callback
    try {
        await razorpay.refund(pay.id, Number(pay.amount), Boolean(c.escrow === 'route'));
    } catch (e) {
        await Contract.updateOne({ _id: c._id }, { $pull: { strayRefunds: pay.id } });   // let the next callback try again
        throw e;
    }
    await Contract.updateOne({ _id: c._id }, { $push: { events: { by: 'system', type: 'stray_refund', ref: pay.id, at: new Date(), note: `A payment arrived ${strayWhy(c)}; it was refunded automatically.` } } });
    return true;
};
// Record a provider event once, however many times its callback arrives.
const logOnce = (id, type, ref, note) => Contract.updateOne(
    { _id: id, events: { $not: { $elemMatch: { type, ref } } } },
    { $push: { events: { by: 'system', type, ref, note, at: new Date() } } },
);

const NOT_YOURS = "That project doesn't exist, or it isn't one of yours.";
const withPeople = (q) => q.populate('client freelancer', PEOPLE + ' email phone payout');
const loadContract = async (req, res) => {
    if (!isId(req.params.id)) { fail(res, 404, NOT_YOURS); return null; }
    let c = await withPeople(Contract.findById(req.params.id));
    const role = c && roleIn(c, req.userId);
    // someone else's contract looks exactly like a missing one
    if (!role) { fail(res, 404, NOT_YOURS); return null; }
    // a milestone-payment project is only ever changed through router/payments.js
    if (c.flow === 'managed') { fail(res, 409, 'This project uses milestone payments. Manage it from its milestones.', { code: 'managed' }); return null; }
    // an older hire that never had a payment attempt now works like a new project
    if (isUntouchedLegacy(c)) {
        await Contract.updateOne({ _id: c._id, ...untouchedFilter() }, switchUpdate());
        c = await withPeople(Contract.findById(c._id));
    }
    return { c, role };
};
// The latest "ask for changes" that the freelancer hasn't answered with a new delivery yet.
const openChangesRequest = (events) => {
    let ask = null;
    for (const e of events || []) {
        if (e.type === 'changes_requested') ask = { note: e.note, at: e.at };
        else if (e.type === 'submitted') ask = null;
    }
    return ask;
};
const publicContract = (c) => {
    const o = c.toObject ? c.toObject() : { ...c };
    const person = (u) => u && u._id ? { _id: u._id, name: u.name, firstName: u.firstName, lastName: u.lastName, special: u.special, img: u.img, payoutReady: Boolean(u.payout && u.payout.status === 'activated') } : u;
    const { busy, busyAt, strayRefunds, ...rest } = o;   // internal bookkeeping
    return {
        ...rest,
        client: person(o.client), freelancer: person(o.freelancer),
        crypto: o.crypto && (o.crypto.status || o.crypto.payCurrency) ? { status: o.crypto.status, payCurrency: o.crypto.payCurrency } : undefined,
        flow: o.flow || null,
        legacy: isLegacy(o),
        deliveredAt: o.deliveredAt || null,
        completedAt: o.completedAt || null,
        changesRequest: o.flow === 'direct' ? openChangesRequest(o.events) : null,
    };
};
// What an older escrow-only action says when it is asked of a project that takes no payments.
const NOT_ESCROW = {
    pay: "This project doesn't take payments through WorkHive, so there is nothing to pay here. Agree payment directly with the freelancer.",
    release: "This project doesn't take payments through WorkHive, so there is nothing to release. When the work is delivered, mark the project complete instead.",
    refund: "This project doesn't take payments through WorkHive, so there is nothing to refund. To stop the work before it is delivered, call the project off instead.",
    payout: "Payout accounts aren't needed any more: projects on WorkHive don't take payments through the site.",
};
const notEscrow = (res, kind) => fail(res, 409, NOT_ESCROW[kind], { code: 'not_escrow' });
// Older contracts that may still be paid: unfunded, and a checkout was already opened for them.
const payableLegacy = (c) => isPayableLegacy(c) && !isUntouchedLegacy(c);

// ------------------------------------------------------------ jobs
const clean = (v, max) => String(v == null ? '' : v).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const list = (v, maxItems, maxLen) => (Array.isArray(v) ? v : String(v || '').split(','))
    .map((x) => clean(x, maxLen)).filter(Boolean).filter((x, i, a) => a.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i).slice(0, maxItems);
const pick = (v, options) => (options.includes(v) ? v : undefined);
// Turn a posted form into a job, and say what is wrong with it. Nothing misleading gets published:
// a real description, a budget that is a number in a sensible range, a deadline in the future.
const jobFromBody = (b) => {
    const problems = [];
    const title = clean(b.title, 120), description = clean(b.description, 8000);
    if (title.length < 8) problems.push('give the job a title of at least 8 characters');
    if (description.length < 50) problems.push('describe the work in at least 50 characters');
    const rupees = Number(String(b.budget != null ? b.budget : b.price || '').replace(/[,₹\s]/g, ''));
    const payType = pick(b.payType, ['fixed', 'hourly']) || 'fixed';
    const [min, max] = payType === 'hourly' ? [100, 50000] : [100, 10000000];
    if (!Number.isFinite(rupees) || rupees < min || rupees > max) problems.push(payType === 'hourly' ? 'set an hourly rate between ₹100 and ₹50,000' : 'set a budget between ₹100 and ₹1,00,00,000');
    let deadline;
    if (b.deadline) {
        deadline = new Date(b.deadline);
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const yearOut = new Date(today); yearOut.setFullYear(yearOut.getFullYear() + 1);
        if (Number.isNaN(deadline.getTime()) || deadline < today || deadline > yearOut) problems.push('pick an application deadline between today and a year from now');
    }
    const openings = b.openings ? Math.round(Number(b.openings)) : 1;
    if (!Number.isFinite(openings) || openings < 1 || openings > 50) problems.push('the number of freelancers must be between 1 and 50');
    const workplace = pick(b.workplace, ['remote', 'hybrid', 'onsite']) || 'remote';
    const location = clean(b.location, 120);
    if (workplace !== 'remote' && location.length < 2) problems.push('say where the work happens for hybrid or on-site jobs');
    if (looksAbusive(title, description, b.responsibilities, b.deliverables)) problems.push("remove the sexual or abusive wording: WorkHive is for professional work only");
    return {
        problems,
        job: {
            title, description, category: clean(b.category, 80), duration: clean(b.duration, 60), image: clean(b.image, 500) || undefined,
            price: Number.isFinite(rupees) ? String(Math.round(rupees)) : '', budget: Number.isFinite(rupees) ? Math.round(rupees * 100) : undefined, payType,
            responsibilities: clean(b.responsibilities, 4000), skills: list(b.skills, 15, 40), qualifications: clean(b.qualifications, 2000),
            experienceLevel: pick(b.experienceLevel, ['entry', 'intermediate', 'expert']), workplace, location: workplace === 'remote' ? '' : location,
            deadline, openings, deliverables: clean(b.deliverables, 3000), instructions: clean(b.instructions, 2000),
        },
    };
};
// Posting a job: the signed-in user becomes its owner, so proposals reach them.
router.post('/Jobs', wrap(async (req, res) => {
    const user = await optionalUser(req);
    if (!user) return fail(res, 401, 'Log in to post a job.');
    if (!onSide(user, 'client')) return fail(res, 403, "Freelancer accounts can't post jobs. Log in with a client account to hire.", { role: user.role });
    const { job, problems } = jobFromBody(req.body || {});
    if (problems.length) return fail(res, 422, `Please fix: ${problems.join('; ')}.`, { problems });
    const saved = await new Job({ ...job, date: new Date().toISOString().slice(0, 10), postedBy: user._id, status: 'open' }).save();
    res.status(201).json(saved);
}));

// What the signed-in user can do on a job page
router.get('/jobs/:id/me', authenticate, wrap(async (req, res) => {
    if (!isId(req.params.id)) return fail(res, 404, "That job doesn't exist.");
    const job = await Job.findOne({ _id: req.params.id, deletedAt: null }).lean(); if (!job) return fail(res, 404, "That job doesn't exist.");
    const owner = String(job.postedBy || '') === String(req.userId);
    const mine = owner ? null : await Proposal.findOne({ job: job._id, freelancer: req.userId }).sort({ createdAt: -1 }).lean();
    const count = owner ? await Proposal.countDocuments({ job: job._id, status: 'pending' }) : undefined;
    res.json({ role: req.rootUser.role || null, owner, open: job.status !== 'hired' && job.status !== 'closed', takesProposals: Boolean(job.postedBy), proposal: mine && { _id: mine._id, status: mine.status, amount: mine.amount }, pending: count });
}));

router.post('/jobs/:id/close', authenticate, wrap(async (req, res) => {
    if (!isId(req.params.id)) return fail(res, 404, "That job doesn't exist.");
    const job = await Job.findById(req.params.id); if (!job) return fail(res, 404, "That job doesn't exist.");
    if (String(job.postedBy) !== String(req.userId)) return fail(res, 403, "Only the person who posted this job can close it.");
    const closed = await Job.findOneAndUpdate({ _id: job._id, postedBy: req.userId, deletedAt: null, status: { $ne: 'hired' } }, { $set: { status: 'closed' } }, { new: true });
    if (!closed) return fail(res, 409, "This job is already hired or removed.");
    await Proposal.updateMany({ job: job._id, status: 'pending' }, { status: 'declined' });
    res.json(closed);
}));

router.delete('/jobs/:id', authenticate, needSide('client'), wrap(async (req, res) => {
    if (!isId(req.params.id)) return fail(res, 404, "That job doesn't exist.");
    const job = await Job.findById(req.params.id).lean();
    if (!job) return fail(res, 404, "That job doesn't exist.");
    if (String(job.postedBy) !== String(req.userId)) return fail(res, 403, "Only the person who posted this job can delete it.");
    if (!job.deletedAt) {
        if (job.status === 'hired' || await Contract.exists({ job: job._id, status: { $nin: ['completed', 'cancelled', 'released', 'refunded'] } })) {
            return fail(res, 409, "This job has a hire or an ongoing project. Finish or call off the project first.");
        }
        // Claim the job atomically against hiring. Keep the reference for proposals and project history.
        const removed = await Job.updateOne({ _id: job._id, postedBy: req.userId, deletedAt: null, status: { $ne: 'hired' } }, { $set: { status: 'closed', deletedAt: new Date() } });
        if (!removed.modifiedCount && !(await Job.exists({ _id: job._id, deletedAt: { $ne: null } }))) return fail(res, 409, "This job changed while you were deleting it. Refresh your dashboard.");
    }
    // Also finish this step on retries if a previous request stopped after removing the listing.
    await Proposal.updateMany({ job: job._id, status: 'pending' }, { $set: { status: 'declined' } });
    res.json({ deleted: true });
}));

// ------------------------------------------------------------ proposals
router.post('/jobs/:id/proposals', authenticate, needSide('freelancer'), wrap(async (req, res) => {
    if (!isId(req.params.id)) return fail(res, 404, "That job doesn't exist.");
    const job = await Job.findOne({ _id: req.params.id, deletedAt: null }); if (!job) return fail(res, 404, "That job doesn't exist.");
    if (!job.postedBy) return fail(res, 409, "This job was posted before proposals were possible, so it can't take one.");
    if (String(job.postedBy) === String(req.userId)) return fail(res, 409, "You posted this job, so you can't send a proposal for it.");
    if (job.status === 'hired' || job.status === 'closed') return fail(res, 409, "This job isn't taking proposals any more.");
    if (job.deadline && new Date(job.deadline) < new Date(new Date().toDateString())) return fail(res, 409, "The deadline for proposals on this job has passed.");
    const b = req.body || {};
    const rupees = Number(b.amount), coverLetter = String(b.coverLetter || '').trim(), duration = String(b.duration || '').trim().slice(0, 80);
    if (!Number.isFinite(rupees) || rupees < 100 || rupees > 1000000) return fail(res, 422, 'Enter an amount between ₹100 and ₹10,00,000.');
    if (coverLetter.length < 30) return fail(res, 422, 'Tell them a little more: at least 30 characters about how you would do the work.');
    if (await Proposal.findOne({ job: job._id, freelancer: req.userId, status: { $in: ['pending', 'accepted'] } })) return fail(res, 409, 'You have already sent a proposal for this job.');
    // the advance: 10-50% of the price, released as soon as the client pays (30% if not given)
    const advancePct = b.advancePct == null || b.advancePct === '' ? 30 : Number(b.advancePct);
    if (!Number.isInteger(advancePct) || advancePct < 10 || advancePct > 50) return fail(res, 422, 'Choose an advance between 10% and 50%.');
    let p;
    try {
        p = await new Proposal({ job: job._id, freelancer: req.userId, client: job.postedBy, amount: toPaise(rupees), duration, coverLetter: coverLetter.slice(0, 4000), advancePct }).save();
    } catch (err) {
        if (err && err.code === 11000) return fail(res, 409, 'You have already sent a proposal for this job.');
        throw err;
    }
    // A delete can happen between checking the job and saving the proposal.
    if (await Job.exists({ _id: job._id, deletedAt: { $ne: null } })) {
        await Proposal.updateOne({ _id: p._id, status: 'pending' }, { $set: { status: 'declined' } });
        return fail(res, 409, "This job was removed while you were sending your proposal.");
    }
    await notify(job.postedBy, { side: 'client', kind: 'proposal', title: 'New proposal', body: `${await nameOf(req.userId)} sent a proposal for ${q(job.title)} at ₹${rupees.toLocaleString('en-IN')}. Take a look.`, link: '/Dashboard', key: `proposal:${p._id}` });
    res.status(201).json(p);
}));

const loadProposal = async (req, res, as) => {
    if (!isId(req.params.id)) { fail(res, 404, "That proposal doesn't exist."); return null; }
    const p = await Proposal.findById(req.params.id); if (!p) { fail(res, 404, "That proposal doesn't exist."); return null; }
    const who = as === 'client' ? p.client : p.freelancer;
    if (String(who) !== String(req.userId)) { fail(res, 403, "This proposal isn't yours to change."); return null; }
    if (p.status !== 'pending') { fail(res, 409, `This proposal was already ${p.status}.`); return null; }
    return p;
};
router.post('/proposals/:id/withdraw', authenticate, wrap(async (req, res) => {
    const p = await loadProposal(req, res, 'freelancer'); if (!p) return;
    p.status = 'withdrawn'; await p.save(); res.json(p);
}));
router.post('/proposals/:id/decline', authenticate, wrap(async (req, res) => {
    const p = await loadProposal(req, res, 'client'); if (!p) return;
    p.status = 'declined'; await p.save();
    const job = await Job.findById(p.job).select('title').lean();
    await notify(p.freelancer, { side: 'freelancer', kind: 'proposal_declined', title: 'Proposal not selected', body: `${await nameOf(p.client)} chose another freelancer for ${q(job && job.title)}. The next one could be yours.`, key: `proposal_declined:${p._id}` });
    res.json(p);
}));
// Hiring: the proposal is claimed first, then the job, each in one database step, so a double
// click, or two proposals on the same job accepted at the same moment, make exactly one project.
// Accepting a proposal that is already accepted answers with its project (`unchanged: true`).
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
router.post('/proposals/:id/accept', authenticate, needSide('client'), wrap(async (req, res) => {
    if (!isId(req.params.id)) return fail(res, 404, "That proposal doesn't exist.");
    const before = await Proposal.findById(req.params.id).lean();
    if (!before) return fail(res, 404, "That proposal doesn't exist.");
    if (String(before.client) !== String(req.userId)) return fail(res, 403, "This proposal isn't yours to change.");
    const projectFor = async () => {
        // the request that claimed the proposal may still be creating the project: give it a moment
        for (let i = 0; i < 30; i++) {
            const c = await withPeople(Contract.findOne({ proposal: before._id }));
            if (c) return c;
            const now = await Proposal.findById(before._id).lean();
            if (!now || now.status !== 'accepted') return null;
            await sleep(100);
        }
        return null;
    };
    const p = await Proposal.findOneAndUpdate({ _id: before._id, status: 'pending' }, { $set: { status: 'accepted' } }, { new: true });
    if (!p) {
        const now = await Proposal.findById(before._id).lean();
        if (now && now.status === 'accepted') {
            const c = await projectFor();
            if (c) return res.json({ ...publicContract(c), unchanged: true });
            return fail(res, 409, 'This proposal is being accepted right now. Refresh the page in a moment.');
        }
        const was = { declined: 'declined', withdrawn: 'withdrawn by the freelancer' }[now && now.status] || 'closed';
        return fail(res, 409, `This proposal was already ${was}, so it can't be accepted. Pick another proposal, or post the job again.`);
    }
    const job = await Job.findOneAndUpdate({ _id: p.job, deletedAt: null, status: { $nin: ['hired', 'closed'] } }, { $set: { status: 'hired' } }, { new: true });
    if (!job) {
        await Proposal.updateOne({ _id: p._id, status: 'accepted' }, { $set: { status: 'declined' } });
        return fail(res, 409, 'This job has already been filled or closed, so no one else can be hired for it.');
    }
    let contract;
    try {
        contract = await new Contract({
            job: job._id, proposal: p._id, client: p.client, freelancer: p.freelancer, title: job.title,
            amount: p.amount, fee: 0, status: 'active', flow: 'direct',
            events: [{ by: 'client', type: 'hired', note: 'Proposal accepted' }],
        }).save();
    } catch (err) {
        // put things back as they were, so the client can simply try again
        await Job.updateOne({ _id: job._id, status: 'hired' }, { $set: { status: 'open' } });
        await Proposal.updateOne({ _id: p._id, status: 'accepted' }, { $set: { status: 'pending' } });
        throw err;
    }
    await Proposal.updateMany({ job: job._id, status: 'pending', _id: { $ne: p._id } }, { status: 'declined' });
    await notify(p.freelancer, { side: 'freelancer', kind: 'hired', title: "You're hired", body: `${await nameOf(p.client)} hired you for ${q(job.title)}. Congratulations!`, key: `hired:${contract._id}` });
    res.status(201).json(publicContract(await withPeople(Contract.findById(contract._id))));
}));

// ------------------------------------------------------------ public settings
// What the Pricing and policy pages state: the real fee and which payment methods are on. No secrets.
router.get('/public/config', (req, res) => {
    res.json({ feePercent: feePercent(), currency: 'INR', hold: escrowMode(), testMoney: testMoney.on(), assistant: Boolean(process.env.NVIDIA_API_KEY || process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY), payments: { razorpay: razorpay.configured(), crypto: nowpayments.configured() } });
});

// ------------------------------------------------------------ the dashboard, both sides
router.get('/dashboard', authenticate, wrap(async (req, res) => {
    const uid = req.userId;
    // older hires of this person that never had a payment attempt now work like new projects
    await switchUntouched(Contract, { $or: [{ client: uid }, { freelancer: uid }] });
    const jobs = await Job.find({ postedBy: uid, deletedAt: null }).sort({ createdAt: -1 }).lean();
    const [received, sent, contracts] = await Promise.all([
        // a client weighs a proposal with the freelancer's public profile beside it (the same fields
        // their public profile page shows; never contact details)
        Proposal.find({ job: { $in: jobs.map((j) => j._id) } }).populate('freelancer', PEOPLE + ' deleted ' + PROFILE_GLANCE).sort({ createdAt: -1 }).lean(),
        // a freelancer sees who the client is, by name only
        Proposal.find({ freelancer: uid }).populate('job', 'title price category status deletedAt').populate('client', 'name firstName lastName deleted').sort({ createdAt: -1 }).lean(),
        Contract.find({ $or: [{ client: uid }, { freelancer: uid }] }).populate('client freelancer', PEOPLE + ' payout').sort({ updatedAt: -1 }),
    ]);
    res.json({
        me: req.rootUser.toPublic(),
        config: { razorpay: razorpay.configured(), razorpayKeyId: razorpay.keyId(), crypto: nowpayments.configured(), escrow: escrowMode(), feePercent: feePercent(), testMoney: testMoney.on() },
        jobs, proposalsReceived: received, proposalsSent: sent, contracts: contracts.map(publicContract),
    });
}));

router.get('/contracts/:id', authenticate, wrap(async (req, res) => {
    const r = await loadContract(req, res); if (!r) return;
    res.json({ ...publicContract(r.c), role: r.role });
}));

// ------------------------------------------------------------ TEMPORARY: paying in with test money
// No provider, no bank account: the contract is marked as funded with pretend money.
router.post('/contracts/:id/pay/test', authenticate, needSide('client'), wrap(async (req, res) => {
    if (!testMoney.on()) return fail(res, 404, 'Test money is switched off.');
    const r = await loadContract(req, res); if (!r) return; const { c, role } = r;
    if (role !== 'client') return fail(res, 403, 'Only the client pays for a contract.');
    if (!isLegacy(c)) return notEscrow(res, 'pay');
    const done = await withClaim(res, c._id, ['awaiting_payment'], 'pay', 'Checkout is already open for this contract. Try again in a moment.', async (x) => {
        x.busy = null; x.escrow = 'test'; await x.save();
        const funded = await markFunded(x, 'test', 'client');
        return res.json(publicContract(funded));
    });
    if (done === null) return fail(res, 409, 'This contract is already paid for.');
}));

// ------------------------------------------------------------ paying in: Razorpay
router.post('/contracts/:id/pay/razorpay', authenticate, needSide('client'), wrap(async (req, res) => {
    const r = await loadContract(req, res); if (!r) return; const { c, role } = r;
    if (role !== 'client') return fail(res, 403, 'Only the client pays for a contract.');
    if (!isLegacy(c)) return notEscrow(res, 'pay');
    if (!payableLegacy(c)) return fail(res, 409, 'This contract is already paid for, or it was called off.');
    if (!razorpay.configured()) return fail(res, 503, "Card and UPI payments aren't switched on yet.");
    // One order per contract. Opening checkout again reuses it, so an earlier attempt that is paid
    // later still matches, and the client can never be charged twice for the same contract. Two
    // quick clicks: the second waits for the first to finish making the order, then shares it.
    if (!(await claim(c._id, ['awaiting_payment'], 'pay'))) {
        for (let i = 0; i < 20; i++) {
            const now = await Contract.findById(c._id).lean();
            if (!now || now.status !== 'awaiting_payment') return fail(res, 409, 'This contract is already paid for.');
            if (!now.busy && now.razorpay && now.razorpay.orderId) {
                const me = await User.findById(req.userId).lean();
                return res.json({ keyId: razorpay.keyId(), orderId: now.razorpay.orderId, amount: now.amount, currency: 'INR', description: now.title, prefill: { name: me.name, email: me.email, contact: String(me.phone || '') } });
            }
            if (!now.busy) break;   // the other click gave up (for example no payout account): answer for ourselves
            await sleep(250);
        }
        if (!(await claim(c._id, ['awaiting_payment'], 'pay'))) return fail(res, 409, 'Checkout is already opening for this contract. Try again in a moment.');
    }
    try {
    let order = null, replaced = null;
    const old = c.razorpay.orderId;
    if (old) {
        // never make a second order just because Razorpay couldn't be asked about the first one
        try { order = await razorpay.fetchOrder(old); } catch (e) {
            return fail(res, 502, "We couldn't reach Razorpay just now, so checkout didn't open. Try again in a minute; you haven't been charged.");
        }
        if (order.status === 'paid') {
            const pay = (await razorpay.orderPayments(order.id)).find((x) => x.status === 'captured');
            if (pay && paymentMatches(pay, c)) await markFunded(c, 'razorpay', 'system', { 'razorpay.paymentId': pay.id });
            return fail(res, 409, 'This contract is already paid for.');
        }
        if (Number(order.amount) !== Number(c.amount)) { replaced = old; order = null; }
    }
    if (!order) {
        // a new order: with Route, the freelancer's share is held for their payout account
        const mode = escrowMode();
        let holdFor = null;
        if (mode === 'route') {
            const p = c.freelancer.payout || {};
            if (!p.accountId || p.status !== 'activated') return fail(res, 409, `Card and UPI payment isn't available for this older project, because ${c.freelancer.firstName || c.freelancer.name} has no payout account to hold the money for. You can call the project off instead.`, { code: 'payout_not_ready' });
            holdFor = { account: p.accountId, amount: c.amount - c.fee, notes: { contract: String(c._id) } };
        }
        order = await razorpay.createOrder({ amount: c.amount, receipt: String(c._id), notes: { contract: String(c._id) }, holdFor });
        // the old order's ID is kept, so a late payment to it is still matched to this contract
        if (replaced) c.events.push({ by: 'system', type: 'checkout', ref: replaced, note: `Razorpay order ${replaced} was replaced by ${order.id} because its amount no longer matched.`, at: new Date() });
        c.razorpay.orderId = order.id; c.escrow = mode;
    }
    c.events.push({ by: 'client', type: 'checkout', ref: order.id, note: 'Razorpay checkout opened', at: new Date() }); c.busy = 'pay'; await c.save();
    const me = await User.findById(req.userId).lean();
    res.json({ keyId: razorpay.keyId(), orderId: order.id, amount: c.amount, currency: 'INR', description: c.title, prefill: { name: me.name, email: me.email, contact: String(me.phone || '') } });
    } finally {
        await unclaim(c._id);
    }
}));

router.post('/contracts/:id/pay/razorpay/verify', authenticate, wrap(async (req, res) => {
    const r = await loadContract(req, res); if (!r) return; const { c, role } = r;
    if (role !== 'client') return fail(res, 403, 'Only the client pays for a contract.');
    if (!isLegacy(c)) return notEscrow(res, 'pay');
    const { razorpay_payment_id: pid, razorpay_signature: sig } = req.body || {};
    if (!c.razorpay.orderId || !pid || !razorpay.checkoutSignatureOk(c.razorpay.orderId, pid, sig)) return fail(res, 400, "We couldn't confirm that payment. If money left your account, it will be matched automatically within a few minutes.");
    // The signature proves Razorpay made this payment for our order; also confirm it went through for the full amount.
    const pay = await razorpay.fetchPayment(pid);
    if (!paymentMatches(pay, c) || !['captured', 'authorized'].includes(pay.status)) return fail(res, 400, "That payment didn't go through for the full amount. If money left your account, Razorpay returns it automatically.");
    // Only a captured payment is money we have. An authorized one can still be dropped by the bank,
    // so it is left for the webhook (or the next check) to count once Razorpay captures it.
    if (pay.status !== 'captured') return res.status(202).json({ pending: true, message: "Your payment is being confirmed by the bank. This page will show it as paid within a few minutes; you don't need to pay again." });
    let funded = await markFunded(c, 'razorpay', 'client', { 'razorpay.paymentId': pid });
    if (funded.razorpay.paymentId !== pid) {
        await refundStray(funded, pay);
        return fail(res, 409, funded.status === 'cancelled' ? 'This hire was called off before your payment arrived, so we have refunded it. It can take 5 to 7 working days to show.' : 'This contract was already paid, so this second payment has been refunded.');
    }
    if (funded.escrow === 'route') await findTransfer(funded).catch(() => null);   // may not exist yet; the webhook fills it
    funded = await Contract.findById(c._id).populate('client freelancer', PEOPLE + ' payout');
    res.json(publicContract(funded));
}));

// Razorpay webhooks: the safety net for payments whose browser never came back
router.post('/payments/razorpay/webhook', wrap(async (req, res) => {
    if (!razorpay.webhookSignatureOk(req.rawBody, req.get('x-razorpay-signature'))) return fail(res, 400, 'Bad signature');
    const ev = req.body || {}, pl = ev.payload || {};
    const pay = pl.payment && pl.payment.entity;
    const order = pl.order && pl.order.entity;
    const findFor = async () => {
        const byOrder = pay && pay.order_id && await Contract.findOne({ 'razorpay.orderId': pay.order_id });
        if (byOrder) return byOrder;
        const id = (order && order.notes && order.notes.contract) || (pay && pay.notes && pay.notes.contract);
        return id && isId(id) ? Contract.findById(id) : null;
    };
    if (ev.event === 'payment.captured' || ev.event === 'order.paid') {
        let c = pay && pay.id && await findFor();
        if (c) {
            const captured = { ...pay, status: pay.status || 'captured' };
            // an older hire that never opened a checkout can't be what this payment is for
            if (isUntouchedLegacy(c)) {
                await Contract.updateOne({ _id: c._id, ...untouchedFilter() }, switchUpdate());
                c = await Contract.findById(c._id);
            }
            if (payableLegacy(c)) {
                if (paymentMatches(pay, c)) {
                    const now = await markFunded(c, 'razorpay', 'system', { 'razorpay.paymentId': pay.id, ...(pay.order_id ? { 'razorpay.orderId': pay.order_id } : {}) });
                    // called off, or paid by another payment, in the moment between: send this one back
                    if (now && now.razorpay.paymentId !== pay.id) await refundStray(now, captured).catch((e) => console.error('stray refund failed', c._id, e.message));
                } else {
                    await logOnce(c._id, 'mismatch', pay.id, `A payment of ${pay.amount} paise arrived but the contract is ${c.amount} paise; it was not counted.`);
                }
            } else if (pay.id !== c.razorpay.paymentId) {
                // the contract can't take this payment (called off, already paid, released, refunded,
                // or a project that takes no payments): it goes back to the client
                await refundStray(c, captured).catch((e) => console.error('stray refund failed', c._id, e.message));
            }
            // the same payment again (Razorpay retries, or sends both payment.captured and order.paid): nothing to do
        }
    } else if (ev.event === 'payment.failed') {
        const c = pay && pay.id && await findFor();
        if (c && payableLegacy(c)) await logOnce(c._id, 'payment_failed', pay.id, (pay.error_description || 'A payment attempt failed.').slice(0, 300));
    } else if (ev.event === 'refund.processed') {
        // a refund made in the Razorpay dashboard, not through the app
        const rf = pl.refund && pl.refund.entity;
        const c = rf && rf.payment_id && await Contract.findOne({ 'razorpay.paymentId': rf.payment_id });
        if (c && Number(rf.amount) >= Number(c.amount)) {
            const done = await Contract.findOneAndUpdate(
                { _id: c._id, status: { $in: ['in_escrow', 'submitted'] } },
                { $set: { status: 'refunded', payout: 'none', 'razorpay.refundId': rf.id }, $push: { events: { by: 'system', type: 'refunded', ref: rf.id, note: 'Refunded to the client from Razorpay', at: new Date() } } },
                { new: true },
            );
            if (done) await Job.updateOne({ _id: done.job, status: 'hired' }, { status: 'open' });
        }
    } else if (ev.event === 'transfer.processed') {
        const t = pl.transfer && pl.transfer.entity;
        const id = t && t.notes && t.notes.contract;
        if (id && isId(id)) await Contract.updateOne({ _id: id, 'razorpay.transferId': { $in: [null, undefined, ''] } }, { 'razorpay.transferId': t.id });
    } else if (/^product\.route\./.test(ev.event || '')) {
        const status = ev.event.split('.').pop(), acc = (JSON.stringify(pl).match(/acc_[A-Za-z0-9]+/) || [])[0];
        if (acc) await User.updateOne({ 'payout.accountId': acc }, { 'payout.status': status, 'payout.updatedAt': new Date() });
    }
    res.json({ ok: true });
}));

// ------------------------------------------------------------ paying in: crypto
router.post('/contracts/:id/pay/crypto', authenticate, needSide('client'), wrap(async (req, res) => {
    const r = await loadContract(req, res); if (!r) return; const { c, role } = r;
    if (role !== 'client') return fail(res, 403, 'Only the client pays for a contract.');
    if (!isLegacy(c)) return notEscrow(res, 'pay');
    if (!payableLegacy(c)) return fail(res, 409, 'This contract is already paid for, or it was called off.');
    if (!nowpayments.configured()) return fail(res, 503, "Crypto payments aren't switched on yet.");
    // an invoice already opened for this contract is used again: one invoice, one price
    if (c.crypto && c.crypto.invoiceId && c.crypto.invoiceUrl) return res.json({ url: c.crypto.invoiceUrl });
    const done = await withClaim(res, c._id, ['awaiting_payment'], 'pay', 'Checkout is already opening for this contract. Try again in a moment.', async (x) => {
        if (x.crypto.invoiceId && x.crypto.invoiceUrl) return res.json({ url: x.crypto.invoiceUrl });   // made by a click a moment ago
        const site = siteUrl(req);
        const inv = await nowpayments.createInvoice({
            amountRupees: x.amount / 100, orderId: String(x._id), description: x.title,
            ipnUrl: apiUrl(req) + '/payments/crypto/ipn', successUrl: `${site}/Dashboard?paid=crypto&contract=${x._id}`, cancelUrl: `${site}/Dashboard?contract=${x._id}`,
        });
        // an earlier invoice with no page to reuse is kept by ID, so a late payment to it still matches
        if (x.crypto.invoiceId) x.events.push({ by: 'system', type: 'checkout', ref: x.crypto.invoiceId, note: `Crypto invoice ${x.crypto.invoiceId} was replaced by ${inv.id}.`, at: new Date() });
        x.crypto.invoiceId = String(inv.id); x.crypto.invoiceUrl = inv.invoice_url; x.escrow = 'tracked';
        x.events.push({ by: 'client', type: 'checkout', ref: String(inv.id), note: 'Crypto invoice opened', at: new Date() });
        x.busy = null; await x.save();
        return res.json({ url: inv.invoice_url });
    });
    if (done === null) return fail(res, 409, 'This contract is already paid for, or it was called off.');
}));

// NOWPayments IPN: matched to the contract by our order ID (the contract's ID) and to the stored
// invoice. Only an older contract that is still waiting for this crypto payment can be funded by it.
router.post('/payments/crypto/ipn', wrap(async (req, res) => {
    if (!nowpayments.ipnSignatureOk(req.body, req.get('x-nowpayments-sig'))) return fail(res, 400, 'Bad signature');
    const b = req.body || {};
    if (!isId(b.order_id)) return res.json({ ok: true });
    const c = await Contract.findById(b.order_id); if (!c) return res.json({ ok: true });
    const pid = String(b.payment_id || ''), status = String(b.payment_status || ''), paid = nowpayments.isPaid(status);
    const waiting = payableLegacy(c) && Boolean(c.crypto && c.crypto.invoiceId);
    // the payment must be for an invoice we opened for this contract, at this contract's price
    const invoices = waiting ? [c.crypto.invoiceId, ...(c.events || []).filter((e) => e.type === 'checkout' && e.ref).map((e) => e.ref)].map(String) : [];
    const matches = b.invoice_id != null && invoices.includes(String(b.invoice_id))
        && Number(b.price_amount) === c.amount / 100 && String(b.price_currency || '').toLowerCase() === 'inr';
    if (waiting && !matches) {
        await logOnce(c._id, 'mismatch', `ipn:${pid || b.invoice_id}`, `A crypto payment update arrived that doesn't match this contract's invoice or price (invoice ${b.invoice_id || 'none'}, ${b.price_amount} ${b.price_currency}); it was not counted.`);
    } else if (waiting) {
        // still unpaid: keep the provider's latest word on this payment (only while it is unpaid,
        // so a later callback can never overwrite the payment that funded it)
        await Contract.updateOne({ _id: c._id, status: 'awaiting_payment' }, { $set: { 'crypto.paymentId': pid || c.crypto.paymentId || '', 'crypto.status': status, 'crypto.payCurrency': b.pay_currency } });
        if (status === 'partially_paid') await logOnce(c._id, 'partial', `${pid}:partial`, `Only part of the crypto payment arrived (${b.actually_paid} ${b.pay_currency}).`);
        if (paid) await markFunded(c, 'crypto');
    } else if (pid && c.crypto && c.crypto.paymentId === pid) {
        // a later status for the payment that already funded it: only while the money is still held
        if (['in_escrow', 'submitted'].includes(c.status)) await Contract.updateOne({ _id: c._id, status: { $in: ['in_escrow', 'submitted'] }, 'crypto.paymentId': pid }, { $set: { 'crypto.status': status } });
    } else if (paid && pid) {
        // money arrived for a contract that can't take it: recorded once, and owed back to the client
        const what = b.actually_paid && b.pay_currency ? ` (${b.actually_paid} ${b.pay_currency})` : '';
        await logOnce(c._id, 'stray_payment', pid, `A crypto payment${what} arrived ${strayWhy(c)}. It was not counted and will be refunded by WorkHive.`);
        if (c.flow !== 'direct' && c.status === 'cancelled') await Contract.updateOne({ _id: c._id, status: 'cancelled' }, { $set: { payout: 'refund_due' } });
    }
    res.json({ ok: true });
}));

// ------------------------------------------------------------ the work
// Every step is one conditional database update on the state it starts from, so two requests at
// the same moment can't both go through, and a repeated request changes nothing (`unchanged: true`).
const event = (by, type, note) => ({ by, type, note, at: new Date() });
const step = (id, from, update) => withPeople(Contract.findOneAndUpdate({ _id: id, ...from }, update, { new: true }));
const reload = (id) => withPeople(Contract.findById(id));
const same = (res, c) => res.json({ ...publicContract(c), unchanged: true });
const firstName = (u) => (u && (u.firstName || u.name)) || 'the other person';
const LEGACY_STEP = { code: 'legacy' };

// The links a delivery comes with: plain web addresses only, so a link can't run script in the
// client's browser (javascript:, data:) or carry a login (user:password@host).
const { deliveryLinks } = require('../lib/links');

// The freelancer hands in the work: active -> delivered (older contracts: in_escrow -> submitted).
router.post('/contracts/:id/submit', authenticate, wrap(async (req, res) => {
    const r = await loadContract(req, res); if (!r) return; const { c, role } = r;
    if (role !== 'freelancer') return fail(res, 403, 'Only the freelancer submits the work. If you are waiting for it, send them a message.');
    const note = clean(req.body && req.body.note, 2000);
    const got = deliveryLinks(req.body && req.body.links);
    if (got.error) return fail(res, 422, got.error, { field: 'links', index: got.index });
    const { links } = got;
    if (!note && !links.length) return fail(res, 422, 'Add a link to the work, or a note saying where to find it.', { field: 'links' });
    const submitted = { ...event('freelancer', 'submitted', note || 'Work submitted'), ...(links.length ? { links } : {}) };
    const keep = { submission: note, submissionLinks: links };
    if (c.flow === 'direct') {
        const done = await step(c._id, { flow: 'direct', status: 'active' }, { $set: { status: 'delivered', deliveredAt: new Date(), ...keep }, $push: { events: submitted } });
        if (done) {
            await notify(c.client._id || c.client, { side: 'client', kind: 'work_sent', title: 'Work delivered', body: `${await nameOf(c.freelancer._id || c.freelancer)} delivered ${q(c.title)}. Have a look.` });
            return res.json(publicContract(done));
        }
        const now = await reload(c._id);
        if (now.status === 'delivered') return same(res, now);
        return fail(res, 409, now.status === 'completed' ? 'This project is already complete, so there is nothing more to submit.' : "This project was called off, so the work can't be submitted. Message the client if you want to pick it up again.");
    }
    // an older escrow contract: the work is submitted once the money is held
    const done = await step(c._id, { status: 'in_escrow', flow: { $ne: 'direct' } }, { $set: { status: 'submitted', ...keep }, $push: { events: submitted } });
    if (done) return res.json(publicContract(done));
    const now = await reload(c._id);
    if (now.status === 'submitted') return same(res, now);
    const why = {
        awaiting_payment: "Wait until the client has paid for this older project. You'll see it on this page when they have.",
        released: 'The payment for this contract has already been released, so it is finished.',
        refunded: "This contract was refunded, so the work can't be submitted.",
        cancelled: "This contract was called off, so the work can't be submitted.",
    }[now.status] || "The work can't be submitted right now. Refresh the page and try again.";
    return fail(res, 409, why);
}));

// The client sends delivered work back: delivered -> active, with a note saying what to change.
router.post('/contracts/:id/changes', authenticate, wrap(async (req, res) => {
    const r = await loadContract(req, res); if (!r) return; const { c, role } = r;
    if (role !== 'client') return fail(res, 403, 'Only the client can ask for changes.');
    if (c.flow !== 'direct') return fail(res, 409, "This is an older project (from before 19 Dec 2026), so it has no review step. Message the freelancer about changes, then release the payment when you're happy.", LEGACY_STEP);
    const raw = String((req.body && req.body.note) || '');
    const note = clean(raw, 2000);
    if (!note) return fail(res, 422, 'Say what needs to change, so the freelancer knows what to do next.', { field: 'note' });
    if (raw.trim().length > 2000) return fail(res, 422, 'Keep the note under 2,000 characters. Send longer details as a message.', { field: 'note' });
    const done = await step(c._id, { flow: 'direct', status: 'delivered' }, { $set: { status: 'active' }, $push: { events: event('client', 'changes_requested', note) } });
    if (done) {
        await notify(c.freelancer._id || c.freelancer, { side: 'freelancer', kind: 'changes', title: 'Changes requested', body: `${await nameOf(c.client._id || c.client)} asked for changes on ${q(c.title)}. Their notes are on your dashboard.` });
        return res.json(publicContract(done));
    }
    const now = await reload(c._id);
    if (now.status === 'active' && openChangesRequest(now.events)) return same(res, now);
    const why = {
        active: `${firstName(now.freelancer)} hasn't delivered the work yet, so there is nothing to review. You can ask for changes once it is submitted.`,
        completed: 'This project is already complete, so changes can no longer be asked for here. Message the freelancer instead.',
        cancelled: 'This project was called off.',
    }[now.status] || 'Changes can\'t be asked for right now. Refresh the page and try again.';
    return fail(res, 409, why);
}));

// The client accepts the delivered work: delivered -> completed. No money moves: this never calls
// Razorpay, NOWPayments, the wallet, a refund or a transfer.
router.post('/contracts/:id/complete', authenticate, wrap(async (req, res) => {
    const r = await loadContract(req, res); if (!r) return; const { c, role } = r;
    if (role !== 'client') return fail(res, 403, 'Only the client marks the project complete.');
    if (c.flow !== 'direct') return fail(res, 409, 'This is an older project (from before 19 Dec 2026). To finish it, release the payment.', LEGACY_STEP);
    const done = await step(c._id, { flow: 'direct', status: 'delivered' }, { $set: { status: 'completed', completedAt: new Date() }, $push: { events: event('client', 'completed', 'Marked complete') } });
    if (done) {
        await notify(c.freelancer._id || c.freelancer, { side: 'freelancer', kind: 'approved', title: 'Project complete', body: `${await nameOf(c.client._id || c.client)} marked ${q(c.title)} complete. Nicely done.` });
        return res.json(publicContract(done));
    }
    const now = await reload(c._id);
    if (now.status === 'completed') return same(res, now);
    const why = {
        active: `Wait until the work has been delivered. You can mark the project complete once ${firstName(now.freelancer)} submits it.`,
        cancelled: "This project was called off, so it can't be marked complete.",
    }[now.status] || "The project can't be marked complete right now. Refresh the page and try again.";
    return fail(res, 409, why);
}));

// ------------------------------------------------------------ older escrow contracts: the money out
router.post('/contracts/:id/release', authenticate, wrap(async (req, res) => {
    const r = await loadContract(req, res); if (!r) return; const { role } = r;
    if (role !== 'client') return fail(res, 403, 'Only the client releases the payment.');
    if (!isLegacy(r.c)) return notEscrow(res, 'release');
    const done = await withClaim(res, r.c._id, ['in_escrow', 'submitted'], 'release', 'This payment is already being released or refunded.', async (c) => {
    if (c.method === 'razorpay' && c.escrow === 'route') {
        const tid = await findTransfer(c);
        if (!tid) return fail(res, 409, "Razorpay is still setting up the held transfer for this payment. Try again in a minute.");
        await razorpay.releaseTransfer(tid);
        c.payout = 'paid'; log(c, 'client', 'released', 'Released to the freelancer\'s account');
    } else if (c.method === 'test') {
        c.payout = 'wallet'; log(c, 'client', 'released', "Released to the freelancer's wallet (test money)");
    } else {
        // payout stays 'due' so the books can be reconciled; nothing is sent automatically
        c.payout = 'due'; log(c, 'client', 'released', "Marked as released. The freelancer's payout isn't sent automatically; WorkHive settles it by hand.");
    }
    c.status = 'released'; c.busy = null; await c.save();
    if (c.method === 'test') await wallet.credit(c.freelancer._id || c.freelancer, c, c.amount - (c.fee || 0), 'test');
    return res.json(publicContract(c));
    });
    if (done === null) return fail(res, 409, "There's no unreleased payment on this project to release.");
}));

// Money back to the client before it's released. The freelancer can refund at any point; the
// client can take it back only until the work has been submitted.
router.post('/contracts/:id/refund', authenticate, wrap(async (req, res) => {
    const r = await loadContract(req, res); if (!r) return; const { role } = r;
    if (!isLegacy(r.c)) return notEscrow(res, 'refund');
    if (r.c.status === 'submitted' && role === 'client') return fail(res, 409, "The work has been submitted, so only the freelancer can refund you now. Talk to them, or contact us.");
    const allowed = role === 'client' ? ['in_escrow'] : ['in_escrow', 'submitted'];
    const done = await withClaim(res, r.c._id, allowed, 'refund', 'This payment is already being released or refunded.', async (c) => {
        if (c.method === 'razorpay') {
            const rf = await razorpay.refund(c.razorpay.paymentId, c.amount, c.escrow === 'route');
            c.razorpay.refundId = rf.id; c.payout = 'none';
        } else c.payout = c.method === 'test' ? 'none' : 'refund_due';
        c.status = 'refunded'; c.busy = null; log(c, role, 'refunded', c.method === 'crypto' ? 'Refund due to the client in crypto' : c.method === 'test' ? 'Test money returned to the client' : 'Refund requested from Razorpay');
        await c.save();
        await Job.updateOne({ _id: c.job, status: 'hired' }, { status: 'open' });
        return res.json(publicContract(c));
    });
    if (done === null) return fail(res, 409, "There's no unreleased payment on this project to refund.");
}));

// Calling a project off. New projects: either side, while the work is in progress (active ->
// cancelled), and the job opens again. Older contracts: before anything is paid, after asking
// Razorpay whether a checkout was paid moments ago.
router.post('/contracts/:id/cancel', authenticate, wrap(async (req, res) => {
    const r = await loadContract(req, res); if (!r) return; const { role } = r;
    if (r.c.flow === 'direct') {
        const done = await step(r.c._id, { flow: 'direct', status: 'active' }, { $set: { status: 'cancelled' }, $push: { events: event(role, 'cancelled', `Called off by the ${role}`) } });
        if (done) {
            await Job.updateOne({ _id: done.job, status: 'hired' }, { status: 'open' });
            return res.json(publicContract(done));
        }
        const now = await reload(r.c._id);
        if (now.status === 'cancelled') return same(res, now);
        const why = now.status === 'delivered'
            ? (role === 'client' ? "The work has been delivered, so the project can't be called off now. Mark it complete, or ask for changes." : "You've delivered the work, so the project can't be called off now. Message the client if something is wrong.")
            : now.status === 'completed' ? "This project is already complete, so it can't be called off." : "The project can't be called off right now. Refresh the page and try again.";
        return fail(res, 409, why);
    }
    const done = await withClaim(res, r.c._id, ['awaiting_payment'], 'cancel', 'Checkout is open for this contract right now. Try again in a moment.', async (c) => {
        // a checkout may have been paid moments ago: ask Razorpay before calling it off
        if (c.razorpay.orderId && razorpay.configured()) {
            const order = await razorpay.fetchOrder(c.razorpay.orderId).catch(() => null);
            if (order && (order.status === 'paid' || order.status === 'attempted')) {
                const pay = order.status === 'paid' ? (await razorpay.orderPayments(order.id)).find((x) => x.status === 'captured') : null;
                if (pay && paymentMatches(pay, c)) {
                    c.busy = null; await c.save();
                    await markFunded(c, 'razorpay', 'system', { 'razorpay.paymentId': pay.id });
                    return fail(res, 409, 'The payment for this contract has just arrived, so it can\'t be called off. Use a refund instead.');
                }
                if (order.status === 'attempted') return fail(res, 409, 'A payment for this contract is in progress. If it fails, you can call it off in a few minutes.');
            }
        }
        // only if it is still unpaid: a webhook may have counted a payment while we were asking
        const off = await step(c._id, { status: 'awaiting_payment' }, { $set: { status: 'cancelled', busy: null }, $push: { events: event(role, 'cancelled', 'Called off before payment') } });
        if (!off) return fail(res, 409, "The payment for this contract has just arrived, so it can't be called off. Use a refund instead.");
        await Job.updateOne({ _id: c.job }, { status: 'open' });
        return res.json(publicContract(off));
    });
    if (done !== null) return;
    if (res.headersSent) return;
    const now = await reload(r.c._id);
    if (now.status === 'cancelled') return same(res, now);
    const why = {
        in_escrow: "This contract has been paid for, so it can't be called off. Use a refund instead.",
        submitted: "This contract has been paid for and the work was submitted, so it can't be called off. Release the payment, or ask the freelancer for a refund.",
        released: "This contract is finished and its payment was released, so it can't be called off.",
        refunded: 'This contract was already refunded.',
    }[now.status] || "This contract can't be called off right now. Refresh the page and try again.";
    return fail(res, 409, why);
}));

// ------------------------------------------------------------ the freelancer's payout account
// Older escrow contracts paid freelancers into a Razorpay linked account. Existing accounts can
// still be looked at; new ones aren't made any more, because projects take no payments.
router.get('/payouts/account', authenticate, wrap(async (req, res) => {
    const u = await User.findById(req.userId);
    const p = u.payout || {};
    if (p.accountId && p.productId && p.status !== 'activated' && razorpay.configured()) {
        const s = await razorpay.productStatus(p.accountId, p.productId).catch(() => null);
        if (s && s !== p.status) { u.payout.status = s; u.payout.updatedAt = new Date(); await u.save(); }
    }
    res.json({ escrow: escrowMode(), enabled: false, account: p.accountId ? { status: u.payout.status, bankLast4: p.bankLast4 } : null });
}));
router.post('/payouts/account', authenticate, (req, res) => notEscrow(res, 'payout'));

module.exports = router;
module.exports.helpers = { clean, list, pick, isId, fail, wrap, optionalUser };
