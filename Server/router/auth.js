const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const authenticate = require('../middleware/authenticate');

const { dbState } = require('../db/conn');
const User = require('../model/userSchema');
const mailer = require('../lib/mailer');
const verifyCode = require('../lib/verify');
const passwordRules = require('../lib/password');

// The session cookie: unreadable from page scripts, sent only over HTTPS in production, and
// gone after 30 days like the token inside it.
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const cookieOptions = () => ({
    expires: new Date(Date.now() + SESSION_MS),
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(process.env.VERCEL) || process.env.NODE_ENV === 'production',
    path: '/',
});
const signIn = async (res, user) => {
    const token = await user.generateAuthToken();
    res.cookie("jwtoken1", token, cookieOptions());
};
// Too many wrong passwords in a row pauses log-in for that account for a while.
const MAX_FAILS = 8;
const LOCK_MS = 15 * 60 * 1000;
const MAIL_FAILED = "We couldn't send the code to that email address. Check the address and try again.";


// router.get('/', (req, res) => {
//     res.send('Hello world from the router js');
// })

// Before touching accounts: is the server able to? Answers with what is wrong instead of a vague failure.
const notReady = (res) => {
    if (!process.env.SECRET_KEY) {
        console.log('auth: SECRET_KEY is not set');
        res.status(503).json({ error: "Accounts aren't switched on yet: the server is missing its SECRET_KEY setting. Please try again later." });
        return true;
    }
    const db = dbState();   // the request middleware has just tried to connect
    if (!db.ok) {
        console.log('auth: database not ready:', db.state);
        res.status(503).json({ error: "We can't reach our database right now, so accounts can't be created or opened. Please try again in a few minutes." });
        return true;
    }
    return false;
};
const dbDown = (err) => /buffering timed out|ECONNREFUSED|server selection|topology|not connected|MongoNetwork/i.test(String((err && err.message) || err));

// SingUp Route

router.post('/register', async (req, res) => {
    const body = req.body || {};
    const firstName = String(body.firstName || '').trim();
    const lastName = String(body.lastName || '').trim();
    // Older clients send a single "name"; newer ones send first and last name.
    const name = String(body.name || `${firstName} ${lastName}`).trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').replace(/\D/g, '');
    // Only account details are taken here. Ratings and reviews come from real reviews later, never from sign-up.
    const { password, cpassword } = body;
    const role = User.ROLES.includes(body.role) ? body.role : null;

    if (!role) {
        return res.status(422).json({ error: "Choose whether you're signing up as a client or a freelancer." });
    }
    if (!name || !email || !phone || !password || !cpassword) {
        return res.status(422).json({ error: "Please fill in every field." });
    }
    if (password !== cpassword) {
        return res.status(422).json({ error: "The passwords don't match." });
    }
    const weak = passwordRules.message(password);
    if (weak) return res.status(422).json({ error: weak, field: 'password' });

    if (notReady(res)) return;
    if (!mailer.ready()) {
        console.log('register: SMTP settings are missing, so confirmation codes cannot be sent');
        return res.status(503).json({ error: "Sign-up is paused: the site can't send confirmation emails yet. Please try again later." });
    }
    try {
        // An account that was started but never confirmed can be started again (the details are
        // replaced); a confirmed one cannot.
        const existing = await User.findOne({ email });
        if (existing && existing.emailVerified !== false) {
            return res.status(422).json({ error: "An account with this email already exists. Log in instead." });
        }
        if (await User.findOne({ phone, ...(existing ? { _id: { $ne: existing._id } } : {}) })) {
            return res.status(422).json({ error: "This phone number is already registered to another account." });
        }

        const details = { name, firstName, lastName, email, phone, role, password, cpassword, emailVerified: false };
        const user = existing ? Object.assign(existing, details) : new User(details);
        await user.save();

        // The account only works once the emailed code is entered (POST /verify-email).
        let devCode;
        try {
            devCode = await verifyCode.issue(user);
        } catch (mailErr) {
            console.log('register: sending the code failed', mailErr && mailErr.message);
            return res.status(502).json({ error: MAIL_FAILED });
        }
        return res.status(201).json({ verify: true, email, role, name: firstName || name, ...(devCode ? { devCode } : {}) });
    }
    catch (err) {
        console.log("register error", err);
        if (err && err.code === 11000) {
            return res.status(422).json({ error: "This email or phone number is already registered." });
        }
        if (err && err.name === 'ValidationError') {
            return res.status(422).json({ error: "Some details weren't accepted. Check each field and try again." });
        }
        if (dbDown(err)) {
            return res.status(503).json({ error: "We can't reach our database right now, so your account wasn't created. Please try again in a few minutes." });
        }
        return res.status(500).json({ error: "We couldn't create your account right now. Please try again." });
    }
})

// Login Route

