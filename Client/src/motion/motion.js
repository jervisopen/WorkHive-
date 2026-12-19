// A small motion engine for the web, after rossark-motion-skill (see MOTION.md).
// Everything that moves reads one clock; the helpers shape its time into calm,
// interpolated motion. Nothing snaps, nothing bounces, nothing runs unseen.
import { useEffect, useRef, useState } from "react";

// Curves (CSS strings for transitions, functions for clock-driven motion).
export const EASE_TRAVEL = "cubic-bezier(0.77, 0, 0.175, 1)"; // things that travel
export const EASE_ARRIVE = "cubic-bezier(0.23, 1, 0.32, 1)"; // things that open or arrive

// Ease-out used by clock-driven arrivals (a close match for EASE_ARRIVE).
export const easeOut = (p) => 1 - Math.pow(1 - clamp01(p), 4);

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// Smooth -1..1, for sway, bob and breathing.
export const wave = (t, period, phase = 0) => Math.sin(2 * Math.PI * (t / period + phase));

// 0..1 progress that wraps, for drift.
export const loop = (t, period, phase = 0) => {
  const v = (t / period + phase) % 1;
  return v < 0 ? v + 1 : v;
};

// One beat of a one-shot clock, as 0..1.
export const seg = (t, a, b) => clamp01((t - a) / (b - a));

// Stable per-item variety in 0..1 (never Math.random() per frame).
export const seeded = (i, salt = 0) => {
  const x = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

// Exponential approach toward a target: interruptible, never overshoots.
export const approach = (current, target, dt, halfLifeMs) =>
  target + (current - target) * Math.pow(0.5, dt / halfLifeMs);

const mq = (q) => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(q) : null);

const useMedia = (query) => {
  const [match, setMatch] = useState(() => !!mq(query)?.matches);
  useEffect(() => {
    const m = mq(query);
    if (!m) return undefined;
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener ? m.addEventListener("change", on) : m.addListener(on);
    return () => (m.removeEventListener ? m.removeEventListener("change", on) : m.removeListener(on));
  }, [query]);
  return match;
};

export const useReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)");
export const useCoarsePointer = () => useMedia("(hover: none), (pointer: coarse)");

// A loop clock bound to an element. `onFrame(t, dt)` runs every animation frame
// while the element is on screen, the tab is visible and `live` is true. `t` is
// running time in ms: it stops while paused and continues from where it was.
export const useLoopClock = (elementRef, onFrame, live = true) => {
  const frameRef = useRef(onFrame);
  frameRef.current = onFrame;

  useEffect(() => {
    const el = elementRef.current;
    if (!el || !live) return undefined;

    let onScreen = false;
    let raf = 0;
    let last = 0;
    let t = 0;

    const tick = (now) => {
      const dt = last ? Math.min(now - last, 64) : 16; // a long stall never becomes a jump
      last = now;
      t += dt;
      frameRef.current(t, dt);
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (raf || !onScreen || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        onScreen ? start() : stop();
      },
      { rootMargin: "80px" }
    );
    io.observe(el);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);

    return () => {
      stop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [elementRef, live]);
};
