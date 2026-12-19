// FREELANSTERS · the page spots. Nine small risographs, one per page, from the same bin of parts
// (flKit): one window light from the upper left, the same two drums, the same crayon key line,
// and on each sheet exactly one part printed in solid brand orange: the part doing the page's verb.
// Each is a 480 x 320 sheet shown at about 340 css px beside a page title, so the motion is small
// and slow, every loop is seamless (frame LOOP equals frame 0), and frame 0 is a finished picture.
//
//   jobs     Find jobs         a magnifying glass works its way round a corkboard of job cards
//   job      a single job      a ticket printer feeding out the job's slip, budget in orange
//   post     Post a job        an orange envelope drops into a post box; the flag goes up
//   people   Find freelancers  a card file flips through people, one card at a time
//   profile  Profile           a name badge swinging on its orange lanyard
//   hired    Get hired         a shop door, its orange "soon" sign swinging, the clock running
//   login    Log in            an orange key goes up into a padlock, turns, the shackle springs
//   logout   Log out           a lamp clicked off by its pull chain; the moon in the window
//   lost     404               a compass on a map, its orange needle unable to settle
import type { Gfx, P } from "./core";
import { fractal } from "./core";
import {
  FlPiece, INK, PITCH, TAU, across, clamp, ease, easeInOut, edges, ellipse, filmOf, flat, key, lerp, move, outline, rect, ring, rrect, tone, wave, xform,
} from "./flKit";
import { inside } from "./gallery";

const W = 480, H = 320;
const QUIET = "spot art beside a page title: small, slow motion is the brief (site-art.md §7)";
const shadow = (g: Gfx, cx: number, cy: number, rx: number, ry: number, k = 0.42) =>
  tone(g, "black", ellipse(cx, cy, rx, ry, 36), (x, y) => k * clamp(1 - Math.hypot((x - cx) / rx, (y - cy) / ry)) , PITCH * 0.8);
// draw with everything inside `hole` left unprinted
const clipOut = (g: Gfx, hole: P[], fn: () => void) => { const c = g.cur; c.save(); c.beginPath(); c.rect(-50, -50, W + 100, H + 100); hole.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.clip("evenodd"); fn(); c.restore(); };
const clipIn = (g: Gfx, area: P[], fn: () => void) => { const c = g.cur; c.save(); c.beginPath(); area.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.clip(); fn(); c.restore(); };
const line = (g: Gfx, a: P, b: P, w = 1.3, seed = 1, op = 0.85) => key(g, edges([a, b], false, 6), { w, seed, op });
const star = (cx: number, cy: number, r: number): P[] => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as P; });
const spot = (name: string, title: string, alt: string, loop: number, still: FlPiece["still"], live: FlPiece["live"], poster = 0): FlPiece =>
  ({ name, title: `Freelansters · ${title}`, alt, W, H, loop, still, live, poster, holds: [[0, loop, QUIET]] });

