import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import styled from "styled-components";
import { FiArrowRight } from "react-icons/fi";
import { formatPrice, jobTime } from "../Helpers/categories";
import { useReducedMotion } from "../motion/motion";

// THE ARRIVALS BOARD: the newest real jobs on an airport departure board.
//
// Signature moment, once, the first time the board comes into view: a plane glides in over the
// approach lights, flares, touches down with a small hop and a puff of tyre smoke, slows and
// rolls off to the right. The runway scene is a curtain laid over the real board; as the plane
// rolls, the curtain is cut away just behind its tail, and each panel of the board flips down
// into place as the cut passes it. The rows are real links to real jobs the whole time (only
// folded), so nothing shifts, and a click, tap or Tab during the landing finishes it at once.
// Afterwards the board is completely still apart from the New lamps' slow glow.
// Reduced motion: no landing, the finished board.
//
// Readability: each value is whole text in its own panel (no per-letter tiles), numbers in
// tabular figures, dates as "14 DEC", budgets right-aligned in rupees, long titles cut with an
// ellipsis (the full title is in the link's label and tooltip).
const ARRIVAL = {
  rows: 6,
  approachMs: 1300, // glide path to touchdown
  taxiShare: 0.6, // rollout speed settles to this share of the approach speed
  brakeMs: 380, // how quickly it slows after touchdown
  hopMs: 260, // the small hop at touchdown
  derotateMs: 600, // nose wheel comes down
  flipMs: 480, // one panel flipping down
  rowLag: 45, // each row a little after the one above
  rabbitMs: 85, // approach lights chase towards the runway
};

const DAY = 24 * 60 * 60 * 1000;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (u) => {
  const x = clamp01(u);
  return x * x * (3 - 2 * x);
};

const SHORT_CAT = {
  "writing & translation": "Writing",
  "programming & development": "Programming",
  "administrative & secretarial": "Admin",
  "design & art": "Design",
  "business & finance": "Business",
  "sales & marketing": "Marketing",
  others: "Other",
};
const SHORT_DUR = {
  "less than a week": "Under 1 week",
  "1 to 4 weeks": "1–4 weeks",
  "1 to 3 months": "1–3 months",
  "3 to 6 months": "3–6 months",
  "over 6 months": "6+ months",
  hourly: "Hourly",
};
const dateCode = (job) => {
  const t = jobTime(job);
  if (!t) return "—";
  const d = new Date(t);
  return `${String(d.getDate()).padStart(2, "0")} ${d.toLocaleString("en", { month: "short" }).toUpperCase()}`;
};
const refCode = (job) => `#${String(job._id || "").slice(-4).toUpperCase()}`;
const catOf = (job) => SHORT_CAT[String(job.category || "").trim().toLowerCase()] || String(job.category || "").trim() || "—";
const durOf = (job) => SHORT_DUR[String(job.duration || "").trim().toLowerCase()] || job.duration || "—";
// The details line under a title: only what the job actually has.
const detailsOf = (job) => [job.category && catOf(job), job.duration && durOf(job)].filter(Boolean).join(" · ") || "No details yet";
const isNew = (job) => Date.now() - jobTime(job) < 3 * DAY;