router.post('/Login', async (req, res) => {
    try {
        const email = String((req.body && req.body.email) || '').trim().toLowerCase();
        const password = (req.body && req.body.password) || '';
        // The side the person is logging in on. Older clients send none and are let in as they are.
        const side = User.ROLES.includes(req.body && req.body.role) ? req.body.role : null;

        if (!email || !password) {
            return res.status(400).json({ error: "Enter your email and password." });
        }
        if (notReady(res)) return;

        const userLogin = await User.findOne({ email });
        if (userLogin && userLogin.lockedUntil && userLogin.lockedUntil > new Date()) {
            const mins = Math.ceil((userLogin.lockedUntil - Date.now()) / 60000);
            return res.status(429).json({ error: `Too many wrong passwords. Log-in for this account is paused; try again in ${mins} minute${mins === 1 ? '' : 's'}.` });
        }
        const isMatch = userLogin ? await bcrypt.compare(password, userLogin.password) : false;
        if (!isMatch) {
            if (userLogin) {
                const fails = (userLogin.loginFails || 0) + 1;
                await User.updateOne({ _id: userLogin._id }, fails >= MAX_FAILS
                    ? { loginFails: 0, lockedUntil: new Date(Date.now() + LOCK_MS) }
                    : { loginFails: fails });
            }
            return res.status(400).json({ error: "That email and password don't match." });
        }
        if (userLogin.loginFails || userLogin.lockedUntil) { userLogin.loginFails = 0; userLogin.lockedUntil = undefined; }
        if (userLogin.emailVerified === false) {
            // Signed up but never confirmed: send a fresh code (unless one went out moments ago).
            let devCode;
            if (!verifyCode.waitLeft(userLogin)) {
                try { devCode = await verifyCode.issue(userLogin); } catch (mailErr) { console.log('login: sending the code failed', mailErr && mailErr.message); }
            }
            return res.status(403).json({
                needsVerification: true, email, role: userLogin.role || null,
                error: `Confirm your email to log in. We sent a code to ${email}.`,
                ...(devCode ? { devCode } : {}),
            });
        }
        if (side && userLogin.role && userLogin.role !== side) {
            return res.status(403).json({
                error: `This is a ${User.sideName(userLogin.role).toLowerCase()} account. Log in on the ${User.sideName(userLogin.role)} side.`,
                role: userLogin.role,
            });
        }
        // An account from before the split takes the side it first logs in on (saved with the token below).
        if (side && !userLogin.role) userLogin.role = side;

        await signIn(res, userLogin);
        return res.json({ message: "User SignIn Successfully ", role: userLogin.role || null });
    }
    catch (err) {
        console.log("login error", err);
        if (dbDown(err)) return res.status(503).json({ error: "We can't reach our database right now. Please try again in a few minutes." });
        return res.status(500).json({ error: "We couldn't log you in right now. Please try again." });
    }
});


// Confirm an email address with the code that was sent to it; this also signs the person in.
router.post('/verify-email', async (req, res) => {
    const email = String((req.body && req.body.email) || '').trim().toLowerCase();
    const code = String((req.body && req.body.code) || '').trim();
    if (!email || !/^\d{6}$/.test(code.replace(/\s/g, ''))) {
        return res.status(422).json({ error: "Enter the 6-digit code from the email." });
    }
    if (notReady(res)) return;
    try {
        const user = await User.findOne({ email });
        if (!user || user.emailVerified !== false) {
            return res.status(400).json({ error: user ? "This email is already confirmed. Log in instead." : "We couldn't find a sign-up for this email. Sign up again." });
        }
        const problem = await verifyCode.check(user, code);
        if (problem) return res.status(400).json({ error: problem });
        user.emailVerified = true;
        user.verify = undefined;
        await signIn(res, user);   // saves the user, with the new token
        return res.json({ message: "Email confirmed", role: user.role || null, name: user.firstName || user.name });
    } catch (err) {
        console.log('verify error', err);
        if (dbDown(err)) return res.status(503).json({ error: "We can't reach our database right now. Please try again in a few minutes." });
        return res.status(500).json({ error: "We couldn't confirm your email right now. Please try again." });
    }
});

// Send another code (at most one every 45 seconds).
router.post('/resend-code', async (req, res) => {
    const email = String((req.body && req.body.email) || '').trim().toLowerCase();
    if (!email) return res.status(422).json({ error: "Enter your email address." });
    if (notReady(res)) return;
    try {
        const user = await User.findOne({ email });
        if (!user || user.emailVerified !== false) return res.status(400).json({ error: "There's nothing to confirm for this email. Log in or sign up." });
        const wait = verifyCode.waitLeft(user);
        if (wait) return res.status(429).json({ error: `Wait ${wait} seconds before asking for another code.`, wait });
        let devCode;
        try { devCode = await verifyCode.issue(user); } catch (mailErr) {
            console.log('resend: sending the code failed', mailErr && mailErr.message);
            return res.status(502).json({ error: MAIL_FAILED });
        }
        return res.json({ sent: true, ...(devCode ? { devCode } : {}) });
    } catch (err) {
        console.log('resend error', err);
        return res.status(500).json({ error: "We couldn't send a new code right now. Please try again." });
    }
});

