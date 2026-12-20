// The night world: every pixel scene on the site. Each scene has a size in art pixels (or fills
// whatever size it is given, for the Home landscape), a seeded still layer drawn once, and a
// frame layer drawn eight times a second (stars, windows, fireflies, characters).
import { Pix, rgb, rng, noise1, dither, sprite, blit } from "./engine";

// ---- Palette ---------------------------------------------------------------------------------
const NIGHT = {
  // deep blue overhead, through violet, to a magenta glow on the horizon
  sky: ["#060a22", "#091030", "#0d173e", "#13204c", "#1f2459", "#352661", "#532867", "#77306c", "#9a3d6c"],
  // the aurora in stepped bands: a pale mint hem at the bottom, through green and teal, up into
  // the night's own violet so its top melts into the sky
  aurora: ["#d4ffe6", "#8cf5bd", "#4fdc9e", "#2fb592", "#228a8a", "#226480", "#2a4577", "#30306b"],
  star: "#f6f0e4",
  starDim: "#a99fdc",
  moon: "#fff1c9",
  moonShade: "#ecd08e",
  moonCrater: "#e1bf78",
  farHill: "#2b255e",
  farLit: "#3b3482",
  snow: "#8c84cc",
  midHill: "#1e1a4a",
  midLit: "#2a2566",
  meadow: ["#12292e", "#173434", "#1c4039", "#22503f"],
  grass: "#2f6b52",
  grassLit: "#41906a",
  flowerPink: "#ff7eb6",
  flowerGold: "#ffd166",
  flowerBlue: "#7fd3ff",
  pine: "#0d2228",
  pineMid: "#13302f",
  pineLit: "#1d4a3e",
  wall: "#3a3165",
  wall2: "#463b78",
  wallShade: "#2c2550",
  roof: ["#7b2f55", "#9b3d5e", "#5b3a8c", "#3f4f8f"],
  roofLit: ["#9a3f68", "#b9506f", "#7150a8", "#5466aa"],
  winOff: "#16132e",
  winOn: "#ffc247",
  winHot: "#fff0b0",
  winGlow: "#5d4a64",
  path: "#3b3360",
  pathLit: "#4c4278",
  rock: "#4a4578",
  rockLit: "#5f5a95",
  rockShade: "#332f5a",
  wood: "#7a4b2e",
  woodLit: "#a0673d",
  woodDark: "#4e2e1c",
  paper: "#f6f0e4",
  paperShade: "#d9cfbf",
  noteGold: "#ffd36e",
  notePink: "#ff9cc8",
  noteBlue: "#9fd8ff",
  ink: "#3a3165",
  firefly: "#f2ff9a",
  fireflyGlow: "#7a8a4a",
  lamp: "#ffc247",
  lampHot: "#fff3c4",
  shadow: "#0b0918",
  outline: "#0b0918",
  laptop: "#8f92c4",
  laptopEdge: "#5d6096",
  screenGlow: "#9ff0ff",
};

// The same town by day: blue sky, sun, clouds, green hills, pastel houses, lamps off.
const DAY = {
  ...NIGHT,
  day: true,
  sky: ["#4aa8f0", "#55b0f3", "#62b9f6", "#71c2f8", "#82cbfa", "#95d4fb", "#a9ddfc", "#bfe6fd", "#d5effe"],
  cloud: "#ffffff",
  cloudShade: "#d6ebfd",
  bird: "#2c3d63",
  sun: "#fff4b8",
  sunRing: "#ffd84a",
  farHill: "#8fa6dc",
  farLit: "#b0c3ec",
  snow: "#f4f8ff",
  midHill: "#6b90c8",
  midLit: "#88a9d9",
  meadow: ["#2f7a3c", "#3a8c45", "#48a050", "#58b45c"],
  grass: "#2a6f35",
  grassLit: "#86d37e",
  pine: "#1c5233",
  pineMid: "#286b40",
  pineLit: "#3b8a50",
  wall: "#efe0c7",
  wall2: "#fbf0dc",
  wallShade: "#d5c09c",
  roof: ["#d24b3c", "#df6e36", "#7656c2", "#3a78cc"],
  roofLit: ["#ea6552", "#ef8a4e", "#9073da", "#5591e0"],
  winOff: "#7db4e5",
  winGlow: null,
  path: "#c8a674",
  pathLit: "#dcc092",
  rock: "#99a2b8",
  rockLit: "#bcc4d6",
  rockShade: "#788299",
  shadow: "#245c31",
  outline: "#1b2140",
  butterfly: ["#ff7eb6", "#ffd166", "#ffffff"],
};
const C = { ...NIGHT };
// Switch every scene between night and day. Call before drawing; sprites cache per palette.
export const setPalette = (theme) => {
  for (const k of Object.keys(C)) delete C[k];
  Object.assign(C, theme === "light" ? DAY : NIGHT);
};

// ---- Characters ------------------------------------------------------------------------------
const HEAD = {
  short: ["..hhhhh..", ".hhhhhhh.", ".hhhhhhh.", ".hsssshh.", ".ssesess.", ".sssssss.", "..ssmss..", "...kkk..."],
  long: ["..hhhhh..", ".hhhhhhh.", "hhhhhhhhh", "hhsssshhh", "hssesessh", "hsssssssh", "hhssmsshh", "hh.kkk.hh"],
  cap: ["..ccccc..", ".ccccccc.", ".cccccccc", ".hsssssh.", ".ssesess.", ".sssssss.", "..ssmss..", "...kkk..."],
  bun: ["...hhh...", "..hhhhh..", ".hhhhhhh.", ".hsssssh.", ".ssesess.", ".sssssss.", "..ssmss..", "...kkk..."],
};
const BODY = {
  stand: ["..ttttt..", ".ttttttt.", ".tutttut.", ".tutttut.", ".tutttut.", ".sppppps.", "..ppqpp..", "..pp.pp..", "..bb.bb.."],
  walkA: ["..ttttt..", ".ttttttt.", ".tutttut.", ".tutttut.", "..utttu..", "..sppps..", "..ppqpp..", ".pp...pp.", ".bb...bb."],
  walkB: ["..ttttt..", ".ttttttt.", ".tutttut.", ".tutttut.", "..utttu..", "..sppps..", "..ppqpp..", "..pp.pp..", "..bb.bb.."],
  // right arm (viewer's right) raised beside the head
  wave: ["..ttttt.t", ".tttttttt", ".tuttttu.", ".tuttttu.", ".tuttttu.", ".spppppp.", "..ppqpp..", "..pp.pp..", "..bb.bb.."],
  // sitting with a laptop on the lap, seen from the front (we see the back of the lid)
  laptopA: ["..ttttt..", ".ttttttt.", ".LLLLLLL.", ".LLLoLLL.", ".LLLLLLL.", "sllllllls", "ppppppppp", ".bb...bb."],
  laptopB: ["..ttttt..", ".ttttttt.", ".LLLLLLL.", ".LLLoLLL.", "sLLLLLLL.", ".lllllllls", "ppppppppp", ".bb...bb."],
};
// The raised arm and hand for the wave pose, drawn above the shoulder.
const WAVE_HAND = { a: [[8, 6, "s"], [8, 7, "t"]], b: [[8, 5, "s"], [8, 6, "s"], [8, 7, "t"]] };