// ------------------------------------------------------------------ the plane's path
// A pure function of time for a scene W x H: where the main wheels are, the pitch, the hop.
const flightPlan = (W, H) => {
  const narrow = W < 600;
  const pw = Math.max(104, Math.min(210, W * 0.15));
  const ground = Math.round(H * (narrow ? 0.66 : 0.72));
  const xTd = W * (narrow ? 0.3 : 0.34);
  const x0 = -0.45 * W - pw;
  const alt0 = Math.min(H * 0.5, ground - pw * 0.2);
  const v0 = (xTd - x0) / ARRIVAL.approachMs;
  const k = pw / 180; // hop and squash scale with the plane
  const at = (t) => {
    if (t <= ARRIVAL.approachMs) {
      const u = t / ARRIVAL.approachMs;
      const alt = alt0 * Math.pow(1 - u, 1.5); // the descent rate falls away: the flare
      return { x: x0 + v0 * t, y: ground - alt, pitch: 2 + 5 * smooth((u - 0.68) / 0.32), alt: alt / alt0, air: true };
    }
    const r = t - ARRIVAL.approachMs;
    const { taxiShare: s, brakeMs: b, hopMs } = ARRIVAL;
    const x = xTd + v0 * (s * r + (1 - s) * b * (1 - Math.exp(-r / b)));
    const hop = r < hopMs ? -3 * k * Math.sin((Math.PI * r) / hopMs) : r < hopMs + 140 ? 1.4 * k * Math.sin((Math.PI * (r - hopMs)) / 140) : 0;
    const pitch = 7 * (1 - smooth((r - 140) / ARRIVAL.derotateMs));
    return { x, y: ground + hop, pitch, alt: 0, air: false };
  };
  // the board shows from just behind the tail, from 200 ms after touchdown
  const cutAt = (t) => (t < ARRIVAL.approachMs + 200 ? 0 : Math.max(0, at(t).x - pw * 0.62));
  const timeline = [];
  for (let t = 0; t < 9000; t += 16) {
    const c = cutAt(t);
    timeline.push([t, c]);
    if (c > W + 4) break;
  }
  // when the cut first passes x
  const whenCut = (x) => {
    for (const [t, c] of timeline) if (c >= x) return t;
    return timeline[timeline.length - 1][0];
  };
  return { pw, ground, xTd, at, cutAt, whenCut };
};

// A narrow-body jet in profile, facing right. The main wheels touch the ground at (100, 62).
const Plane = () => (
  <svg viewBox="0 0 200 64" className="plane-svg" aria-hidden="true">
    <defs>
      <linearGradient id="fb-beam" x1="0" x2="1">
        <stop offset="0" stopColor="#fff3d1" stopOpacity="0.5" />
        <stop offset="1" stopColor="#fff3d1" stopOpacity="0" />
      </linearGradient>
    </defs>
    <path className="beam" d="M192 35 L268 22 L268 52 Z" fill="url(#fb-beam)" />
    <path d="M10 30 L32 30 L28 35 L6 35 Z" fill="#c9c2dc" />
    <path d="M14 30 L4 5 L17 5 L42 24 Z" fill="#ffc247" />
    <path d="M12 30 C12 24 20 22 34 22 L160 22 C177 22 190 27 196 33 C190 38 178 40 162 40 L34 40 C20 40 12 37 12 30 Z" fill="#f6f0e4" />
    <rect x="30" y="33.2" width="140" height="2.2" rx="1.1" fill="#ffc247" />
    <path d="M170 26.5 L181 27.2 L186 31 L172 31 Z" fill="#0e0c22" />
    {Array.from({ length: 13 }, (_, i) => (
      <circle key={i} cx={52 + i * 8.4} cy={28.6} r={1.55} fill="#0e0c22" opacity="0.8" />
    ))}
    <line x1="100" y1="39" x2="100" y2="55" stroke="#8b84b8" strokeWidth="2.4" />
    <circle cx="100" cy="58" r="4" fill="#1d1a40" stroke="#8b84b8" strokeWidth="1.2" />
    <line x1="172" y1="39" x2="172" y2="55.6" stroke="#8b84b8" strokeWidth="2" />
    <circle cx="172" cy="58.8" r="3.2" fill="#1d1a40" stroke="#8b84b8" strokeWidth="1.1" />
    <path d="M76 34 L120 34 L104 46 L86 46 Z" fill="#d6d0e6" />
    <rect x="90" y="40" width="28" height="9" rx="4.5" fill="#bfb8d6" />
    <rect x="113" y="40.6" width="4" height="7.8" rx="2" fill="#524b80" />
    <circle cx="191" cy="35" r="2.2" fill="#fff6dc" />
  </svg>
);

