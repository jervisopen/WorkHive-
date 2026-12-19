// THE WEB HOST for the Freelansters riso pieces. The art stays a pure function of the frame; this
// file owns time, size and the DOM.
//
//  - Baking: the still plates are printed once per size, each drum on its own sheet, because a
//    halftone of tens of thousands of dots is far too slow to redraw every frame.
//  - The pull: the first time a piece scrolls into view it prints itself the way a riso does,
//    one drum at a time, the ink arriving behind a nip line that travels down the sheet at feed
//    speed (orange first, then black, the key plate). Never a fade.
//  - The loop: after the pull, only the live marks are printed over the baked sheet, 24 times a
//    second, and only while the piece is on screen and the tab is visible.
//  - Reduced motion: the finished print, frame 0, and nothing moves.
import { Gfx, type Env, type Layer } from "../canvas-core/core";
import { LITHO, drum } from "../canvas-core/riso";
import { DRUMS, PAPER, REG, type FlPiece } from "../canvas-core/flKit";

export const RISO = {
  fps: 24,
  feedMs: 820,       // one drum's pass down the sheet
  swapMs: 170,       // the breath while the next drum is loaded
  shadow: 14,        // logical px of drum shadow riding ahead of the nip
  maxDpr: 2,
};

type Sheet = { canvas: HTMLCanvasElement | OffscreenCanvas; ctx: CanvasRenderingContext2D };
const surface = (w: number, h: number): Layer => {
  const c: any = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
  return { canvas: c, ctx: c.getContext("2d") } as Layer;
};
const nextTick = () => new Promise<void>((r) => setTimeout(r, 0));
const clamp = (v: number) => Math.max(0, Math.min(1, v));
// constant feed speed, with a short grip at the top and release at the bottom
const feed = (u: number) => { const x = clamp(u), e = 0.12; if (x < e) return (x * x) / (2 * e * (1 - e)); if (x > 1 - e) return 1 - ((1 - x) * (1 - x)) / (2 * e * (1 - e)); return (x - e / 2) / (1 - e); };

export type Mounted = { destroy: () => void };

