// The test-money wallet: pretend money released on an older test-money project waits here until
// its owner "withdraws" it, which sends nothing anywhere.
//
// Today only TEST money uses it (see lib/testMoney.js): withdrawals finish at once and nothing is
// sent anywhere. Only releasing an OLDER test-money escrow contract credits it; new projects never
// do. Real money on older Route contracts was held at Razorpay, which settled it after release. Holding real money
// in a wallet needs an RBI licence (or a provider that holds it), so real-money withdrawals stay
// off until that is in place.
const User = require('../model/userSchema');
const WalletEntry = require('../model/walletSchema');

const MIN_WITHDRAWAL = 1000; // ₹10, in paise
// Withdrawals only move TEST money, so no real bank account, UPI ID or crypto address is ever
// asked for or stored: a test withdrawal goes nowhere.

// Money in, once per contract. Returns true if this call credited it.
const credit = async (userId, contract, amount, money) => {
    if (!(amount > 0)) return false;
    try {
        await WalletEntry.create({ user: userId, kind: 'credit', amount, money, contract: contract._id, title: contract.title, note: 'Released by the client' });
    } catch (err) {
        if (err && err.code === 11000) return false; // already credited
        throw err;
    }
    await User.updateOne({ _id: userId }, { $inc: { [`wallet.${money}`]: amount } });
    return true;
};

// A test-money withdrawal has no destination: nothing is sent anywhere.
const TEST_DESTINATION = { method: null, destination: 'Nothing sent (test money)' };

// Money out. Takes it from the balance in one step that only matches if there is enough, so two
// withdrawals at once can never take more than is there.
const withdraw = async (userId, amount, money, dest) => {
    const user = await User.findOneAndUpdate({ _id: userId, [`wallet.${money}`]: { $gte: amount } }, { $inc: { [`wallet.${money}`]: -amount } }, { new: true });
    if (!user) return null;
    try {
        const note = money === 'test' ? 'Test money: nothing was sent' : 'Withdrawal requested';
        return await WalletEntry.create({ user: userId, kind: 'withdrawal', amount, money, method: dest.method, coin: dest.coin, destination: dest.destination, status: money === 'test' ? 'done' : 'pending', note });
    } catch (err) {
        await User.updateOne({ _id: userId }, { $inc: { [`wallet.${money}`]: amount } }); // put it back
        throw err;
    }
};

module.exports = { MIN_WITHDRAWAL, TEST_DESTINATION, credit, withdraw };
