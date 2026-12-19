// A tiny pixel-art engine for the night world. Scenes draw into a low-resolution 32-bit buffer
// (one array cell per art pixel), which is put on a canvas and scaled up by whole numbers with
// crisp edges. Everything is seeded, so a scene looks the same on every visit and every machine.

export const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
};

// Seeded random numbers (mulberry32).
export const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Smooth 1D value noise for ridgelines.
export const noise1 = (seed) => {
  const r = rng(seed);
  const v = Array.from({ length: 512 }, () => r());
  return (x) => {
    const i = Math.floor(x), f = x - i;
    const a = v[((i % 512) + 512) % 512], b = v[(((i + 1) % 512) + 512) % 512];
    const s = f * f * (3 - 2 * f);
    return a + (b - a) * s;
  };
};

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// True when an ordered dither at (x, y) should take the "next" colour for a blend amount 0..1.
export const dither = (x, y, amount) => amount * 16 > BAYER[(y & 3) * 4 + (x & 3)] + 0.5;

export class Pix {
  constructor(W, H) {
    this.W = W;
    this.H = H;
    this.d = new Uint32Array(W * H);
  }
  set(x, y, c) {
    x |= 0;
    y |= 0;
    if (x < 0 || y < 0 || x >= this.W || y >= this.H || !c) return;
    this.d[y * this.W + x] = c;
  }
  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  hline(x0, x1, y, c) {
    for (let x = x0; x <= x1; x++) this.set(x, y, c);
  }
  vline(x, y0, y1, c) {
    for (let y = y0; y <= y1; y++) this.set(x, y, c);
  }
  copyFrom(src) {
    this.d.set(src.d);
  }
}

// ---- Sprites -------------------------------------------------------------------------------
// A sprite is rows of letters; each letter is looked up in a palette ("." is empty). An outline
// is added automatically around the shape, so the art stays readable on a dark night.
const spriteCache = new Map();
export const sprite = (rows, pal, outline) => {
  const key = rows.join("|") + JSON.stringify(pal) + outline;
  let s = spriteCache.get(key);
  if (s) return s;
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const filled = (x, y) => y >= 0 && y < h && x >= 0 && x < w && rows[y][x] && rows[y][x] !== ".";
  const cells = [];
  for (let y = -1; y <= h; y++)
    for (let x = -1; x <= w; x++) {
      if (filled(x, y)) {
        const c = pal[rows[y][x]];
        if (c) cells.push([x, y, rgb(c)]);
      } else if (outline && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) {
        cells.push([x, y, rgb(outline)]);
      }
    }
  s = { w, h, cells };
  spriteCache.set(key, s);
  return s;
};

export const blit = (px, s, x, y, flip = false) => {
  for (const [cx, cy, c] of s.cells) px.set(flip ? x + s.w - 1 - cx : x + cx, y + cy, c);
};