const PEOPLE = {
  freelancer: { head: "short", h: "#3b2416", s: "#f0b48a", k: "#c98a63", t: "#3fa7a0", u: "#2b7f7a", p: "#3d3f7a", q: "#2d2f5e", b: "#2a2238" },
  client: { head: "bun", h: "#1d1828", s: "#b0714a", k: "#8a5433", t: "#ff8a3d", u: "#cf6528", p: "#4a3561", q: "#35264a", b: "#1c1626" },
  blonde: { head: "long", h: "#ffcf5a", s: "#ffd2b0", k: "#e5a985", t: "#a77bff", u: "#7d55d6", p: "#2b5b6b", q: "#1f4452", b: "#1d1a2e" },
  ginger: { head: "cap", c: "#3f8fd6", h: "#b7462f", s: "#e8a27a", k: "#c27e58", t: "#ffcd3c", u: "#d9a51f", p: "#3b4a6b", q: "#2b3752", b: "#1d1a2e" },
};

const palFor = (who, extra = {}) => ({ ...who, e: "#1a1530", m: "#b5544a", L: C.laptop, l: C.laptopEdge, o: C.screenGlow, ...extra });

const person = (px, x, y, who, pose = "stand", f = 0) => {
  const P = PEOPLE[who];
  const rows = [...HEAD[P.head], ...BODY[pose]];
  const pal = palFor(P);
  if (pose === "wave") {
    const hand = f % 2 ? WAVE_HAND.b : WAVE_HAND.a;
    for (const [hx, hy, ch] of hand) rows[hy] = rows[hy].slice(0, hx) + ch + rows[hy].slice(hx + 1);
  }
  // a soft shadow under the feet
  const by = y + rows.length;
  for (let i = 1; i < 8; i++) if (dither(x + i, by, 0.6)) px.set(x + i, by, rgb(C.shadow));
  blit(px, sprite(rows, pal, C.outline), x, y);
};

// ---- Scenery pieces ----------------------------------------------------------------------------
const bandColour = (t) => {
  const s = C.sky, f = Math.max(0, Math.min(0.9999, t)) * (s.length - 1);
  return [s[Math.floor(f)], s[Math.floor(f) + 1] || s[s.length - 1], f - Math.floor(f)];
};
const skyFill = (px, horizon) => {
  for (let y = 0; y < px.H; y++) {
    const [a, b, m] = bandColour(y / Math.max(1, horizon));
    const ca = rgb(a), cb = rgb(b);
    for (let x = 0; x < px.W; x++) px.d[y * px.W + x] = dither(x, y, m) ? cb : ca;
  }
};

const makeStars = (seed, W, top, bottom, n) => {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({ x: Math.floor(r() * W), y: Math.floor(top + r() * (bottom - top)), big: r() < 0.12, phase: Math.floor(r() * 24), dim: r() < 0.5 }));
};
const cloud = (px, x, y, w) => {
  const h = Math.max(3, Math.round(w / 4));
  for (let j = 0; j < h; j++) {
    const inset = j === 0 ? Math.round(w * 0.3) : j === 1 ? Math.round(w * 0.12) : 0;
    for (let i = inset; i < w - inset; i++) px.set(x + i, y + j, rgb(j === h - 1 ? C.cloudShade : C.cloud));
  }
  // a second puff on top
  const pw = Math.round(w * 0.4), px0 = x + Math.round(w * 0.2);
  for (let j = 1; j < 3; j++) for (let i = j === 1 ? 1 : 0; i < pw - (j === 1 ? 1 : 0); i++) px.set(px0 + i, y - j, rgb(C.cloud));
};
// The northern lights: one long curtain hanging low over the far hills, painted only over the sky so
// the hills, houses and moon stay in front of it. Drawn the way pixel artists draw it: solid stepped
// colour bands and vertical rays, not a soft gradient, with a checker fade only in its top two rows.
// Where it's strong its rays reach higher and its hem is lit; where it's weak it starts a few steps
// darker. It drifts and shimmers slowly. Drawn every frame, before the stars, so stars shine over it.
let skyKeys = null, skyKeysFor = null;
const isSky = (c) => {
  if (skyKeysFor !== C.sky) {
    skyKeys = new Set(C.sky.map(rgb));
    skyKeysFor = C.sky;
  }
  return skyKeys.has(c);
};
const fold = noise1(901), sway = noise1(902), rays = noise1(903);
// band: { edge, rise, wave } in art pixels: where its lower edge hangs, how tall it can rise, how
// far the edge ripples.
const aurora = (px, f, band) => {
  if (!C.aurora || !band) return;
  const { W } = px;
  const steps = C.aurora.map(rgb), n = steps.length;
  const t = f * 0.02;
  for (let x = 0; x < W; x++) {
    const u = x / W;
    // strength along its length: folds that slide slowly, softened towards both sides of the sky
    const ends = Math.min(1, u / 0.1, (1 - u) / 0.1);
    const s = Math.max(0, Math.min(1, (0.15 + 0.95 * fold(x * 0.012 + t * 0.15)) * ends));
    if (s < 0.08) continue;
    const edge = Math.round(band.edge + band.wave * (sway(x * 0.02 + t * 0.4) * 2 - 1));
    // rays: columns of slightly different heights that shimmer, with every third column a shade darker
    const r = 0.55 + 0.45 * rays(x * 0.32 + t * 1.1);
    const len = Math.max(2, Math.round(band.rise * s * r));
    const first = s > 0.72 ? 0 : s > 0.45 ? 1 : 2;
    const dark = x % 3 === 2 ? 1 : 0;
    for (let j = 0; j <= len; j++) {
      const y = edge - j;
      if (y < 0) break;
      const i = y * W + x;
      if (!isSky(px.d[i])) continue;
      if (j >= len - 1 && dither(x, y, 0.5)) continue; // the top two rows fade out in a checker
      const k = Math.min(n - 1, first + dark + Math.floor((j / (len + 1)) * (n - first)));
      px.d[i] = steps[k];
    }
  }
};

