// WorkHive's admin: deciding disputes on projects paid up front, when the two sides couldn't agree.
// Only accounts listed in ADMIN_EMAILS (lib/admin.js); to anyone else these routes don't exist.
// Every decision is written to the audit log with the admin's account.
const express = require('express');
const authenticate = require('../middleware/authenticate');
const { needAdmin } = require('../lib/admin');
const Contract = require('../model/contractSchema');
const User = require('../model/userSchema');
const { Milestone } = require('../model/payments');
const { Conversation, Message } = require('../model/messagingSchema');
const money = require('../lib/money');
const svc = require('../lib/payments/service');

const router = express.Router();
const isId = (id) => /^[a-f0-9]{24}$/i.test(String(id || ''));
const fail = (res, status, error, extra) => res.status(status).json({ error, ...(extra || {}) });
const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((err) => {
    if (err && err.refusal) return fail(res, err.status, err.message, err.code ? { code: err.code } : undefined);
    if (err && err.provider) { console.log('admin provider error', req.path, err.status, err.message); return fail(res, 502, "The payment provider didn't answer properly. Nothing was changed; try again in a minute."); }
    console.log('admin error', req.method, req.path, err && err.message);
    return fail(res, 500, 'Something went wrong on our side. Please try again.');
});
const person = (u) => (u ? { _id: u._id, name: u.firstName || u.name || 'Unknown', deleted: !!u.deleted } : null);

// what the admin needs to decide: both sides' words, the delivery (final files included) and their messages
const caseView = async (m) => {
    const c = await Contract.findById(m.contract).lean();
    const [client, freelancer] = await Promise.all([User.findById(c.client).select('firstName name deleted').lean(), User.findById(c.freelancer).select('firstName name deleted').lean()]);
    const conv = await Conversation.findOne({ client: c.client, freelancer: c.freelancer, ...(c.job ? { job: c.job } : {}) }).sort({ updatedAt: -1 }).lean();
    const msgs = conv ? await Message.find({ conversation: conv._id, deletedAt: null }).sort({ createdAt: -1 }).limit(60).lean() : [];
    return {
        _id: m._id, contract: c._id, title: c.title, status: c.status, client: person(client), freelancer: person(freelancer),
        amount: m.amount, advanceAmount: m.advanceAmount || 0, held: svc.heldOf(m), moneyStatus: m.moneyStatus, workStatus: m.workStatus,
        scope: c.terms && c.terms.scope, dispute: m.dispute, submissions: m.submissions || [], changeRequests: m.changeRequests || [],
        messages: msgs.reverse().map((x) => ({ at: x.createdAt, from: String(x.sender) === String(c.client) ? 'client' : 'freelancer', body: x.body })),
    };
};

router.get('/admin/disputes', authenticate, needAdmin, wrap(async (req, res) => {
    const open = await Milestone.find({ 'dispute.status': 'open' }).sort({ 'dispute.openedAt': 1 }).limit(50).lean();
    const closed = await Milestone.find({ 'dispute.status': { $in: ['settled', 'decided'] } }).sort({ 'dispute.outcome.at': -1 }).limit(20).lean();
    res.json({ open: await Promise.all(open.map(caseView)), closed: await Promise.all(closed.map(caseView)) });
}));

// decide: how much of the held part goes to the freelancer; the rest is refunded to the client
router.post('/admin/disputes/:id/decide', authenticate, needAdmin, wrap(async (req, res) => {
    if (!isId(req.params.id)) return fail(res, 404, 'Not found.');
    const m = await Milestone.findById(req.params.id).lean();
    if (!m || !m.dispute || m.dispute.status !== 'open') return fail(res, 409, 'This dispute is no longer open. Refresh the page.');
    const c = await Contract.findById(m.contract).lean();
    const b = req.body || {};
    const toFreelancer = money.rupeesOrZero(b.toFreelancer);
    if (toFreelancer == null) return fail(res, 422, 'Enter the amount in rupees.', { field: 'amount' });
    const note = String(b.note || '').trim();
    if (note.length < 10) return fail(res, 422, 'Write a short reason both sides will see.', { field: 'note' });
    await svc.settleDispute({ c, m, toFreelancer, by: 'admin', userId: req.userId, role: 'admin', adminNote: note });
    res.json(await caseView(await Milestone.findById(m._id).lean()));
}));

module.exports = router;
