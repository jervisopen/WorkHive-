// One content area with a two-option switch above it. Used on both sides of the dashboard:
// hiring = Contracts | Your jobs, working = Contracts | Proposals sent. Only one view is shown.
//
// - Click or tap an option to choose it. Arrow keys, Home and End move between options.
// - With a mouse, resting on the other option for a moment previews it; leaving the switch and its
//   content goes back to the chosen view, and using the previewed content keeps it.
// - The lantern indicator can be dragged between the two ends and snaps to the nearer one.
// - On touch screens, a horizontal swipe on the content switches views; vertical scrolling is untouched.
// - Content changes with a short fade and a slight sideways move toward where it came from.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, animate, m, useMotionValue } from "framer-motion";
import styled from "styled-components";
import { useReducedMotion } from "../motion/motion";

const PAD = 4; // the track's inner padding, px
const HOVER_INTENT = 140; // ms resting on an option before it previews
const LEAVE_GRACE = 220; // ms after leaving before a preview goes back
const DRAG_START = 6; // px before a press on the track becomes a drag
const SWIPE = 56; // px of horizontal travel that switches views

const enter = (dir) => ({ opacity: 0, x: dir * 18 });
const SLIDE = {
  initial: (dir) => enter(dir),
  animate: { opacity: 1, x: 0, transition: { duration: 0.26, ease: [0.23, 1, 0.32, 1] } },
  exit: (dir) => ({ opacity: 0, x: dir * -14, transition: { duration: 0.14, ease: [0.55, 0, 1, 0.45] } }),
};