// ---- Forgot password
// Step 1: email a reset code. The answer is the same whether or not the account exists, so this
// can't be used to find out who has a WorkHive account.
const RESET_SENT = "If there's a WorkHive account for this email, we've sent it a 6-digit code.";
router.post('/forgot-password', async (req, res) => {
    const email = String((req.body && req.body.email) || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(422).json({ error: "Enter the email address you signed up with." });
    if (notReady(res)) return;
    try {
        const user = await User.findOne({ email });
        if (!user || user.deleted) return res.json({ sent: true, message: RESET_SENT });
        // asked moments ago: no new email, and the same answer as for any other address
        if (verifyCode.waitLeft(user, 'reset')) return res.json({ sent: true, message: RESET_SENT });
        let devCode;
        try { devCode = await verifyCode.issue(user, 'reset'); } catch (mailErr) {
            console.log('forgot-password: sending the code failed', mailErr && mailErr.message);
            return res.status(502).json({ error: "We couldn't send the email right now. Please try again in a few minutes." });
        }
        return res.json({ sent: true, message: RESET_SENT, ...(devCode ? { devCode } : {}) });
    } catch (err) {
        console.log('forgot-password error', err);
        if (dbDown(err)) return res.status(503).json({ error: "We can't reach our database right now. Please try again in a few minutes." });
        return res.status(500).json({ error: "We couldn't send a code right now. Please try again." });
    }
});

// Step 2: the code and a new password. Every device signed in to the account is signed out,
// and this one is signed in with the new password.
router.post('/reset-password', async (req, res) => {
    const email = String((req.body && req.body.email) || '').trim().toLowerCase();
    const code = String((req.body && req.body.code) || '').replace(/\s/g, '');
    const password = String((req.body && req.body.password) || '');
    if (!email || !/^\d{6}$/.test(code)) return res.status(422).json({ error: "Enter the 6-digit code from the email.", field: 'code' });
    const weak = passwordRules.message(password);
    if (weak) return res.status(422).json({ error: weak, field: 'password' });
    if (notReady(res)) return;
    try {
        // One answer for every wrong, expired or used-up code, and for an email with no account,
        // so the answer never says whether an account exists. Tries are still counted (5 per code).
        const BAD_CODE = "That code isn't right or has expired. Check the latest email, or send a new code.";
        const user = await User.findOne({ email });
        if (!user || user.deleted) return res.status(400).json({ error: BAD_CODE, field: 'code' });
        if (await verifyCode.check(user, code, 'reset')) return res.status(400).json({ error: BAD_CODE, field: 'code' });
        if (await bcrypt.compare(password, user.password)) return res.status(422).json({ error: "That's your current password. Choose a new one, or go back and log in with it.", field: 'password' });
        user.password = password;
        user.cpassword = password;       // hashed with the password when saved
        user.reset = undefined;
        user.tokens = [];                // sign out everywhere
        user.loginFails = 0;
        user.lockedUntil = undefined;
        if (user.emailVerified === false) { user.emailVerified = true; user.verify = undefined; }   // the code proved the email
        await signIn(res, user);         // saves the user with the new password and one new session
        return res.json({ message: 'Password changed', role: user.role || null });
    } catch (err) {
        console.log('reset-password error', err);
        if (dbDown(err)) return res.status(503).json({ error: "We can't reach our database right now. Please try again in a few minutes." });
        return res.status(500).json({ error: "We couldn't change your password right now. Please try again." });
    }
});

//* Profile Page
router.get('/profile', authenticate, (req, res) => {
    res.send(req.rootUser.toPublic());
})

//* FindJobs Page
router.get('/Findjobs', authenticate, (req, res) => {
    res.send(req.rootUser.toPublic());
})

//* FindFreelancers Page
router.get('/FindFreelancer', authenticate, (req, res) => {
    res.send(req.rootUser.toPublic());
})

//* LogOut Page
// Ends this session on the server too, so a copied cookie stops working.
const logout = async (req, res) => {
    const token = req.cookies && req.cookies.jwtoken1;
    if (token) await User.updateOne({ 'tokens.token': token }, { $pull: { tokens: { token } } }).catch(() => null);
    const { expires, ...opts } = cookieOptions();
    res.clearCookie('jwtoken1', opts);
    res.status(200).send('User Logout');
};
router.get('/Logout', logout);
router.post('/Logout', logout);

//* Get user data for Home page
router.get('/getdata', authenticate, (req, res) => {
    res.send(req.rootUser.toPublic());
})

module.exports = router;


//* HTTPS Status codes ==> https://developer.mozilla.org/en-US/docs/Web/HTTP/Status