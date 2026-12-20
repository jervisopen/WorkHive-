// Notifications: a line in the other person's bell, and a push to every browser they allowed.
// notify() never throws: a missed notification must never undo or block the action behind it.
const webpush = require('web-push');
const User = require('../model/userSchema');
const { Notification, PushSubscription } = require('../model/notificationSchema');
const { rupees } = require('./money');

// ------------------------------------------------------------------ push (VAPID)
let pushState = null;
const pushReady = () => {
    if (pushState !== null) return pushState;
    const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
    if (!pub || !priv) return (pushState = false);
    try {
        webpush.setVapidDetails(process.env.VAPID_SUBJECT || process.env.PUBLIC_URL || 'https://workhive-two.vercel.app', pub, priv);
        pushState = true;
    } catch (err) {
        console.log('push: the VAPID keys are not valid', err.message);
        pushState = false;
    }
    return pushState;
};
const publicKey = () => (pushReady() ? process.env.VAPID_PUBLIC_KEY : null);

const push = async (userId, payload) => {
    if (!pushReady()) return;
    const subs = await PushSubscription.find({ user: userId }).lean();
    await Promise.all(subs.map((s) => webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(payload), { TTL: 24 * 3600, timeout: 2500, urgency: 'normal' })
        .catch((err) => {
            // the browser unsubscribed or the address expired: forget it
            if (err && (err.statusCode === 404 || err.statusCode === 410)) return PushSubscription.deleteOne({ _id: s._id });
            console.log('push: could not reach a browser', err && (err.statusCode || err.message));
            return null;
        })));
};

const notify = async (userId, { side, kind, title, body, link = '/Dashboard', key }) => {
    if (!userId) return;
    try {
        let doc;
        try {
            doc = await Notification.create({ user: userId, side, kind, title, body, link, ...(key ? { key } : {}) });
        } catch (err) {
            if (err && err.code === 11000) return; // already told them about this event
            throw err;
        }
        await push(userId, { id: String(doc._id), title, body, link, tag: kind });
    } catch (err) {
        console.log('notify: failed', err && err.message);
    }
};

// ------------------------------------------------------------------ the words
const nameOf = async (id) => {
    const u = id ? await User.findById(id).select('firstName name').lean() : null;
    // The full name: a first word alone can mislead ("WorkHive QA Client" would read as "WorkHive").
    return (u && String(u.name || u.firstName || '').trim().slice(0, 40)) || 'Someone';
};
const q = (t) => `“${String(t || 'your project').slice(0, 60)}”`;

