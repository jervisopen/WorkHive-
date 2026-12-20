// Keeps sexual or abusive job posts off WorkHive's public pages. A post that matches is refused when
// it's written or edited, and older ones already saved are left out of everything the public sees.
// Nothing is deleted: the person who posted it still sees it on their own dashboard.
// The list is deliberately short and specific, so ordinary jobs ("head of marketing", "Sussex") pass.
const PATTERNS = [
    /\b(sex|sexy|sexual|porn\w*|nudes?|nudity|xxx|escorts?|hook\s*ups?|onlyfans)\b/i,
    /\b(bj|blow\s*jobs?|hand\s*jobs?|fuck\w*)\b/i,
    /\b(giv(e|es|ing)|good)\s+(me\s+)?head\b/i,
    /\bchud\w*\b/i,                 // a Hindi/Bengali sexual slur
];

const looksAbusive = (...texts) => texts.some((t) => t && PATTERNS.some((p) => p.test(String(t))));
const jobHidden = (job) => Boolean(job) && looksAbusive(job.title, job.description);

module.exports = { looksAbusive, jobHidden };
