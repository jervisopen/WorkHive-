import React, { useEffect, useRef } from "react";
import styled from "styled-components";
import { SCENES, makePix, setPalette } from "../pixel/world";
import { getTheme } from "../theme";

// A pixel-art scene from the town (src/pixel/world.js), drawn in code, by night or by day
// following the site theme. The art is drawn
// small and scaled up by a whole number so every pixel stays square and crisp; whatever is left
// over is cropped around the middle. It animates at 8 frames a second like an old game, pauses
// when off screen or in a background tab, and holds still for people who ask for reduced motion.
//
// `fill` scenes (the Home landscape) are drawn at the size of their box instead of a fixed size.
// `lit` lights that many windows in the Home town (one per open job); `mood` tells the scene what
// the visitor is doing, so it can react.
const FPS = 8;

export default function PixelArt({ piece, className, label, lit, mood, fill = false, onInfo }) {
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const litRef = useRef(lit);
  const moodRef = useRef(mood);
  const redrawRef = useRef(null);
  const infoRef = useRef(onInfo);
  infoRef.current = onInfo;
  const scene = SCENES[piece];

  useEffect(() => {
    litRef.current = lit;
    if (redrawRef.current) redrawRef.current();
  }, [lit]);

  // what the visitor is doing right now (Home: focus, hover, typing); the scene reacts to it
  useEffect(() => {
    moodRef.current = mood;
    if (redrawRef.current) redrawRef.current();
  }, [mood]);

  useEffect(() => {
    const box = boxRef.current, canvas = canvasRef.current;
    if (!box || !canvas || !scene) return undefined;
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let base = null, px = null, o = {}, image = null;
    let frame = 0, raf = 0, last = 0, visible = false, alive = true;

    const build = () => {
      const cw = box.clientWidth, ch = box.clientHeight;
      if (!cw || !ch) return false;
      let W = scene.W, H = scene.H, scale;
      if (W == null) {
        scale = cw < 520 ? 3 : cw < 1600 ? 4 : 5;
        W = Math.ceil(cw / scale);
        H = Math.ceil(ch / scale);
      } else {
        scale = Math.max(1, Math.ceil(Math.max(cw / W, ch / H)));
      }
      canvas.width = W;
      canvas.height = H;
      canvas.style.width = `${W * scale}px`;
      canvas.style.height = `${H * scale}px`;
      o = {};
      base = makePix(W, H);
      setPalette(getTheme());
      scene.still(base, o);
      px = makePix(W, H);
      image = new ImageData(new Uint8ClampedArray(px.d.buffer), W, H);
      if (scene.windows && infoRef.current) infoRef.current({ windows: scene.windows(o) });
      return true;
    };

    const draw = () => {
      if (!px) return;
      o.lit = litRef.current;
      o.mood = moodRef.current;
      o.reduce = reduce.matches;
      setPalette(getTheme()); // scenes share one palette; each draw sets its own light
      px.copyFrom(base);
      scene.frame(px, reduce.matches ? 0 : frame, o);
      ctx.putImageData(image, 0, 0);
    };
    redrawRef.current = draw;

    const tick = (now) => {
      raf = 0;
      if (!alive) return;
      if (now - last >= 1000 / FPS) {
        last = now;
        frame++;
        draw();
      }
      schedule();
    };
    const schedule = () => {
      if (!raf && alive && visible && !document.hidden && !reduce.matches) raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    if (build()) draw();
    const io = new IntersectionObserver((es) => {
      visible = es.some((e) => e.isIntersecting);
      if (visible) schedule();
      else stop();
    });
    io.observe(box);
    let rw = box.clientWidth, rh = box.clientHeight, timer = 0;
    const ro = new ResizeObserver(() => {
      if (Math.abs(box.clientWidth - rw) < 2 && Math.abs(box.clientHeight - rh) < 2) return;
      rw = box.clientWidth;
      rh = box.clientHeight;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (build()) draw();
      }, 120);
    });
    ro.observe(box);
    const onVis = () => (document.hidden ? stop() : schedule());
    // a new theme repaints the still layer in the new light
    const onTheme = () => {
      if (build()) draw();
    };
    window.addEventListener("fl-theme", onTheme);
    document.addEventListener("visibilitychange", onVis);
    const onReduce = () => {
      stop();
      draw();
      schedule();
    };
    reduce.addEventListener?.("change", onReduce);

    return () => {
      alive = false;
      stop();
      io.disconnect();
      ro.disconnect();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("fl-theme", onTheme);
      reduce.removeEventListener?.("change", onReduce);
      redrawRef.current = null;
    };
  }, [scene]);

  if (!scene) return null;
  return (
    <Box ref={boxRef} className={className} data-fill={fill || scene.W == null ? "" : undefined} style={scene.W ? { "--ar": `${scene.W} / ${scene.H}` } : undefined}>
      <canvas ref={canvasRef} role="img" aria-label={label || scene.alt} />
    </Box>
  );
}

const Box = styled.figure`
  position: relative;
  margin: 0;
  width: 100%;
  aspect-ratio: var(--ar, auto);
  overflow: hidden;
  background: var(--fl-art-bg);
  border-radius: var(--fl-radius);

  &[data-fill] {
    aspect-ratio: auto;
    border-radius: 0;
  }

  canvas {
    position: absolute;
    left: 50%;
    top: 50%;
    display: block;
    transform: translate(-50%, -50%);
    image-rendering: pixelated;
    image-rendering: crisp-edges;
  }
  &[data-fill] canvas {
    top: auto;
    bottom: 0;
    transform: translateX(-50%);
  }
`;