// The terminal and its control tower on the horizon.
const Skyline = () => (
  <svg viewBox="0 0 400 70" preserveAspectRatio="xMaxYMax meet" className="skyline-svg" aria-hidden="true">
    <rect x="300" y="6" width="14" height="64" fill="#19163a" />
    <path d="M290 6 L324 6 L320 0 L294 0 Z" fill="#1e1b42" />
    <rect x="294" y="8" width="26" height="6" fill="#f6d9a8" opacity="0.5" />
    <path d="M120 40 L380 40 L390 70 L110 70 Z" fill="#161334" />
    <path d="M150 34 L350 34 L358 40 L142 40 Z" fill="#1c1940" />
    {Array.from({ length: 18 }, (_, i) => (
      <rect key={i} x={140 + i * 13} y={48} width="6" height="3" fill="#f6d9a8" opacity={i % 3 === 0 ? 0.55 : 0.28} />
    ))}
  </svg>
);

const Cell = ({ k, children, title }) => (
  <span className={`cell c-${k}`} title={title}>
    <span className="v">{children}</span>
  </span>
);

const FlapBoard = ({ jobs, isLoading, isError, onRetry }) => {
  const reduced = useReducedMotion();
  const boardRef = useRef(null);
  const sceneRef = useRef(null);
  const list = useMemo(
    () => (Array.isArray(jobs) ? [...jobs].sort((a, b) => jobTime(b) - jobTime(a)).slice(0, ARRIVAL.rows) : []),
    [jobs]
  );
  const total = Array.isArray(jobs) ? jobs.length : 0;
  const ready = !isLoading && !isError && list.length > 0;
  // idle: waiting to be seen (scene at its first frame, panels folded) / play / done: still board
  const [phase, setPhase] = useState(() => (typeof IntersectionObserver === "undefined" ? "done" : "idle"));
  const [sceneOn, setSceneOn] = useState(true);
  const [narrow, setNarrow] = useState(false);
  const started = useRef(false);
  const finishRef = useRef(() => {});

  useEffect(() => {
    if (reduced) {
      finishRef.current();
      setPhase("done");
      setSceneOn(false);
    }
  }, [reduced]);

  // Narrow boards fold whole rows rather than separate panels.
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < 600));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const board = boardRef.current;
    if (!board || !ready || reduced || started.current || typeof IntersectionObserver === "undefined") return undefined;
    let raf = 0;
    let timer = 0;
    let alive = true;

    const io = new IntersectionObserver(
      ([entry]) => {
        const scene = sceneRef.current;
        if (!entry.isIntersecting || !scene || started.current) return;
        started.current = true;
        io.disconnect();
        const W = scene.clientWidth;
        const H = scene.clientHeight;
        const plan = flightPlan(W, H);
        const box = scene.getBoundingClientRect();
        scene.style.setProperty("--g", `${plan.ground}px`);

        // each panel flips down when the cut passes its left edge
        let last = 0;
        const folding = board.dataset.narrow === "true" ? ".fb-row, .fb-cols" : ".cell, .fb-cols";
        board.querySelectorAll(folding).forEach((el) => {
          const row = Number(el.closest("[data-r]")?.dataset.r ?? 0);
          const left = el.getBoundingClientRect().left - box.left;
          const d = Math.round(plan.whenCut(left + 8) + (row + 1) * ARRIVAL.rowLag);
          el.style.animationDelay = `${d}ms`;
          last = Math.max(last, d);
        });

        const plane = scene.querySelector(".plane");
        const shadow = scene.querySelector(".shadow");
        const edge = scene.querySelector(".edge");
        const smoke = scene.querySelector(".smoke");
        const sky = scene.querySelector(".skyline");
        const lights = [...scene.querySelectorAll(".approach i")];
        const ph = (plan.pw * 64) / 200;
        plane.style.width = `${plan.pw}px`;
        shadow.style.width = `${plan.pw * 0.8}px`;
        smoke.style.transform = `translate3d(${plan.xTd}px, ${plan.ground}px, 0)`;
        let t = 0;
        let prev = 0;
        let lit = -1;
        let touched = false;

        const finish = () => {
          if (!alive) return;
          alive = false;
          cancelAnimationFrame(raf);
          clearTimeout(timer);
          board.querySelectorAll(".cell, .fb-row, .fb-cols").forEach((el) => {
            el.style.animationDelay = "";
          });
          setSceneOn(false);
          setPhase("done");
        };
        finishRef.current = finish;

        const frame = (now) => {
          if (!alive) return;
          t += prev ? Math.min(50, now - prev) : 0; // a hidden tab pauses the landing; it never jumps
          prev = now;
          const p = plan.at(t);
          plane.style.transform = `translate3d(${p.x - plan.pw / 2}px, ${p.y - ph * 0.969}px, 0) rotate(${-p.pitch}deg)`;
          shadow.style.transform = `translate3d(${p.x - plan.pw * 0.4}px, ${plan.ground - 3}px, 0) scaleX(${1 - p.alt * 0.5})`;
          shadow.style.opacity = String(0.9 * (1 - p.alt) * (1 - p.alt));
          if (p.air) {
            const n = Math.floor(t / ARRIVAL.rabbitMs) % (lights.length + 2);
            if (n !== lit) {
              lights.forEach((l, i) => l.classList.toggle("on", i === n));
              lit = n;
            }
          } else if (!touched) {
            touched = true;
            lights.forEach((l) => l.classList.remove("on"));
            scene.classList.add("touched");
          }
          sky.style.transform = `translate3d(${-(p.x / W) * 28}px, 0, 0)`;
          const cut = plan.cutAt(t);
          if (cut > 0) scene.style.clipPath = `inset(0 0 0 ${cut}px)`;
          edge.style.transform = `translate3d(${cut}px, 0, 0)`;
          edge.style.opacity = cut > 0 && cut < W ? "1" : "0";
          if (cut >= W) {
            setSceneOn(false);
            return;
          }
          raf = requestAnimationFrame(frame);
        };
        setPhase("play");
        raf = requestAnimationFrame(frame);
        timer = window.setTimeout(finish, last + ARRIVAL.flipMs + 80);
      },
      { threshold: 0.35 }
    );
    io.observe(board);
    return () => {
      io.disconnect();
      if (alive && started.current) {
        alive = false;
        cancelAnimationFrame(raf);
        clearTimeout(timer);
      }
    };
  }, [ready, reduced]);

  const skip = () => {
    if (phase === "play") finishRef.current();
  };
  const message = isLoading ? "Loading the board…" : isError ? "The board has lost its signal." : "The board is empty tonight.";

  return (
    <Board ref={boardRef} data-phase={ready ? phase : "done"} data-narrow={narrow} onPointerDownCapture={skip} onFocusCapture={skip}>
      <div className="fb-top">
        <span className="fb-name">Arrivals</span>
        <span className="fb-sub">Newest jobs</span>
        {ready && (
          <span className="fb-count">
            <b>{list.length}</b> of <b>{total}</b> open {total === 1 ? "job" : "jobs"}
          </span>
        )}
      </div>

      {ready ? (
        <>
          <div className="fb-cols" data-r="-1" aria-hidden="true">
            <span className="c-date">Posted</span>
            <span className="c-ref">Ref</span>
            <span className="c-job">Job</span>
            <span className="c-cat">Category</span>
            <span className="c-dur">Duration</span>
            <span className="c-budget">Budget</span>
            <span className="c-status">Status</span>
          </div>
          <ol className="rows">
            {list.map((job, r) => {
              const budget = formatPrice(job.price);
              const label = [job.title, catOf(job), durOf(job), budget || "budget to be discussed", `posted ${dateCode(job)}`, isNew(job) ? "new" : "open"].join(", ");
              return (
                <li key={job._id} data-r={r}>
                  <Link to={`/FindJobs/${job._id}`} className="fb-row" aria-label={label}>
                    <Cell k="date">{dateCode(job)}</Cell>
                    <Cell k="ref">{refCode(job)}</Cell>
                    <Cell k="job" title={job.title}>
                      <span className="title">{job.title}</span>
                      <span className="sub">
                        <span className="sub-date">{dateCode(job)} · </span>
                        {detailsOf(job)}
                      </span>
                    </Cell>
                    <Cell k="cat">{catOf(job)}</Cell>
                    <Cell k="dur">{durOf(job)}</Cell>
                    <Cell k="budget">{budget || "—"}</Cell>
                    <Cell k="status">
                      <span className={isNew(job) ? "lamp new" : "lamp"}>
                        <i />
                        {isNew(job) ? "New" : "Open"}
                      </span>
                    </Cell>
                  </Link>
                </li>
              );
            })}
          </ol>
        </>
      ) : (
        <div className="message" role={isError ? "alert" : "status"}>
          <p>{message}</p>
          {isError && (
            <button type="button" className="board-btn" onClick={onRetry}>
              Try again
            </button>
          )}
          {!isLoading && !isError && (
            <Link to="/FindJobs/PostJobs" className="board-btn">
              Post the first job
            </Link>
          )}
        </div>
      )}

      {ready && sceneOn && !reduced && phase !== "done" && (
        <div className="scene" ref={sceneRef} aria-hidden="true">
          <span className="stars" />
          <span className="skyline">
            <Skyline />
          </span>
          <span className="ground" />
          <span className="runway" />
          <span className="approach">
            {Array.from({ length: 6 }, (_, i) => (
              <i key={i} />
            ))}
          </span>
          <span className="smoke">
            <i />
            <i />
          </span>
          <span className="shadow" />
          <span className="plane">
            <Plane />
          </span>
          <span className="scene-label">
            <b>Arrivals</b> Now landing: the {list.length} newest {list.length === 1 ? "job" : "jobs"}
          </span>
          <span className="edge" />
        </div>
      )}
    </Board>
  );
};

