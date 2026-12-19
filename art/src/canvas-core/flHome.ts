// HOME · "Good work, from good people." Two desks, front on, a gap of open paper between them.
// On the left a freelancer's desk: a lamp bent over a laptop, a snake plant. On the right a
// client's desk: an in-tray, a mug of tea, a stack of books. The one thing that moves with
// purpose is the WORK: the job card on the laptop screen comes out as a paper plane in the
// brand orange, climbs, turns one loop over the gap and glides down into the client's in-tray,
// whose top sheet hops as it lands. Idle: the tea steams, the plant's blades sway.
// Light: a window up and to the left, so every form darkens to its right; the lamp throws a
// pale warm cone on the laptop. Reference: a classic paper dart (nose, two wings folded off one
// keel), a 13" laptop seen square on, an articulated two-arm desk lamp, a wire in-tray.
import type { Gfx } from "./core";
import type { P } from "./core";
import {
  FlPiece, INK, PITCH, across, edges, outline, ring, arcPts, boundsOf, clamp, easeInOut, ellipse, filmOf, flat, key, lerp, move, path, rect, rrect, spline, tone, wave, xform, TAU,
} from "./flKit";
import { inside } from "./gallery";

const W = 1600, H = 460, LOOP = 168;   // 7 s at 24 fps
const TOP = 362;                         // the desk tops

// ------------------------------------------------------------ the left desk
const DESK_L = { x0: 70, x1: 700 }, DESK_R = { x0: 920, x1: 1530 };
const deskFront = (d: { x0: number; x1: number }) => rect(d.x0, TOP, d.x1, TOP + 15);
const legs = (d: { x0: number; x1: number }) => [rect(d.x0 + 26, TOP + 15, d.x0 + 44, H + 4), rect(d.x1 - 44, TOP + 15, d.x1 - 26, H + 4)];

// laptop, square on
const SCREEN = rrect(352, 214, 512, 346, 7);
const GLASS = rrect(362, 224, 502, 336, 3);
const CARD = rrect(388, 246, 476, 316, 4);
const DECK: P[] = [[336, TOP], [528, TOP], [516, 346], [348, 346]];
const CARD_C: P = [432, 286];

// lamp: base, two arms, a cone shade aimed down at the keyboard
const LAMP_BASE = ellipse(160, TOP - 6, 36, 8);
const J0: P = [160, TOP - 12], J1: P = [214, 246], J2: P = [292, 176];
const SHADE_AXIS = Math.atan2(330 - 176, 380 - 292);   // toward the laptop's deck
const shade = (): P[] => xform([[-4, -10], [-4, 10], [58, 34], [58, -34]], J2[0], J2[1], 1, SHADE_AXIS);
const MOUTH = xform([[58, 34], [58, -34]], J2[0], J2[1], 1, SHADE_AXIS);
const CONE: P[] = [MOUTH[0], MOUTH[1], [520, TOP], [306, TOP]];

// snake plant in a pot
const POT: P[] = [[574, 296], [646, 296], [636, TOP], [584, TOP]];
const RIM = rect(568, 288, 652, 300);
const BLADES = [
  { root: 594, tip: [570, 150], w: 13, ph: 0.0 }, { root: 606, tip: [600, 118], w: 15, ph: 0.21 },
  { root: 618, tip: [640, 140], w: 14, ph: 0.47 }, { root: 630, tip: [676, 182], w: 12, ph: 0.68 }, { root: 600, tip: [548, 206], w: 11, ph: 0.83 },
];
const blade = (b: typeof BLADES[number], f: number): P[] => {
  const sway = 4.5 * wave(f, LOOP, 1, b.ph), [tx, ty] = b.tip, rx = b.root, ry = 292;
  const mid: P = [lerp(rx, tx, 0.5) + sway * 0.35 + (tx - rx) * 0.12, lerp(ry, ty, 0.5)];
  const spine = spline([[rx, ry], mid, [tx + sway, ty]], 10);
  const left: P[] = [], right: P[] = [];
  spine.forEach((p, i) => { const q = spine[Math.min(spine.length - 1, i + 1)], o = spine[Math.max(0, i - 1)], a = Math.atan2(q[1] - o[1], q[0] - o[0]) + Math.PI / 2, k = i / (spine.length - 1), w = b.w * (k < 0.15 ? 0.7 + k * 2 : 1 - Math.pow((k - 0.15) / 0.85, 2.2)) * 0.5; left.push([p[0] + Math.cos(a) * w, p[1] + Math.sin(a) * w]); right.push([p[0] - Math.cos(a) * w, p[1] - Math.sin(a) * w]); });
  return [...left, ...right.reverse()];
};
const bladeSpine = (b: typeof BLADES[number], f: number): P[] => { const s = blade(b, f), n = s.length / 2; return Array.from({ length: n }, (_, i) => [(s[i][0] + s[s.length - 1 - i][0]) / 2, (s[i][1] + s[s.length - 1 - i][1]) / 2] as P); };

