# MOTION.md: living illustrations in this project

> Copy this file next to the project's art (for example `src/art/MOTION.md`) and fill in **Part 2** as you learn the project. Part 1 is the method and stays as it is. The `rossark-motion-skill` reads this file first, and Part 2 overrides the skill's defaults.

---

## Part 1. The method

**The goal:** anything drawn (a character, a plant, a flame, a street, a logo, a chart) feels alive and calm. Nothing teleports, nothing bounces, nothing shouts.

### Principles
1. **Never teleport:** interpolate everything; never swap drawings.
2. **Calm by default:** strong curves, no bouncy overshoot.
3. **Small amplitudes:** when unsure, halve it.
4. **Arcs and pivots:** each moving part is a layer rotating around its joint (stem base, hinge, neck, hook).
5. **Overlap and follow-through:** tips and trailing parts move later and further; give each part the same wave with a growing phase delay.
6. **Variety without chaos:**
   - repeated items get a seeded phase, speed and size;
   - nothing moves in sync, and there's no random value per frame.
7. **One main action per scene, plus two or three idle loops.** Side things stay quiet.
8. **Opacity only to appear or disappear.**
9. **The layout never moves:** motion lives inside the drawing.
10. **Reduced motion:** loops freeze on a good frame 0, and one-shots show their final frame.
11. **Nothing runs unseen:** pause off screen, when hidden and in the background.
12. **Enough frames:** anything under ~100 ms flickers at 30 fps; render and export at 60 when you can. Blinks close in ~110 ms and reopen in ~190 ms.
13. **Interface rules:**
    - frequency decides how much (often seen = barely moves; rare moments get the delight);
    - every motion has a purpose;
    - shared elements travel, never teleport;
    - interface moves stay under 300 ms;
    - exits are faster than entrances;
    - nothing appears from scale 0;
    - interruptions continue from the current value.

### The engine
- **Clocks:** a loop clock for idle life, a one-shot clock for a scene that tells an action. One per character, group or scene.
- **Tracks:** keyframes `[ms, value, 'out'?]` read with `track(t, keys)`. The last key equals the first. `track` stops at every key, so use it for one move (a blink, a lid). For acting (a chain of poses), use `flow(t, keys)`, which passes through the keys without stopping and never overshoots.
- **Helpers:**
  - `wave` (−1 to 1), for sway and breathing;
  - `loop` (0 to 1), for drift and falling;
  - `bell`, to fade in and out;
  - `seg`, for one beat of a one-shot;
  - `seeded(i)`, for per-item variety.
- **Curves:**
  - travel uses ease-in-out `(0.77, 0, 0.175, 1)`;
  - open and arrive use ease-out `(0.23, 1, 0.32, 1)`;
  - leaving uses ease-in;
  - endless loops are linear.

### Quick recipes
| Subject | Recipe |
|---|---|
| Character | breathing 1–2 units over 3–5 s; a blink every 3–4 s; pupils glide; head tilt 3–6° |
| Waiting to be tapped | a jiggle every ~270 ms: squash 2%, widen 2%, the bulge trading sides |
| Floating figure | rises in from 30% of its height below, drifts 5% down and up, leaves rising |
| Tail, hair, ears | rotation around the root, phase delayed along the chain, 4–10° |
| Plant | sway 1.5–4° around the base over 3–6 s; leaves on seeded phases |
| Cloth, flag | a wave that travels along the length, growing away from the fixed edge |
| Fire | a lean of 2–4° and a 3–6% stretch on two waves of different periods |
| Smoke, steam | rises 8–14 units and fades in and out with `bell` |
| Water | ripples grow and fade; floating things bob 1–2 units and rock 2° |
| Rain, snow | seeded `loop`s; snow sways sideways |
| Sky | clouds drift over 20–60 s with parallax; sun rays take 30–60 s per turn |
| Lights | a glow of 2–5% over 2–4 s; stars twinkle at seeded times |
| Machines | gears turn linearly by ratio; a clock hand steps with ease-out |
| Phone | ±3° bursts, then a pause |
| Icon, logo | plays once on appear, then rests |
| Chart | a one-shot draw-on, with bars staggered 40–80 ms |