// ================================================================ jobs · the corkboard and the glass
const J = (() => {
  const LOOP = 192, OUT = rrect(62, 28, 418, 266, 10), IN = rrect(76, 42, 404, 252, 4);
  const CARDS = [{ c: [152, 110] as P, a: -0.07 }, { c: [292, 104] as P, a: 0.05 }, { c: [170, 196] as P, a: 0.04 }, { c: [316, 190] as P, a: -0.05 }];
  const card = (i: number) => xform(rect(-54, -34, 54, 34), CARDS[i].c[0], CARDS[i].c[1], 1, CARDS[i].a);
  const onCard = (x: number, y: number) => CARDS.some((_, i) => inside(card(i), x, y));
  const ORDER = [0, 1, 3, 2], SEG = LOOP / 4, TRAVEL = 20;
  const lens = (f: number): P => {
    const k = Math.floor(f / SEG) % 4, u = (f % SEG) / TRAVEL, a = CARDS[ORDER[k]].c, b = CARDS[ORDER[(k + 1) % 4]].c;
    if (u < 1) return [a[0] - 6, a[1] - 4] as P;
    const e = easeInOut((f % SEG - TRAVEL) / (SEG - TRAVEL) * 1.6 - 0.3);
    return [lerp(a[0], b[0], e) - 6, lerp(a[1], b[1], e) - 4 - 22 * Math.sin(Math.PI * e)];
  };
  return spot("flJobs", "Find jobs · the corkboard", "Risograph of a corkboard of pinned job cards with a magnifying glass moving from card to card; one card has an orange pin.", LOOP, {
    orange: (g) => { const [x, y] = xform([[0, -26]], CARDS[3].c[0], CARDS[3].c[1], 1, CARDS[3].a)[0]; flat(g, "orange", ellipse(x, y, 5, 5, 14)); },
    black: (g) => {
      tone(g, "black", rect(72, 266, 408, 278), (_x, y) => 0.34 * clamp(1 - (y - 266) / 12), PITCH * 0.8);
      tone(g, "black", OUT, (x, y) => inside(IN, x, y) ? (onCard(x, y) ? 0 : 0.17 + 0.16 * fractal(3, x, y, 0.08, 0.08, 2)) : 0.55 + 0.25 * across(OUT, "x")(x, y));
      outline(g, OUT, { w: 1.5, seed: 1 }); outline(g, IN, { w: 1.1, seed: 2, op: 0.8 });
      CARDS.forEach((cd, i) => {
        outline(g, card(i), { w: 1.2, seed: 10 + i });
        const ln = (y: number, x0: number, x1: number, w: number) => key(g, edges(xform([[x0, y], [x1, y]], cd.c[0], cd.c[1], 1, cd.a), false, 6), { w, seed: 20 + i * 3 + y, op: 0.8 });
        ln(-10, -40, 26 - i * 6, 2.4); ln(4, -40, 38, 1.1); ln(15, -40, 14 + i * 5, 1.1);
        if (i !== 3) { const [x, y] = xform([[0, -26]], cd.c[0], cd.c[1], 1, cd.a)[0]; flat(g, "black", ellipse(x, y, 4.5, 4.5, 14)); }
      });
    },
  }, {
    orange: (g, f) => { const [x, y] = lens(f); tone(g, "orange", ellipse(x, y, 31, 31, 40), (px, py) => 0.12 + 0.16 * clamp(1 - Math.hypot(px - x + 10, py - y + 10) / 40), PITCH * 0.85); },
    black: (g, f) => {
      const [x, y] = lens(f);
      ring(g, "black", ellipse(x, y, 38, 38, 48), ellipse(x, y, 31, 31, 48));
      flat(g, "black", xform(rrect(36, -5, 50, 5, 2), x, y, 1, 0.82));
      tone(g, "black", xform(rrect(48, -7, 108, 7, 6), x, y, 1, 0.82), () => 0.78, PITCH * 0.7);
      outline(g, xform(rrect(48, -7, 108, 7, 6), x, y, 1, 0.82), { w: 1.2, seed: 40 });
      key(g, edges(xform([[-22, -10], [-10, -22]], x, y, 1, 0), false, 4), { w: 1.6, seed: 41, op: 0.5 });
    },
  }, 60);
})();

// ================================================================ job · the ticket printer
const T = (() => {
  const LOOP = 192, ROW = 24, ROWS = 8, BODY = rrect(140, 196, 340, 288, 16), TOPF: P[] = [[150, 197], [330, 197], [318, 184], [162, 184]];
  const STRIP = rect(190, -10, 290, 190);
  return spot("flJob", "A job · the ticket printer", "Risograph of a small ticket printer feeding out a paper slip printed with the job's lines and an orange budget bar.", LOOP, {
    orange: (g) => flat(g, "orange", ellipse(312, 222, 5, 5, 14)),
    black: (g) => {
      shadow(g, 240, 290, 118, 8, 0.4);
      tone(g, "black", BODY, (x, y) => inside(rrect(164, 216, 236, 238, 4), x, y) ? 0.08 : 0.3 + 0.45 * Math.pow(across(BODY, "x")(x, y), 1.3) + 0.1 * clamp((y - 240) / 50));
      tone(g, "black", TOPF, () => 0.2); outline(g, BODY, { w: 1.5, seed: 1 }); outline(g, TOPF, { w: 1.2, seed: 2 });
      flat(g, "black", rrect(180, 187, 300, 193, 2));
      outline(g, rrect(164, 216, 236, 238, 4), { w: 1.1, seed: 3, op: 0.8 }); line(g, [172, 224], [210, 224], 1.6, 8, 0.8); line(g, [172, 231], [200, 231], 1, 9, 0.7);
      line(g, [150, 258], [330, 258], 1, 10, 0.5);
      key(g, edges([[190, 190], [190, -12]], false, 8), { w: 1.2, seed: 4 }); key(g, edges([[290, 190], [290, -12]], false, 8), { w: 1.2, seed: 5 });
      tone(g, "black", rect(190, 160, 290, 188), (_x, y) => 0.26 * clamp((y - 160) / 28), PITCH * 0.75);
      for (let x = 182; x < 298; x += 8) key(g, [[x, 190], [x + 4, 186], [x + 8, 190]], { w: 0.9, seed: 6 + x, op: 0.7 });
    },
  }, {
    orange: (g, f) => clipIn(g, STRIP, () => { const o = (f / LOOP) * ROWS * ROW; for (let k = -2; k < 12; k++) { const y = 176 + o - k * ROW; if (y < -12 || y > 186) continue; if (((k % 4) + 4) % 4 === 2) flat(g, "orange", rrect(202, y - 5, 252, y + 4, 2)); } }),
    black: (g, f) => clipIn(g, move(STRIP, 0, -2), () => {
      const o = (f / LOOP) * ROWS * ROW;
      for (let k = -2; k < 12; k++) {
        const y = 176 + o - k * ROW, kind = ((k % 4) + 4) % 4; if (y < -12 || y > 186) continue;
        if (kind === 0) line(g, [202, y], [262, y], 3, 50 + kind, 0.9);
        if (kind === 1) { line(g, [202, y - 4], [278, y - 4], 1.1, 51); line(g, [202, y + 4], [246, y + 4], 1.1, 52); }
        if (kind === 2) line(g, [260, y], [278, y], 1.1, 53);
        if (kind === 3) for (let x = 204; x < 278; x += 7) flat(g, "black", ellipse(x, y, 1.3, 1.3, 8));
      }
    }),
  });
})();

