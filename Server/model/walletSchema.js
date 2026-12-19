const mongoose = require('mongoose');

// One line in a person's wallet: money in (a released contract) or out (a withdrawal).
// Amounts are in paise and always positive; `kind` says which way it went. The balance itself
// lives on the user (User.wallet) and only ever changes in the same step as a line is written.
const walletEntrySchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true, index: true },
    kind: { type: String, enum: ['credit', 'withdrawal'], required: true },
    amount: { type: Number, required: true, min: 1 },
    money: { type: String, enum: ['test', 'real'], required: true },
    contract: { type: mongoose.Schema.Types.ObjectId, ref: 'Contracts' },
    title: String,
    method: { type: String, enum: ['bank', 'upi', 'crypto', null], default: null },
    coin: String,                // for crypto withdrawals, e.g. USDT-TRC20
    destination: String,         // masked: never a full account number or address
    status: { type: String, enum: ['done', 'pending', 'failed'], default: 'done' },
    note: String,
}, { timestamps: true });

// a contract can be credited to a wallet once, however many times release is pressed
walletEntrySchema.index({ contract: 1, kind: 1 }, { unique: true, partialFilterExpression: { kind: 'credit' } });

module.exports = mongoose.model('WalletEntry', walletEntrySchema);
