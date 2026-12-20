// Messaging between a client and a freelancer. Only the two people in a conversation can read or
// write it. A client may start a conversation with any freelancer; a freelancer may start one
// only with a client whose job they sent a proposal on, or one they have a contract with.
// New messages are picked up by polling (`?after=`), which works on serverless hosting.
const express = require('express');
const authenticate = require('../middleware/authenticate');
const User = require('../model/userSchema');
const Job = require('../model/FJSchema');
const Proposal = require('../model/proposalSchema');
const Contract = require('../model/contractSchema');
const { Conversation, Message, Report } = require('../model/messagingSchema');
const { helpers } = require('./market');
const { clean, isId, fail, wrap } = helpers;

const router = express.Router();
router.use(['/conversations', '/messages', '/reports'], authenticate);

const sideOf = (conv, userId) => (String(conv.client) === String(userId) ? 'client' : String(conv.freelancer) === String(userId) ? 'freelancer' : null);
const otherSide = (side) => (side === 'client' ? 'freelancer' : 'client');
const PERSON = 'name firstName role deleted profile.kind profile.company.name';
const displayName = (u) => (u ? (u.role === 'client' && u.profile && u.profile.kind === 'company' && u.profile.company && u.profile.company.name) || u.name : 'Deleted account');

const loadConversation = async (req, res) => {
    if (!isId(req.params.id)) { fail(res, 404, "That conversation doesn't exist."); return null; }
    const conv = await Conversation.findById(req.params.id);
    const side = conv && sideOf(conv, req.userId);
    // someone else's conversation looks exactly like a missing one
    if (!side) { fail(res, 404, "That conversation doesn't exist."); return null; }
    return { conv, side };
};

const summary = async (conv, side) => {
    const other = await User.findById(conv[otherSide(side)]).select(PERSON).lean();
    const job = conv.job ? await Job.findById(conv.job).select('title status').lean() : null;
    const contract = conv.contract ? await Contract.findById(conv.contract).select('status title flow').lean() : null;
    return {
        _id: conv._id, side,
        other: other ? { _id: other._id, name: displayName(other), role: other.role || otherSide(side), ...(other.deleted ? { deleted: true } : {}) } : null,
        job: job && { _id: job._id, title: job.title, status: job.status },
        // flow 'direct' = a new project (no payment through WorkHive); null = an older escrow contract
        contract: contract && { _id: contract._id, status: contract.status, flow: contract.flow || null },
        last: conv.last && conv.last.at ? { body: conv.last.body, mine: String(conv.last.sender) === String(conv[side]), at: conv.last.at } : null,
        unread: (conv.unread && conv.unread[side]) || 0,
        blockedByMe: (conv.blockedBy || []).some((u) => String(u) === String(conv[side])),
        blockedByThem: (conv.blockedBy || []).some((u) => String(u) === String(conv[otherSide(side)])),
        updatedAt: conv.updatedAt,
    };
};

const shape = (m, me) => ({
    _id: m._id, mine: String(m.sender) === String(me), body: m.deletedAt ? null : m.body, deleted: Boolean(m.deletedAt),
    createdAt: m.createdAt, readAt: m.readAt || null, clientKey: String(m.sender) === String(me) ? m.clientKey : undefined,
});

// ---- start (or reopen) a conversation
router.post('/conversations', wrap(async (req, res) => {
    const b = req.body || {};
    if (!isId(b.with) || String(b.with) === String(req.userId)) return fail(res, 422, 'Choose who to message.');
    const me = req.rootUser;
    const other = await User.findById(b.with);
    if (!other || other.emailVerified === false) return fail(res, 404, "That person doesn't exist.");
    let client, freelancer;
    if (other.role === 'freelancer' && (!me.role || me.role === 'client')) { client = me; freelancer = other; }
    else if (other.role === 'client' && (!me.role || me.role === 'freelancer')) { client = other; freelancer = me; }
    else return fail(res, 403, 'Messages are between a client and a freelancer.');

    let job = null;
    if (b.job) {
        if (!isId(b.job)) return fail(res, 404, "That job doesn't exist.");
        job = await Job.findById(b.job).lean();
        if (!job) return fail(res, 404, "That job doesn't exist.");
        if (String(job.postedBy) !== String(client._id)) return fail(res, 403, "That job isn't this client's.");
    }
    const contract = job ? await Contract.findOne({ job: job._id, client: client._id, freelancer: freelancer._id }).sort({ createdAt: -1 }).lean() : null;
    if (freelancer === me) {
        // freelancers reply to clients they already deal with; they don't cold-message
        const proposed = job && await Proposal.exists({ job: job._id, freelancer: me._id });
        const worked = await Contract.exists({ client: client._id, freelancer: me._id });
        if (!proposed && !worked) return fail(res, 403, 'You can message a client about a job you sent a proposal on.');
    }
    const key = { client: client._id, freelancer: freelancer._id, job: job ? job._id : null };
    let conv = await Conversation.findOne(key);
    if (!conv) {
        try { conv = await new Conversation({ ...key, contract: contract ? contract._id : null }).save(); }
        catch (e) { if (e && e.code === 11000) conv = await Conversation.findOne(key); else throw e; }   // created at the same moment by the other side
    } else if (contract && !conv.contract) { conv.contract = contract._id; await conv.save(); }
    res.status(201).json(await summary(conv, sideOf(conv, req.userId)));
}));

