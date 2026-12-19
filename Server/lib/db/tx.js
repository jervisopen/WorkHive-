// Run several database writes as one MongoDB transaction where the server supports it (Atlas
// clusters are replica sets, so they do). A standalone local mongod can't, so there the writes run
// in order without one: every money write is still a conditional update or guarded by a unique
// index, so running the same step twice can't count anything twice.
//
// Never call a payment provider inside `fn`: a transaction can be retried, a provider call can't.
const mongoose = require('mongoose');

let support = null;
const supportsTransactions = async () => {
    if (support !== null) return support;
    try {
        const hello = await mongoose.connection.db.admin().command({ hello: 1 });
        support = Boolean(hello.setName || hello.msg === 'isdbgrid');
    } catch (e) {
        support = false;
    }
    return support;
};

const withTx = async (fn) => {
    if (!(await supportsTransactions())) return fn(null);
    const session = await mongoose.startSession();
    try {
        let out;
        await session.withTransaction(async () => { out = await fn(session); });
        return out;
    } finally {
        await session.endSession();
    }
};

// for tests
const resetSupportCache = () => { support = null; };

module.exports = { withTx, supportsTransactions, resetSupportCache };
