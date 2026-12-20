const mongoose = require('mongoose');


const FJSchema = new mongoose.Schema({
    category: {
        type: String,
        // required: true
    },
    title: {
        type: String,
        required: true
    },
    date: {
        type: String,
        // required: true
    },
    duration: {
        type: String,
        // required: true
    },
    description: {
        type: String,
        required: true
    },
    price: {
        type: String,
        // required: true
    },
    image: {
        type: String,
        // required: true
    },
    // the full brief (jobs posted before these existed simply have none)
    responsibilities: String,
    skills: [String],
    qualifications: String,
    experienceLevel: { type: String, enum: ['entry', 'intermediate', 'expert'] },
    payType: { type: String, enum: ['fixed', 'hourly'] },
    budget: Number,                       // paise: the fixed price, or the hourly rate
    workplace: { type: String, enum: ['remote', 'hybrid', 'onsite'] },
    location: String,
    deadline: Date,                       // last day to apply
    openings: Number,
    deliverables: String,
    instructions: String,
    // who posted it (jobs posted before accounts were linked have none), and whether it's still open
    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', index: true },
    status: { type: String, enum: ['open', 'hired', 'closed'], default: 'open' },
    deletedAt: Date, // removed from listings; proposal and project history retain the job reference

}, {
    timestamps: true
})

//* Collection Creation
const Jobs = mongoose.model('Jobs', FJSchema)

module.exports = Jobs;