const drawStars = (px, stars, f, band) => {
  if (!C.day) aurora(px, f, band);
  if (C.day) {
    // drifting clouds (every fifth star becomes one) and a pair of birds
    stars.forEach((s, i) => {
      if (i % 5) return;
      const w = 10 + ((s.phase * 7) % 16);
      const x = Math.round(((s.x + f * (0.25 + (i % 3) * 0.1)) % (px.W + w + 20)) - w - 10);
      cloud(px, x, s.y, w);
    });
    const bx = Math.round(((f * 0.9) % (px.W + 40)) - 20), by = Math.round(px.H * 0.18 + Math.sin(f * 0.2) * 2);
    for (const [ox, oy] of [[0, 0], [7, 3]]) {
      const up = (f + ox) % 4 < 2;
      px.set(bx + ox - 1, by + oy - (up ? 1 : 0), rgb(C.bird));
      px.set(bx + ox, by + oy, rgb(C.bird));
      px.set(bx + ox + 1, by + oy - (up ? 1 : 0), rgb(C.bird));
    }
    return;
  }
  for (const s of stars) {
    const tw = (f + s.phase) % 24;
    if (tw === 0) continue; // a short blink
    const c = rgb(s.dim ? C.starDim : C.star);
    px.set(s.x, s.y, c);
    if (s.big && tw > 6 && tw < 18) {
      px.set(s.x - 1, s.y, rgb(C.starDim));
      px.set(s.x + 1, s.y, rgb(C.starDim));
      px.set(s.x, s.y - 1, rgb(C.starDim));
      px.set(s.x, s.y + 1, rgb(C.starDim));
    }
  }
};

const moon = (px, cx, cy, r) => {
  if (C.day) {
    for (let y = -r - 4; y <= r + 4; y++)
      for (let x = -r - 4; x <= r + 4; x++) {
        const d = Math.sqrt(x * x + y * y);
        if (d <= r - 2) px.set(cx + x, cy + y, rgb(C.sun));
        else if (d <= r) px.set(cx + x, cy + y, rgb(C.sunRing));
        else if (d <= r + 4 && (x === 0 || y === 0 || Math.abs(x) === Math.abs(y)) && d > r + 1) px.set(cx + x, cy + y, rgb(C.sunRing));
      }
    return;
  }
  for (let y = -r - 2; y <= r + 2; y++)
    for (let x = -r - 2; x <= r + 2; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d <= r) {
        const shade = x + y > r * 0.55; // lit from the upper left
        px.set(cx + x, cy + y, rgb(shade ? C.moonShade : C.moon));
      } else if (d <= r + 2 && dither(cx + x, cy + y, d <= r + 1 ? 0.35 : 0.15)) {
        px.set(cx + x, cy + y, rgb("#8a6f9c"));
      }
    }
  const cr = [[-0.35, -0.2, 0.22], [0.25, 0.3, 0.16], [0.1, -0.45, 0.12]];
  for (const [ox, oy, rr] of cr) {
    const R = Math.max(1, Math.round(r * rr));
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= R * R) px.set(cx + Math.round(ox * r) + x, cy + Math.round(oy * r) + y, rgb(C.moonCrater));
  }
};

// A ridge of hills: base colour, lit slopes facing the moon (upper left), optional snow.
const ridge = (px, seed, base, amp, freq, col, lit, snowLine) => {
  const n = noise1(seed), n2 = noise1(seed + 7);
  const hAt = (x) => base - amp * (0.65 * n(x * freq) + 0.35 * n2(x * freq * 2.3));
  for (let x = 0; x < px.W; x++) {
    const top = Math.round(hAt(x));
    const prev = Math.round(hAt(x - 1));
    for (let y = top; y < px.H; y++) {
      const nearTop = y - top < 3;
      let c = col;
      if (prev > top && y - top < Math.min(6, prev - top + 2)) c = lit; // slope rising to the right faces the moon
      if (snowLine && top < snowLine && y < snowLine && nearTop) c = C.snow;
      px.set(x, y, rgb(c));
    }
  }
  return hAt;
};

const pine = (px, x, y, h) => {
  const w = Math.max(3, Math.round(h * 0.55));
  for (let j = 0; j < h; j++) {
    const half = Math.round(((j % 4) + j * 0.55) * (w / h) * 1.2);
    for (let i = -half; i <= half; i++) {
      const c = i < -half / 3 ? C.pineLit : i > half / 2 ? C.pine : C.pineMid;
      px.set(x + i, y - h + j, rgb(c));
    }
  }
  px.vline(x, y - 1, y + 1, rgb(C.woodDark));
};

const rock = (px, x, y, w, h) => {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const ex = (i - w / 2) / (w / 2), ey = (j - h) / h;
      if (ex * ex + ey * ey > 1.05) continue;
      const c = j < 2 && i < w * 0.6 ? C.rockLit : i > w * 0.7 ? C.rockShade : C.rock;
      px.set(x + i, y + j, rgb(c));
    }
};