// ================================================================ post · the drop box and its flag
const B = (() => {
  const LOOP = 168, FRONT = rect(176, 156, 304, 286), TOPF: P[] = [[176, 156], [304, 156], [290, 138], [190, 138]], SLOT = rrect(208, 143, 272, 150, 2), PIVOT: P = [304, 178];
  const ENV = rect(-34, -22, 34, 22), FLAP: P[] = [[-34, -22], [0, 3], [34, -22]];
  const env = (f: number) => {
    if (f < 52) { const u = easeInOut(f / 52); const p: P = [lerp(-60, 240, u), lerp(84, 70, u) - 36 * Math.sin(Math.PI * u)]; return { p, a: lerp(-0.25, Math.PI / 2, ease((f - 20) / 32)), on: true }; }
    if (f < 82) { const u = (f - 52) / 30; return { p: [240, 70 + 114 * u * u] as P, a: Math.PI / 2, on: true }; }
    return { p: [240, 200] as P, a: Math.PI / 2, on: false };
  };
  const flagA = (f: number) => { const up = -1.45, down = 1.3; if (f < 86) return down; if (f < 100) { const u = (f - 86) / 14; return lerp(down, up, 1 - Math.pow(1 - u, 3) + 0.12 * Math.sin(Math.PI * u)); } if (f < 148) return up; if (f < 162) return lerp(up, down, easeInOut((f - 148) / 14)); return down; };
  const flag = (f: number) => { const a = flagA(f); return { arm: xform([[0, -2], [46, -2], [46, 2], [0, 2]], PIVOT[0], PIVOT[1], 1, a), cloth: xform(rect(30, 2, 48, 20), PIVOT[0], PIVOT[1], 1, a) }; };
  const above = (fn: () => void, g: Gfx) => clipIn(g, rect(-60, -60, W + 60, 146), fn);
  return spot("flPost", "Post a job · the drop box", "Risograph of a post box; an orange envelope flies in and drops through the slot, then the box's flag goes up.", LOOP, {
    orange: () => {},
    black: (g) => {
      shadow(g, 240, 288, 92, 7, 0.45);
      tone(g, "black", FRONT, (x, y) => 0.36 + 0.4 * Math.pow(across(FRONT, "x")(x, y), 1.4) + (inside(rect(206, 192, 274, 222), x, y) ? -1 : 0));
      tone(g, "black", TOPF, () => 0.2); outline(g, FRONT, { w: 1.5, seed: 1 }); outline(g, TOPF, { w: 1.2, seed: 2 });
      flat(g, "black", SLOT);
      outline(g, rect(206, 192, 274, 222), { w: 1.1, seed: 3 }); line(g, [214, 202], [262, 202], 2.2, 4); line(g, [214, 212], [248, 212], 1, 5);
      flat(g, "black", ellipse(PIVOT[0], PIVOT[1], 5, 5, 14));
      line(g, [184, 286], [184, 300], 3, 6); line(g, [296, 286], [296, 300], 3, 7);
    },
  }, {
    orange: (g, f) => { const e = env(f); if (!e.on) return; above(() => flat(g, "orange", xform(ENV, e.p[0], e.p[1], 1, e.a)), g); },
    black: (g, f) => {
      const e = env(f); if (e.on) above(() => { key(g, edges(xform(FLAP, e.p[0], e.p[1], 1, e.a), false, 5), { w: 1.2, seed: 30, boil: 0.2 }); outline(g, xform(ENV, e.p[0], e.p[1], 1, e.a), { w: 1.1, seed: 31 }); }, g);
      const fl = flag(f); flat(g, "black", fl.arm); tone(g, "black", fl.cloth, () => 0.7, PITCH * 0.7); outline(g, fl.cloth, { w: 1.2, seed: 32 });
    },
  }, 72);
})();