// ---- my conversations, newest first
router.get('/conversations', wrap(async (req, res) => {
    const convs = await Conversation.find({ $or: [{ client: req.userId }, { freelancer: req.userId }] }).sort({ 'last.at': -1, updatedAt: -1 }).limit(200);
    let list = await Promise.all(convs.map((c) => summary(c, sideOf(c, req.userId))));
    // A conversation nobody wrote in, with an account that's gone, has nothing to show or reply to.
    list = list.filter((c) => c.last || (c.other && !c.other.deleted));
    const q = clean(req.query.q, 60).toLowerCase();
    if (q) list = list.filter((c) => [c.other && c.other.name, c.job && c.job.title, c.last && c.last.body].some((t) => t && t.toLowerCase().includes(q)));
    res.json({ data: list });
}));

router.get('/conversations/unread', wrap(async (req, res) => {
    const [asClient, asFreelancer] = await Promise.all([
        Conversation.aggregate([{ $match: { client: req.userId } }, { $group: { _id: null, n: { $sum: '$unread.client' } } }]),
        Conversation.aggregate([{ $match: { freelancer: req.userId } }, { $group: { _id: null, n: { $sum: '$unread.freelancer' } } }]),
    ]);
    res.json({ total: ((asClient[0] && asClient[0].n) || 0) + ((asFreelancer[0] && asFreelancer[0].n) || 0) });
}));

router.get('/conversations/:id', wrap(async (req, res) => {
    const r = await loadConversation(req, res); if (!r) return;
    res.json(await summary(r.conv, r.side));
}));

// Messages, oldest first. `after` = only newer than this time (for polling); `before` = older
// (for loading history). Reading marks the other person's messages as read.
router.get('/conversations/:id/messages', wrap(async (req, res) => {
    const r = await loadConversation(req, res); if (!r) return;
    const { conv, side } = r;
    const find = { conversation: conv._id };
    const after = req.query.after && new Date(req.query.after), before = req.query.before && new Date(req.query.before);
    if (after && !Number.isNaN(after.getTime())) find.createdAt = { $gt: after };
    if (before && !Number.isNaN(before.getTime())) find.createdAt = { ...(find.createdAt || {}), $lt: before };
    const limit = 60;
    const items = (await Message.find(find).sort({ createdAt: after ? 1 : -1 }).limit(limit).lean());
    if (!after) items.reverse();
    const now = new Date();
    const marked = await Message.updateMany({ conversation: conv._id, sender: { $ne: req.userId }, readAt: null }, { readAt: now });
    if (marked.modifiedCount || (conv.unread && conv.unread[side])) await Conversation.updateOne({ _id: conv._id }, { [`unread.${side}`]: 0 });
    // my messages the other person has read since: lets the page update "Seen" without reloading everything
    const seen = req.query.after ? await Message.find({ conversation: conv._id, sender: req.userId, readAt: { $ne: null } }).sort({ createdAt: -1 }).limit(1).select('_id readAt').lean() : [];
    res.json({ data: items.map((m) => shape(m, req.userId)), more: !after && items.length === limit, lastSeen: seen[0] || null, now });
}));

