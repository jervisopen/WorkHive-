// TEMPORARY: test money, so friends could try the whole hire-to-payout flow while Razorpay reviewed
// the account. Clients "pay" with pretend money, nothing is charged, nothing is paid out, and
// freelancers don't need a bank account. Since escrow was removed from new projects, it only applies
// to OLDER escrow contracts that are still open (pay/test answers 409 not_escrow for new projects),
// and to withdrawing an existing test-money wallet balance. Remove this file (and every place that
// requires it) when the owner says so.
//
// OFF by default (19 Dec 2026): set TEST_MONEY=1 to switch it on. It also switches itself off
// whenever a live Razorpay key is set, so it can never run next to real payments.
const on = () => process.env.TEST_MONEY === '1' && !/^rzp_live_/.test(String(process.env.RAZORPAY_KEY_ID || ''));
module.exports = { on };
