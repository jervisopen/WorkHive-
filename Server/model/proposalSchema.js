const mongoose = require('mongoose');

// A freelancer's offer on a job: what they'd charge, how long it would take, and why them.
const proposalSchema = new mongoose.Schema({
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Jobs', required: true, index: true },
    freelancer: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true, index: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', index: true },
    amount: { type: Number, required: true },            // paise
    duration: { type: String, default: '' },
    coverLetter: { type: String, required: true, maxlength: 4000 },
    // the share of the price the freelancer gets as soon as the client pays (the "pay up front" plan)
    advancePct: { type: Number, min: 10, max: 50 },
    status: { type: String, enum: ['pending', 'accepted', 'declined', 'withdrawn'], default: 'pending', index: true },
}, { timestamps: true });

module.exports = mongoose.model('Proposals', proposalSchema);