const meadow = (px, seed, top, tufts = true) => {
  const n = noise1(seed);
  for (let x = 0; x < px.W; x++) {
    const t0 = Math.round(top + 2 * n(x * 0.08));
    for (let y = t0; y < px.H; y++) {
      const depth = (y - t0) / Math.max(1, px.H - t0);
      const band = Math.min(C.meadow.length - 2, Math.floor((1 - depth) * (C.meadow.length - 1)));
      const m = (1 - depth) * (C.meadow.length - 1) - band;
      px.set(x, y, rgb(dither(x, y, m) ? C.meadow[band + 1] : C.meadow[band]));
    }
  }
  if (!tufts) return;
  const r = rng(seed + 3);
  const count = Math.floor(px.W * (px.H - top) / 60);
  for (let i = 0; i < count; i++) {
    const x = Math.floor(r() * px.W), y = Math.floor(top + 3 + r() * (px.H - top - 3));
    px.set(x, y, rgb(C.grassLit));
    px.set(x - 1, y + 1, rgb(C.grass));
    px.set(x + 1, y + 1, rgb(C.grass));
    if (r() < 0.22) {
      const fc = [C.flowerPink, C.flowerGold, C.flowerBlue][Math.floor(r() * 3)];
      px.set(x, y - 1, rgb(fc));
    }
  }
};

// Houses on a hill. Returns the windows so the frame layer can light them.
const town = (px, seed, x0, x1, groundY) => {
  const r = rng(seed);
  const wins = [];
  let x = x0;
  let k = 0;
  while (x < x1 - 8) {
    const w = 9 + Math.floor(r() * 7);
    const h = 7 + Math.floor(r() * 7);
    const base = groundY - Math.floor(r() * 3);
    const roofI = k++ % C.roof.length;
    const top = base - h;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) px.set(x + i, top + j, rgb(i === w - 1 ? C.wallShade : j % 5 === 4 ? C.wall : C.wall2));
    // stepped roof
    const rh = Math.ceil(w / 2);
    for (let j = 0; j < rh; j++) {
      for (let i = j - 1; i <= w - j; i++) px.set(x + i, top - 1 - j + 1, rgb(i < w / 2 ? C.roofLit[roofI] : C.roof[roofI]));
    }
    if (r() < 0.5) px.rect(x + w - 3, top - rh + 1, 2, 3, rgb(C.wallShade)); // chimney
    for (let wy = top + 2; wy + 2 <= base - 2; wy += 4)
      for (let wx = x + 2; wx + 2 <= x + w - 2; wx += 4) {
        px.rect(wx, wy, 2, 2, rgb(C.winOff));
        wins.push({ x: wx, y: wy, order: r() });
      }
    // a door on the ground floor
    px.rect(x + Math.floor(w / 2) - 1, base - 3, 2, 3, rgb(C.woodDark));
    x += w + 1 + Math.floor(r() * 3);
  }
  wins.sort((a, b) => a.order - b.order);
  return wins;
};

const lightWindows = (px, wins, lit, f) => {
  wins.forEach((w, i) => {
    if (i >= lit) return;
    const flick = (i * 7 + f) % 53 === 0; // now and then someone walks past the lamp
    px.rect(w.x, w.y, 2, 2, rgb(flick ? C.winOn : C.winOn));
    px.set(w.x, w.y, rgb(flick ? C.winOn : C.winHot));
    // glow on the wall around the window
    if (C.winGlow) for (const [dx, dy] of [[-1, 0], [2, 0], [-1, 1], [2, 1], [0, -1], [1, -1], [0, 2], [1, 2]]) if (dither(w.x + dx, w.y + dy, 0.5)) px.set(w.x + dx, w.y + dy, rgb(C.winGlow));
  });
};

const noticeBoard = (px, x, y, w, h, notes, seed = 5) => {
  // posts
  px.rect(x + 1, y + h - 1, 2, 7, rgb(C.woodDark));
  px.rect(x + w - 3, y + h - 1, 2, 7, rgb(C.woodDark));
  // frame and board
  px.rect(x, y, w, h, rgb(C.woodDark));
  px.rect(x + 1, y + 1, w - 2, h - 2, rgb(C.wood));
  px.hline(x + 1, x + w - 2, y + 1, rgb(C.woodLit));
  // a little roof
  px.hline(x - 1, x + w, y - 1, rgb(C.roof[0]));
  px.hline(x, x + w - 1, y - 2, rgb(C.roofLit[0]));
  const r = rng(seed);
  const cols = [C.paper, C.noteGold, C.notePink, C.noteBlue];
  let placed = 0;
  for (let ny = y + 3; ny + 4 < y + h; ny += 5)
    for (let nx = x + 2; nx + 4 < x + w - 1 && placed < notes; nx += 5 + Math.floor(r() * 2)) {
      const c = cols[Math.floor(r() * cols.length)];
      px.rect(nx, ny, 4, 4, rgb(c));
      px.hline(nx + 1, nx + 2, ny + 1, rgb(C.ink));
      px.hline(nx + 1, nx + 2, ny + 3 - (r() < 0.5 ? 0 : 1), rgb(C.paperShade));
      px.set(nx + 1, ny - 1 + 1, rgb("#e5582a")); // pin
      placed++;
    }
};

const lantern = (px, x, y, on = true, f = 0) => {
  if (C.day) on = false;
  px.vline(x, y, y + 10, rgb(C.woodDark));
  px.rect(x - 1, y - 3, 3, 3, rgb(on ? C.lamp : C.winOff));
  if (on) {
    px.set(x, y - 2, rgb(C.lampHot));
    const r = 6 + (f % 8 < 4 ? 0 : 1);
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        const d = Math.sqrt(i * i + j * j);
        if (d > 2 && d < r && dither(x + i, y - 2 + j, 0.28 * (1 - d / r))) px.set(x + i, y - 2 + j, rgb(C.winGlow));
      }
  }
};

// The WorkHive bee (the one in the logo): striped body, dark head, wings beating every frame.
const BEE = { up: ["w.w.", "ykyd"], down: ["....", "ykyd", "w.w."] };
const BEE_PAL = { y: "#ffc247", k: "#2b1a06", d: "#2b1a06", w: "#e8f4ff" };
const bee = (px, x, y, f, flip) => blit(px, sprite(f % 2 ? BEE.up : BEE.down, BEE_PAL, C.outline), Math.round(x), Math.round(y), flip);