export default function ViewSwitch({ id, label, views, value, onChange }) {
  const reduced = useReducedMotion();
  const [preview, setPreview] = useState(null);
  const shownKey = preview || value;
  const keys = views.map((v) => v.key);
  const idx = Math.max(0, keys.indexOf(shownKey));
  const shown = views[idx];

  // which way the content travels: toward the right when moving to the right-hand view
  const lastIdx = useRef(idx);
  const dirRef = useRef(1);
  if (idx !== lastIdx.current) {
    dirRef.current = idx > lastIdx.current ? 1 : -1;
    lastIdx.current = idx;
  }
  const dir = dirRef.current;

  const choose = (key) => {
    setPreview(null);
    if (key !== value) onChange(key);
  };

  // ---------------------------------------------------------------- the indicator
  const track = useRef(null);
  const x = useMotionValue(0);
  const [seg, setSeg] = useState(0);
  const drag = useRef(null);
  const suppressClick = useRef(false);

  useLayoutEffect(() => {
    const el = track.current;
    const measure = () => {
      const w = (el.clientWidth - PAD * 2) / 2;
      setSeg(w);
      if (!drag.current) x.set(lastIdx.current * w);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [x]);

  useEffect(() => {
    if (drag.current && drag.current.moving) return undefined;
    const c = animate(x, idx * seg, reduced ? { duration: 0.12 } : { type: "spring", stiffness: 520, damping: 44, mass: 0.9 });
    return () => c.stop();
  }, [idx, seg, x, reduced]);

  const onTrackDown = (e) => {
    if (e.button !== 0 || !seg) return;
    drag.current = { id: e.pointerId, startX: e.clientX, from: x.get(), moving: false };
  };
  const onTrackMove = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    if (!d.moving) {
      if (Math.abs(dx) < DRAG_START) return;
      d.moving = true;
      track.current.setPointerCapture(e.pointerId);
    }
    const nx = Math.min(seg, Math.max(0, d.from + dx));
    x.set(nx);
    const near = keys[nx > seg / 2 ? 1 : 0];
    setPreview(near === value ? null : near);
  };
  const onTrackUp = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moving) return;
    suppressClick.current = true;
    setTimeout(() => (suppressClick.current = false), 0);
    const near = keys[x.get() > seg / 2 ? 1 : 0];
    choose(near);
    animate(x, keys.indexOf(near) * seg, { type: "spring", stiffness: 520, damping: 44 });
  };

  // ---------------------------------------------------------------- hover previews (mouse only)
  const hoverTimer = useRef(null);
  const leaveTimer = useRef(null);
  useEffect(() => () => [hoverTimer, leaveTimer].forEach((t) => clearTimeout(t.current)), []);
  const optionEnter = (key) => (e) => {
    if (e.pointerType !== "mouse" || drag.current) return;
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setPreview(key === value ? null : key), HOVER_INTENT);
  };
  const optionLeave = () => clearTimeout(hoverTimer.current);
  const areaEnter = () => clearTimeout(leaveTimer.current);
  const areaLeave = (e) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(hoverTimer.current);
    clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => setPreview(null), LEAVE_GRACE);
  };
  // pressing anything inside a previewed view keeps it
  const contentDown = (e) => {
    if (preview && e.pointerType === "mouse") choose(preview);
  };

  // ---------------------------------------------------------------- keyboard
  const tabs = useRef([]);
  const onKey = (e) => {
    const i = keys.indexOf(value);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: keys.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const n = Math.min(keys.length - 1, Math.max(0, next));
    choose(keys[n]);
    tabs.current[n] && tabs.current[n].focus();
  };

  // ---------------------------------------------------------------- swipe (touch and pen)
  const sx = useMotionValue(0);
  const swipe = useRef(null);
  const head = useRef(null);
  const onSwipeDown = (e) => {
    if (e.pointerType === "mouse") return;
    if (e.target.closest("input, textarea, select, [contenteditable='true'], [data-noswipe]")) return;
    swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false };
  };
  const onSwipeMove = (e) => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.on) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      s.on = true;
    }
    // the content leans a little with the finger; it can't be pulled past an end
    const i = keys.indexOf(value);
    const room = (dx < 0 && i < keys.length - 1) || (dx > 0 && i > 0);
    sx.set(reduced ? 0 : dx * (room ? 0.28 : 0.08));
  };
  const endSwipe = (e) => {
    const s = swipe.current;
    swipe.current = null;
    animate(sx, 0, { type: "spring", stiffness: 420, damping: 40 });
    if (!s || !s.on || e.type === "pointercancel") return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) < SWIPE) return;
    const n = keys.indexOf(value) + (dx < 0 ? 1 : -1);
    if (n < 0 || n >= keys.length) return;
    choose(keys[n]);
    // after a swipe far down a long list, bring the switch back into view
    const top = head.current.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight) head.current.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
  };

  const previewing = preview && preview !== value;

  return (
    <Area onPointerEnter={areaEnter} onPointerLeave={areaLeave}>
      <div className="vs-head" ref={head}>
        <div
          className="vs-track"
          ref={track}
          role="tablist"
          aria-label={label}
          onPointerDown={onTrackDown}
          onPointerMove={onTrackMove}
          onPointerUp={onTrackUp}
          onPointerCancel={onTrackUp}
          onKeyDown={onKey}
        >
          <m.span className={previewing ? "vs-pill previewing" : "vs-pill"} style={{ x }} aria-hidden="true" />
          {views.map((v, i) => {
            const on = v.key === value;
            const lit = v.key === shownKey;
            return (
              <button
                key={v.key}
                ref={(el) => (tabs.current[i] = el)}
                type="button"
                role="tab"
                id={`${id}-tab-${v.key}`}
                aria-selected={on}
                aria-controls={`${id}-panel`}
                tabIndex={on ? 0 : -1}
                className={`vs-opt${lit ? " lit" : ""}${on ? " on" : ""}`}
                onPointerEnter={optionEnter(v.key)}
                onPointerLeave={optionLeave}
                onClick={() => {
                  if (suppressClick.current) return;
                  choose(v.key);
                }}
              >
                <span className="vs-label">{v.label}</span>
                {typeof v.count === "number" && <span className="vs-count">{v.count}</span>}
              </button>
            );
          })}
        </div>
        <p className={previewing ? "vs-hint show" : "vs-hint"} aria-hidden="true">
          Previewing {shown.label.toLowerCase()}. Click to keep it.
        </p>
      </div>

      <m.div
        className="vs-stage"
        style={{ x: sx }}
        onPointerDown={(e) => {
          contentDown(e);
          onSwipeDown(e);
        }}
        onPointerMove={onSwipeMove}
        onPointerUp={endSwipe}
        onPointerCancel={endSwipe}
      >
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <m.div
            key={shown.key}
            id={`${id}-panel`}
            role="tabpanel"
            aria-labelledby={`${id}-tab-${shown.key}`}
            tabIndex={0}
            className="vs-panel"
            custom={dir}
            variants={SLIDE}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <h2 className="vs-sr">{shown.label}</h2>
            {shown.content}
          </m.div>
        </AnimatePresence>
      </m.div>
    </Area>
  );
}