// ================================================================ people · the card file
const C = (() => {
  const LOOP = 160, FLIP = 40, CARD = rrect(166, 74, 314, 244, 8), TRAY = rrect(148, 222, 332, 290, 10), BOTTOM = 244;
  const persp = (pts: P[], th: number): P[] => pts.map(([x, y]) => { const d = BOTTOM - y; return [240 + (x - 240) * (1 + 0.22 * Math.sin(th) * (d / 170)), BOTTOM - d * Math.cos(th)] as P; });
  const face = (g: Gfx, idx: number, map: (p: P[]) => P[], d: "orange" | "black") => {
    const hx = 240 + [0, -6, 4, -2][idx], lens = [[62, 44], [48, 70], [70, 38], [56, 60]][idx];
    if (d === "orange") { tone(g, "orange", map(ellipse(hx, 128, 30, 30, 36)), () => 0.42, PITCH * 0.85); return; }
    tone(g, "black", map(ellipse(hx, 120, 11, 13, 24)), () => 0.62, PITCH * 0.75);
    clipIn(g, map(ellipse(hx, 128, 30, 30, 36)), () => tone(g, "black", map([[hx - 24, 158], [hx - 20, 142], [hx - 8, 136], [hx + 8, 136], [hx + 20, 142], [hx + 24, 158]]), () => 0.6, PITCH * 0.75));
    key(g, edges(map([[190, 182], [190 + lens[0], 182]]), false, 6), { w: 2.6, seed: 60 + idx, op: 0.9 });
    key(g, edges(map([[190, 198], [190 + lens[1] + 30, 198]]), false, 6), { w: 1.1, seed: 64 + idx, op: 0.8 });
    key(g, edges(map([[190, 210], [190 + lens[0] + 10, 210]]), false, 6), { w: 1.1, seed: 68 + idx, op: 0.8 });
  };
  const state = (f: number) => { const k = Math.floor(f / FLIP), u = (f % FLIP) / FLIP; return { k, th: u < 0.45 ? (Math.PI / 2) * Math.pow(u / 0.45, 1.8) : Math.PI / 2 + 0.01, step: ease((u - 0.3) / 0.35) }; };
  const back = (slot: number, step: number) => { const dy = [0, -12, -22, -30], o = lerp(dy[slot + 1], dy[slot], step); return move(rrect(166 + (slot + 1) * 3, 74, 314 - (slot + 1) * 3, 244, 8), 0, o); };
  const aboveTray = (g: Gfx, fn: () => void) => clipIn(g, rect(-40, -40, W + 40, 224), fn);
  return spot("flPeople", "Find freelancers · the card file", "Risograph of a card file; cards of people flip forward one at a time, each with a portrait on an orange disc.", LOOP, {
    orange: () => {},
    black: (g) => {
      shadow(g, 240, 292, 104, 7, 0.45);
      tone(g, "black", TRAY, (x, y) => 0.34 + 0.38 * Math.pow(across(TRAY, "x")(x, y), 1.4)); outline(g, TRAY, { w: 1.5, seed: 1 });
      outline(g, rrect(214, 244, 266, 262, 4), { w: 1.1, seed: 2 }); tone(g, "black", rrect(214, 244, 266, 262, 4), () => 0.15, PITCH * 0.7);
    },
  }, {
    orange: (g, f) => { const s = state(f); aboveTray(g, () => { if (s.th < Math.PI / 2) face(g, s.k % 4, (p) => persp(p, s.th), "orange"); const nxt = move(CARD, 0, lerp(-12, 0, s.step)); clipOut(g, s.th < Math.PI / 2 ? persp(CARD, s.th) : [], () => face(g, (s.k + 1) % 4, (p) => move(p, 0, lerp(-12, 0, s.step)), "orange")); void nxt; }); },
    black: (g, f) => {
      const s = state(f), front = persp(CARD, s.th), next = move(CARD, 0, lerp(-12, 0, s.step));
      aboveTray(g, () => {
        const hide = s.th < Math.PI / 2 ? front : [];
        clipOut(g, hide, () => clipOut(g, next, () => { [1, 2].forEach((slot, i) => outline(g, back(slot, s.step), { w: 1.1, seed: 70 + ((s.k + i + 2) % 4) })); }));
        clipOut(g, hide, () => { outline(g, next, { w: 1.2, seed: 80 + ((s.k + 1) % 4) }); face(g, (s.k + 1) % 4, (p) => move(p, 0, lerp(-12, 0, s.step)), "black"); });
        if (s.th < Math.PI / 2) { outline(g, front, { w: 1.3, seed: 80 + (s.k % 4) }); face(g, s.k % 4, (p) => persp(p, s.th), "black"); }
      });
    },
  });
})();

