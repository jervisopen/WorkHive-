const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;

// A conversation is between one client and one freelancer, optionally about one job (and the
// contract that came from it). Each person has their own unread count and can block the other.
const conversationSchema = new mongoose.Schema({
    client: { type: ObjectId, ref: 'Users', required: true, index: true },
    freelancer: { type: ObjectId, ref: 'Users', required: true, index: true },
    job: { type: ObjectId, ref: 'Jobs', default: null },
    contract: { type: ObjectId, ref: 'Contracts', default: null },
    last: { body: String, sender: ObjectId, at: Date },
    unread: { client: { type: Number, default: 0 }, freelancer: { type: Number, default: 0 } },
    blockedBy: [{ type: ObjectId, ref: 'Users' }],
}, { timestamps: true });
// one conversation per pair and job
conversationSchema.index({ client: 1, freelancer: 1, job: 1 }, { unique: true });

const messageSchema = new mongoose.Schema({
    conversation: { type: ObjectId, ref: 'Conversations', required: true, index: true },
    sender: { type: ObjectId, ref: 'Users', required: true },
    body: { type: String, maxlength: 4000 },
    // the sender's own id for this message, so a retried send never creates a duplicate
    clientKey: { type: String, maxlength: 64 },
    readAt: Date,
    deletedAt: Date,
}, { timestamps: true });
messageSchema.index({ conversation: 1, createdAt: 1 });
messageSchema.index({ sender: 1, clientKey: 1 }, { unique: true, partialFilterExpression: { clientKey: { $type: 'string' } } });

// Someone reporting a person, a message or a job. Kept for the team to review.
const reportSchema = new mongoose.Schema({
    reporter: { type: ObjectId, ref: 'Users', required: true },
    targetType: { type: String, enum: ['user', 'message', 'job'], required: true },
    target: { type: ObjectId, required: true },
    reason: { type: String, enum: ['spam', 'scam', 'abuse', 'fake', 'other'], required: true },
    note: { type: String, maxlength: 1000 },
    status: { type: String, enum: ['open', 'reviewed'], default: 'open' },
}, { timestamps: true });
reportSchema.index({ reporter: 1, targetType: 1, target: 1 }, { unique: true });

module.exports = {
    Conversation: mongoose.model('Conversations', conversationSchema),
    Message: mongoose.model('Messages', messageSchema),
    Report: mongoose.model('Reports', reportSchema),
};