const Area = styled.div`
  .vs-head {
    position: sticky;
    top: 76px;
    z-index: 5;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 16px;
    margin: 0 -8px 18px;
    padding: 10px 8px;
    background: var(--fl-ground);
    scroll-margin-top: 76px;
  }
  .vs-track {
    position: relative;
    display: inline-grid;
    grid-template-columns: 1fr 1fr;
    min-width: 360px;
    padding: ${PAD}px;
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-radius);
    background: var(--fl-sand);
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  .vs-pill {
    position: absolute;
    top: ${PAD}px;
    bottom: ${PAD}px;
    left: ${PAD}px;
    width: calc(50% - ${PAD}px);
    border-radius: var(--fl-radius-sm);
    background: var(--fl-clay);
    box-shadow: 0 2px 0 var(--fl-clay-edge);
    transition: background-color 180ms var(--fl-ease), box-shadow 180ms var(--fl-ease);
  }
  /* a preview is lit but not chosen: an outlined lantern instead of a filled one */
  .vs-pill.previewing {
    background: var(--fl-clay-tint);
    box-shadow: inset 0 0 0 2px var(--fl-clay);
  }
  /* the chosen option is the handle you drag */
  @media (hover: hover) and (pointer: fine) {
    .vs-opt.on {
      cursor: grab;
    }
    .vs-track:active .vs-opt.on {
      cursor: grabbing;
    }
  }
  .vs-opt {
    position: relative;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 18px;
    border: 0;
    border-radius: var(--fl-radius-sm);
    background: transparent;
    color: var(--fl-ink-2);
    font: 600 1rem/1 var(--fl-font);
    white-space: nowrap;
    transition: color 180ms var(--fl-ease), background-color 180ms var(--fl-ease);
  }
  .vs-opt:not(.lit):hover {
    color: var(--fl-ink);
    background: var(--fl-hover);
  }
  .vs-opt.lit {
    color: var(--fl-ink);
  }
  /* chosen: dark text on the lantern, and heavier, so it doesn't rest on colour alone */
  .vs-opt.on.lit {
    color: var(--fl-on-lantern);
    font-weight: 800;
  }
  .vs-opt:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: 2px;
  }
  .vs-count {
    min-width: 24px;
    padding: 3px 7px;
    border-radius: 999px;
    background: var(--fl-press);
    color: var(--fl-ink);
    font: 700 0.8rem/1 var(--fl-font);
    font-variant-numeric: tabular-nums;
    transition: background-color 180ms var(--fl-ease), color 180ms var(--fl-ease);
  }
  .vs-opt.on.lit .vs-count {
    background: rgba(21, 18, 46, 0.16);
    color: var(--fl-on-lantern);
  }
  .vs-hint {
    margin: 0;
    color: var(--fl-ink-3);
    font-size: 0.88rem;
    opacity: 0;
    transition: opacity 160ms var(--fl-ease);
  }
  .vs-hint.show {
    opacity: 1;
  }
  .vs-stage {
    position: relative;
    touch-action: pan-y pinch-zoom;
  }
  .vs-panel:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: 6px;
    border-radius: var(--fl-radius-sm);
  }
  .vs-sr {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  @media (max-width: 1100px) {
    .vs-head {
      top: 64px;
      scroll-margin-top: 64px;
    }
  }
  @media (max-width: 560px) {
    .vs-track {
      display: grid;
      width: 100%;
      min-width: 0;
    }
    .vs-opt {
      padding: 0 10px;
    }
  }
  /* no hover previews on touch screens, so no hint */
  @media (hover: none) {
    .vs-hint {
      display: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .vs-pill,
    .vs-opt,
    .vs-count {
      transition: none;
    }
  }
`;
