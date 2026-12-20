// One-time email codes: 6 digits, valid 10 minutes, 5 tries, a new one at most every 45 s.
// Only a hash of the code is stored. Two kinds, kept apart: 'verify' (confirming the email at
// sign-up) and 'reset' (choosing a new password); a code of one kind never works for the other.
const crypto = require('crypto');
const mailer = require('./mailer');

const TTL_MS = 10 * 60 * 1000;
const MAX_TRIES = 5;
const RESEND_MS = 45 * 1000;

const hash = (user, code, kind = 'verify') => crypto.createHash('sha256').update(`${kind === 'verify' ? '' : kind + ':'}${user._id}:${code}:${process.env.SECRET_KEY || ''}`).digest('hex');

const waitLeft = (user, kind = 'verify') => {
    const sent = user[kind] && user[kind].sentAt ? new Date(user[kind].sentAt).getTime() : 0;
    return Math.max(0, Math.ceil((sent + RESEND_MS - Date.now()) / 1000));
};

const resetEmail = (name, code) => ({
    subject: `${code} is your WorkHive password reset code`,
    text: `Hi ${name || 'there'},\n\nSomeone asked to reset the password for your WorkHive account. Your code is ${code}.\nIt works for 10 minutes. If it wasn't you, ignore this email: your password stays the same.\n\nWorkHive`,
    html: `<div style="font-family:Arial,sans-serif;background:#f7f2ea;padding:32px 16px">
  <div style="max-width:440px;margin:0 auto;background:#fffdf9;border-radius:20px;padding:32px;color:#171310">
    <p style="margin:0 0 20px;font-size:22px;font-weight:800">Work<span style="color:#9b610d">Hive</span></p>
    <p style="margin:0 0 8px;font-size:16px">Hi ${String(name || 'there').replace(/[<>&"]/g, '')},</p>
    <p style="margin:0 0 20px;font-size:16px;color:#564d43">Here is your code to choose a new password. It works for 10 minutes.</p>
    <p style="margin:0 0 20px;font-size:36px;font-weight:800;letter-spacing:8px;font-family:Courier,monospace">${code}</p>
    <p style="margin:0;font-size:13px;color:#6b6155">If you didn't ask for this, ignore this email: your password stays the same.</p>
  </div>
</div>`,
});

const email = (name, code) => ({
    subject: `${code} is your WorkHive code`,
    text: `Hi ${name || 'there'},\n\nYour WorkHive confirmation code is ${code}.\nIt works for 10 minutes. If you didn't sign up, you can ignore this email.\n\nWorkHive`,
    html: `<div style="font-family:Arial,sans-serif;background:#f7f2ea;padding:32px 16px">
  <div style="max-width:440px;margin:0 auto;background:#fffdf9;border-radius:20px;padding:32px;color:#171310">
    <p style="margin:0 0 20px;font-size:22px;font-weight:800">Work<span style="color:#9b610d">Hive</span></p>
    <p style="margin:0 0 8px;font-size:16px">Hi ${String(name || 'there').replace(/[<>&"]/g, '')},</p>
    <p style="margin:0 0 20px;font-size:16px;color:#564d43">Here is your confirmation code. It works for 10 minutes.</p>
    <p style="margin:0 0 20px;font-size:36px;font-weight:800;letter-spacing:8px;font-family:Courier,monospace">${code}</p>
    <p style="margin:0;font-size:13px;color:#6b6155">If you didn't sign up for WorkHive, you can ignore this email.</p>
  </div>
</div>`,
});

// Make a fresh code, save its hash on the user and email it. Returns the code only when
// MAIL_DEV_ECHO=1 on a local server (used by the automated tests); never on a live server.
const issue = async (user, kind = 'verify') => {
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    user[kind] = { codeHash: hash(user, code, kind), expiresAt: new Date(Date.now() + TTL_MS), tries: 0, sentAt: new Date() };
    await user.save();
    const first = user.firstName || (user.name || '').split(' ')[0];
    await mailer.send({ to: user.email, ...(kind === 'reset' ? resetEmail(first, code) : email(first, code)) });
    const echo = process.env.MAIL_DEV_ECHO === '1' && !process.env.VERCEL && process.env.NODE_ENV !== 'production';
    return echo ? code : undefined;
};

// Check a code. Returns null when it is right, else a message saying what to do.
const check = async (user, code, kind = 'verify') => {
    const v = user[kind] || {};
    if (!v.codeHash) return 'Ask for a new code first.';
    if (new Date(v.expiresAt).getTime() < Date.now()) return 'That code has expired. Send a new one.';
    if ((v.tries || 0) >= MAX_TRIES) return 'Too many wrong tries. Send a new code.';
    const a = Buffer.from(hash(user, String(code || '').replace(/\D/g, ''), kind), 'hex');
    const b = Buffer.from(v.codeHash, 'hex');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return null;
    user[kind].tries = (v.tries || 0) + 1;
    await user.save();
    const left = MAX_TRIES - user[kind].tries;
    return left > 0 ? `That code isn't right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong tries. Send a new code.';
};

module.exports = { issue, check, waitLeft };