// ================================================================ profile · the badge on its lanyard
const N = (() => {
  const LOOP = 144, PV: P = [240, -40];
  const ang = (f: number) => 0.05 * wave(f, LOOP, 1) + 0.012 * wave(f, LOOP, 2, 0.3);
  const R = (pts: P[], f: number) => { const a = ang(f), c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [PV[0] + (x - PV[0]) * c - (y - PV[1]) * s, PV[1] + (x - PV[0]) * s + (y - PV[1]) * c] as P); };
  const BADGE = rrect(176, 124, 304, 302, 12), PHOTO = ellipse(240, 190, 30, 30, 40);
  const strap = (x0: number, x1: number): P[] => [[x0 - 5, -12], [x0 + 5, -12], [x1 + 4, 116], [x1 - 4, 116]];
  return spot("flProfile", "Profile · the name badge", "Risograph of a name badge with a portrait and three stars, swinging gently on an orange lanyard.", LOOP, { orange: () => {}, black: () => {} }, {
    orange: (g, f) => { flat(g, "orange", R(strap(210, 232), f)); flat(g, "orange", R(strap(270, 248), f)); },
    black: (g, f) => {
      const r = (p: P[]) => R(p, f);
      tone(g, "black", r(move(BADGE, 6, 6)), (x, y) => inside(r(BADGE), x, y) ? 0 : 0.3, PITCH * 0.8);
      ring(g, "black", r(rrect(226, 104, 254, 130, 4)), r(rrect(232, 110, 248, 124, 2)));
      outline(g, r(BADGE), { w: 1.4, seed: 1 }); flat(g, "black", r(rrect(222, 136, 258, 142, 3)));
      tone(g, "black", r(PHOTO), () => 0.2, PITCH * 0.75); outline(g, r(PHOTO), { w: 1.1, seed: 2 });
      tone(g, "black", r(ellipse(240, 182, 12, 14, 24)), () => 0.64, PITCH * 0.75);
      clipIn(g, r(PHOTO), () => tone(g, "black", r([[212, 222], [216, 206], [228, 199], [252, 199], [264, 206], [268, 222]]), () => 0.62, PITCH * 0.75));
      key(g, edges(r([[202, 240], [278, 240]]), false, 6), { w: 3, seed: 3, op: 0.9 }); key(g, edges(r([[214, 254], [266, 254]]), false, 6), { w: 1.1, seed: 4, op: 0.8 });
      [222, 240, 258].forEach((x) => flat(g, "black", r(star(x, 278, 7))));
    },
  });
})();

