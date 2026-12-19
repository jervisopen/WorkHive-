// Who is a WorkHive admin: the accounts whose email is listed in ADMIN_EMAILS (comma-separated),
// set in the hosting settings by the site owner. There is no way to become one through the site.
// The email must also be verified, so an unverified sign-up with a listed address gets nothing.
const list = () => String(process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);

const isAdmin = (user) => {
    if (!user || !user.email || user.deleted) return false;
    const admins = list();
    return admins.length > 0 && user.emailVerified === true && admins.includes(String(user.email).trim().toLowerCase());
};

// express middleware, after authenticate: everyone else gets a plain 404
const needAdmin = (req, res, next) => (isAdmin(req.rootUser) ? next() : res.status(404).json({ error: 'Not found.' }));

module.exports = { isAdmin, needAdmin };