const Board = styled.div`
  --board: #101216;
  --panel-a: #22262d;
  --panel-b: #1b1e24;
  --paint: #f4f0e8;
  --paint-2: #c7cad1;
  --label: #ffd370;
  position: relative;
  isolation: isolate;
  container-type: inline-size;
  min-height: 360px;
  padding: 22px 20px 20px;
  border-radius: 24px;
  background: var(--board);
  color: var(--paint);
  box-shadow: 0 30px 60px -36px rgba(10, 9, 25, 0.6);
  overflow: hidden;
  font-family: var(--fl-font);
  font-variant-numeric: tabular-nums;

  /* ---- the board's own title strip */
  .fb-top {
    display: flex;
    align-items: baseline;
    gap: 14px;
    padding: 0 4px 16px;
  }
  .fb-name {
    font: 800 1.35rem/1 "Big Shoulders Text", var(--fl-font);
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--label);
  }
  .fb-sub {
    font-weight: 600;
    color: var(--paint-2);
  }
  .fb-count {
    margin-left: auto;
    font-size: 0.92rem;
    color: var(--paint-2);
  }
  .fb-count b {
    color: var(--paint);
    font-weight: 700;
  }

  /* ---- columns: a wide board shows everything */
  .fb-cols,
  .fb-row {
    display: grid;
    grid-template-columns: 5.6rem 5.4rem minmax(0, 2.6fr) minmax(0, 1.15fr) minmax(0, 1fr) 7.6rem 6.2rem;
    column-gap: 6px;
  }
  .fb-cols {
    padding: 0 10px 8px;
    font: 800 0.8rem/1 "Big Shoulders Text", var(--fl-font);
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--label);
    transform-origin: 50% 0;
  }
  .fb-cols > span {
    padding: 0 12px;
  }
  .fb-cols .c-budget {
    text-align: right;
  }
  .rows {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 6px;
  }
  .fb-row {
    padding: 4px 10px;
    border-radius: 12px;
    color: var(--paint);
    text-decoration: none;
    transition: background-color 180ms var(--fl-ease);
  }
  .fb-row:hover,
  .fb-row:focus-visible {
    color: var(--paint);
    text-decoration: none;
    background: rgba(255, 255, 255, 0.06);
  }
  .fb-row:focus-visible {
    outline: 2px solid var(--label);
    outline-offset: 0;
  }

  /* One split-flap panel per value: two halves and the hinge, the text whole on top. */
  .cell {
    position: relative;
    display: flex;
    align-items: center;
    min-width: 0;
    min-height: 48px;
    padding: 0 12px;
    border-radius: 6px;
    background: linear-gradient(var(--panel-a) 0 50%, var(--panel-b) 50% 100%);
    transform-origin: 50% 0;
    backface-visibility: hidden;
  }
  .cell::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: calc(50% - 0.5px);
    height: 1px;
    background: rgba(0, 0, 0, 0.5);
  }
  .cell .v {
    position: relative;
    z-index: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cell.c-budget {
    justify-content: flex-end;
  }
  .fb-row:hover .cell {
    --panel-a: #2b3038;
    --panel-b: #22262d;
  }
  .c-date .v,
  .c-ref .v {
    font-weight: 700;
    letter-spacing: 0.04em;
  }
  .c-ref .v {
    color: var(--paint-2);
  }
  .c-job .v {
    display: grid;
  }
  .title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
    font-size: 1.02rem;
  }
  .sub {
    display: none;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.86rem;
    color: var(--paint-2);
  }
  .sub-date {
    display: none;
  }
  .c-cat .v,
  .c-dur .v {
    color: var(--paint-2);
    font-weight: 500;
  }
  .c-budget .v {
    font-weight: 700;
    font-size: 1.02rem;
    letter-spacing: 0.01em;
  }

  .lamp {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font: 800 0.92rem/1 "Big Shoulders Text", var(--fl-font);
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }
  .lamp i {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #625b92;
  }
  .lamp.new {
    color: #ffe3a6;
  }
  .lamp.new i {
    background: var(--fl-clay);
    animation: lamp-glow 3.2s ease-in-out infinite;
  }
  .rows li:nth-child(2) .lamp.new i {
    animation-delay: -1.1s;
  }
  .rows li:nth-child(3) .lamp.new i {
    animation-delay: -2.3s;
  }
  @keyframes lamp-glow {
    0%,
    100% {
      box-shadow: 0 0 0 2px rgba(255, 194, 71, 0.22);
    }
    50% {
      box-shadow: 0 0 0 4px rgba(255, 194, 71, 0.3), 0 0 12px rgba(255, 194, 71, 0.45);
    }
  }

  /* ---- the flips: folded flat until the cut passes, then down onto the hinge */
  &[data-phase="idle"] .cell,
  &[data-phase="idle"] .fb-cols {
    opacity: 0;
    transform: perspective(520px) rotateX(-90deg);
  }
  &[data-phase="play"] .cell,
  &[data-phase="play"] .fb-cols {
    animation: fb-flip ${ARRIVAL.flipMs}ms cubic-bezier(0.23, 1, 0.32, 1) both;
  }
  @keyframes fb-flip {
    0% {
      opacity: 0;
      transform: perspective(520px) rotateX(-90deg);
    }
    30% {
      opacity: 1;
    }
    78% {
      transform: perspective(520px) rotateX(5deg);
    }
    100% {
      opacity: 1;
      transform: perspective(520px) rotateX(0deg);
    }
  }

  /* ---- the landing scene: a curtain over the real board */
  .scene {
    --g: 72%;
    position: absolute;
    inset: 0;
    z-index: 5;
    overflow: hidden;
    pointer-events: none;
    background: radial-gradient(120% 70% at 70% 76%, rgba(255, 194, 71, 0.14), transparent 62%), linear-gradient(#060a22, #13204c 70%);
  }
  .scene > * {
    position: absolute;
  }
  .stars {
    top: 0;
    left: 0;
    width: 2px;
    height: 2px;
    border-radius: 50%;
    background: rgba(247, 242, 234, 0.5);
    box-shadow: 90px 34px 0 rgba(247, 242, 234, 0.35), 260px 70px 0 rgba(247, 242, 234, 0.25), 420px 26px 0 rgba(247, 242, 234, 0.4), 600px 62px 0 rgba(247, 242, 234, 0.2), 760px 38px 0 rgba(247, 242, 234, 0.35), 880px 96px 0 rgba(247, 242, 234, 0.2), 1010px 22px 0 rgba(247, 242, 234, 0.3), 1150px 56px 0 rgba(247, 242, 234, 0.25);
  }
  .skyline {
    right: -40px;
    bottom: calc(100% - var(--g));
    width: min(58%, 520px);
    line-height: 0;
  }
  .skyline-svg {
    width: 100%;
    height: auto;
  }
  .ground {
    left: 0;
    right: 0;
    top: var(--g);
    bottom: 0;
    background: #0a0919;
  }
  .runway {
    left: 22%;
    right: -10px;
    top: var(--g);
    height: 9px;
    background: linear-gradient(90deg, rgba(247, 242, 234, 0.42) 50%, transparent 50%) 0 50% / 56px 2px repeat-x, #1d1a40;
    box-shadow: 0 -2px 0 rgba(246, 217, 168, 0.25);
  }
  .approach {
    left: 4%;
    top: calc(var(--g) + 2px);
    display: flex;
    gap: clamp(10px, 2.4vw, 26px);
  }
  .approach i {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: rgba(246, 217, 168, 0.25);
  }
  .approach i.on {
    background: #fff3d1;
    box-shadow: 0 0 10px 2px rgba(255, 243, 209, 0.6);
  }
  .plane {
    top: 0;
    left: 0;
    width: 180px;
    line-height: 0;
    transform: translate3d(-420px, 0, 0);
    transform-origin: 50% 96.9%;
    will-change: transform;
  }
  .plane-svg {
    width: 100%;
    height: auto;
    overflow: visible;
  }
  .beam {
    transition: opacity 500ms ease;
  }
  .touched .beam {
    opacity: 0.35;
  }
  .shadow {
    top: 0;
    left: 0;
    height: 8px;
    opacity: 0;
    border-radius: 50%;
    background: radial-gradient(closest-side, rgba(0, 0, 0, 0.75), transparent);
    transform-origin: 50% 50%;
  }
  .smoke {
    top: 0;
    left: 0;
    width: 0;
    height: 0;
  }
  .smoke i {
    position: absolute;
    left: -6px;
    bottom: -2px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: rgba(247, 242, 234, 0.55);
    opacity: 0;
  }
  .touched .smoke i {
    animation: fb-smoke 760ms cubic-bezier(0.23, 1, 0.32, 1) forwards;
  }
  .touched .smoke i + i {
    left: -18px;
    animation-delay: 60ms;
    animation-duration: 640ms;
  }
  @keyframes fb-smoke {
    0% {
      opacity: 0.7;
      transform: scale(0.4);
    }
    100% {
      opacity: 0;
      transform: translate(-14px, -8px) scale(2.6);
    }
  }
  .scene-label {
    top: 22px;
    left: 24px;
    font-size: 0.95rem;
    color: var(--paint-2);
  }
  .scene-label b {
    margin-right: 12px;
    font: 800 1.35rem/1 "Big Shoulders Text", var(--fl-font);
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--label);
  }
  .edge {
    top: 0;
    bottom: 0;
    left: 0;
    width: 2px;
    opacity: 0;
    background: var(--fl-clay);
    box-shadow: 0 0 14px 2px rgba(255, 194, 71, 0.55);
  }

  .message {
    display: grid;
    justify-items: start;
    gap: 16px;
    padding: 28px 8px 8px;
  }
  .message p {
    margin: 0;
    font: 800 1.6rem/1.1 "Big Shoulders Text", var(--fl-font);
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  .board-btn {
    display: inline-flex;
    align-items: center;
    height: 42px;
    padding: 0 18px;
    border: 0;
    border-radius: var(--fl-pill);
    background: var(--fl-clay);
    color: var(--fl-on-lantern);
    font: 600 0.92rem/1 var(--fl-font);
    text-decoration: none;
    cursor: var(--fl-cursor-pointer);
    transition: background-color 180ms var(--fl-ease), transform 180ms var(--fl-ease);
  }
  .board-btn:hover {
    background: var(--fl-clay-strong);
    color: var(--fl-on-lantern);
  }
  .board-btn:active {
    transform: scale(0.97);
  }

  /* ---- mid width: category and duration move under the title */
  @container (max-width: 900px) {
    .fb-cols,
    .fb-row {
      grid-template-columns: 5.4rem minmax(0, 1fr) 7.2rem 5.6rem;
    }
    .c-ref,
    .c-cat,
    .c-dur {
      display: none !important;
    }
    .sub {
      display: block;
    }
    .cell {
      min-height: 60px;
    }
  }

  /* ---- phones: each job is one panel, title over details, status and budget on the right */
  @container (max-width: 600px) {
    .fb-top {
      flex-wrap: wrap;
      row-gap: 6px;
    }
    .fb-count {
      flex-basis: 100%;
      margin-left: 0;
    }
    .fb-cols {
      display: none;
    }
    .rows {
      gap: 8px;
    }
    .fb-row {
      position: relative;
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-areas: "job status" "job budget";
      column-gap: 14px;
      row-gap: 8px;
      padding: 12px 14px;
      background: linear-gradient(var(--panel-a) 0 50%, var(--panel-b) 50% 100%);
      transform-origin: 50% 0;
    }
    .fb-row::after {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      top: calc(50% - 0.5px);
      height: 1px;
      background: rgba(0, 0, 0, 0.45);
    }
    .fb-row:hover {
      background: linear-gradient(#2b3038 0 50%, #22262d 50% 100%);
    }
    .cell {
      z-index: 1;
      min-height: 0;
      padding: 0;
      background: none;
    }
    .cell::after {
      display: none;
    }
    .cell .v {
      white-space: normal;
    }
    .c-date {
      display: none !important;
    }
    .c-job {
      grid-area: job;
    }
    .c-budget {
      grid-area: budget;
      align-self: end;
    }
    .c-status {
      grid-area: status;
      justify-content: flex-end;
    }
    .title {
      display: -webkit-box;
      white-space: normal;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      line-height: 1.3;
    }
    .sub {
      margin-top: 4px;
      white-space: normal;
    }
    .sub-date {
      display: inline;
    }
    &[data-phase="idle"] .cell {
      opacity: 1;
      transform: none;
    }
    &[data-phase="play"] .cell {
      animation: none;
    }
    &[data-phase="idle"] .fb-row {
      opacity: 0;
      transform: perspective(700px) rotateX(-90deg);
    }
    &[data-phase="play"] .fb-row {
      animation: fb-flip ${ARRIVAL.flipMs}ms cubic-bezier(0.23, 1, 0.32, 1) both;
    }
    .scene {
      --g: 66%;
    }
    .scene-label {
      top: 18px;
      left: 16px;
      right: 16px;
      font-size: 0.88rem;
      line-height: 1.4;
    }
    .scene-label b {
      display: block;
      margin: 0 0 6px;
    }
  }

  @media (max-width: 640px) {
    border-radius: 20px;
    padding: 18px 12px 14px;
  }

  @media (prefers-reduced-motion: reduce) {
    .lamp.new i {
      animation: none;
    }
    .cell,
    .fb-row,
    .fb-cols {
      animation: none !important;
      opacity: 1 !important;
      transform: none !important;
    }
  }
`;