const fireflies = (px, seed, n, x0, x1, y0, y1, f) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const bx = x0 + r() * (x1 - x0), by = y0 + r() * (y1 - y0), ph = r() * 6.28, sp = 0.08 + r() * 0.07;
    if (C.day) {
      if (i % 2) continue; // fewer butterflies than fireflies
      const x = Math.round(bx + Math.sin(f * sp + ph) * 8), y = Math.round(by - 4 + Math.cos(f * sp * 1.7 + ph) * 3);
      const c = rgb(C.butterfly[i % C.butterfly.length]);
      const open = (f + i) % 2 === 0;
      px.set(x, y, rgb(C.outline));
      px.set(x - 1, y - (open ? 1 : 0), c);
      px.set(x + 1, y - (open ? 1 : 0), c);
      if (open) {
        px.set(x - 1, y, c);
        px.set(x + 1, y, c);
      }
      continue;
    }
    if ((f + i * 5) % 20 > 14) continue; // blink off
    const x = Math.round(bx + Math.sin(f * sp + ph) * 6), y = Math.round(by + Math.cos(f * sp * 1.3 + ph) * 3);
    px.set(x, y, rgb(C.firefly));
    if (dither(x + 1, y, 0.5)) px.set(x + 1, y, rgb(C.fireflyGlow));
    if (dither(x - 1, y, 0.5)) px.set(x - 1, y, rgb(C.fireflyGlow));
  }
};

const bubble = (px, x, y, f) => {
  if (f % 16 > 11) return;
  const rows = [".wwwwww.", "wwwwwwww", "www..www", "wwwww.ww", "wwww.www", "wwwwwwww", "www.wwww", ".wwwwww.", "..ww....", ".w......"];
  // a "?" in a speech bubble
  const q = ["........", "..xxx...", ".x...x..", ".....x..", "....x...", "...x....", "........", "...x....", "........", "........"];
  const merged = rows.map((row, j) => row.split("").map((ch, i) => (q[j][i] === "x" ? "x" : ch)).join(""));
  blit(px, sprite(merged, { w: C.paper, x: C.ink }, C.outline), x, y);
};

// ---- Scenes ------------------------------------------------------------------------------------
// still(px) draws the parts that never move; frame(px, f) draws the rest on top. W/H of null
// means the scene fills whatever size the page gives it (the Home landscape).
const bandScene = ({ W = 120, H = 80, seed, ground = 62, still, frame, alt }) => {
  let stars;
  return {
    W,
    H,
    alt,
    still(px) {
      skyFill(px, ground + 4);
      stars = makeStars(seed, px.W, 2, ground - 22, Math.floor(px.W / 5));
      ridge(px, seed + 1, ground - 6, 14, 0.05, C.farHill, C.farLit, ground - 16);
      ridge(px, seed + 2, ground - 1, 8, 0.08, C.midHill, C.midLit);
      meadow(px, seed + 3, ground);
      if (still) still(px);
    },
    frame(px, f) {
      drawStars(px, stars, f, { edge: ground - 10, rise: 20, wave: 2 });
      if (frame) frame(px, f);
    },
  };
};

