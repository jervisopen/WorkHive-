// The notification bell: your latest notifications, how many are unread, marking them read, and
// turning browser push on or off for this browser.
const express = require('express');
const mongoose = require('mongoose');
const authenticate = require('../middleware/authenticate');
const { Notification, PushSubscription } = require('../model/notificationSchema');
const { publicKey } = require('../lib/notify');

const router = express.Router();
router.use('/notifications', authenticate);
const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((err) => {
    console.log('notifications:', err && err.message);
    res.status(500).json({ error: 'Something went wrong. Try again.' });
});
const view = (n) => ({ _id: n._id, side: n.side, kind: n.kind, title: n.title, body: n.body, link: n.link, at: n.at, read: Boolean(n.readAt) });

// the newest 30, and the unread count; ?after=<id> returns only newer ones (for the corner toasts)
router.get('/notifications', wrap(async (req, res) => {
    const find = { user: req.userId };
    const after = String(req.query.after || '');
    if (mongoose.isValidObjectId(after)) find._id = { $gt: new mongoose.Types.ObjectId(after) };
    const [items, unread] = await Promise.all([
        Notification.find(find).sort({ _id: -1 }).limit(30).lean(),
        Notification.countDocuments({ user: req.userId, readAt: null }),
    ]);
    res.set('Cache-Control', 'no-store').json({ items: items.map(view), unread });
}));

router.get('/notifications/unread', wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store').json({ unread: await Notification.countDocuments({ user: req.userId, readAt: null }) });
}));

// mark some (ids) or all of them read
router.post('/notifications/read', wrap(async (req, res) => {
    const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.filter((i) => mongoose.isValidObjectId(i)).slice(0, 100) : null;
    await Notification.updateMany({ user: req.userId, readAt: null, ...(ids ? { _id: { $in: ids } } : {}) }, { $set: { readAt: new Date() } });
    res.json({ unread: await Notification.countDocuments({ user: req.userId, readAt: null }) });
}));

// push: the public key the browser needs to subscribe (null when push isn't set up on the server)
router.get('/notifications/push/key', (req, res) => res.json({ key: publicKey() }));

router.post('/notifications/push', wrap(async (req, res) => {
    const s = (req.body && req.body.subscription) || {};
    const endpoint = String(s.endpoint || '');
    const keys = s.keys || {};
    if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !keys.p256dh || !keys.auth) return res.status(422).json({ error: "That browser subscription isn't valid." });
    if (!publicKey()) return res.status(503).json({ error: "Push notifications aren't set up on WorkHive yet." });
    // one browser belongs to whoever is signed in on it now
    await PushSubscription.findOneAndUpdate(
        { endpoint },
        { $set: { user: req.userId, keys: { p256dh: String(keys.p256dh).slice(0, 200), auth: String(keys.auth).slice(0, 100) }, ua: String(req.get('user-agent') || '').slice(0, 200) } },
        { upsert: true },
    );
    res.json({ ok: true });
}));

router.post('/notifications/push/off', wrap(async (req, res) => {
    const endpoint = String((req.body && req.body.endpoint) || '');
    if (endpoint) await PushSubscription.deleteOne({ endpoint, user: req.userId });
    res.json({ ok: true });
}));

module.exports = router;
