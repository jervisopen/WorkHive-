import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import styled from "styled-components";
import { FiArrowRight } from "react-icons/fi";
import { formatPrice, jobTime } from "../Helpers/categories";
import { RAIL_TONES, categoryIcon, shortCategory } from "../Helpers/categoryColor";
import {
  approach,
  easeOut,
  seeded,
  seg,
  wave,
  useCoarsePointer,
  useLoopClock,
  useReducedMotion,
} from "../motion/motion";

// Every number of the rail's motion lives here, so "slower" or "less" is one line.
const RAIL = {
  cardW: 300,
  gap: 18,
  pad: 40,
  speed: 16, // px per second of drift
  speedHalfLife: 260, // ms for the drift to ease toward a stop or back up
  tilt: 1.5, // resting tilt in degrees, alternating sides
  tiltJitter: 0.5, // per-card variety on top of the tilt
  dropY: 10, // every other card rests a little lower
  swayDeg: 0.45, // idle sway around the resting tilt
  swayPeriod: [5200, 6800],
  bobPx: 2, // idle float
  bobPeriod: [4200, 5600],
  hoverHalfLife: 70, // ms for a card to straighten under the pointer
  hoverLift: 8,
  introDelay: 120,
  introStagger: 70,
  introDur: 900,
  introRise: 220, // cards rise in from below the rail's edge, already moving (no fade)
};

const DAY = 24 * 60 * 60 * 1000;

const rest = (j) => {
  const side = j % 2 === 0 ? -1 : 1;
  return {
    tilt: side * RAIL.tilt + (seeded(j, 7) - 0.5) * 2 * RAIL.tiltJitter,
    y: j % 2 === 0 ? 0 : RAIL.dropY,
  };
};

const restStyle = (j) => {
  const r = rest(j);
  return { transform: `translate3d(0, ${r.y}px, 0) rotate(${r.tilt.toFixed(2)}deg)` };
};

const JobCard = ({ job, j, k, focusable, onEnter, onLeave }) => {
  const price = formatPrice(job.price);
  const isNew = Date.now() - jobTime(job) < 3 * DAY;
  const tone = RAIL_TONES[j % RAIL_TONES.length];
  const Icon = categoryIcon(job.category);
  return (
    <Link
      to={`/FindJobs/${job._id}`}
      className="job"
      data-k={k}
      data-line={tone.line ? "true" : undefined}
      style={{ ...restStyle(j), background: tone.bg, color: tone.fg, "--sub": tone.sub, "--pill": tone.pill }}
      tabIndex={focusable ? undefined : -1}
      onPointerEnter={() => onEnter(k)}
      onPointerLeave={onLeave}
      onFocus={() => onEnter(k, true)}
      onBlur={onLeave}
    >
      <span className="top">
        <small>
          <Icon aria-hidden /> {shortCategory(job.category) || "Other work"}
        </small>
        {isNew && <span className="new">New</span>}
      </span>
      <h3>{job.title}</h3>
      <span className="jr-meta">
        <span>{job.duration || "Flexible timeline"}</span>
        <span className="price">{price || "Open budget"}</span>
      </span>
    </Link>
  );
};

