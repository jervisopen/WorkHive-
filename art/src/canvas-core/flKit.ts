// FREELANSTERS RISO KIT. Every picture on the site is a two-drum risograph: an ORANGE drum (the
// brand's orange, the one thing in each picture that is doing the work) and a BLACK drum (the key
// plate: forms, shadows and the litho-crayon key line). Paper is a warm uncoated stock. Both inks
// multiply, so wherever they cross the overprint goes deep brown, and the two drums never quite
// register: the orange sits a hair up and to the left of the black.
//
// A piece is split into STILL marks (drawn once) and LIVE marks (drawn per frame), each per drum.
// Because both drums multiply onto the paper, the order in which plates land does not change a
// pixel; that is what lets the web host bake the still plates once and print only the live marks
// on every frame.
import { Gfx, rng, sample, type Ctx, type Env, type P } from "./core";
import type { Film } from "./film";
import { LITHO, across, drum, screen } from "./riso";
import { clamp, fillShape } from "./gallery";

export const INK = { orange: "#ec5428", black: "#221e1b" };
export const PAPER = "#f4eee4";
export const REG: Record<Drum, P> = { orange: [-2.4, 1.7], black: [0, 0] };
export const ANG: Record<Drum, number> = { orange: 15, black: 45 };
export const PITCH = 5.4;
export type Drum = "orange" | "black";
export const DRUMS: Drum[] = ["orange", "black"];

export type Plate = (g: Gfx, f: number) => void;
export type FlPiece = {
  name: string; title: string; alt: string;
  W: number; H: number; loop: number;   // loop in frames at 24 fps; frame `loop` equals frame 0
  still: Record<Drum, Plate>;
  live: Record<Drum, Plate>;
  holds?: [number, number, string][];
  poster?: number;                      // the frame shown, still, to people who ask for reduced motion   // quiet stretches, declared with their reason (site-art.md §7)
};

// ------------------------------------------------------------ marks
export { clamp, across };
export const ease = (u: number) => { const x = clamp(u); return x * x * (3 - 2 * x); };
export const easeInOut = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(u));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const TAU = Math.PI * 2;
export const wave = (f: number, loop: number, k: number, ph = 0) => Math.sin(TAU * (k * f / loop + ph));

export const box = (x0: number, y0: number, x1: number, y1: number) => ({ x0, y0, x1, y1 });
export const boundsOf = (pts: P[]) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return { x0, y0, x1, y1 }; };
export const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 5): P[] => {
  const out: P[] = []; const c: [number, number, number][] = [[x1 - r, y0 + r, -Math.PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]];
  c.forEach(([cx, cy, a0]) => { for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * (Math.PI / 2); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } });
  return out;
};
export const ellipse = (cx: number, cy: number, rx: number, ry: number, n = 40, rot = 0): P[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry; return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)] as P; });
export const arcPts = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 16): P[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as P; });
export const move = (pts: P[], dx: number, dy: number): P[] => pts.map(([x, y]) => [x + dx, y + dy]);
export const xform = (pts: P[], x: number, y: number, s: number, a: number): P[] => { const c = Math.cos(a), sn = Math.sin(a); return pts.map(([px, py]) => [x + (px * c - py * sn) * s, y + (px * sn + py * c) * s]); };

// a halftone in one drum's colour, on that drum's screen angle
export const tone = (g: Gfx, d: Drum, pts: P[], fn: (x: number, y: number) => number, pitch = PITCH) => {
  const b = boundsOf(pts); screen(g, { x0: b.x0 - 2, y0: b.y0 - 2, x1: b.x1 + 2, y1: b.y1 + 2 }, pitch, ANG[d], fn, INK[d], pts);
};
export const flat = (g: Gfx, d: Drum, pts: P[], alpha = 1) => fillShape(g, pts, INK[d], alpha);
// the key line, in litho crayon: it swells on the press and thins on the lift
export const key = (g: Gfx, pts: P[], o: { w?: number; seed?: number; closed?: boolean; op?: number; boil?: number; color?: string; progress?: number } = {}) =>
  g.pen(pts, { w: o.w ?? 1.5, color: o.color ?? INK.black, seed: o.seed ?? 7, closed: o.closed ?? false, wobble: 0.5, boil: o.boil ?? 0, opacity: o.op ?? 0.92, retrace: false, progress: o.progress ?? 1 });

// straight edges densified, so the crayon follows a corner instead of rounding it into a loop
export const edges = (pts: P[], closed = true, step = 5): P[] => { const out: P[] = []; const n = closed ? pts.length : pts.length - 1; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let j = 0; j < k; j++) out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]); } out.push(closed ? pts[0] : pts[pts.length - 1]); return out; };
// an outline: a shape's key line all the way round
export const outline = (g: Gfx, pts: P[], o: { w?: number; seed?: number; op?: number } = {}) => key(g, edges(pts, true), o);
// a frame: the outer shape printed, a hole left bare where the inner one is
export const ring = (g: Gfx, d: Drum, outer: P[], inner: P[]) => { const c = g.cur, b = boundsOf(outer); g.touch(b.x0 - 2, b.y0 - 2, b.x1 + 2, b.y1 + 2); c.fillStyle = INK[d]; c.beginPath(); [outer, inner].forEach((s) => s.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))); c.closePath(); c.fill("evenodd"); };
// a curve through points (Catmull-Rom), resampled by arc length so a path parameter moves at an even speed
export const spline = (pts: P[], per = 16): P[] => {
  const out: P[] = []; const q = [pts[0], ...pts, pts[pts.length - 1]];
  for (let i = 1; i < q.length - 2; i++) { const [p0, p1, p2, p3] = [q[i - 1], q[i], q[i + 1], q[i + 2]]; for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t; out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3), 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]); } }
  out.push(pts[pts.length - 1]); return out;
};
export type Path = { pts: P[]; len: number[]; total: number; at: (s: number) => { p: P; a: number } };
export const path = (pts: P[]): Path => {
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  const at = (s: number) => { const d = clamp(s) * total; let i = 1; while (i < len.length - 1 && len[i] < d) i++; const a = pts[i - 1], b = pts[i], seg = len[i] - len[i - 1] || 1, t = (d - len[i - 1]) / seg; return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as P, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
  return { pts, len, total, at };
};

// ------------------------------------------------------------ printing a piece
// whole frame, every drum: this is what the engine's still, render and gate tools see
export const printFrame = (piece: FlPiece) => (ctx: Ctx, f: number, env: Env) => {
  ctx.setTransform(env.scale, 0, 0, env.scale, 0, 0); ctx.fillStyle = PAPER; ctx.fillRect(0, 0, piece.W, piece.H);
  const g = new Gfx(ctx, env, f, LITHO);
  DRUMS.forEach((d) => drum(g, REG[d], () => { piece.still[d](g, f); piece.live[d](g, f); }));
  g.paper("paper", 0.2);
};
export const filmOf = (piece: FlPiece, durationFrames = piece.loop): Film => ({
  meta: { title: piece.title, W: piece.W, H: piece.H, fps: 24, bpm: 60, durationFrames, holds: piece.holds },
  assets: { images: {} },
  shots: [{ id: piece.name, start: 0, end: durationFrames, draw: printFrame(piece) }],
});
export { drum, rng, sample };