// ================================================================ hired · the shop door and its sign
const D = (() => {
  const LOOP = 192, DOOR = rect(150, 22, 330, 296), GLASS = rrect(172, 44, 308, 178, 6), PANEL = rrect(172, 198, 308, 276, 4), HOOK: P = [240, 58];
  const ang = (f: number) => 0.06 * wave(f, LOOP, 2) * (0.7 + 0.3 * wave(f, LOOP, 1));
  const R = (pts: P[], f: number) => { const a = ang(f), c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [HOOK[0] + (x - HOOK[0]) * c - (y - HOOK[1]) * s, HOOK[1] + (x - HOOK[0]) * s + (y - HOOK[1]) * c] as P); };
  const SIGN = rrect(192, 98, 288, 158, 6), CC: P = [240, 128];
  const reflect = (x: number, y: number) => { const d = x + y * 0.8; return (d > 270 && d < 290) || (d > 300 && d < 308); };
  return spot("flHired", "Get hired · the shop door", "Risograph of a shop door with an orange sign hanging in its window; the clock on the sign is running, for coming soon.", LOOP, {
    orange: () => {},
    black: (g) => {
      tone(g, "black", DOOR, (x, y) => inside(GLASS, x, y) ? (reflect(x, y) ? 0 : 0.2) : inside(PANEL, x, y) ? 0.72 : 0.5 + 0.22 * across(DOOR, "x")(x, y));
      outline(g, DOOR, { w: 1.6, seed: 1 }); outline(g, GLASS, { w: 1.2, seed: 2 }); outline(g, PANEL, { w: 1.2, seed: 3 });
      flat(g, "black", rrect(300, 210, 316, 216, 2)); flat(g, "black", ellipse(318, 213, 6, 6, 14));
      tone(g, "black", rect(130, 296, 350, 306), () => 0.55, PITCH * 0.7); line(g, [124, 296], [356, 296], 1.8, 4, 0.9);
      flat(g, "black", ellipse(HOOK[0], HOOK[1], 3.5, 3.5, 12));
    },
  }, {
    orange: (g, f) => flat(g, "orange", R(SIGN, f)),
    black: (g, f) => {
      const r = (p: P[]) => R(p, f);
      key(g, edges([HOOK, r([[200, 100]])[0]], false, 5), { w: 1, seed: 10, op: 0.85 }); key(g, edges([HOOK, r([[280, 100]])[0]], false, 5), { w: 1, seed: 11, op: 0.85 });
      outline(g, r(SIGN), { w: 1.3, seed: 12 });
      ring(g, "black", r(ellipse(CC[0], CC[1], 22, 22, 40)), r(ellipse(CC[0], CC[1], 19, 19, 40)));
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; key(g, r([[CC[0] + Math.cos(a) * 14, CC[1] + Math.sin(a) * 14], [CC[0] + Math.cos(a) * 17, CC[1] + Math.sin(a) * 17]]), { w: 1, seed: 20 + i, op: 0.8 }); }
      const m = (f / LOOP) * TAU - Math.PI / 2, h = -Math.PI / 2 - 1.05;
      key(g, r([CC, [CC[0] + Math.cos(m) * 15, CC[1] + Math.sin(m) * 15]]), { w: 1.8, seed: 40, boil: 0.2 });
      key(g, r([CC, [CC[0] + Math.cos(h) * 10, CC[1] + Math.sin(h) * 10]]), { w: 2.4, seed: 41 });
      flat(g, "black", r(ellipse(CC[0], CC[1], 2.6, 2.6, 10)));
    },
  });
})();

// ================================================================ login · the padlock and the key
const L = (() => {
  const LOOP = 180, BODY = rrect(176, 124, 304, 236, 16);
  const lift = (f: number) => { if (f < 62) return 0; if (f < 74) { const u = (f - 62) / 12; return -24 * (1 - Math.pow(1 - u, 3) + 0.14 * Math.sin(Math.PI * u)); } if (f < 120) return -24; if (f < 130) return -24 * (1 - Math.pow((f - 120) / 10, 2)); return 0; };
  const keyY = (f: number) => { if (f < 8) return 380; if (f < 44) return lerp(380, 236, 1 - Math.pow(1 - (f - 8) / 36, 3)); if (f < 150) return 236; if (f < 176) return lerp(236, 380, Math.pow((f - 150) / 26, 2)); return 380; };
  const turn = (f: number) => { if (f < 48) return 0; if (f < 62) return easeInOut((f - 48) / 14); if (f < 132) return 1; if (f < 146) return 1 - easeInOut((f - 132) / 14); return 0; };
  const BOW = ellipse(0, 26, 21, 21, 36), HOLE = ellipse(0, 26, 7, 7, 20), BLADE: P[] = [[-5, 4], [-5, -70], [0, -78], [5, -70], [5, -56], [11, -52], [5, -46], [5, -36], [12, -30], [5, -24], [5, 4]];
  const K = (pts: P[], f: number) => { const sx = Math.max(0.12, Math.cos(turn(f) * 1.35)); return pts.map(([x, y]) => [240 + x * sx, keyY(f) + y] as P); };
  const below = (g: Gfx, fn: () => void) => clipIn(g, rect(-40, 234, W + 40, H + 40), fn);
  // the shackle's centreline: the long left leg never leaves the body, the short right one springs free
  const shackle = (dy: number): P[] => [[206, 170 + dy], [206, 84 + dy], ...Array.from({ length: 17 }, (_, i) => { const a = Math.PI + (i / 16) * Math.PI; return [240 + Math.cos(a) * 34, 84 + dy + Math.sin(a) * 34] as P; }), [274, 84 + dy], [274, 134 + dy]];
  // a bar of even width along a centreline, as a closed shape
  const band = (c: P[], w: number): P[] => { const l: P[] = [], r: P[] = []; c.forEach((p, i) => { const q = c[Math.min(c.length - 1, i + 1)], o = c[Math.max(0, i - 1)], a = Math.atan2(q[1] - o[1], q[0] - o[0]) + Math.PI / 2; l.push([p[0] + Math.cos(a) * w / 2, p[1] + Math.sin(a) * w / 2]); r.push([p[0] - Math.cos(a) * w / 2, p[1] - Math.sin(a) * w / 2]); }); return [...l, ...r.reverse()]; };
  return spot("flLogin", "Log in · the padlock", "Risograph of a padlock; an orange key rises into it from below, turns, and the shackle springs open.", LOOP, {
    orange: () => {},
    black: (g) => {
      shadow(g, 240, 300, 80, 6, 0.36);
      tone(g, "black", BODY, (x, y) => 0.32 + 0.44 * Math.pow(across(BODY, "x")(x, y), 1.3) + 0.08 * clamp((y - 180) / 56));
      tone(g, "black", rect(180, 126, 300, 138), () => 0.7, PITCH * 0.7);
      outline(g, BODY, { w: 1.6, seed: 1 }); ring(g, "black", ellipse(240, 184, 14, 14, 30), ellipse(240, 184, 10, 10, 30));
      flat(g, "black", rrect(232, 230, 248, 238, 3));
    },
  }, {
    orange: (g, f) => below(g, () => { const c = g.cur; flat(g, "orange", K(BLADE, f)); c.save(); ring(g, "orange", K(BOW, f), K(HOLE, f)); c.restore(); }),
    black: (g, f) => {
      const sh = band(shackle(lift(f)), 13);
      clipIn(g, rect(-40, -40, W + 40, 126), () => { tone(g, "black", sh, (x) => 0.42 + 0.4 * clamp((x - 196) / 90), PITCH * 0.75); outline(g, sh, { w: 1.3, seed: 30 }); });
      below(g, () => { outline(g, K(BLADE, f), { w: 1.1, seed: 32 }); key(g, edges(K(BOW, f), true, 4), { w: 1.2, seed: 33 }); });
    },
  }, 100);
})();