// ------------------------------------------------------------ the right desk
const TRAY_FRONT: P[] = [[1000, 334], [1212, 334], [1204, TOP], [1008, TOP]];
const TRAY_BACK = rect(1012, 318, 1200, 336);
const sheet = (i: number, hop: number): P[] => { const y = 324 - i * 6 - (i === 2 ? hop : 0), dx = [0, -8, 6][i], tilt = [0, 2, -1.5][i]; return [[1026 + dx, y + tilt], [1186 + dx, y - tilt], [1188 + dx, 336], [1024 + dx, 336]]; };
const MUG = rrect(1296, 300, 1356, TOP, 6);
const MUG_TOP = ellipse(1326, 300, 30, 6);
const HANDLE = arcPts(1358, 324, 15, 17, -Math.PI / 2, Math.PI / 2, 14);
const BOOKS = [
  { x0: 1404, x1: 1508, y0: 340, y1: TOP, t: 0.62 }, { x0: 1414, x1: 1500, y0: 324, y1: 340, t: 0.3 }, { x0: 1398, x1: 1494, y0: 304, y1: 324, t: 0.8 },
];

// ------------------------------------------------------------ the flight
const FLIGHT = path(spline([
  [CARD_C[0], CARD_C[1]], [452, 246], [512, 194], [600, 168], [700, 182], [770, 196],
  ...Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * TAU; return [800 + 60 * Math.sin(a) + i * 1.2, 136 + 60 * Math.cos(a)] as P; }),
  [900, 200], [990, 224], [1064, 262], [1100, 300], [1112, 352],
], 10));
const T_OUT = 16, T_LAND = 124;           // emerges over 16 frames, lands at 124, trail clears by 150
const S_OUT = 0.035;
const flight = (f: number) => {
  if (f < T_OUT) { const u = f / T_OUT; return { s: S_OUT * u, scale: lerp(0.18, 1, easeInOut(u)), on: true }; }
  if (f < T_LAND) { const u = (f - T_OUT) / (T_LAND - T_OUT); return { s: lerp(S_OUT, 1, 0.82 * u + 0.18 * easeInOut(u)), scale: 1, on: true }; }
  return { s: 1, scale: 1, on: false };
};
const trail = (f: number): [number, number] => {
  const { s } = flight(f); if (f < T_OUT) return [0, 0];
  if (f < T_LAND) return [Math.max(0, s - 0.32), s];
  const u = clamp((f - T_LAND) / 26); const t0 = Math.max(0, 1 - 0.32); return [lerp(t0, 1, easeInOut(u)), 1];
};
// paper dart, nose along +x: the near wing, and the keel under it
const WING: P[] = [[52, 0], [-40, -23], [-25, 0]];
const KEEL: P[] = [[52, 0], [-25, 0], [-36, 17]];
const behindTray = (x: number, y: number) => y > 334 && x > 990 && x < 1220;

