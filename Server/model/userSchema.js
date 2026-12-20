const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');


const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    firstName: {
        type: String,
    },
    lastName: {
        type: String,
    },
    email: {
        type: String,
        required: true,
        unique: true
    },
    phone: {
        type: Number,
        required: true,
        unique: true
    },
    password: {
        type: String,
        required: true
    },
    cpassword: {
        type: String,
        required: true
    },

    // Which side of the marketplace the account is on. Clients post jobs and hire; freelancers
    // send proposals and get paid. Accounts made before the split have none until their next log in.
    role: {
        type: String,
        enum: ['client', 'freelancer'],
    },
    // Email confirmation. false = signed up but not confirmed yet; undefined = an account from
    // before confirmation existed (treated as confirmed). Only a hash of the code is kept.
    emailVerified: {
        type: Boolean,
    },
    verify: {
        codeHash: String,
        expiresAt: Date,
        tries: Number,
        sentAt: Date,
    },
    // "Forgot password": the same kind of code, kept separately from the sign-up one.
    reset: {
        codeHash: String,
        expiresAt: Date,
        tries: Number,
        sentAt: Date,
    },
    special: {
        type: String,
    },
    time: {
        type: String,
    },
    price: {
        type: Number,
    },
    description: {
        type: String,
    },
    img: {
        type: String,
    },
    reviews: {
        type: String,
    },
    stars: {
        type: Number,
    },
    // Razorpay Route linked account the freelancer is paid into. Bank details go straight to
    // Razorpay; only the last four digits are kept here, for display.
    payout: {
        accountId: String,
        productId: String,
        status: String,          // requested | needs_clarification | under_review | activated | suspended
        bankLast4: String,
        updatedAt: Date,
    },
    // The public profile. Everything here may be shown to other people; contact details never are.
    profile: {
        headline: String,            // "React developer for small shops"
        about: String,
        location: String,            // city, country
        timezone: String,            // IANA name, e.g. Asia/Kolkata
        languages: [String],
        // freelancer side
        skills: [String],
        rate: Number,                // paise
        rateType: { type: String, enum: ['hourly', 'project'] },
        availability: { type: String, enum: ['available', 'limited', 'unavailable'] },
        hoursPerWeek: Number,
        experience: [{ title: String, org: String, from: String, to: String, description: String }],
        education: [{ school: String, degree: String, from: String, to: String }],
        certifications: [{ name: String, issuer: String, year: String, url: String }],
        portfolio: [{ title: String, description: String, role: String, skills: [String], link: String, year: String }],
        // client side
        kind: { type: String, enum: ['individual', 'company'] },
        company: { name: String, industry: String, size: String, website: String },
        updatedAt: Date,
    },
    // Wallet balances in paise: released money waiting to be withdrawn (see lib/wallet.js).
    wallet: {
        test: { type: Number, default: 0 },
        real: { type: Number, default: 0 },
    },
    // A deleted account keeps its id (contracts and messages still point at it) but nothing that
    // identifies the person.
    deleted: { type: Boolean },
    deletedAt: Date,
    // Failed log-in attempts in a row, and until when the account is paused after too many.
    loginFails: { type: Number, default: 0 },
    lockedUntil: Date,
    tokens: [
        {                                       // There are going to be many tokens right thats why taking an array.
            token: {
                type: String,
                required: true
            }
        }
    ],
}, {
    timestamps: true
}
)


//* Code for hashing the password

userSchema.pre('save', async function (next) {       // Bcoz of 'pre' method, 'next' func will automatically call itself before save() func in auth.js..
    if (this.isModified('password')) {
        this.password = await bcrypt.hash(this.password, 12);
        this.cpassword = await bcrypt.hash(this.cpassword, 12);
    }
});

//* For generating token
userSchema.methods.generateAuthToken = async function () {
    try {
        // Sessions last 30 days (the cookie lasts as long). Only the 10 newest sessions are kept,
        // so old devices drop off and the list never grows without limit.
        // A random id in each token keeps two sessions made in the same second apart, so ending
        // one (log out, password reset) never ends up keeping the other.
        let token = jwt.sign({ _id: this._id, sid: require('crypto').randomBytes(9).toString('base64url') }, process.env.SECRET_KEY, { expiresIn: '30d' })
        this.tokens = this.tokens.concat({ token: token }).slice(-10);
        await this.save();
        return token;
    }
    catch (err) {
        console.log("generateAuthToken error", err);
        throw err;
    }
}

// What may leave the server about a user: never the password hashes or session tokens.
userSchema.methods.toPublic = function () {
    const { _id, name, firstName, lastName, email, phone, role, special, payout, createdAt, emailVerified } = this;
    const profile = this.profile && this.profile.toObject ? this.profile.toObject() : this.profile || {};
    const admin = require('../lib/admin').isAdmin(this);
    return { _id, name, firstName, lastName, email, phone, role: role || null, special, createdAt, profile, emailVerified: emailVerified === true, ...(admin ? { admin: true } : {}),
        payout: payout && payout.accountId ? { status: payout.status, bankLast4: payout.bankLast4 } : null };
};

userSchema.statics.ROLES = ['client', 'freelancer'];
userSchema.statics.sideName = (role) => (role === 'client' ? 'Client' : 'Freelancer');

//* Collection Creation
const User = mongoose.model('Users', userSchema)

module.exports = User;