// ================================================================ logout · lights out, moon up
const O = (() => {
  const LOOP = 96, OUT = rrect(52, 34, 242, 236, 6), IN = rrect(64, 46, 230, 224, 3);
  const MOON = (x: number, y: number) => Math.hypot(x - 176, y - 96) < 26 && Math.hypot(x - 190, y - 88) > 22;
  const STARS: P[] = [[96, 80], [126, 150], [210, 168], [90, 196], [150, 70]];
  const SHADE: P[] = [[324, 172], [404, 172], [388, 124], [340, 124]];
  const lit = (f: number) => f < 12 || f >= 90;
  const pull = (f: number) => { const k = (a: number) => (f >= a && f < a + 12 ? 9 * Math.sin((Math.PI * (f - a)) / 12) : 0); return k(4) + k(82); };
  return spot("flLogout", "Log out · lights out", "Risograph of a desk lamp beside a night window with a crescent moon; the lamp's pull chain is tugged and its orange light goes out.", LOOP, {
    orange: () => {},
    black: (g) => {
      tone(g, "black", OUT, (x, y) => inside(IN, x, y) ? (MOON(x, y) || STARS.some(([sx, sy]) => Math.hypot(x - sx, y - sy) < 3.2) ? 0 : 0.66 - 0.18 * ((y - 46) / 178)) : 0.5 + 0.2 * across(OUT, "x")(x, y));
      outline(g, OUT, { w: 1.5, seed: 1 }); outline(g, IN, { w: 1.1, seed: 2 });
      flat(g, "black", rect(145, 46, 151, 224)); flat(g, "black", rect(64, 132, 230, 138));
      tone(g, "black", rect(44, 236, 250, 248), () => 0.45, PITCH * 0.75); outline(g, rect(44, 236, 250, 248), { w: 1.2, seed: 3 });
      line(g, [272, 262], [456, 262], 1.8, 4, 0.9); tone(g, "black", rect(278, 262, 450, 274), () => 0.5, PITCH * 0.75); line(g, [292, 274], [292, H + 4], 3.5, 5); line(g, [436, 274], [436, H + 4], 3.5, 6);
      tone(g, "black", ellipse(364, 256, 34, 7, 30), () => 0.62); outline(g, ellipse(364, 256, 34, 7, 30), { w: 1.1, seed: 7 });
      flat(g, "black", rect(361, 172, 367, 252));
    },
  }, {
    orange: (g, f) => { if (!lit(f)) return; tone(g, "orange", SHADE, () => 0.5, PITCH * 0.85); tone(g, "orange", [[328, 172], [400, 172], [446, 262], [282, 262]], (x, y) => 0.3 * Math.pow(clamp(1 - Math.hypot(x - 364, y - 172) / 120), 1.2), PITCH * 0.9); },
    black: (g, f) => {
      if (!lit(f)) tone(g, "black", SHADE, (x, y) => 0.4 + 0.4 * across(SHADE, "x")(x, y));
      outline(g, SHADE, { w: 1.4, seed: 10 });
      const by = 204 + pull(f); key(g, edges([[394, 172], [394, by]], false, 4), { w: 0.9, seed: 11, op: 0.85 }); flat(g, "black", ellipse(394, by + 3, 3.4, 3.4, 12));
    },
  }, 40);
})();

