// "Write to us" on the Contact page: a signed-in person sends WorkHive a message. It is kept here
// for the admin page and emailed to the admins (ADMIN_EMAILS), with the sender as the reply-to,
// so there is a working support channel without publishing anyone's personal address.
const express = require('express');
const mongoose = require('mongoose');
const authenticate = require('../middleware/authenticate');
const mailer = require('../lib/mailer');
const { needAdmin } = require('../lib/admin');
const { helpers } = require('./market');
const { clean, fail, wrap } = helpers;

const TOPICS = ['account', 'project', 'payment', 'report', 'other'];
const TOPIC_WORDS = { account: 'My account', project: 'A project', payment: 'A payment or refund', report: 'Reporting someone', other: 'Something else' };

const SupportRequest = mongoose.models.SupportRequests || mongoose.model('SupportRequests', new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true, index: true },
    name: String,
    email: String,
    topic: { type: String, enum: TOPICS, default: 'other' },
    message: { type: String, required: true, maxlength: 3000 },
    emailed: { type: Boolean, default: false },
}, { timestamps: true }));

const admins = () => String(process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim()).filter(Boolean);

const router = express.Router();

router.post('/support', authenticate, wrap(async (req, res) => {
    const user = req.rootUser;
    const b = req.body || {};
    const topic = TOPICS.includes(b.topic) ? b.topic : 'other';
    const message = clean(b.message, 3000);
    if (message.length < 20) return fail(res, 422, 'Tell us a little more: at least 20 characters.', { field: 'message' });
    // a few an hour is plenty for a person; more is almost always a stuck button or abuse
    const recent = await SupportRequest.countDocuments({ user: user._id, createdAt: { $gt: new Date(Date.now() - 3600 * 1000) } });
    if (recent >= 5) return fail(res, 429, "You've sent several messages in the last hour. We'll answer those first.");
    const saved = await SupportRequest.create({ user: user._id, name: user.name, email: user.email, topic, message });
    const to = admins();
    if (to.length && mailer.ready()) {
        try {
            await mailer.send({
                to: to.join(', '),
                replyTo: user.email,
                subject: `WorkHive support: ${TOPIC_WORDS[topic]} (from ${String(user.name || 'a user').slice(0, 60)})`,
                text: `${message}\n\n---\nFrom: ${user.name} <${user.email}> (${user.role || 'no side chosen'})\nAccount id: ${user._id}\nRequest id: ${saved._id}\nReply to this email to answer them.`,
            });
            await SupportRequest.updateOne({ _id: saved._id }, { $set: { emailed: true } });
        } catch (err) {
            // kept for the admin page either way; the person still gets their confirmation
            console.error('support email failed:', err.message);
        }
    }
    res.status(201).json({ _id: saved._id, at: saved.createdAt });
}));

router.get('/admin/support', authenticate, needAdmin, wrap(async (req, res) => {
    const items = await SupportRequest.find().sort({ createdAt: -1 }).limit(100).lean();
    res.set('Cache-Control', 'no-store').json({ items: items.map((r) => ({ _id: r._id, name: r.name, email: r.email, topic: TOPIC_WORDS[r.topic] || r.topic, message: r.message, at: r.createdAt, emailed: r.emailed })) });
}));

module.exports = router;
