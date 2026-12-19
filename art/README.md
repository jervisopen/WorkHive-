# art/ · the site's riso pictures

Every page of Freelansters carries a small two-colour risograph (orange and black on warm paper)
that prints itself, drum by drum, the first time it scrolls into view, then keeps a quiet loop
going while it is on screen. They are drawn entirely in code with the anidoodle engine, which this
folder is a copy of (`src/canvas-core`, `tools`, `vendor`).

Our own files:

| File | What it is |
|---|---|
| `src/canvas-core/flKit.ts` | inks, registration, halftone and crayon-line helpers shared by every piece |
| `src/canvas-core/flHome.ts` | Home: the plane that flies from the freelancer's desk to the client's in-tray |
| `src/canvas-core/flSpots.ts` | the nine page pieces (jobs, job, post, people, profile, hired, login, logout, lost) |
| `src/web/riso.ts`, `src/web/entry.ts` | the web host: bakes the still plates, runs the pull and the loop, pauses off screen, reduced motion |
| `build-web.mjs` | bundles the above into `../Client/src/art/riso.js` (committed; Vercel never builds this folder) |
| `check-web.mjs`, `check-pages.mjs` | photograph a piece in a page, or every page of the running site |

```bash
npm install                     # once
npm run build:web               # after any change to a piece; then reload the site
# optional checks; point ANIDOODLE_BROWSER at an installed Chrome instead of downloading one
node tools/still.mjs flHome --frame 70 --out out/home.png
node tools/gate.mjs flJobs
```

The React side is `Client/src/Components/RisoArt.jsx` (`<RisoArt piece="jobs" />`). Motion rules
live in `Client/src/motion/MOTION.md`.