router.post('/conversations/:id/messages', wrap(async (req, res) => {
    const r = await loadConversation(req, res); if (!r) return;
    const { conv, side } = r;
    const body = clean((req.body || {}).body, 4000);
    const clientKey = clean((req.body || {}).clientKey, 64) || undefined;
    if (!body) return fail(res, 422, 'Write a message first.');
    const blocked = (conv.blockedBy || []).map(String);
    if (blocked.includes(String(req.userId))) return fail(res, 409, 'You blocked this person. Unblock them to send a message.', { code: 'blocked_by_you' });
    if (blocked.includes(String(conv[otherSide(side)]))) return fail(res, 409, "You can't send messages in this conversation.", { code: 'blocked' });
    if (await User.exists({ _id: conv[otherSide(side)], deleted: true })) return fail(res, 409, 'This person has deleted their account, so they can\'t get messages.', { code: 'deleted' });
    if (clientKey) {
        const dup = await Message.findOne({ sender: req.userId, clientKey }).lean();
        if (dup) return res.json(shape(dup, req.userId));   // a retry of a message we already have
    }
    const recent = await Message.countDocuments({ sender: req.userId, createdAt: { $gt: new Date(Date.now() - 60000) } });
    if (recent >= 30) return fail(res, 429, "You're sending messages very fast. Wait a minute and try again.");
    let m;
    try { m = await new Message({ conversation: conv._id, sender: req.userId, body, clientKey }).save(); }
    catch (e) {
        if (e && e.code === 11000 && clientKey) return res.json(shape(await Message.findOne({ sender: req.userId, clientKey }).lean(), req.userId));
        throw e;
    }
    await Conversation.updateOne({ _id: conv._id }, { last: { body: body.slice(0, 160), sender: req.userId, at: m.createdAt }, $inc: { [`unread.${otherSide(side)}`]: 1 } });
    res.status(201).json(shape(m, req.userId));
}));

// Delete your own message (it shows as "deleted" to both). Nobody can touch someone else's.
router.delete('/messages/:id', wrap(async (req, res) => {
    if (!isId(req.params.id)) return fail(res, 404, "That message doesn't exist.");
    const m = await Message.findById(req.params.id);
    if (!m) return fail(res, 404, "That message doesn't exist.");
    const conv = await Conversation.findById(m.conversation);
    if (!conv || !sideOf(conv, req.userId)) return fail(res, 404, "That message doesn't exist.");
    if (String(m.sender) !== String(req.userId)) return fail(res, 403, "You can only delete your own messages.");
    if (!m.deletedAt) { m.deletedAt = new Date(); m.body = ''; await m.save(); }
    if (conv.last && conv.last.at && conv.last.at.getTime() === m.createdAt.getTime()) await Conversation.updateOne({ _id: conv._id }, { 'last.body': 'Message deleted' });
    res.json(shape(m, req.userId));
}));

router.post('/conversations/:id/block', wrap(async (req, res) => {
    const r = await loadConversation(req, res); if (!r) return;
    const block = (req.body || {}).blocked !== false;
    await Conversation.updateOne({ _id: r.conv._id }, block ? { $addToSet: { blockedBy: req.userId } } : { $pull: { blockedBy: req.userId } });
    res.json(await summary(await Conversation.findById(r.conv._id), r.side));
}));

// ---- reports
router.post('/reports', wrap(async (req, res) => {
    const b = req.body || {};
    const targetType = ['user', 'message', 'job'].includes(b.targetType) ? b.targetType : null;
    const reason = ['spam', 'scam', 'abuse', 'fake', 'other'].includes(b.reason) ? b.reason : null;
    if (!targetType || !reason || !isId(b.target)) return fail(res, 422, 'Choose what is wrong.');
    if (targetType === 'user' && String(b.target) === String(req.userId)) return fail(res, 422, "You can't report yourself.");
    const exists = targetType === 'user' ? await User.exists({ _id: b.target }) : targetType === 'job' ? await Job.exists({ _id: b.target })
        : await (async () => { const m = await Message.findById(b.target).lean(); const c = m && await Conversation.findById(m.conversation).lean(); return c && sideOf(c, req.userId); })();
    if (!exists) return fail(res, 404, "We couldn't find what you're reporting.");
    try { await new Report({ reporter: req.userId, targetType, target: b.target, reason, note: clean(b.note, 1000) }).save(); }
    catch (e) { if (!(e && e.code === 11000)) throw e; }
    res.status(201).json({ ok: true, message: 'Thanks. Your report was saved for review.' });
}));

module.exports = router;
