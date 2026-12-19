const mongoose = require('mongoose');

const DB = process.env.DATABASE;

// Remember why the database is unreachable, so /health and sign-up can say so plainly.
// Only a short category leaves the server, never the connection string or the raw error.
const status = { reason: DB ? null : 'not-configured' };
const classify = (err) => {
    const m = String((err && err.message) || err || '').toLowerCase();
    if (/bad auth|authentication failed|auth.*fail|not authorized/.test(m)) return 'bad-credentials';
    if (/invalid scheme|uri must|unescaped|querysrv|enotfound|getaddrinfo/.test(m)) return 'bad-address';
    // Mongoose adds an "IP isn't whitelisted" hint to EVERY Atlas network failure, so a timeout is
    // reported as "unreachable" (paused cluster, blocked address or a network blip alike).
    return 'unreachable';
};

// Connect, and on serverless keep trying: an instance whose first attempt failed (a cold start
// racing a cluster that is waking up, a network blip) must not stay broken until it is recycled.
let attempt = null;
const connect = () => {
    if (!DB) return Promise.resolve();
    if (mongoose.connection.readyState === 1) return Promise.resolve();
    if (attempt) return attempt;
    attempt = mongoose.connect(DB, { serverSelectionTimeoutMS: 7000 })
        .then(() => {
            status.reason = null;
            console.log('connection successful');
        })
        .catch((err) => {
            status.reason = classify(err);
            console.log('Connection Unsuccessful :(', status.reason, err && err.message);
        })
        .finally(() => { attempt = null; });
    return attempt;
};
if (DB) connect(); else console.log('Connection Unsuccessful :( DATABASE is not set');

// Wait for a connection (retrying if the last attempt failed); resolves true when connected.
const ensureDb = async () => {
    if (mongoose.connection.readyState !== 1) await connect();
    return mongoose.connection.readyState === 1;
};

// What a person can do about each problem (shown on /health).
const ADVICE = {
    'not-configured': 'The server has no DATABASE setting. Add it in Vercel: Settings > Environment Variables, then redeploy.',
    'bad-credentials': 'MongoDB rejected the username or password in the DATABASE setting. Check the database user in Atlas and the DATABASE value in Vercel.',
    'bad-address': 'The DATABASE setting is not a valid MongoDB address. Copy the connection string from Atlas (Connect > Drivers) again.',
    unreachable: "The server can't reach MongoDB. In Atlas check the cluster is running (not paused) and that Network Access allows 0.0.0.0/0.",
};

const dbState = () => {
    const ready = mongoose.connection.readyState; // 0 down, 1 up, 2 connecting, 3 closing
    if (ready === 1) return { ok: true, state: 'connected' };
    if (status.reason) return { ok: false, state: status.reason, advice: ADVICE[status.reason] };
    return { ok: false, state: ready === 2 ? 'connecting' : 'disconnected' };
};

module.exports = { dbState, ensureDb, ADVICE };
