// How each money status reads, in one place, following the wording rules in
// docs/PAYMENT-ARCHITECTURE.md H.5: never "escrow", "secured", "protected" or "guaranteed";
// "held by {provider}" only once the provider confirmed the hold; "released" only once it confirmed
// the release; "in your bank" only with a settlement reference. Always name the provider.
const money = require('../money');

const providerName = (id) => ({ fake: 'the test provider', payu: 'PayU', cashfree: 'Cashfree', razorpay: 'Razorpay', pinelabs: 'Pine Labs', coinbase: 'Coinbase (sandbox)' }[id] || id);

// a provider name can start a sentence ('the test provider is ...'): capital letter after a full stop
const sentences = (t) => String(t || '').replace(/(^|[.!?]\s+)([a-z])/g, (_, a, b) => a + b.toUpperCase());

// side: 'client' | 'freelancer'. Returns one sentence.
const moneyWords = (o) => sentences(moneyWordsRaw(o));
const moneyWordsRaw = ({ m, payment, provider, side, freelancerName = 'the freelancer', startRule = 'fund_then_work', refundAmount }) => {
    const P = providerName(provider);
    const amt = money.rupees(m.amount);
    const share = money.rupees(m.freelancerShare);
    const split = payment && payment.splits && payment.splits[0];
    const you = side === 'freelancer';
    switch (m.moneyStatus) {
        case 'unpaid':
            return you ? (startRule === 'fund_then_work' ? "Not paid yet. Don't start this milestone until it shows as paid." : 'The client pays after approving this milestone.') : 'Not paid yet.';
        case 'payment_pending':
            return you ? `The client has started paying. ${P} hasn't confirmed it yet.` : `Checkout opened. If you've already paid, ${P} is confirming it; don't pay again.`;
        case 'payment_failed':
            return you ? "The client's payment didn't go through." : "The payment didn't go through. Nothing was charged, or your bank will return it.";
        case 'paid_to_freelancer':
            return you ? `The client paid ${amt} into your ${P} account. ${P} settles it to your bank.` : `Paid ${amt} to ${freelancerName} through ${P}. WorkHive doesn't hold this money.`;
        // pay up front: WorkHive holds the payment in its test account; a release is WorkHive's record
        case 'held_by_workhive': {
            const adv = money.rupees(m.advanceAmount || 0);
            const rest = money.rupees(m.amount - (m.advanceAmount || 0));
            // While changes are asked for, nothing is due automatically: the 7 days start again at the next delivery.
            if (m.workStatus === 'changes_requested') {
                return you
                    ? `The client paid ${amt}. Your advance of ${adv} is released to you, and WorkHive holds the other ${rest}. The client asked for changes, so automatic release is paused until you send the work again.`
                    : `Paid ${amt}. ${freelancerName}'s advance of ${adv} is released, and WorkHive holds the other ${rest}. You asked for changes, so automatic release is paused until ${freelancerName} sends the work again.`;
            }
            return you
                ? `The client paid ${amt}. Your advance of ${adv} is released to you, and WorkHive holds the other ${rest} until the client approves your work, or for 7 days after you send it.`
                : `Paid ${amt}. ${freelancerName}'s advance of ${adv} is released, and WorkHive holds the other ${rest} until you approve the work. If you don't answer within 7 days of delivery, it's released automatically.`;
        }
        case 'disputed': {
            const d = m.dispute || {};
            const who = d.openedBy === (you ? 'freelancer' : 'client') ? 'You' : you ? 'The client' : freelancerName;
            // Only older deliveries had separate final files; a single work link stays open to both sides.
            const subs = m.submissions || [];
            const last = subs[subs.length - 1];
            const locked = last && last.finalLinks && last.finalLinks.length ? ', and the final files stay locked,' : '';
            return `${who} opened a dispute. WorkHive is holding the ${money.rupees(m.amount - (m.advanceAmount || 0) - (m.refundedAmount || 0))} that wasn't released${locked} until you agree a split or WorkHive decides. Nothing is released automatically during a dispute.`;
        }
        case 'released_by_workhive': {
            if (m.releasedBy === 'dispute') return you ? `The dispute ended with the rest, ${money.rupees(m.amount - (m.advanceAmount || 0))}, released to you. Bank payouts aren't connected yet, so it stays recorded on WorkHive.` : `The dispute ended with the rest released to ${freelancerName}.`;
            const how = m.releasedBy === 'auto' ? ' automatically, 7 days after delivery' : '';
            return you
                ? `All ${amt} is released to you${how}. Bank payouts aren't connected yet, so it stays recorded on WorkHive.`
                : m.releasedBy === 'auto'
                    ? `All ${amt} was released to ${freelancerName} automatically: there was no answer within 7 days of delivery.`
                    : `Approved. All ${amt} is released to ${freelancerName}.`;
        }
        case 'collected':
            return you
                ? `The client paid ${amt} through ${P}. Payouts to freelancers aren't connected, so nothing is sent to your bank.`
                : `Paid ${amt} through ${P}. Payouts to freelancers aren't connected, so it isn't passed on to ${freelancerName}.`;
        case 'held_by_provider':
            return you ? `The client paid. ${P} is holding your share (${share}) until the client approves the work.` : `Paid. ${P} is holding ${freelancerName}'s share (${share}) until you approve the work.`;
        case 'release_requested':
            return you ? `Release requested from ${P}. Waiting for it to confirm.` : `Your approval was sent to ${P}. Waiting for it to confirm the release.`;
        case 'released':
            return you ? `${P} has released ${share} to you. It hasn't reached your bank yet.` : `${P} released the payment to ${freelancerName}.`;
        case 'settled': {
            const ref = split && split.utr ? ` (bank reference ${split.utr})` : '';
            const on = split && split.settledAt ? ` on ${new Date(split.settledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : '';
            if (!ref) return you ? `${P} reports ${share} settled to your bank account${on}.` : `${P} reports it settled to ${freelancerName}'s bank account${on}.`;
            return you ? `${share} reached your bank account${on}${ref}.` : `Settled to ${freelancerName}'s bank account${on}.`;
        }
        case 'refund_pending':
            return `A refund of ${money.rupees(refundAmount || m.amount)} to the client is in progress at ${P}. Banks usually take 5 to 7 working days once it's processed.`;
        case 'refunded':
            return `${P} refunded ${amt} to the client's ${provider === 'coinbase' ? 'test wallet' : 'original payment method'}.`;
        case 'partially_refunded':
            if (m.dispute && m.dispute.outcome) {
                const o = m.dispute.outcome;
                const how = o.by === 'admin' ? 'WorkHive decided the dispute' : 'The dispute was settled by agreement';
                return `${how}: ${money.rupees(o.toFreelancer)} released to ${you ? 'you' : freelancerName}, ${money.rupees(o.toClient)} refunded to the client by ${P}${o.toFreelancer > 0 ? '' : '. The advance stayed with ' + (you ? 'you' : freelancerName)}.`;
            }
            if (m.advanceAmount) return `Called off. ${P} refunded ${money.rupees(m.refundedAmount || 0)} to the client; the ${money.rupees(m.advanceAmount)} advance stayed with ${you ? 'you' : freelancerName}.`;
            return `${P} refunded ${money.rupees(m.refundedAmount || 0)} of ${amt} to the client.`;
        default:
            return '';
    }
};

const WORK_WORDS = {
    not_started: 'Not started', in_progress: 'In progress', submitted: 'Work submitted', changes_requested: 'Changes asked for', approved: 'Approved', cancelled: 'Cancelled',
};

module.exports = { providerName, moneyWords, WORK_WORDS, sentences };