const JobRail = ({ jobs, isLoading, isError, onRetry }) => {
  const reduced = useReducedMotion();
  const coarse = useCoarsePointer();
  const drift = !reduced && !coarse;

  const list = useMemo(
    () => (Array.isArray(jobs) ? [...jobs].sort((a, b) => jobTime(b) - jobTime(a)).slice(0, 10) : []),
    [jobs]
  );
  const n = list.length;
  const setWidth = n * (RAIL.cardW + RAIL.gap);

  // Enough copies to cover the screen while one copy scrolls out of view.
  const [vw, setVw] = useState(() => (typeof window === "undefined" ? 1440 : window.innerWidth));
  useEffect(() => {
    const on = () => setVw(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const reps = drift && n ? Math.max(2, Math.ceil((vw + RAIL.cardW * 2) / setWidth) + 1) : 1;

  const wrapRef = useRef(null);
  const trackRef = useRef(null);
  const motion = useRef({ offset: 0, speed: RAIL.speed, hover: -1, focusTarget: null, amounts: {} });

  const onEnter = useCallback(
    (k, fromFocus) => {
      const m = motion.current;
      m.hover = k;
      if (fromFocus && drift && trackRef.current) {
        // Keyboard focus: bring the card fully into view, travelling there.
        const left = RAIL.pad + k * (RAIL.cardW + RAIL.gap);
        const seen = left - m.offset;
        if (seen < 24 || seen + RAIL.cardW > window.innerWidth - 24) m.focusTarget = left - RAIL.pad;
      }
    },
    [drift]
  );
  const onLeave = useCallback(() => {
    motion.current.hover = -1;
  }, []);

  useLoopClock(
    wrapRef,
    (t, dt) => {
      const m = motion.current;
      const track = trackRef.current;
      if (!track) return;

      if (drift && setWidth) {
        m.speed = approach(m.speed, m.hover >= 0 ? 0 : RAIL.speed, dt, RAIL.speedHalfLife);
        if (m.focusTarget !== null) {
          m.offset = approach(m.offset, m.focusTarget, dt, 120);
          if (Math.abs(m.offset - m.focusTarget) < 0.5) m.focusTarget = null;
        } else {
          m.offset += (m.speed * dt) / 1000;
        }
        m.offset = ((m.offset % setWidth) + setWidth) % setWidth;
        track.style.transform = `translate3d(${-m.offset.toFixed(2)}px, 0, 0)`;
      }

      const cards = track.querySelectorAll(".job");
      for (let i = 0; i < cards.length; i += 1) {
        const el = cards[i];
        const k = Number(el.dataset.k);
        const j = k % n;
        const r = rest(j);
        const h = (m.amounts[k] = approach(m.amounts[k] || 0, m.hover === k ? 1 : 0, dt, RAIL.hoverHalfLife));
        const start = RAIL.introDelay + Math.min(k, 8) * RAIL.introStagger;
        const p = easeOut(seg(t, start, start + RAIL.introDur));
        const sway = RAIL.swayDeg * wave(t, RAIL.swayPeriod[0] + (RAIL.swayPeriod[1] - RAIL.swayPeriod[0]) * seeded(j, 1), seeded(j, 2));
        const bob = RAIL.bobPx * wave(t, RAIL.bobPeriod[0] + (RAIL.bobPeriod[1] - RAIL.bobPeriod[0]) * seeded(j, 3), seeded(j, 4));
        const rot = (r.tilt + sway) * (1 - h) - (1 - p) * r.tilt * 1.5;
        const y = (r.y + bob) * (1 - h) - RAIL.hoverLift * h + (1 - p) * RAIL.introRise;
        el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) rotate(${rot.toFixed(3)}deg)`;
      }
    },
    !reduced && n > 0
  );

  if (isLoading) {
    return (
      <Rail aria-label="Newest jobs" aria-busy="true">
        <div className="track still">
          {[0, 1, 2, 3, 4].map((j) => (
            <div key={j} className="job skeleton" style={restStyle(j)} aria-hidden>
              <span className="fl-sk" style={{ width: "40%" }} />
              <span className="fl-sk" style={{ width: "85%", height: 22 }} />
              <span className="fl-sk" style={{ width: "60%" }} />
            </div>
          ))}
        </div>
      </Rail>
    );
  }

  if (isError || n === 0) {
    return (
      <Rail aria-label="Newest jobs">
        <div className="state">
          <h2>{isError ? "We couldn't load the newest jobs." : "The board is empty tonight."}</h2>
          <p>{isError ? "Check your connection and try again." : "No jobs have been posted yet. Post the first one and freelancers will find it here."}</p>
          {isError ? (
            <button type="button" className="pill-btn" onClick={onRetry}>
              Try again
            </button>
          ) : (
            <Link to="/FindJobs/PostJobs" className="pill-btn">
              Post a job
            </Link>
          )}
        </div>
      </Rail>
    );
  }

  return (
    <Rail aria-label="Newest jobs" ref={wrapRef} data-drift={drift}>
      <div className={drift ? "track" : "track scroll"} ref={trackRef}>
        {Array.from({ length: reps }).map((_, rep) => (
          <div className="set" key={rep} aria-hidden={rep > 0 ? true : undefined} {...(rep > 0 ? { inert: "" } : {})}>
            {list.map((job, j) => (
              <JobCard
                key={`${rep}-${job._id}`}
                job={job}
                j={j}
                k={rep * n + j}
                focusable={rep === 0}
                onEnter={onEnter}
                onLeave={onLeave}
              />
            ))}
          </div>
        ))}
      </div>
      <p className="more">
        <Link to="/FindJobs">
          See all {jobs.length} {jobs.length === 1 ? "job" : "jobs"} <FiArrowRight aria-hidden />
        </Link>
      </p>
    </Rail>
  );
};

const Rail = styled.section`
  margin-top: 40px;
  overflow: hidden;
  font-family: var(--fl-font);

  .track {
    display: flex;
    width: max-content;
    padding: 24px ${RAIL.pad}px 36px;
    will-change: transform;
  }
  .track.still {
    will-change: auto;
  }
  .track.scroll {
    width: auto;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scroll-padding: 0 20px;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }
  .track.scroll::-webkit-scrollbar {
    display: none;
  }
  .set {
    display: flex;
    gap: ${RAIL.gap}px;
    padding-right: ${RAIL.gap}px;
  }

  .job {
    flex: 0 0 ${RAIL.cardW}px;
    display: flex;
    flex-direction: column;
    min-height: 176px;
    padding: 22px;
    border-radius: var(--fl-radius);
    text-decoration: none;
    scroll-snap-align: start;
    transform-origin: 50% 60%;
    transition: box-shadow 200ms ease;
  }
  .job[data-line="true"] {
    box-shadow: inset 0 0 0 1px var(--fl-line);
  }
  .job:hover,
  .job:focus-visible {
    text-decoration: none;
    box-shadow: 0 22px 36px -22px rgba(60, 40, 20, 0.45);
  }
  .job:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: 3px;
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .top small {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--sub);
  }
  .new {
    padding: 2px 9px;
    border-radius: var(--fl-pill);
    background: var(--pill);
    color: var(--fl-ink);
    font-size: 0.75rem;
    font-weight: 700;
  }
  .job h3 {
    margin: 10px 0 22px;
    font: 600 1.5rem/1.1 var(--fl-display);
    letter-spacing: 0;
    color: inherit;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .jr-meta {
    margin-top: auto;
    display: flex;
    justify-content: space-between;
    gap: 12px;
    font-size: 0.9rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .price {
    white-space: nowrap;
  }

  .skeleton {
    gap: 14px;
    background: var(--fl-sand);
  }
  .fl-sk {
    display: block;
    height: 14px;
    border-radius: 7px;
    background: linear-gradient(90deg, var(--fl-press), var(--fl-hover), var(--fl-press));
    background-size: 200% 100%;
    animation: rail-shimmer 1.2s linear infinite;
  }
  @keyframes rail-shimmer {
    to {
      background-position: -200% 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .fl-sk {
      animation: none;
    }
  }

  .state {
    max-width: 520px;
    margin: 0 auto;
    padding: 32px 24px;
    text-align: center;
    display: grid;
    justify-items: center;
    gap: 10px;
  }
  .state h2 {
    font: 700 1.6rem/1.15 var(--fl-display);
    letter-spacing: 0;
  }
  .state p {
    color: var(--fl-ink-2);
  }
  .pill-btn {
    margin-top: 8px;
    display: inline-flex;
    align-items: center;
    height: 44px;
    padding: 0 20px;
    border: 0;
    border-radius: var(--fl-pill);
    background: var(--fl-clay);
    box-shadow: var(--fl-bevel);
    color: var(--fl-on-lantern);
    font: 600 0.95rem/1 var(--fl-font);
    text-decoration: none;
    cursor: var(--fl-cursor-pointer);
  }
  .pill-btn:hover {
    background: var(--fl-clay-strong);
    color: var(--fl-on-lantern);
  }

  .more {
    margin: 4px 0 0;
    text-align: center;
  }
  .more a {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    color: var(--fl-ink);
    text-decoration: underline;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 4px;
  }
  .more a svg {
    transition: transform 200ms var(--fl-ease);
  }
  .more a:hover svg {
    transform: translateX(3px);
  }

  /* Reduced motion: the cards rest at their tilt; hover only straightens them. */
  @media (prefers-reduced-motion: reduce) {
    .job:hover,
    .job:focus-visible {
      transform: none !important;
    }
  }

  @media (max-width: 640px) {
    margin-top: 44px;
    .track {
      padding: 20px 20px 32px;
    }
    .job {
      flex-basis: 260px;
      min-height: 168px;
    }
  }
`;

export default JobRail;
