// Sends the site's emails over SMTP (works with Gmail, Brevo, Outlook, Zoho, ...).
// Settings: SMTP_HOST, SMTP_PORT (465 = TLS, 587 = STARTTLS), SMTP_USER, SMTP_PASS,
// MAIL_FROM (e.g. "WorkHive <you@gmail.com>"; defaults to SMTP_USER).
// Local runs without SMTP print the email to the server log instead.
const nodemailer = require('nodemailer');
const addressparser = require('nodemailer/lib/addressparser');

const configured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
const live = () => Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production');

let transport = null;
const getTransport = () => {
    if (!transport) {
        const port = Number(process.env.SMTP_PORT || 587);
        transport = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port,
            secure: port === 465,
            auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
            connectionTimeout: 8000,
            greetingTimeout: 8000,
        });
    }
    return transport;
};

// Brevo's SMTP login (…@smtp-brevo.com) can't be the sender, so MAIL_FROM must be set with it.
// Preserve the verified sender mailbox, while always using the current WorkHive display name.
const fromAddress = () => {
    const configuredSender = process.env.MAIL_FROM || (/@smtp-brevo\.com$/i.test(process.env.SMTP_USER || '') ? '' : process.env.SMTP_USER || '');
    const addresses = addressparser(configuredSender);
    return addresses.length === 1 && addresses[0].address ? { name: 'WorkHive', address: addresses[0].address } : null;
};

// Can this server send email? Live servers must have SMTP; local ones fall back to the log.
const ready = () => (configured() && Boolean(fromAddress())) || (!configured() && !live());

// For /health: what state email is in, and what to do about it. Never reveals the settings.
const status = () => {
    if (configured() && !fromAddress()) return { ready: false, state: 'no-sender', fix: 'Add MAIL_FROM (e.g. "WorkHive <you@example.com>", a sender verified in Brevo) in Vercel, then redeploy.' };
    if (configured()) return { ready: true, state: 'set' };
    if (!live()) return { ready: true, state: 'log-only' };
    return { ready: false, state: 'missing', fix: 'Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM in Vercel, then redeploy.' };
};

const send = async ({ to, subject, text, html, replyTo }) => {
    if (!configured()) {
        if (live()) throw new Error('email is not set up (SMTP settings missing)');
        console.log(`\n[mail, not sent: no SMTP settings]\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
        return;
    }
    const from = fromAddress();
    if (!from) throw new Error('MAIL_FROM is not set');
    await getTransport().sendMail({ from, to, subject, text, html, ...(replyTo ? { replyTo } : {}) });
};

module.exports = { send, ready, configured, status };