### Acting (a whole character)
- **Every channel:** key pose (`flow`) + idle (`wave`s, never off while on stage) + follow-through (the parent read 90–140 ms earlier) + accents (a `wave` inside a `seg` window).
- **Arms:** an upper arm and a forearm share a round elbow; the forearm points at shoulder angle + elbow bend.
- **Head turns:** slide the face toward the turn (eyes 10, nose 13 in a 100-wide head) and the ears the other way. Blink on the turn.
- **Weight:** the hips shift and carry the upper body, and the legs angle to keep the feet under it.
- **Landing:** hover, then fall with gravity and stretch; squash hard (0.8) on contact and keep the volume (`width = 1 / height^0.6`).
- **In the air:** limp feet (toes down, one knee folded, trading slowly). The shadow stays on the floor and scales with the height.
- **Props:** enter from off screen already moving and roll by distance / radius. The eyes follow them. A kick hits at the middle of the swing; the prop leaves as a throw, spinning, with a short squash.
- **Asymmetry:** the arms never mirror each other.
- **Camera:** a view from a little above is a whole build, not a tweak: the head is 40–50% of the height, the torso is short and narrower than the head, the legs are short, the feet are round from above, and the shadow is a wide oval with the feet in its lower half. Keep it in one `build` object. A flat view keeps a thin pill shadow.
- **Framing:** on a phone, as big as the screen allows, with the feet low.

### From a reference video
- Contact sheets at the full frame rate (`tools/sheet.sh`).
- Measure motion with numbers (`tools/track_edges.py`): a 2% jiggle or a 5% float doesn't show to the eye.
- Sample colors from pixels (`tools/sample_colors.py`).
- Go part by part: feet, shadow, hands, head.
- Compare proportions as ratios of one unit (head widths). "Stretched" means a ratio is far off.
- Compare your render with the reference at the same moments.
- Don't publish a copy of someone else's art.

### Performance
- Everything is a function of one clock's time.
- Draw many items in one SVG or `Canvas`.
- Reset repeating animations to 0 before starting, and cancel them on cleanup.
- Declare curves at the top of the module.

### Workflow
1. Read Part 2 and the art file's header comments.
2. List what could live in the drawing.
3. Pick one main action and two or three idle loops.
4. Split the art into layers at their pivots.
5. Put the numbers in tokens.
6. Check frame 0, the final frames and the loop seams. For a character, look at a contact sheet of every 4th frame of your own render.
7. Run the checks.
8. Hand off: what moves, and what hasn't been seen on a real device.

---

## Part 2. This project

### Where the code is
- **Platform:** web (React 18, styled-components). Interface motion uses **framer-motion 11** (already a dependency), loaded through `LazyMotion` + `domMax` in strict mode, so only `m.*` components are allowed (never `motion.*`). `MotionRoot.jsx` wraps the app in `Routing.jsx` with `MotionConfig reducedMotion="user"`. The illustrations keep their own rAF/canvas clocks.
- **Interface tokens:** `Client/src/motion/tokens.js`. `DUR` press 110 ms, quick 180, base 240, enter 340, exit 160 (exits faster than entrances), reveal 600. `EASE.out` = `--fl-ease`. `SPRING_SELECT` (stiffness 520, damping 42) for every selection indicator. `swap` (rise 8 px in, drop 4 px out) for anything that replaces something in place; `toast` for notices.
- **Interface pieces:**
  - `OptionGroup.jsx`: every single-choice control (Post a job category and duration, Find Jobs duration and sort, proposal duration, payout kind). Native radios underneath, so arrow keys, Tab and screen readers work as usual. The ink pill slides between options on a shared `layoutId`; the selected option rises 1 px and its tick draws (pathLength). Hover tints, press scales to 0.97, focus shows an outline, disabled fades to 45%.
  - `ActionButton.jsx`: buttons that wait on the server keep their colour and width, swap the label for a spinner, and announce a busy label to screen readers. On the Dashboard only the pressed button spins (`Pending` context keyed by item and action).
  - `.fl-btn` (Shell.jsx): primary buttons lift 1 px with a shadow on hover and press to 0.97 in 110 ms; line buttons only fill. Home's `.pill`, `.go` and chips follow the same scale.
  - Tabs (Log in, Dashboard): the underline is one `m.span` with a shared `layoutId` that slides; the panel below swaps with `swap` (`AnimatePresence mode="wait"`).
  - Dashboard notices are toasts fixed at the bottom centre (no layout shift); good news clears after 5 s, problems stay until dismissed. The confirm step swaps in place.
  - Find Jobs cards glide to their new places when filters change (`layout="position"`, `popLayout`); checkbox ticks pop in, the box gives under the press.
  - `Reveal.jsx`: Home's lower sections rise 18 px into place once, when 12% inside the viewport. Every page wrapper (`Surface`, Home `Page`, Find Jobs `Board`) rises 6 px over 320 ms on arrival (`fl-page-in`).
  - `DoneCheck.jsx`: the drawn tick on success (job posted, proposal sent, toasts).