export const SCENES = {
  // Home: the whole town at night. `lit` = the number of open jobs.
  home: {
    W: null,
    H: null,
    alt: "A pixel-art town at night under a full moon. A freelancer works on a laptop on a rock, and a client stands by the town's job board.",
    still(px, o) {
      const { W, H } = px;
      const L = Math.min(H, Math.max(96, Math.round(H * 0.5)));
      const top = H - L;
      const narrow = W < 200;
      // meadow line; on phones it sits higher so the note under the town never covers anyone
      const g = H - (narrow ? 32 : Math.max(18, Math.round(L * 0.2)));
      skyFill(px, g);
      o.stars = makeStars(11, W, 2, top + L * 0.55, Math.floor((W * (top + L * 0.55)) / 160));
      // the moon only fits beside the words on wider screens
      if (!narrow) moon(px, Math.round(W * 0.9), Math.round(Math.max(12, top * 0.3)), Math.max(7, Math.round(Math.min(W, H) * 0.045)));
      ridge(px, 21, top + L * 0.62, L * 0.36, 0.022, C.farHill, C.farLit, top + L * 0.4);
      ridge(px, 22, top + L * 0.78, L * 0.16, 0.04, C.midHill, C.midLit);
      // the town on its hill (right), pines on the left
      const tx0 = Math.round(W * (narrow ? 0.6 : 0.6)), tx1 = W - 2;
      const n = noise1(31);
      for (let x = tx0 - 12; x < W; x++) {
        const hy = Math.round(g - 6 - 3 * n(x * 0.05) - Math.min(4, (x - tx0 + 12) * 0.4));
        for (let y = hy; y < g + 2; y++) px.set(x, y, rgb(y - hy < 2 ? C.meadow[3] : C.meadow[2]));
      }
      // two rows of houses: the back row higher up the hill, the front row on the meadow
      const back = town(px, 42, tx0 + 5, tx1, g - 15);
      o.wins = [...back, ...town(px, 41, tx0, tx1, g - 6)].sort((a, b) => a.order - b.order);
      const pr = rng(51);
      for (let x = 2; x < W * (narrow ? 0.3 : 0.4); x += 5 + Math.floor(pr() * 6)) pine(px, x, g - 1 - Math.floor(pr() * 3), 8 + Math.floor(pr() * 10));
      meadow(px, 61, g);
      // a path from the board down to the front
      const bx = Math.round(W * (narrow ? 0.38 : 0.47));
      for (let y = g + 1; y < H; y++) {
        const w = 2 + Math.round((y - g) * 0.5);
        const cx = bx + Math.round((y - g) * 0.4);
        for (let i = -w; i <= w; i++) if (dither(cx + i, y, Math.abs(i) === w ? 0.5 : 0.9)) px.set(cx + i, y, rgb(Math.abs(i) < w / 2 ? C.pathLit : C.path));
      }
      o.board = { x: bx - 8, y: g - 22 };
      noticeBoard(px, o.board.x, o.board.y, 16, 12, 6, 71);
      o.rock = { x: Math.round(W * (narrow ? 0.03 : 0.16)), y: g + 4 };
      rock(px, o.rock.x, o.rock.y + 6, 14, 7);
      o.g = g;
      // the aurora hangs behind the far ridge, below the headline
      o.aurora = { edge: Math.round(top + L * 0.55), rise: Math.round(L * 0.42), wave: Math.max(2, Math.round(L * 0.03)) };
      o.lamp = { x: bx + 12, y: g - 10 };
    },
    frame(px, f, o) {
      const mood = o.mood || {};
      // the words sit in the middle of the sky; on phones they fill the width
      drawStars(px, o.stars, f, o.aurora);
      // Windows walk to their target (one per matching job) in a quick scattered cascade: a few
      // a frame, so any change lands in about half a second. Reduced motion jumps straight there.
      const target = o.lit == null ? 0 : o.lit;
      if (o.shown == null || o.reduce) o.shown = target;
      else if (o.shown !== target) {
        const d = target - o.shown;
        o.shown += Math.sign(d) * Math.max(1, Math.ceil(Math.abs(d) / 4));
      }
      lightWindows(px, o.wins, o.shown, f);
      lantern(px, o.lamp.x, o.lamp.y, true, f);
      // the freelancer, typing on the rock
      person(px, o.rock.x + 2, o.rock.y - 10, "freelancer", f % 4 < 2 ? "laptopA" : "laptopB", f);
      // the client by the board: waves you over while you point at Search, otherwise now and then
      const waving = mood.wave || f % 32 < 10;
      person(px, o.board.x + 17, o.g - 17, "client", waving ? "wave" : "stand", mood.wave ? f : Math.floor(f / 2));
      // The bee: flies in while the search box has focus and circles the board; each keystroke
      // it dips to the notes; when the box loses focus it flies home off the top of the scene.
      o.beeIn = Math.max(0, Math.min(8, (o.beeIn || 0) + (mood.buzz ? 1 : -1)));
      if (o.reduce) o.beeIn = mood.buzz ? 8 : 0;
      if (mood.typed !== o.lastTyped) {
        o.dip = 3;
        o.lastTyped = mood.typed;
      } else if (o.dip) o.dip -= 1;
      if (o.beeIn > 0) {
        const t = o.reduce ? 0 : f;
        const cx = o.board.x + 7, cy = o.board.y - 7;
        const ox = cx + 13 * Math.sin(t * 0.33), oy = cy + 4 * Math.sin(t * 0.66) + (o.dip ? 7 - Math.abs(o.dip - 1.5) * 2 : 0);
        const k = o.beeIn / 8, e = k * k * (3 - 2 * k); // ease in and out
        const hx = cx + 34, hy = -6; // where it comes from: up and to the right
        bee(px, hx + (ox - hx) * e, hy + (oy - hy) * e, f, Math.cos(t * 0.33) < 0);
      }
      fireflies(px, 81, Math.max(4, Math.round(px.W / 40)), 0, px.W, o.g - 14, px.H - 4, f);
    },
    windows(o) {
      return o.wins ? o.wins.length : 0;
    },
  },

  jobs: bandScene({
    seed: 100,
    alt: "A pixel-art job board at night, full of notes, with a lantern on each side and a freelancer reading it.",
    still(px) {
      noticeBoard(px, 40, 30, 40, 26, 20, 101);
    },
    frame(px, f) {
      lantern(px, 34, 48, true, f);
      lantern(px, 86, 48, true, f + 3);
      person(px, 86 + 6, 45, "freelancer", "stand", f);
      fireflies(px, 102, 4, 0, 120, 50, 78, f);
    },
  }),

  job: bandScene({
    seed: 200,
    alt: "A pixel-art freelancer pointing at a single note pinned to the job board.",
    still(px) {
      noticeBoard(px, 46, 32, 22, 22, 1, 201);
      px.rect(50, 36, 14, 14, rgb(C.paper));
      for (let y = 39; y < 48; y += 2) px.hline(52, 61 - (y % 4), y, rgb(C.ink));
      px.set(57, 36, rgb("#e5582a"));
    },
    frame(px, f) {
      lantern(px, 36, 50, true, f);
      person(px, 72, 45, "freelancer", f % 24 < 12 ? "wave" : "stand", Math.floor(f / 2));
      fireflies(px, 202, 3, 0, 120, 52, 78, f);
    },
  }),

  people: bandScene({
    seed: 300,
    alt: "Three pixel-art freelancers standing in a meadow at night, waving in turn.",
    still(px) {
      rock(px, 20, 66, 12, 6);
    },
    frame(px, f) {
      const turn = Math.floor(f / 8) % 4;
      person(px, 34, 46, "blonde", turn === 0 ? "wave" : "stand", f);
      person(px, 56, 45, "freelancer", turn === 1 ? "wave" : "stand", f);
      person(px, 78, 46, "ginger", turn === 2 ? "wave" : "stand", f);
      fireflies(px, 302, 5, 0, 120, 48, 78, f);
    },
  }),

  hired: bandScene({
    seed: 400,
    alt: "A pixel-art freelancer walking down the path from town at night, on the way to a new job.",
    still(px) {
      const wins = town(px, 401, 72, 118, 60);
      lightWindows(px, wins, Math.ceil(wins.length * 0.6), 0);
      for (let y = 63; y < 80; y++) {
        const w = 2 + Math.round((y - 62) * 0.6);
        for (let i = -w; i <= w; i++) if (dither(52 + i, y, 0.85)) px.set(52 + i - Math.round((y - 62) * 0.3), y, rgb(C.path));
      }
    },
    frame(px, f) {
      person(px, 44, 50 + (f % 2), "freelancer", f % 2 ? "walkA" : "walkB", f);
      lantern(px, 24, 52, true, f);
      fireflies(px, 402, 4, 0, 70, 50, 78, f);
    },
  }),

  post: bandScene({
    seed: 500,
    alt: "A pixel-art client pinning a new job note to the town's job board at night.",
    still(px) {
      noticeBoard(px, 34, 30, 30, 24, 7, 501);
    },
    frame(px, f) {
      const phase = f % 24;
      // the new note appears once it is pinned
      if (phase >= 10) {
        px.rect(56, 44, 5, 5, rgb(C.noteGold));
        px.hline(57, 59, 46, rgb(C.ink));
        px.set(58, 44, rgb("#e5582a"));
      }
      person(px, 64, 45, "client", phase < 10 ? "wave" : "stand", f);
      lantern(px, 92, 50, true, f);
      fireflies(px, 502, 4, 0, 120, 52, 78, f);
    },
  }),

  profile: bandScene({
    seed: 600,
    alt: "A pixel-art freelancer standing beside a big name card with a gold star.",
    still(px) {
      // the card
      px.rect(30, 30, 34, 24, rgb(C.outline));
      px.rect(31, 31, 32, 22, rgb(C.paper));
      px.rect(34, 34, 9, 9, rgb("#3fa7a0"));
      px.rect(36, 35, 5, 4, rgb("#f0b48a"));
      px.rect(35, 39, 7, 4, rgb("#2b7f7a"));
      px.hline(46, 59, 36, rgb(C.ink));
      px.hline(46, 55, 39, rgb(C.paperShade));
      px.hline(46, 57, 42, rgb(C.paperShade));
      px.hline(34, 59, 47, rgb(C.paperShade));
      px.hline(34, 52, 50, rgb(C.paperShade));
    },
    frame(px, f) {
      const s = f % 16 < 8 ? C.noteGold : C.lampHot;
      const star = ["..s..", ".sss.", "sssss", ".s.s."];
      blit(px, sprite(star, { s }, C.outline), 58, 25);
      person(px, 72, 45, "freelancer", f % 32 < 8 ? "wave" : "stand", Math.floor(f / 2));
      fireflies(px, 602, 4, 0, 120, 52, 78, f);
    },
  }),

  lost: bandScene({
    seed: 700,
    alt: "A pixel-art freelancer holding a lantern in a dark forest, looking lost, with a question mark above their head.",
    still(px) {
      const r = rng(701);
      for (let x = 2; x < 120; x += 6 + Math.floor(r() * 5)) if (x < 44 || x > 74) pine(px, x, 64 + Math.floor(r() * 4), 14 + Math.floor(r() * 12));
    },
    frame(px, f) {
      person(px, 55, 46, "freelancer", "stand", f);
      lantern(px, 66, 54, true, f);
      bubble(px, 64, 30, f);
      fireflies(px, 702, 5, 0, 120, 40, 78, f);
    },
  }),

  logout: bandScene({
    seed: 800,
    alt: "A pixel-art freelancer waving goodbye from a lit doorway at night.",
    still(px) {
      // a house with an open, lit door
      px.rect(40, 34, 36, 28, rgb(C.wall2));
      px.rect(75, 34, 1, 28, rgb(C.wallShade));
      for (let j = 0; j < 12; j++) px.hline(38 + j, 77 - j, 33 - j, rgb(j < 6 ? C.roofLit[1] : C.roof[1]));
      px.rect(54, 46, 9, 16, rgb(C.winOn));
      px.rect(55, 47, 7, 15, rgb(C.winHot));
      px.rect(44, 40, 5, 5, rgb(C.winOn));
      px.rect(67, 40, 5, 5, rgb(C.winOff));
      if (C.winGlow) for (let y = 62; y < 80; y++) for (let i = -6; i <= 6; i++) if (dither(58 + i, y, 0.4 - (y - 62) * 0.02)) px.set(58 + i, y, rgb(C.winGlow));
    },
    frame(px, f) {
      person(px, 54, 45, "freelancer", "wave", Math.floor(f / 2));
      fireflies(px, 802, 4, 0, 120, 50, 78, f);
    },
  }),
};

