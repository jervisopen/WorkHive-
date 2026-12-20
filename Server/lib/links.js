// Links to delivered work (a Drive folder, a repo, a live site), checked the same way for every
// kind of project. Returns { links } or { error, index } with the 0-based index of the bad link.
const clean = (v, max) => String(v == null ? '' : v).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);

const MAX_LINKS = 5;
const deliveryLinks = (raw) => {
    if (raw == null || raw === '') return { links: [] };
    if (!Array.isArray(raw)) return { error: 'Send the links as a list.' };
    if (raw.length > MAX_LINKS) return { error: `Add up to ${MAX_LINKS} links. Put the rest in one shared folder.` };
    const links = [];
    for (let i = 0; i < raw.length; i++) {
        const item = raw[i] && typeof raw[i] === 'object' ? raw[i] : { url: raw[i] };
        const text = String(item.url == null ? '' : item.url).trim();
        if (!text) continue;
        const L = raw.length > 1 ? `Link ${i + 1}` : 'The link';
        if (text.length > 500) return { error: `${L} is too long. Use a shorter share link.`, index: i };
        let u;
        try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`); } catch (e) { return { error: `${L} isn't a web address. Paste the full link, like https://drive.google.com/…`, index: i }; }
        if (!/^https?:$/.test(u.protocol)) return { error: `${L} must be a web link starting with https://.`, index: i };
        if (u.username || u.password) return { error: `${L} has a login in it. Share a link that doesn't include a password.`, index: i };
        if (!u.hostname.includes('.') || /\s/.test(text)) return { error: `${L} isn't a web address. Paste the full link, like https://drive.google.com/…`, index: i };
        const url = u.href;
        if (links.some((l) => l.url === url)) continue;
        const label = clean(item.label, 60);
        links.push(label ? { url, label } : { url });
    }
    return { links };
};

module.exports = { deliveryLinks, MAX_LINKS };