// ================================================================ 404 · the compass that cannot settle
const Q = (() => {
  const LOOP = 144, C0: P = [240, 164];
  const MAP = xform(rect(-196, -128, 196, 128), 240, 170, 1, -0.05);
  const inCase = (x: number, y: number) => Math.hypot(x - C0[0], y - C0[1]) < 92;
  const theta = (f: number) => TAU * (f / LOOP) + 0.9 * Math.sin(TAU * (3 * f) / LOOP) + 0.45 * Math.sin(TAU * (5 * f) / LOOP + 1.3);
  const N_TIP: P[] = [[0, -64], [9, 0], [-9, 0]], S_TIP: P[] = [[0, 64], [9, 0], [-9, 0]];
  return spot("flLost", "404 · the lost compass", "Risograph of a compass on a map; its orange needle swings round and round, unable to find north.", LOOP, {
    orange: () => {},
    black: (g) => {
      shadow(g, 240, 296, 190, 6, 0.3);
      outline(g, MAP, { w: 1.3, seed: 1 });
      clipIn(g, MAP, () => clipOut(g, ellipse(C0[0], C0[1], 94, 94, 48), () => {
        [[110, 86, 60, 30], [370, 230, 70, 44], [380, 90, 46, 26], [100, 236, 52, 30]].forEach(([cx, cy, rx, ry], i) => { for (let k = 0; k < 3; k++) key(g, edges(ellipse(cx, cy, rx - k * 14, ry - k * 9, 36, 0.3 * i), true, 6), { w: 0.9, seed: 10 + i * 3 + k, op: 0.55 }); });
        for (let i = 0; i < 26; i++) { const t = i / 25, x = 70 + t * 320, y = 270 - 60 * Math.sin(t * 5) - t * 40; flat(g, "black", ellipse(x, y, 1.6, 1.6, 8)); }
      }));
      tone(g, "black", ellipse(C0[0] + 7, C0[1] + 9, 92, 92, 48), (x, y) => inCase(x, y) ? 0 : 0.32, PITCH * 0.8);
      tone(g, "black", ellipse(C0[0], C0[1], 90, 90, 60), (x, y) => Math.hypot(x - C0[0], y - C0[1]) > 80 ? 0.45 + 0.4 * clamp((x - C0[0] + y - C0[1]) / 160 + 0.5) : 0);
      outline(g, ellipse(C0[0], C0[1], 90, 90, 60), { w: 1.5, seed: 2 }); outline(g, ellipse(C0[0], C0[1], 80, 80, 60), { w: 1.1, seed: 3 });
      ring(g, "black", ellipse(C0[0], 66, 10, 8, 24), ellipse(C0[0], 66, 5, 4, 16));
      for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU, l = i % 9 === 0 ? 10 : 4; key(g, [[C0[0] + Math.cos(a) * 76, C0[1] + Math.sin(a) * 76], [C0[0] + Math.cos(a) * (76 - l), C0[1] + Math.sin(a) * (76 - l)]], { w: i % 9 === 0 ? 1.5 : 0.8, seed: 100 + i, op: 0.8 }); }
      key(g, [[233, 112], [233, 98], [247, 112], [247, 98]], { w: 1.6, seed: 5 });
    },
  }, {
    orange: (g, f) => flat(g, "orange", xform(N_TIP, C0[0], C0[1], 1, theta(f))),
    black: (g, f) => {
      const a = theta(f), n = xform(N_TIP, C0[0], C0[1], 1, a), s = xform(S_TIP, C0[0], C0[1], 1, a);
      tone(g, "black", s, () => 0.62, PITCH * 0.7); outline(g, n, { w: 1.1, seed: 50 }); outline(g, s, { w: 1.1, seed: 51 });
      ring(g, "black", ellipse(C0[0], C0[1], 6, 6, 18), ellipse(C0[0], C0[1], 2.2, 2.2, 10));
    },
  });
})();

export const SPOTS = { jobs: J, job: T, post: B, people: C, profile: N, hired: D, login: L, logout: O, lost: Q };
export const flJobs = filmOf(J), flJob = filmOf(T), flPost = filmOf(B), flPeople = filmOf(C), flProfile = filmOf(N), flHired = filmOf(D), flLogin = filmOf(L), flLogout = filmOf(O), flLost = filmOf(Q);