// ---- The project journey (one strip per contract on the Dashboard) ---------------------------
// The client on the left, the freelancer on the right. `o.mood.state` is the contract's status and
// `o.mood.legacy` says whether it is an older escrow project.
// - New projects (active, delivered, completed, cancelled) carry no money through WorkHive, so there
//   is no jar and no pots: the freelancer works, a parcel of work travels to the client, and the
//   path is lit as far as the work has gone.
// - Older escrow projects keep the honey jar in the middle (where their money is held) and the
//   path lit as far as the money has travelled.
const JAR_PAL = { l: "#a0673d", L: "#c98a52", g: "#cfe9f5", G: "#a9cfe0", h: "#ffc247", H: "#fff0b0" };
const jarRows = (level) => {
  // 9 x 10: lid, neck, body; the bottom `level` body rows (0 to 6) are honey
  const body = ["ggggggggg", "ggggggggg", "ggggggggg", "ggggggggg", "ggggggggg", ".ggggggg."];
  const filled = body.map((r, i) => (i >= body.length - level ? r.replace(/g/g, "h").replace(/^h/, "G").replace(/h$/, "G").replace(/^\.h/, ".G").replace(/h\.$/, "G.") : r));
  if (level >= 2) filled[body.length - level] = filled[body.length - level].replace("hh", "HH");
  return [".LLLLLLL.", ".lllllll.", "..ggggg..", ".ggggggg.", ...filled];
};
const POT = ["LLLLL", ".hhh.", "hhHhh", "hhhhh", ".hhh."];
// A parcel of finished work: kraft paper tied with string.
const PARCEL_PAL = { l: "#a0673d", L: "#c98a52", s: "#f6f0e4" };
const PARCEL = ["LLLsLLL", "LLLsLLL", "sssssss", "lllslll", "lllslll"];
const parcel = (px, x, y) => blit(px, sprite(PARCEL, PARCEL_PAL, C.outline), x, y);
const pot = (px, x, y) => blit(px, sprite(POT, JAR_PAL, C.outline), x, y);
const padlock = (px, x, y) => {
  const k = rgb("#2b1a06"), m = rgb("#ffd370");
  px.set(x + 1, y, k);
  px.set(x, y + 1, k);
  px.set(x + 2, y + 1, k);
  px.rect(x, y + 2, 3, 2, m);
  px.set(x + 1, y + 3, k);
};
const arc = (x0, y0, x1, y1, h, t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - h * Math.sin(Math.PI * t)];
const sparkle = (px, x, y, f, phase) => {
  const t = (f + phase) % 12;
  if (t > 5) return;
  const c = rgb(t < 3 ? "#fff6dc" : C.noteGold);
  px.set(x, y, c);
  if (t > 0 && t < 4) {
    px.set(x - 1, y, c);
    px.set(x + 1, y, c);
    px.set(x, y - 1, c);
    px.set(x, y + 1, c);
  }
};