// From a payments audit entry to who hears about it, and how. Loaded lazily: the payments models
// require this file's caller.
const fromAudit = async (entry) => {
    try {
        const { Milestone, Payment, Refund } = require('../model/payments');
        const Contract = require('../model/contractSchema');
        const { action, target = {}, actor = {}, after = {} } = entry;
        let m = null, c = null, amount = null;
        const refId = String(entry._id || target.id); // one audit entry, one notification per person
        if (target.type === 'contract') c = await Contract.findById(target.id).lean();
        else if (target.type === 'milestone') m = await Milestone.findById(target.id).lean();
        else if (target.type === 'payment') {
            const p = await Payment.findById(target.id).lean();
            if (p) { m = await Milestone.findById(p.milestone).lean(); amount = p.amount; }
        } else if (target.type === 'refund') {
            const r = await Refund.findById(target.id).lean();
            if (r) { m = await Milestone.findById(r.milestone).lean(); amount = r.amount; }
        } else return;
        if (m && !c) c = await Contract.findById(m.contract).lean();
        if (!c) return;
        const title = q((m && m.title) || c.title);
        const [C, F] = await Promise.all([nameOf(c.client), nameOf(c.freelancer)]);
        const toClient = (kind, t, b) => notify(c.client, { side: 'client', kind, title: t, body: b, key: `${action}:${refId}:c` });
        const toFreelancer = (kind, t, b) => notify(c.freelancer, { side: 'freelancer', kind, title: t, body: b, key: `${action}:${refId}:f` });
        const other = actor.role === 'client' ? toFreelancer : toClient;
        const who = actor.role === 'client' ? C : F;
        const upfront = c.plan === 'upfront';

        switch (action) {
            case 'contract.offered':
                return toFreelancer('offer', 'New offer', `${C} would like to hire you for ${title}. Have a look and decide.`);
            case 'contract.accepted':
                return toClient('offer_accepted', 'Offer accepted', `${F} accepted your offer for ${title}. Pay to get things started.`);
            case 'contract.offer_ended':
                return actor.role === 'client'
                    ? toFreelancer('offer_ended', 'Offer withdrawn', `${C} withdrew the offer for ${title}. Your proposal is back in their list, so they can still hire you.`)
                    : toClient('offer_ended', 'Offer declined', `${F} declined your offer for ${title}. Plenty of other freelancers are a search away.`);
            case 'payment.captured':
                await toClient('paid', 'Payment received', `Your payment of ${rupees(amount)} for ${title} went through. You're all set.`);
                return toFreelancer('funded', "You're funded", upfront
                    ? `${C} paid ${rupees(amount)} for ${title}. Your advance${m && m.advanceAmount ? ` of ${rupees(m.advanceAmount)}` : ''} is yours; the rest unlocks on approval.`
                    : `${C} paid ${rupees(amount)} for ${title}. You're good to start.`);
            case 'payment.failed':
                return toClient('pay_failed', "Payment didn't go through", `Your payment for ${title} failed. You can try again from your dashboard.`);
            case 'milestone.started':
                return toClient('started', 'Work has started', `${F} started work on ${title}.`);
            case 'milestone.submitted':
                return toClient('work_sent', 'Work delivered', `${F} delivered ${title}. Review it, then approve it or ask for changes.`);
            case 'milestone.changes_requested':
                return toFreelancer('changes', 'Changes requested', `${C} asked for changes on ${title}. Their notes are on your dashboard.`);
            case 'milestone.approved':
                return toFreelancer('approved', 'Work approved', `${C} approved your work on ${title}. Nicely done.`);
            case 'milestone.released': {
                const auto = after.by === 'auto';
                const amt = after.amount ? rupees(after.amount) : 'The rest';
                if (auto) await toClient('auto_released', 'Payment released automatically', `7 days passed without a review, so ${amt} for ${title} went to ${F} and the final files are open.`);
                return toFreelancer('released', 'Payment released', `${amt} for ${title} has been released to you${auto ? ' automatically after 7 days' : `. ${C} approved it`}. Nicely done.`);
            }
            case 'dispute.opened':
                return other('dispute', 'Dispute opened', `${who} opened a dispute on ${title}. The held amount stays frozen until it's resolved.`);
            case 'dispute.offer':
                return other('dispute_offer', 'New split offer', `${who} proposed ${rupees(after.toFreelancer)} to ${F} on ${title}. Accept it or suggest another split.`);
            case 'dispute.offer_declined':
                return other('dispute_declined', 'Split offer declined', `${who} declined the split on ${title}. You can suggest a different one.`);
            case 'dispute.settled':
            case 'dispute.decided': {
                const t = action === 'dispute.decided' ? 'WorkHive decided the dispute' : 'Dispute settled';
                const b = `${title}: ${rupees(after.toFreelancer || 0)} to ${F}, ${rupees(after.toClient || 0)} back to ${C}.`;
                await toClient('dispute_done', t, b);
                return toFreelancer('dispute_done', t, b);
            }
            case 'refund.processed':
                await toClient('refunded', 'Refund processed', `${rupees(amount)} for ${title} is on its way back to you.`);
                return toFreelancer('refunded', 'Refund processed', `${rupees(amount)} went back to ${C} for ${title}.`);
            case 'refund.failed':
                return toClient('refund_failed', 'Refund delayed', `The refund for ${title} didn't go through. WorkHive is looking into it.`);
            default:
                return undefined;
        }
    } catch (err) {
        console.log('notify: could not word an event', err && err.message);
        return undefined;
    }
};

module.exports = { notify, fromAudit, publicKey, pushReady, nameOf, q };