// ------------------------------------------------------------ the plates
const still = {
  orange: (g: Gfx) => {
    // the lamp's warm cone and the pool it leaves on the desk: pale, so it reads as light
    tone(g, "orange", CONE, (x, y) => { const m: P = [(MOUTH[0][0] + MOUTH[1][0]) / 2, (MOUTH[0][1] + MOUTH[1][1]) / 2], d = Math.hypot(x - m[0], y - m[1]); return (inside(SCREEN, x, y) ? 0.08 : 0.3) * Math.pow(clamp(1 - d / 190), 1.4); }, PITCH * 0.9);
    tone(g, "orange", ellipse(420, TOP + 1, 150, 9), (x) => 0.32 * clamp(1 - Math.abs(x - 420) / 150), PITCH * 0.9);
    // the job card's orange button, and the in-tray's label clip
    flat(g, "orange", rrect(450, 298, 470, 308, 2));
    flat(g, "orange", rrect(1092, 342, 1120, 352, 2));
  },
  black: (g: Gfx) => {
    // desks: the top edge, the front lip in shadow, the legs going off the bottom of the sheet
    [DESK_L, DESK_R].forEach((d, i) => {
      tone(g, "black", deskFront(d), (x) => 0.48 + 0.12 * ((x - d.x0) / (d.x1 - d.x0)));
      legs(d).forEach((l) => tone(g, "black", l, (x, y) => 0.36 + 0.3 * across(l, "x")(x, y)));
      key(g, edges([[d.x0 - 6, TOP], [d.x1 + 6, TOP]], false, 8), { w: 1.8, seed: 10 + i });
      key(g, edges([[d.x0, TOP + 15], [d.x1, TOP + 15]], false, 8), { w: 1.1, seed: 12 + i, op: 0.7 });
    });
    // laptop: bezel solid, glass dark, the job card left as bare paper with its lines
    ring(g, "black", SCREEN, GLASS);
    tone(g, "black", GLASS, (x, y) => (inside(CARD, x, y) ? 0 : 0.5 + 0.25 * across(GLASS, "x")(x, y)), PITCH * 0.75);
    outline(g, CARD, { w: 1, seed: 19, op: 0.7 });
    tone(g, "black", rrect(388, 246, 476, 262, 4), () => 0.55, PITCH * 0.7);
    [[398, 274, 462], [398, 284, 450], [398, 294, 430]].forEach(([x0, y, x1], i) => key(g, edges([[x0, y], [x1, y]], false), { w: 1.2, seed: 20 + i, op: 0.75 }));
    tone(g, "black", DECK, (x, y) => 0.22 + 0.25 * across(DECK, "x")(x, y));
    outline(g, DECK, { w: 1.3, seed: 25 });
    tone(g, "black", rect(404, 352, 460, 356), () => 0.5, PITCH * 0.6);
    // lamp: weighted base, two arms with their springs, the shade dark inside its mouth
    tone(g, "black", LAMP_BASE, (x, y) => 0.55 + 0.3 * across(LAMP_BASE, "x")(x, y));
    key(g, LAMP_BASE, { closed: true, w: 1.3, seed: 30 });
    key(g, [J0, J1], { w: 5.2, seed: 31 }); key(g, [J1, J2], { w: 4.6, seed: 32 });
    key(g, [[J0[0] + 9, J0[1] - 4], [J1[0] + 8, J1[1] + 10]], { w: 1.1, seed: 33, op: 0.7 });
    key(g, [[J1[0] + 6, J1[1] - 9], [J2[0] - 2, J2[1] + 10]], { w: 1.1, seed: 34, op: 0.7 });
    [J0, J1, J2].forEach(([x, y]) => ring(g, "black", ellipse(x, y, 7, 7, 18), ellipse(x, y, 2.4, 2.4, 10)));
    const S = shade(); tone(g, "black", S, (x, y) => 0.5 + 0.42 * clamp(1 - Math.hypot(x - J2[0], y - J2[1]) / 70)); outline(g, S, { w: 1.6, seed: 35 });
    key(g, MOUTH, { w: 2.6, seed: 36 });
    // plant pot: a tapered cylinder lit from the left, a rim, the soil line
    tone(g, "black", POT, (x, y) => 0.12 + 0.6 * Math.pow(across(POT, "x")(x, y), 1.6));
    tone(g, "black", RIM, (x, y) => 0.3 + 0.5 * across(RIM, "x")(x, y));
    outline(g, POT, { w: 1.4, seed: 40 }); outline(g, RIM, { w: 1.3, seed: 41 });
    // in-tray: a back wall, three sheets in it, the wire front
    tone(g, "black", TRAY_BACK, () => 0.62, PITCH * 0.7);
    tone(g, "black", TRAY_FRONT, (x, y) => 0.14 + 0.42 * across(TRAY_FRONT, "x")(x, y) + 0.12 * ((y - 334) / 28));
    outline(g, TRAY_FRONT, { w: 1.6, seed: 50 });
    for (let x = 1030; x < 1190; x += 22) key(g, edges([[x, 340], [x + 8, TOP - 3]], false), { w: 0.9, seed: 51 + x, op: 0.5 });
    // mug: a cylinder, its rim, the handle
    tone(g, "black", MUG, (x, y) => 0.1 + 0.62 * Math.pow(across(MUG, "x")(x, y), 1.5));
    key(g, MUG, { closed: true, w: 1.4, seed: 60 }); key(g, MUG_TOP, { closed: true, w: 1.2, seed: 61 });
    tone(g, "black", ellipse(1326, 301, 26, 4), () => 0.7, PITCH * 0.6);
    key(g, HANDLE, { w: 4.2, seed: 62 });
    // books, spines out, each its own cloth
    BOOKS.forEach((b, i) => { const pts = rect(b.x0, b.y0, b.x1, b.y1); tone(g, "black", pts, (x) => b.t + 0.18 * ((x - b.x0) / (b.x1 - b.x0))); outline(g, pts, { w: 1.3, seed: 70 + i }); key(g, edges([[b.x0 + 14, b.y0 + 2], [b.x0 + 14, b.y1 - 2]], false), { w: 1, seed: 74 + i, op: 0.8 }); });
  },
};