- **Motion engine:** `Client/src/motion/motion.js` (web port: `useLoopClock`, `wave`, `loop`, `seg`, `seeded`, `approach`, `easeOut`, `useReducedMotion`, `useCoarsePointer`). The clock pauses off screen (IntersectionObserver) and in hidden tabs.
- **Animated pieces:**
  - `Client/src/Components/JobRail.jsx`: the Home rail of newest jobs. Main action: cards rise in from below the rail's edge (staggered 70 ms, 900 ms ease-out) and settle at their tilt. Idle loops: a slow drift (16 px/s, linear) and a per-card sway (±0.45°) and float (±2 px) on seeded periods. Hover or keyboard focus eases the drift to a stop and straightens the card. All numbers live in the `RAIL` object at the top.
  - `Client/src/Components/FlapBoard.jsx`: the Home arrivals board of the six newest jobs (owner's brief, 14 Dec 2026: a plane lands, then the board). Main action, one-shot when 35% on screen: a side-view plane approaches along a glide path with its landing light and approach lights, touches down at 34% of the width with a small hop and squash, derotates the nose, and decelerates exponentially along the runway; behind it the scene is cut away and the board revealed column by column, each cell flipping once (rotateX −90° → 5° → 0°, 480 ms, rows 45 ms apart). Whole words only, never per-letter scrambles, so the board is readable the moment it lands. Then it is still. A click, tap or focus skips to the end. Below 900 px container width the board drops to four columns; below 600 px rows become two-line cards that flip whole. Tabular numerals, right-aligned budgets, "—" for missing values, titles clamp to two lines. Reduced motion: no plane, the finished board. Numbers in the `ARRIVAL` object.
  - `Client/src/Components/RisoArt.jsx` + `art/` (anidoodle, owner chose the Risograph hand, 14 Dec 2026): one riso picture per page. Main action, one-shot on first view: the print PULL, each drum's ink arriving behind a nip line that travels down the sheet at feed speed (820 ms a drum, 170 ms swap, a short grip and release, the drum's shadow riding ahead; a drum with no ink on frame 0 is skipped). Never a fade. Then the loop at 24 fps, only while on screen and the tab is visible: one purposeful move per picture (the plane, the lens, the envelope, the key...) plus small idles (steam, sway). Reduced motion: the piece's chosen poster frame, still. Numbers in `RISO` (art/src/web/riso.ts) and each piece's `LOOP`.
  - `Client/public/index.html`: the page-load spinner, an Apple-style activity indicator (12 spokes, 1 s per turn) that fades out over 220 ms when a page hides it.
  - `Client/src/Components/Navbar.jsx`: the phone menu unrolls with a clip-path (260 ms ease-out in, 160 ms out); link underlines grow from the left.

### The owner's rules
- "change the reload animation, like apples reload animation" (14 Dec 2026): the load spinner is Apple-style.
- The Home first viewport follows the "Soft colour" sketch the owner picked (14 Dec 2026): tilted pastel job cards drifting past.

### Rig limits
- Job cards are DOM elements, not drawings: motion is transforms on the card only; the content inside never moves.
- On touch screens (no hover) the rail does not drift; it is a native horizontal scroll with snap, keeping the entrance and the sway.
- Under reduced motion nothing loops: cards rest at their tilt, the spinner turns at half speed (it reports state).

### How changes are checked
- `npm start` in `Client/` with the API on port 5000; look at `/` at 1440×900 and 375×812.
- Headless screenshots stall the clock (virtual time): judge motion in a real browser, or film it on Playwright's fake clock: `node art/motion-check/board.mjs <outdir>` films the landing at 1440, 820 and 390 px; `node art/motion-check/interactions.mjs <outdir> art/out/state.json` drives every selection, busy button, tab, toast and the reduced-motion path and exits non-zero on a failure.
- `CI=false npm run build` must compile; one pre-existing lint warning in `ProfileData.jsx`.
