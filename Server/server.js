const dotenv = require('dotenv');
const express = require('express');
const cors = require('cors');   
const cookie_parser = require('cookie-parser')
const app = express();

dotenv.config({ path: './config.env' });

const PORT = process.env.PORT || 5000;
const { dbState, ensureDb } = require('./db/conn.js');

const { jobHidden } = require('./lib/moderation');
const FJSchema = require('./model/FJSchema');

app.use(cors({
    origin: ["http://localhost:3000", process.env.BASE_URL],
    credentials: true,
    methods: "GET,HEAD,PUT,PATCH,POST,DELETE",
    allowedHeaders: "Content-Type,Authorization",
  }));

// milestone-payment webhooks read their own raw body, so they come before the JSON parser
app.use(require('./router/webhooks'));
// keep the raw body too: payment webhooks are signed over the exact bytes received
app.use(express.json({ verify: (req, _res, buf) => { req.rawBody = buf; } }));                        
app.use(cookie_parser());
// Every request first makes sure the database is connected (reconnecting if an earlier attempt
// failed), so one bad moment never leaves a server instance broken.
app.use((req, res, next) => { ensureDb().then(() => next(), () => next()); });
app.use(require('./router/auth'));
app.use(require('./router/market'));
app.use(require('./router/people'));
app.use(require('./router/messages'));
app.use(require('./router/notifications')); // the bell, and browser push
app.use(require('./router/support')); // "Write to us" on the Contact page
app.use(require('./router/account'));
app.use(require('./router/payments'));
app.use(require('./router/admin'));      // disputes: only accounts in ADMIN_EMAILS   // milestone payments: off unless PAYMENTS_MODE is set


// Is the server set up? Safe to open in a browser: it shows only yes/no answers, never secrets.
// Which payment keys are set (and whether they are live or test) is shown only to someone who sends
// the HEALTH_TOKEN as an x-health-token header, so strangers can't map the payment setup.
const crypto = require('crypto');
const healthDetail = (req) => {
    const want = String(process.env.HEALTH_TOKEN || ''), got = String(req.get('x-health-token') || '');
    if (!want || !got) return false;
    const a = crypto.createHash('sha256').update(want).digest(), b = crypto.createHash('sha256').update(got).digest();
    return crypto.timingSafeEqual(a, b);
};
app.get('/health', async (req, res) => {
    await ensureDb();
    const db = dbState();
    const secret = Boolean(process.env.SECRET_KEY);
    const mail = require('./lib/mailer').status();
    const ok = db.ok && secret && mail.ready;
    res.status(ok ? 200 : 503).json({
        ok,
        database: db.state,
        ...(db.advice ? { databaseFix: db.advice } : {}),
        secretKey: secret ? 'set' : 'missing',
        ...(secret ? {} : { secretKeyFix: 'Add SECRET_KEY (any long random text) in Vercel: Settings > Environment Variables, then redeploy.' }),
        email: mail.state,
        ...(mail.fix ? { emailFix: mail.fix } : {}),
        ...(healthDetail(req) ? { detail: {
        // the help assistant and payments are optional, so they never make the site "not ok"
        assistant: process.env.NVIDIA_API_KEY ? 'nvidia' : process.env.GEMINI_API_KEY ? 'gemini' : process.env.ANTHROPIC_API_KEY ? 'claude' : 'missing',
        // payments are optional, so they never make the site "not ok"
        payments: {
            razorpay: process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? (String(process.env.RAZORPAY_KEY_ID).startsWith('rzp_live_') ? 'live' : 'test') : 'missing',
            webhook: process.env.RAZORPAY_WEBHOOK_SECRET ? 'set' : 'missing',
            hold: process.env.ESCROW_MODE === 'tracked' ? 'tracked' : 'route',
            crypto: process.env.NOWPAYMENTS_API_KEY && process.env.NOWPAYMENTS_IPN_SECRET ? 'set' : 'missing',
        },
        } } : {}),
    });
});

app.get('/', (req, res) => {
    res.send("Reserved for WorkHive");
})


// POST /Jobs lives in router/market.js: it records who posted the job.

app.get('/JobsFetch', async (req, res) => {
    const JobsFetch = (await FJSchema.find({ deletedAt: null }).lean()).filter((j) => !jobHidden(j));
    res.json({
        data: JobsFetch
    })
})



// Run a normal server locally (`node server.js`); on Vercel the app is
// imported by api/index.js and run as a serverless function instead.
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server is running at port no ${PORT}`);
    })
}

module.exports = app;