// Money maths for milestone payments. Every amount is an integer number of paise (₹1 = 100 paise)
// in INR. Nothing here ever uses floating-point rupees after the input is parsed.

const MAX_PAISE = 100000000 * 100;   // ₹10 crore: far above any milestone, below float trouble

// "1,250.50", 1250.5 or "₹1250" -> 125050. Returns null for anything that isn't a positive amount
// with at most two decimals.
const toPaise = (rupees) => {
    const s = String(rupees == null ? '' : rupees).replace(/[,\s₹]/g, '');
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
    const [whole, frac = ''] = s.split('.');
    const p = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
    return Number.isSafeInteger(p) && p > 0 && p <= MAX_PAISE ? p : null;
};

// an amount in rupees where 0 is allowed; null if it isn't one (an empty box is not ₹0)
const rupeesOrZero = (v) => {
    const raw = String(v == null ? '' : v).replace(/[,\s₹]/g, '');
    if (/^0+(\.0{1,2})?$/.test(raw)) return 0;
    return toPaise(raw);
};

const isPaise = (n) => Number.isSafeInteger(n) && n >= 0 && n <= MAX_PAISE;

// basis points: 1000 bps = 10%. Rounded half up to the nearest paisa.
const bpsOf = (amount, bps) => {
    if (!isPaise(amount) || !Number.isInteger(bps) || bps < 0 || bps > 5000) throw new Error('bad amount or rate');
    return Math.floor((amount * bps + 5000) / 10000);
};

// The split of one milestone: WorkHive's commission and the freelancer's share always add up to
// exactly the amount.
const splitMilestone = (amount, commissionBps) => {
    const commission = bpsOf(amount, commissionBps);
    return { amount, commission, freelancerShare: amount - commission };
};

// A refund of part of a milestone is taken from the commission and the share in proportion, and
// the two parts again add up exactly.
const splitRefund = (refundAmount, { amount, commission }) => {
    if (!isPaise(refundAmount) || refundAmount > amount) throw new Error('bad refund amount');
    const fromCommission = amount ? Math.floor((refundAmount * commission + Math.floor(amount / 2)) / amount) : 0;
    return { fromCommission, fromShare: refundAmount - fromCommission };
};

const rupees = (p) => `₹${(p / 100).toLocaleString('en-IN', { minimumFractionDigits: p % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

module.exports = { MAX_PAISE, toPaise, rupeesOrZero, isPaise, bpsOf, splitMilestone, splitRefund, rupees };