// Section wrapper used on Home.
export const FlapBoardSection = ({ jobs, isLoading, isError, onRetry }) => (
  <Section aria-labelledby="board-title">
    <div className="top">
      <h2 id="board-title">Every open job, on one board.</h2>
      <Link to="/FindJobs" className="all">
        See the full board <FiArrowRight aria-hidden />
      </Link>
    </div>
    <FlapBoard jobs={jobs} isLoading={isLoading} isError={isError} onRetry={onRetry} />
  </Section>
);

const Section = styled.section`
  max-width: 1320px;
  margin: 0 auto;
  padding: 96px 40px 0;

  .top {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
    margin-bottom: 24px;
  }
  h2 {
    margin: 0;
    font: 800 clamp(2rem, 4vw, 3.2rem) / 1 var(--fl-display);
    letter-spacing: 0;
    color: var(--fl-ink);
  }
  .all {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
    font-weight: 600;
    color: var(--fl-ink);
    text-decoration: underline;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 4px;
  }
  .all:hover {
    color: var(--fl-ink);
  }
  .all svg {
    transition: transform 200ms var(--fl-ease);
  }
  .all:hover svg {
    transform: translateX(3px);
  }

  @media (max-width: 640px) {
    padding: 72px 12px 0;
    .top {
      flex-direction: column;
      align-items: flex-start;
      gap: 10px;
      padding: 0 8px;
    }
  }
`;

export default FlapBoard;
