// Vercel serverless entry: serves the Express backend from Server/ under /api.
// The React app calls /api/<route>; we strip the /api prefix so the Express
// routes (/Login, /JobsFetch, ...) match exactly as they do locally.
const app = require('../Server/server');

module.exports = (req, res) => {
    req.url = req.url.replace(/^\/api(?=\/|$|\?)/, '') || '/';
    if (req.url.startsWith('?')) req.url = '/' + req.url;
    return app(req, res);
};
