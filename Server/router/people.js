// Profiles: editing your own, the public profile anyone can open, the list of freelancers, and a
// single job with the client behind it. Public answers never include email, phone, bank or
// session details. Numbers (jobs posted, hires, completed work) are counted from real records;
// verification shows only what was actually checked.
const express = require('express');
const authenticate = require('../middleware/authenticate');
const User = require('../model/userSchema');
const { jobHidden } = require('../lib/moderation');
const Job = require('../model/FJSchema');
const Contract = require('../model/contractSchema');
const { helpers } = require('./market');
const { clean, list, pick, isId, fail, wrap } = helpers;

const router = express.Router();

const url = (v) => { const s = clean(v, 300); return /^https?:\/\/[^\s]+\.[^\s]+$/i.test(s) ? s : ''; };
const entries = (v, max, shape) => (Array.isArray(v) ? v : []).slice(0, max).map(shape).filter((e) => Object.values(e).some((x) => (Array.isArray(x) ? x.length : x)));

// A rate in rupees, stored in paise. Empty clears it; anything else must be a
// whole amount in range, so a bad value is refused instead of quietly dropped.
const RATE_MIN = 100;
const RATE_MAX = 1000000;
const RATE_ERROR = 'Enter a rate between ₹100 and ₹10,00,000, or leave it empty.';
const rateFrom = (v) => {
    const s = String(v == null ? '' : v).replace(/[,₹\s]/g, '');
    if (!s) return null;
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return undefined;
    const n = Number(s);
    return n >= RATE_MIN && n <= RATE_MAX ? Math.round(n * 100) : undefined;
};

// A link someone typed that isn't a web address is refused, not quietly emptied.
const LINK_ERROR = "This isn't a web address. Paste the full link, starting with https://";
const badLink = (v) => Boolean(String(v == null ? '' : v).trim()) && !url(v);
const refusedField = (b, role) => {
    if (role !== 'client') {
        if (rateFrom(b.rate) === undefined) return { field: 'rate', error: RATE_ERROR };
        for (const [kind, key] of [['portfolio', 'link'], ['certifications', 'url']]) {
            const list = Array.isArray(b[kind]) ? b[kind].slice(0, 12) : [];
            const i = list.findIndex((e) => e && badLink(e[key]));
            if (i >= 0) return { field: `${kind}.${i}.${key}`, error: LINK_ERROR };
        }
    }
    if (role !== 'freelancer' && b.company && badLink(b.company.website)) return { field: 'company.website', error: LINK_ERROR };
    return null;
};

// What a person may set on their own profile. The other side's fields are ignored.
const profileFromBody = (b, role) => {
    const p = {
        headline: clean(b.headline, 100), about: clean(b.about, 3000), location: clean(b.location, 80),
        timezone: clean(b.timezone, 60), languages: list(b.languages, 8, 30), updatedAt: new Date(),
    };
    if (role !== 'client') {
        const rate = rateFrom(b.rate);
        Object.assign(p, {
            skills: list(b.skills, 20, 40),
            rate: rate === null ? undefined : rate,
            rateType: pick(b.rateType, ['hourly', 'project']),
            availability: pick(b.availability, ['available', 'limited', 'unavailable']),
            hoursPerWeek: Number.isFinite(Number(b.hoursPerWeek)) && b.hoursPerWeek !== '' ? Math.min(80, Math.max(0, Math.round(Number(b.hoursPerWeek)))) : undefined,
            experience: entries(b.experience, 12, (e) => ({ title: clean(e.title, 80), org: clean(e.org, 80), from: clean(e.from, 20), to: clean(e.to, 20), description: clean(e.description, 1000) })),
            education: entries(b.education, 8, (e) => ({ school: clean(e.school, 100), degree: clean(e.degree, 100), from: clean(e.from, 20), to: clean(e.to, 20) })),
            certifications: entries(b.certifications, 12, (e) => ({ name: clean(e.name, 100), issuer: clean(e.issuer, 80), year: clean(e.year, 10), url: url(e.url) })),
            portfolio: entries(b.portfolio, 12, (e) => ({ title: clean(e.title, 100), description: clean(e.description, 1500), role: clean(e.role, 80), skills: list(e.skills, 10, 30), link: url(e.link), year: clean(e.year, 10) })),
        });
    }
    if (role !== 'freelancer') {
        Object.assign(p, {
            kind: pick(b.kind, ['individual', 'company']) || 'individual',
            company: { name: clean(b.company && b.company.name, 100), industry: clean(b.company && b.company.industry, 80), size: clean(b.company && b.company.size, 30), website: url(b.company && b.company.website) },
        });
    }
    return p;
};

// Finished work: a project the client marked complete, or an older contract whose payment was released.
const DONE = ['completed', 'released'];
const UNDER_WAY = ['active', 'delivered', 'in_escrow', 'submitted'];