const live = {
  orange: (g: Gfx, f: number) => {
    // the trail of the work: a dotted line printed where the dart has been
    const [a, b] = trail(f);
    for (let d = Math.ceil((a * FLIGHT.total) / 15) * 15; d <= b * FLIGHT.total - 26; d += 15) { const { p } = FLIGHT.at(d / FLIGHT.total); if (behindTray(p[0], p[1]) || (p[1] > 318 && p[0] > 1000)) continue; flat(g, "orange", ellipse(p[0], p[1], 2.3, 2.3, 10)); }
    // the dart itself: solid brand orange
    const fl = flight(f); if (!fl.on) return;
    const { p, a: ang } = FLIGHT.at(fl.s), lean = f < T_OUT ? -0.5 * (1 - f / T_OUT) : 0;
    [WING, KEEL].forEach((shape) => { const pts = xform(shape, p[0], p[1], fl.scale, ang + lean); if (fl.s > 0.9) clipFlat(g, pts); else flat(g, "orange", pts); });
  },
  black: (g: Gfx, f: number) => {
    // the plant's blades sway in the room's air
    BLADES.forEach((b, i) => { const s = blade(b, f); tone(g, "black", s, (x, y) => 0.3 + 0.32 * clamp((x - (b.root - 10)) / 40) * 0.6 + 0.12 * Math.sin(y * 0.11 + i), PITCH * 0.85); key(g, s, { closed: true, w: 1.2, seed: 80 + i }); const sp = bladeSpine(b, f); key(g, sp.slice(2, -2), { w: 0.9, seed: 86 + i, op: 0.55 }); });
    // steam off the tea: three wisps rising and curling, each a whole number of cycles a loop
    for (let k = 0; k < 3; k++) {
      const pts: P[] = []; const ph = (f / LOOP) * 2 + k / 3;
      for (let i = 0; i <= 16; i++) { const v = i / 16, y = 290 - v * 78, x = 1318 + k * 8 + 7 * Math.sin(TAU * (v * 1.2 - ph)) * (0.4 + v); pts.push([x, y]); }
      const head = ((ph % 1) + 1) % 1; key(g, pts.slice(Math.floor(head * 4), 10 + Math.floor(head * 6)), { w: 1.15, seed: 90 + k, op: 0.55 });
    }
    // the in-tray's sheets; the top one hops when the dart lands in it
    const hop = f >= T_LAND && f < T_LAND + 12 ? 5 * Math.sin(Math.PI * (f - T_LAND) / 12) : 0;
    [0, 1, 2].forEach((i) => { const s = sheet(i, hop); key(g, edges([s[3], s[0], s[1], s[2]], false), { w: 1.2, seed: 100 + i, op: 0.85 }); if (i === 2) key(g, edges([[s[0][0] + 20, s[0][1] + 6], [s[0][0] + 90, s[0][1] + 5]], false), { w: 0.9, seed: 110, op: 0.5 }); });
    // the dart's fold and its shadow side
    const fl = flight(f); if (!fl.on) return;
    const { p, a: ang } = FLIGHT.at(fl.s), lean = f < T_OUT ? -0.5 * (1 - f / T_OUT) : 0;
    const keel = xform(KEEL, p[0], p[1], fl.scale, ang + lean), wing = xform(WING, p[0], p[1], fl.scale, ang + lean);
    const c = g.cur, clipped = fl.s > 0.9; if (clipped) { c.save(); c.beginPath(); c.rect(0, 0, W, 334); c.clip(); }
    tone(g, "black", keel, () => 0.32, PITCH * 0.7);
    key(g, edges(wing, true, 6), { w: 1.2 * Math.max(0.5, fl.scale), seed: 120, boil: 0.25 });
    key(g, edges([keel[1], keel[2], keel[0]], false, 6), { w: 1.1 * Math.max(0.5, fl.scale), seed: 121, boil: 0.25 });
    if (clipped) c.restore();
  },
};
// the dart going down behind the tray's front: print only what is still above it
const clipFlat = (g: Gfx, pts: P[]) => { const c = g.cur; c.save(); c.beginPath(); c.rect(0, 0, W, 334); c.clip(); flat(g, "orange", pts); c.restore(); };

export const flHomePiece: FlPiece = {
  name: "flHome", title: "Freelansters · Home · the work flies desk to desk", W, H, loop: LOOP,
  alt: "Risograph print of two desks. A paper plane leaves the laptop on the freelancer's desk, loops over the gap and lands in the client's in-tray.",
  still: { orange: still.orange, black: still.black },
  live: { orange: live.orange, black: live.black },
  poster: 70,
  holds: [[0, LOOP, "site art under a headline: the only travel is a 90 px plane across a 1600 px sheet; steam and leaves keep it alive, and quiet is the brief"]],
};
export const flHome = filmOf(flHomePiece);
void boundsOf; void move; void arcPts;
