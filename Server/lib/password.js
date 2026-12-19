// Password rules, the same on the sign-up form (Client/src/Helpers/password.js) and here.
// 8 to 64 characters with an upper-case letter, a lower-case letter, a number and a symbol, and
// not one of the passwords people guess first. bcrypt reads only the first 72 bytes, so anything
// longer is refused rather than silently cut.
const COMMON = ['password', 'passw0rd', 'qwerty', 'qwertyuiop', 'asdfgh', 'welcome', 'admin', 'letmein', 'iloveyou', 'workhive', 'freelancer', 'abcdef', 'abcdefgh', 'monkey', 'dragon', 'sunshine', 'princess', 'football', 'india', 'changeme'];
const RULES = [
    { id: 'length', label: '8 to 64 characters', test: (p) => p.length >= 8 && p.length <= 64 && Buffer.byteLength(p, 'utf8') <= 72 },
    { id: 'upper', label: 'An upper-case letter', test: (p) => /[A-Z]/.test(p) },
    { id: 'lower', label: 'A lower-case letter', test: (p) => /[a-z]/.test(p) },
    { id: 'number', label: 'A number', test: (p) => /[0-9]/.test(p) },
    { id: 'symbol', label: 'A symbol (! @ # ? or similar)', test: (p) => /[^A-Za-z0-9\s]/.test(p) },
    { id: 'common', label: 'Not a common password', test: (p) => !COMMON.includes(p.toLowerCase().replace(/[^a-z]/g, '')) },
];
// The first rule the password breaks, or null when it passes them all.
const problem = (password) => {
    const p = String(password || '');
    const bad = RULES.find((r) => !r.test(p));
    return bad ? bad : null;
};
const message = (password) => {
    const bad = problem(password);
    if (!bad) return null;
    return bad.id === 'common' ? 'That password is too easy to guess. Choose another.' : `Your password needs: ${RULES.filter((r) => !r.test(String(password || ''))).map((r) => r.label.toLowerCase()).join(', ')}.`;
};
module.exports = { RULES, problem, message };
