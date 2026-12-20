const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;

// One line in someone's notification bell: something the other side did on their job or project.
// They are kept for 90 days, then MongoDB removes them on its own.
const notificationSchema = new mongoose.Schema({
    user: { type: ObjectId, ref: 'Users', required: true },
    side: { type: String, enum: ['client', 'freelancer'], required: true }, // which hat they wear for it
    kind: { type: String, required: true, maxlength: 40 }, // what happened, e.g. 'hired', 'work_sent'
    title: { type: String, required: true, maxlength: 80 },
    body: { type: String, maxlength: 240 },
    link: { type: String, maxlength: 200, default: '/Dashboard' },
    // the same event never makes two notifications (a retried callback, a double click)
    key: { type: String, maxlength: 160 },
    at: { type: Date, default: Date.now },
    readAt: { type: Date, default: null },
});
notificationSchema.index({ user: 1, at: -1 });
notificationSchema.index({ user: 1, key: 1 }, { unique: true, partialFilterExpression: { key: { $type: 'string' } } });
notificationSchema.index({ at: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });

// A browser that agreed to get push notifications. The endpoint is the browser maker's push
// address; the keys encrypt the message so only that browser can read it.
const pushSubscriptionSchema = new mongoose.Schema({
    user: { type: ObjectId, ref: 'Users', required: true, index: true },
    endpoint: { type: String, required: true, unique: true, maxlength: 1000 },
    keys: { p256dh: { type: String, required: true, maxlength: 200 }, auth: { type: String, required: true, maxlength: 100 } },
    ua: { type: String, maxlength: 200 },
}, { timestamps: true });

module.exports = {
    Notification: mongoose.model('Notifications', notificationSchema),
    PushSubscription: mongoose.model('PushSubscriptions', pushSubscriptionSchema),
};