SCENES.journey = {
  // fills its box: the box is 30 art pixels tall and the meadow stretches with the card
  W: null,
  H: null,
  alt: "How far this project has come.",
  still(px, o) {
    const g = 24;
    skyFill(px, g + 2);
    o.stars = makeStars(301, px.W, 1, g - 6, Math.round(px.W / 6));
    meadow(px, 303, g, false);
    o.g = g;
    o.client = { x: 8, y: g - 17 };
    o.free = { x: px.W - 18, y: g - 17 };
    o.jar = { x: Math.round(px.W / 2) - 4, y: g - 9 };
    o.cpot = { x: 20, y: g - 4 };
    o.fpot = { x: px.W - 26, y: g - 4 };
  },
  frame(px, f, o) {
    const st = (o.mood && o.mood.state) || "active";
    if (!(o.mood && o.mood.legacy)) return directFrame(px, f, o, st);
    const held = st === "in_escrow" || st === "submitted";
    drawStars(px, o.stars, f); // no aurora: the strip is about the money
    // the path: dots along the ground, lit (honey) as far as the money has gone
    const y = o.g + 2, jx = o.jar.x + 4;
    const lit = (x) => (held ? x <= jx : st === "released" ? true : st === "refunded" ? x <= jx : false);
    for (let x = 16; x < px.W - 14; x += 3) px.set(x, y, rgb(lit(x) ? C.noteGold : C.path));
    // the jar: full and locked while held, empty otherwise
    blit(px, sprite(jarRows(held ? 6 : 0), JAR_PAL, C.outline), o.jar.x, o.jar.y - 1);
    if (held) {
      padlock(px, o.jar.x + 3, o.jar.y + 4);
      const gl = f % 16; // a glint rising through the honey
      if (gl < 5) px.set(o.jar.x + 2, o.jar.y + 8 - gl, rgb("#fff0b0"));
    }
    // the pots: the money is with whoever has one
    if (st === "awaiting_payment" || st === "refunded") pot(px, o.cpot.x, o.cpot.y);
    if (st === "released") pot(px, o.fpot.x, o.fpot.y);
    // the people
    const fPose = held && st === "in_escrow" ? (f % 4 < 2 ? "laptopA" : "laptopB") : st === "released" ? "wave" : "stand";
    const fy = fPose.startsWith("laptop") ? o.free.y + 1 : o.free.y;
    person(px, o.client.x, o.client.y, "client", st === "submitted" && f % 24 > 18 ? "wave" : "stand", f);
    person(px, o.free.x, fy, "freelancer", fPose, Math.floor(f / 2));
    // the bee and what it carries
    const t = f / 8;
    if (st === "awaiting_payment" || st === "refunded") {
      bee(px, o.cpot.x + 1 + 3 * Math.sin(t * 1.6), o.cpot.y - 6 + Math.sin(t * 3), f, Math.cos(t * 1.6) < 0);
      if (st === "refunded") sparkle(px, o.cpot.x + 6, o.cpot.y - 2, f, 0);
    } else if (held) {
      bee(px, o.jar.x + 2 + 9 * Math.sin(t * 1.3), o.jar.y - 6 + 2 * Math.sin(t * 2.6), f, Math.cos(t * 1.3) < 0);
      if (st === "submitted") {
        // the delivered work, flying from the freelancer to the client
        const k = (f % 24) / 24;
        const [nx, ny] = arc(o.free.x - 2, o.free.y + 6, o.client.x + 10, o.client.y + 6, 8, k);
        px.rect(Math.round(nx), Math.round(ny), 3, 3, rgb(C.paper));
        px.set(Math.round(nx) + 1, Math.round(ny) + 1, rgb(C.ink));
      }
    } else if (st === "released") {
      bee(px, o.fpot.x + 1 + 4 * Math.sin(t * 1.6), o.fpot.y - 6 + Math.sin(t * 3), f, Math.cos(t * 1.6) < 0);
      sparkle(px, o.fpot.x - 2, o.fpot.y - 1, f, 0);
      sparkle(px, o.fpot.x + 6, o.fpot.y - 3, f, 6);
    }
  },
};

// New projects: no money moves through WorkHive, so the strip follows the work instead.
// active: the freelancer types, the path is dark. delivered: the parcel has crossed to the client,
// the path is lit. completed: both wave over the parcel. cancelled: both stand, nothing travels.
function directFrame(px, f, o, st) {
  drawStars(px, o.stars, f);
  const y = o.g + 2;
  const sent = st === "delivered" || st === "completed";
  for (let x = 16; x < px.W - 14; x += 3) px.set(x, y, rgb(sent ? C.noteGold : C.path));
  const fPose = st === "active" ? (f % 4 < 2 ? "laptopA" : "laptopB") : st === "completed" && f % 24 > 12 ? "wave" : "stand";
  const fy = fPose.startsWith("laptop") ? o.free.y + 1 : o.free.y;
  const cPose = st === "completed" && f % 24 <= 12 ? "wave" : "stand";
  person(px, o.client.x, o.client.y, "client", cPose, f);
  person(px, o.free.x, fy, "freelancer", fPose, Math.floor(f / 2));
  const t = f / 8;
  if (st === "active") {
    // the bee keeps the freelancer company while the work is made
    bee(px, o.free.x - 6 + 3 * Math.sin(t * 1.4), o.free.y - 2 + Math.sin(t * 3), f, Math.cos(t * 1.4) > 0);
  } else if (sent) {
    // the parcel has arrived beside the client
    const pxX = o.cpot.x, pyY = o.g - 5;
    parcel(px, pxX, pyY);
    bee(px, pxX + 2 + 4 * Math.sin(t * 1.6), pyY - 6 + Math.sin(t * 3), f, Math.cos(t * 1.6) < 0);
    if (st === "completed") {
      sparkle(px, pxX - 2, pyY, f, 0);
      sparkle(px, pxX + 8, pyY - 2, f, 6);
    }
  }
}

export const makePix = (W, H) => new Pix(W, H);