// Counted from real records: never typed in by anyone.
const statsFor = async (user) => {
    const id = user._id;
    if (user.role === 'client') {
        const [jobsPosted, openJobs, hires, completed, funded] = await Promise.all([
            Job.countDocuments({ postedBy: id, deletedAt: null }),
            Job.find({ postedBy: id, status: 'open', deletedAt: null }).sort({ createdAt: -1 }).limit(10).select('title description budget price payType category createdAt deadline').lean().then((js) => js.filter((j) => !jobHidden(j)).map(({ description, ...j }) => j)),
            Contract.countDocuments({ client: id, status: { $ne: 'cancelled' } }),
            Contract.countDocuments({ client: id, status: { $in: DONE } }),
            Contract.countDocuments({ client: id, status: { $in: ['in_escrow', 'submitted', 'released'] } }),
        ]);
        // hasPaid is kept for older pages; completedAsClient is what is shown now
        return { jobsPosted, hires, completed, completedAsClient: completed, openJobs, hasPaid: funded > 0 };
    }
    const [completed, active] = await Promise.all([
        Contract.countDocuments({ freelancer: id, status: { $in: DONE } }),
        Contract.countDocuments({ freelancer: id, status: { $in: UNDER_WAY } }),
    ]);
    return { completed, active };
};

const verificationOf = (user, stats) => ({
    email: user.emailVerified === true,   // accounts from before email codes were never checked
    phone: false,                          // phone numbers aren't verified yet
    identity: false,
    business: false,
    payout: user.role !== 'client' ? Boolean(user.payout && user.payout.status === 'activated') : undefined,
    hasPaid: user.role === 'client' ? Boolean(stats.hasPaid) : undefined,
    completedAsClient: user.role === 'client' ? stats.completedAsClient || 0 : undefined,
});

const publicPerson = async (user) => {
    const stats = await statsFor(user);
    const p = (user.profile && (user.profile.toObject ? user.profile.toObject() : user.profile)) || {};
    const side = user.role === 'client' ? { kind: p.kind || 'individual', company: p.company || {} } : {
        skills: p.skills || [], rate: p.rate, rateType: p.rateType, availability: p.availability, hoursPerWeek: p.hoursPerWeek,
        experience: p.experience || [], education: p.education || [], certifications: p.certifications || [], portfolio: p.portfolio || [],
    };
    return {
        _id: user._id, name: user.name, firstName: user.firstName, role: user.role || null, memberSince: user.createdAt,
        headline: p.headline || user.special || '', about: p.about || '', location: p.location || '', timezone: p.timezone || '', languages: p.languages || [],
        ...side, stats, verification: verificationOf(user, stats),
        reviews: [], rating: null,           // reviews arrive with the reviews feature; nothing is shown until then
    };
};

// ---- your own profile
router.put('/me/profile', authenticate, wrap(async (req, res) => {
    const user = req.rootUser;
    const bad = refusedField(req.body || {}, user.role);
    if (bad) return fail(res, 422, bad.error, { field: bad.field });
    user.profile = { ...((user.profile && user.profile.toObject && user.profile.toObject()) || {}), ...profileFromBody(req.body || {}, user.role) };
    await user.save();
    res.json(user.toPublic());
}));

// ---- public profiles
router.get('/people/:id', wrap(async (req, res) => {
    if (!isId(req.params.id)) return fail(res, 404, "That profile doesn't exist.");
    const user = await User.findById(req.params.id);
    if (!user || user.emailVerified === false) return fail(res, 404, "That profile doesn't exist.");
    res.json(await publicPerson(user));
}));

router.get('/freelancers', wrap(async (req, res) => {
    const q = clean(req.query.q, 60);
    const find = { role: 'freelancer', emailVerified: { $ne: false } };
    if (q) {
        const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        find.$or = [{ name: rx }, { 'profile.headline': rx }, { 'profile.skills': rx }, { special: rx }];
    }
    const users = await User.find(find).sort({ 'profile.updatedAt': -1, createdAt: -1 }).limit(60);
    const completed = await Contract.aggregate([{ $match: { freelancer: { $in: users.map((u) => u._id) }, status: { $in: DONE } } }, { $group: { _id: '$freelancer', n: { $sum: 1 } } }]);
    const done = Object.fromEntries(completed.map((c) => [String(c._id), c.n]));
    res.json({
        data: users.map((u) => {
            const p = u.profile || {};
            return {
                _id: u._id, name: u.name, headline: p.headline || u.special || '', location: p.location || '', skills: (p.skills || []).slice(0, 6),
                rate: p.rate, rateType: p.rateType, availability: p.availability, completed: done[String(u._id)] || 0,
                emailVerified: u.emailVerified === true, payoutReady: Boolean(u.payout && u.payout.status === 'activated'), memberSince: u.createdAt,
            };
        }),
    });
}));

// ---- one job, with who is hiring
router.get('/jobs/:id', wrap(async (req, res) => {
    if (!isId(req.params.id)) return fail(res, 404, "That job doesn't exist.");
    const job = await Job.findOne({ _id: req.params.id, deletedAt: null }).lean();
    if (!job || jobHidden(job)) return fail(res, 404, "That job doesn't exist.");
    let client = null;
    if (job.postedBy) {
        const u = await User.findById(job.postedBy);
        if (u) {
            const pp = await publicPerson(u);
            client = { _id: pp._id, name: pp.name, kind: pp.kind, company: pp.company, location: pp.location, memberSince: pp.memberSince, stats: { jobsPosted: pp.stats.jobsPosted, hires: pp.stats.hires, completed: pp.stats.completed, completedAsClient: pp.stats.completedAsClient }, verification: pp.verification, rating: null };
        }
    }
    res.json({ ...job, client });
}));

module.exports = router;