export function mountRiso(canvas: HTMLCanvasElement, piece: FlPiece, opts: { onPrinted?: () => void } = {}): Mounted {
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const reducedQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  let env: Env | null = null, scale = 0, sheets: Record<string, Sheet> | null = null, baking: Promise<void> | null = null;
  let passes: string[] = [...DRUMS];   // drums that actually have ink on frame 0
  let visible = false, printed = false, pullStart = -1, raf = 0, lastFrame = -1, loopStart = 0, alive = true;

  const size = () => {
    const cssW = canvas.clientWidth || canvas.parentElement?.clientWidth || piece.W;
    const dpr = Math.min(RISO.maxDpr, window.devicePixelRatio || 1);
    return (cssW / piece.W) * dpr;
  };
  const sheetOf = (fn: (g: Gfx) => void, paper = false): Sheet => {
    const L = surface(Math.round(piece.W * scale), Math.round(piece.H * scale)) as Sheet, e = env!;
    L.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (paper) { L.ctx.fillStyle = PAPER; L.ctx.fillRect(0, 0, piece.W, piece.H); }
    const g = new Gfx(L.ctx, e, 0, LITHO); fn(g);
    if (paper) g.paper("paper", 0.2);
    if (!paper) { // is there any ink on this sheet at all? look at a thumbnail of it
      const tw = 120, th = Math.max(1, Math.round((tw * piece.H) / piece.W)), T = surface(tw, th);
      T.ctx.drawImage(L.canvas as CanvasImageSource, 0, 0, tw, th); const d = T.ctx.getImageData(0, 0, tw, th).data;
      let ink = false; for (let i = 3; i < d.length; i += 4) if (d[i] > 6) { ink = true; break; }
      (L as any).empty = !ink;
    }
    return L;
  };
  const bake = async () => {
    scale = size();
    env = { W: piece.W, H: piece.H, scale, canvas: surface, cache: new Map() };
    canvas.width = Math.round(piece.W * scale); canvas.height = Math.round(piece.H * scale);
    const s: Record<string, Sheet> = {};
    s.paper = sheetOf(() => {}, true); await nextTick();
    const pf = reducedQ.matches ? piece.poster ?? 0 : 0;
    for (const d of DRUMS) {
      s["still-" + d] = sheetOf((g) => drum(g, REG[d], () => piece.still[d](g, 0))); await nextTick();
      s["first-" + d] = sheetOf((g) => drum(g, REG[d], () => { piece.still[d](g, pf); piece.live[d](g, pf); })); await nextTick();
    }
    passes = DRUMS.filter((d) => !(s["first-" + d] as any).empty);
    s.ground = surface(canvas.width, canvas.height) as Sheet;
    s.ground.ctx.drawImage(s.paper.canvas as CanvasImageSource, 0, 0);
    s.ground.ctx.globalCompositeOperation = "multiply";
    DRUMS.forEach((d) => s.ground.ctx.drawImage(s["still-" + d].canvas as CanvasImageSource, 0, 0));
    sheets = s;
  };
  const ensure = () => { if (!baking) baking = bake().then(() => { baking = baking; }); return baking; };

  const paintFinished = () => {
    const s = sheets!; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(s.paper.canvas as CanvasImageSource, 0, 0); ctx.globalCompositeOperation = "multiply";
    DRUMS.forEach((d) => ctx.drawImage(s["first-" + d].canvas as CanvasImageSource, 0, 0)); ctx.globalCompositeOperation = "source-over";
  };
  const paintPull = (ms: number) => {
    const s = sheets!, Hd = canvas.height, Wd = canvas.width; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(s.paper.canvas as CanvasImageSource, 0, 0);
    let nip = -1;
    passes.forEach((d, i) => {
      const t0 = i * (RISO.feedMs + RISO.swapMs), u = (ms - t0) / RISO.feedMs; if (u <= 0) return;
      const y = Math.round(feed(u) * Hd); if (u < 1) nip = y;
      if (y <= 0) return; ctx.globalCompositeOperation = "multiply";
      ctx.drawImage(s["first-" + d].canvas as CanvasImageSource, 0, 0, Wd, y, 0, 0, Wd, y);
    });
    ctx.globalCompositeOperation = "source-over";
    if (nip > 0 && nip < Hd) {   // the drum's shadow rides just ahead of the ink
      const sh = RISO.shadow * scale, gr = ctx.createLinearGradient(0, nip, 0, nip + sh);
      gr.addColorStop(0, "rgba(34,30,27,0.16)"); gr.addColorStop(1, "rgba(34,30,27,0)");
      ctx.fillStyle = gr; ctx.fillRect(0, nip, Wd, sh);
    }
  };
  const paintLoop = (f: number) => {
    const s = sheets!; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(s.ground.canvas as CanvasImageSource, 0, 0);
    const g = new Gfx(ctx, env!, f, LITHO);
    DRUMS.forEach((d) => drum(g, REG[d], () => piece.live[d](g, f)));
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = "source-over";
  };

  const tick = (now: number) => {
    raf = 0; if (!alive || !sheets) return;
    if (!printed) {
      if (pullStart < 0) pullStart = now;
      const ms = now - pullStart, end = passes.length * RISO.feedMs + Math.max(0, passes.length - 1) * RISO.swapMs;
      if (ms < end) { paintPull(ms); schedule(); return; }
      printed = true; opts.onPrinted?.(); loopStart = now; lastFrame = -1;
    }
    const f = Math.floor(((now - loopStart) / 1000) * RISO.fps) % piece.loop;
    if (f !== lastFrame) { paintLoop(f); lastFrame = f; }
    schedule();
  };
  const schedule = () => { if (!raf && alive && visible && !document.hidden && !reducedQ.matches) raf = requestAnimationFrame(tick); };
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };

  const start = () => {
    ensure().then(() => {
      if (!alive) return;
      if (reducedQ.matches) { printed = true; paintFinished(); return; }
      if (printed && lastFrame >= 0) { loopStart = performance.now() - (lastFrame / RISO.fps) * 1000; }
      schedule();
    });
  };
  const io = new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); if (visible) start(); else stop(); }, { threshold: 0.25 });
  io.observe(canvas);
  const onVis = () => { if (document.hidden) stop(); else if (visible) start(); };
  document.addEventListener("visibilitychange", onVis);
  const onReduce = () => { stop(); sheets = null; baking = null; lastFrame = -1; if (reducedQ.matches) printed = true; if (visible) start(); };
  reducedQ.addEventListener?.("change", onReduce);
  let rt = 0, lastW = canvas.clientWidth;
  const ro = new ResizeObserver(() => {
    const w = canvas.clientWidth; if (Math.abs(w - lastW) < 2) return; lastW = w;
    clearTimeout(rt); rt = window.setTimeout(() => { stop(); sheets = null; baking = null; lastFrame = -1; ensure().then(() => { if (!alive) return; if (printed || reducedQ.matches) { if (reducedQ.matches) paintFinished(); else { loopStart = performance.now(); schedule(); paintLoop(0); } } else if (visible) start(); }); }, 160);
  });
  ro.observe(canvas);

  return { destroy: () => { alive = false; stop(); io.disconnect(); ro.disconnect(); clearTimeout(rt); document.removeEventListener("visibilitychange", onVis); reducedQ.removeEventListener?.("change", onReduce); } };
}
