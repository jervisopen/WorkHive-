import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import styled from "styled-components";
import PixelArt from "./PixelArt";
import { AnimatePresence, m } from "framer-motion";
import OptionGroup from "./OptionGroup";
import { DUR, EASE } from "../motion/tokens";
import { FiSearch, FiClock, FiCalendar, FiSliders, FiX, FiArrowRight, FiAlertCircle, FiInbox } from "react-icons/fi";
import { useJobContext } from "../context/jobcontext";
import { CATEGORIES, sameCategory, jobTime, formatDate, formatPrice } from "../Helpers/categories";
import { categoryIcon } from "../Helpers/categoryColor";

// Find Jobs: search, category + duration filters and sorting, all client-side over /JobsFetch.
// Search and category live in the URL (?q=, ?category=) so Home can deep-link here.
const JobBoard = () => {
  const { jobs, isLoading, isError, getJobs } = useJobContext();
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);

  const q = params.get("q") || "";
  const cats = params.getAll("category");
  const duration = params.get("duration") || "";
  const sort = params.get("sort") || "newest";

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const toggleCat = (name) => {
    const next = new URLSearchParams(params);
    const current = next.getAll("category");
    next.delete("category");
    const updated = current.some((c) => sameCategory(c, name))
      ? current.filter((c) => !sameCategory(c, name))
      : [...current, name];
    updated.forEach((c) => next.append("category", c));
    setParams(next, { replace: true });
  };
  const clearAll = () => setParams(q ? { q } : {}, { replace: true });

  const all = useMemo(() => (Array.isArray(jobs) ? jobs : []), [jobs]);
  const durations = useMemo(
    () => [...new Set(all.map((j) => (j.duration || "").trim()).filter(Boolean))],
    [all]
  );

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all
      .filter((j) => !needle || `${j.title} ${j.description} ${j.category}`.toLowerCase().includes(needle))
      .filter((j) => cats.length === 0 || cats.some((c) => sameCategory(c, j.category)))
      .filter((j) => !duration || (j.duration || "").trim() === duration)
      .sort((a, b) => (sort === "oldest" ? jobTime(a) - jobTime(b) : jobTime(b) - jobTime(a)));
  }, [all, q, cats, duration, sort]);

  const activeCount = cats.length + (duration ? 1 : 0);

  return (
    <Board>
      <div className="band">
      <header className="head">
        <div>
          <h1>Find jobs</h1>
          <p>Every open job in town, on one board. Pick the ones that fit your skills.</p>
        </div>
        <PixelArt piece="jobs" className="head-art" />
      </header>

      <form className="search" role="search" onSubmit={(e) => e.preventDefault()}>
        <FiSearch aria-hidden className="search-icon" />
        <label htmlFor="job-search" className="sr-only">
          Search jobs
        </label>
        <input
          id="job-search"
          type="search"
          placeholder="Search jobs by title or skill"
          value={q}
          onChange={(e) => setParam("q", e.target.value)}
          autoComplete="off"
        />
        {q && (
          <button type="button" className="search-clear" onClick={() => setParam("q", "")}>
            <FiX aria-hidden />
            <span className="sr-only">Clear search</span>
          </button>
        )}
      </form>
      </div>

      <div className="layout">
        <aside className="filters" data-open={showFilters} aria-label="Filters">
          <div className="filters-head">
            <h2>Filters</h2>
            {activeCount > 0 && (
              <button type="button" className="link-btn" onClick={clearAll}>
                Clear all
              </button>
            )}
            <button type="button" className="filters-close" onClick={() => setShowFilters(false)}>
              <FiX aria-hidden />
              <span className="sr-only">Close filters</span>
            </button>
          </div>

          <fieldset>
            <legend>Category</legend>
            {CATEGORIES.map(({ name }) => {
              const n = all.filter((j) => sameCategory(j.category, name)).length;
              const checked = cats.some((c) => sameCategory(c, name));
              return (
                <label key={name} className="check">
                  <input type="checkbox" checked={checked} onChange={() => toggleCat(name)} />
                  <span className="check-box" aria-hidden />
                  <span className="check-label">{name}</span>
                  {!isLoading && !isError && <span className="check-count">{n}</span>}
                </label>
              );
            })}
          </fieldset>

          {durations.length > 0 && (
            <fieldset>
              <legend>Duration</legend>
              <OptionGroup
                legend="Job duration"
                hideLegend
                name="duration"
                size="sm"
                value={duration}
                onChange={(v) => setParam("duration", v)}
                options={[{ value: "", label: "Any duration" }, ...durations.map((d) => ({ value: d, label: d }))]}
              />
            </fieldset>
          )}

          <button type="button" className="fl-btn fl-btn-primary filters-done" onClick={() => setShowFilters(false)}>
            Show {results.length} {results.length === 1 ? "job" : "jobs"}
          </button>
        </aside>

        <section className="results" aria-live="polite" aria-busy={isLoading}>
          <div className="results-bar">
            <button
              type="button"
              className="filters-toggle"
              aria-expanded={showFilters}
              onClick={() => setShowFilters((s) => !s)}
            >
              <FiSliders aria-hidden /> Filters{activeCount ? ` (${activeCount})` : ""}
            </button>
            <p className="count">
              {isLoading
                ? "Loading jobs…"
                : isError
                ? ""
                : `${results.length} ${results.length === 1 ? "job" : "jobs"}${
                    results.length !== all.length ? ` of ${all.length}` : ""
                  }`}
            </p>
            <OptionGroup
              className="sort"
              legend="Sort jobs"
              hideLegend
              name="sort"
              variant="segmented"
              value={sort}
              onChange={(v) => setParam("sort", v === "newest" ? "" : v)}
              options={[
                { value: "newest", label: "Newest" },
                { value: "oldest", label: "Oldest" },
              ]}
            />
          </div>

          {cats.length > 0 && (
            <div className="active-chips">
              {cats.map((c) => (
                <button key={c} type="button" className="chip" onClick={() => toggleCat(c)}>
                  {c} <FiX aria-hidden />
                  <span className="sr-only">Remove filter</span>
                </button>
              ))}
            </div>
          )}

          {isLoading ? (
            <ul className="list">
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="job skeleton" aria-hidden>
                  <span className="sk sk-title" />
                  <span className="sk sk-meta" />
                  <span className="sk sk-line" />
                  <span className="sk sk-line short" />
                </li>
              ))}
            </ul>
          ) : isError ? (
            <div className="state">
              <FiAlertCircle aria-hidden className="state-icon danger" />
              <h2>We couldn't load jobs</h2>
              <p>Check your connection and try again.</p>
              <button type="button" className="fl-btn fl-btn-primary" onClick={getJobs}>
                Try again
              </button>
            </div>
          ) : all.length === 0 ? (
            <div className="state">
              <FiInbox aria-hidden className="state-icon" />
              <h2>The board is empty tonight</h2>
              <p>No jobs have been posted yet. Post the first one and freelancers will find it here.</p>
              <Link to="/FindJobs/PostJobs" className="fl-btn fl-btn-primary">
                Post a job
              </Link>
            </div>
          ) : results.length === 0 ? (
            <div className="state">
              <FiSearch aria-hidden className="state-icon" />
              <h2>Nothing on the board matches</h2>
              <p>Try a different keyword or remove a filter.</p>
              <button type="button" className="fl-btn fl-btn-ghost" onClick={() => setParams({}, { replace: true })}>
                Clear search and filters
              </button>
            </div>
          ) : (
            <ul className="list">
              <AnimatePresence mode="popLayout" initial={false}>
              {results.map((job) => {
                const price = formatPrice(job.price);
                return (
                  <m.li
                    key={job._id}
                    layout="position"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, transition: { duration: DUR.exit, ease: EASE.in } }}
                    transition={{ duration: DUR.enter, ease: EASE.out }}
                  >
                  <div className="job">
                    <div className="job-main">
                      <h3>
                        <Link to={`/FindJobs/${job._id}`} className="job-link">
                          {job.title}
                        </Link>
                      </h3>
                      <div className="meta">
                        {job.category && (
                          <span className="tag">
                            {React.createElement(categoryIcon(job.category), { "aria-hidden": true })}
                            {job.category.trim()}
                          </span>
                        )}
                        {job.duration && (
                          <span>
                            <FiClock aria-hidden /> {job.duration}
                          </span>
                        )}
                        {formatDate(job) && (
                          <span>
                            <FiCalendar aria-hidden /> Posted {formatDate(job)}
                          </span>
                        )}
                      </div>
                      {job.description && <p className="desc">{job.description}</p>}
                    </div>
                    <div className="job-side">
                      {price && (
                        <span className="price">
                          {price}
                          <small>budget</small>
                        </span>
                      )}
                      <span className="view">
                        View job <FiArrowRight aria-hidden />
                      </span>
                    </div>
                  </div>
                  </m.li>
                );
              })}
              </AnimatePresence>
            </ul>
          )}
        </section>
      </div>
    </Board>
  );
};

const Board = styled.main`
  /* every page arrives with a short rise (the navbar stays put) */
  animation: fl-page-in 320ms cubic-bezier(0.23, 1, 0.32, 1) backwards;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  max-width: var(--fl-max);
  margin: 0 auto;
  padding: 0 40px;
  font-family: var(--fl-font);
  color: var(--fl-ink);
  -webkit-font-smoothing: antialiased;

  h1,
  h2,
  h3 {
    margin: 0;
    color: var(--fl-ink);
  }
  p {
    margin: 0;
  }
  a:hover {
    text-decoration: none;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  .fl-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: 46px;
    padding: 0 22px;
    border-radius: var(--fl-pill);
    border: 0;
    font: 600 0.95rem/1 var(--fl-font);
    text-decoration: none;
    white-space: nowrap;
    transition: background-color 150ms ease, transform 150ms ease;
  }
  .fl-btn:active {
    transform: scale(0.97);
  }
  .fl-btn-primary {
    background: var(--fl-clay);
    box-shadow: var(--fl-bevel);
    color: var(--fl-on-lantern);
  }
  .fl-btn-primary:hover {
    background: var(--fl-clay-strong);
    color: var(--fl-on-lantern);
  }
  .fl-btn-ghost {
    background: var(--fl-surface);
    color: var(--fl-ink);
    box-shadow: inset 0 0 0 1.5px var(--fl-line);
  }
  .fl-btn-ghost:hover {
    box-shadow: inset 0 0 0 1.5px var(--fl-brand);
  }

  /* Header + search on the clay field (full-bleed without overflow) */
  .band {
    padding: 48px 0 8px;
  }
  .band .head p {
    color: var(--fl-ink-2);
  }
  .head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
  }
  .head-art {
    flex: 0 0 auto;
    width: clamp(280px, 34vw, 440px);
  }
  @media (max-width: 640px) {
    .head {
      flex-direction: column;
      align-items: flex-start;
    }
    .head-art {
      order: -1;
      width: min(100%, 300px);
    }
  }
  .head h1 {
    font: 800 clamp(2.5rem, 6vw, 4.5rem) / 0.95 var(--fl-display);
    letter-spacing: 0;
  }
  .head p {
    margin-top: 8px;
    font-size: 1.05rem;
    color: var(--fl-ink-2);
  }

  .search {
    position: relative;
    margin-top: 24px;
    display: flex;
    align-items: center;
  }
  .search-icon {
    position: absolute;
    left: 20px;
    font-size: 1.2rem;
    color: var(--fl-ink-3);
    pointer-events: none;
  }
  .search input {
    width: 100%;
    height: 56px;
    padding: 0 52px;
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-pill);
    background: var(--fl-surface);
    font: 500 1.05rem/1 var(--fl-font);
    color: var(--fl-ink);
    caret-color: var(--fl-brand);
    box-shadow: var(--fl-shadow);
    outline: none;
    transition: border-color 150ms ease;
  }
  .search input::placeholder {
    color: var(--fl-ink-3);
  }
  .search input:focus {
    border-color: var(--fl-ink);
    box-shadow: 0 0 0 3px rgba(23, 19, 16, 0.12), var(--fl-shadow);
  }
  .search input::-webkit-search-cancel-button {
    display: none;
  }
  .search-clear {
    position: absolute;
    right: 10px;
    width: 38px;
    height: 38px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 0;
    border-radius: 999px;
    background: var(--fl-ground);
    color: var(--fl-ink-2);
  }
  .search-clear:hover {
    background: var(--fl-brand-tint);
    color: var(--fl-brand-strong);
  }

  /* Layout */
  .layout {
    margin-top: 28px;
    display: grid;
    grid-template-columns: 272px minmax(0, 1fr);
    gap: 28px;
    align-items: start;
  }

  /* Filters */
  .filters {
    position: sticky;
    top: 92px;
    padding: 22px;
    background: var(--fl-surface);
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-radius);
  }
  .filters-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }
  .filters-head h2 {
    font: 700 1.05rem/1.2 var(--fl-font);
    margin-right: auto;
  }
  .filters-head .link-btn {
    margin-right: 4px;
  }
  .filters-close,
  .filters-done {
    display: none;
  }
  .filters-close {
    width: 36px;
    height: 36px;
    margin-left: 8px;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--fl-line);
    border-radius: 999px;
    background: var(--fl-surface);
    color: var(--fl-ink);
  }
  .link-btn {
    border: 0;
    background: none;
    padding: 4px 0;
    font: 600 0.9rem/1 var(--fl-font);
    color: var(--fl-brand-strong);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  fieldset {
    margin: 0;
    padding: 18px 0 0;
    border: 0;
    border-top: 1px solid var(--fl-line);
    margin-top: 14px;
  }
  /* an option group inside a filter: its own fieldset sits under the floated legend, full width */
  fieldset fieldset {
    clear: both;
    margin: 0;
    padding: 0;
    border-top: 0;
  }
  legend {
    float: left;
    width: 100%;
    margin-bottom: 10px;
    padding: 0;
    font: 700 0.8rem/1 var(--fl-font);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--fl-ink-3);
  }
  .check {
    clear: both;
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    padding: 8px 8px;
    margin: 0 -8px;
    border-radius: 10px;
    font-size: 0.95rem;
    color: var(--fl-ink-2);
    cursor: var(--fl-cursor-pointer);
    transition: background-color 180ms var(--fl-ease), color 180ms var(--fl-ease);
  }
  .check:hover {
    background: var(--fl-ground);
  }
  .check input {
    position: absolute;
    opacity: 0;
    width: 1px;
    height: 1px;
  }
  .check-box {
    flex-shrink: 0;
    width: 20px;
    height: 20px;
    border-radius: 6px;
    border: 1.5px solid var(--fl-control);
    background: var(--fl-surface);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color 180ms var(--fl-ease), border-color 180ms var(--fl-ease), transform 180ms var(--fl-ease);
  }
  .check:active .check-box {
    transform: scale(0.88);
    transition-duration: 110ms;
  }
  .check input:checked + .check-box {
    background: var(--fl-brand);
    border-color: var(--fl-brand);
  }
  .check input:checked + .check-box::after {
    content: "";
    width: 10px;
    height: 6px;
    border-left: 2px solid #fff;
    border-bottom: 2px solid #fff;
    transform: translateY(-1px) rotate(-45deg);
    animation: check-in 240ms cubic-bezier(0.23, 1, 0.32, 1) both;
  }
  @keyframes check-in {
    from {
      opacity: 0;
      transform: translateY(-1px) rotate(-45deg) scale(0.4);
    }
  }
  .check input:focus-visible + .check-box {
    outline: 3px solid var(--fl-ink);
    outline-offset: 2px;
  }
  .check input:checked ~ .check-label {
    color: var(--fl-ink);
    font-weight: 600;
  }
  .check-label {
    flex: 1;
    line-height: 1.35;
  }
  .check-count {
    min-width: 26px;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--fl-ground);
    font-size: 0.8rem;
    font-weight: 600;
    text-align: center;
    color: var(--fl-ink-3);
    font-variant-numeric: tabular-nums;
  }
  select {
    width: 100%;
    height: 44px;
    padding: 0 14px;
    border: 1px solid var(--fl-line);
    border-radius: 14px;
    background: var(--fl-surface);
    font: 500 0.95rem/1 var(--fl-font);
    color: var(--fl-ink);
  }
  select:focus {
    border-color: var(--fl-brand);
    outline: none;
  }

  /* Results */
  .results-bar {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 16px;
  }
  .count {
    flex: 1;
    font-weight: 600;
    color: var(--fl-ink-2);
    font-variant-numeric: tabular-nums;
  }
  .sort {
    flex-shrink: 0;
  }
  .filters-toggle {
    display: none;
    align-items: center;
    gap: 8px;
    height: 40px;
    padding: 0 16px;
    border: 1px solid var(--fl-line);
    border-radius: 999px;
    background: var(--fl-surface);
    font: 600 0.9rem/1 var(--fl-font);
    color: var(--fl-ink);
  }

  .active-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 16px;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 12px;
    border: 0;
    border-radius: 999px;
    background: var(--fl-brand-tint);
    color: var(--fl-brand-strong);
    font: 600 0.85rem/1 var(--fl-font);
  }
  .chip {
    transition: background-color 180ms var(--fl-ease), transform 180ms var(--fl-ease);
  }
  .chip:hover {
    background: #f8d2c0;
  }
  .chip:active {
    transform: scale(0.96);
  }

  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 14px;
  }
  .job {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 24px;
    padding: 22px 24px;
    background: var(--fl-surface);
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-radius);
    transition: border-color 200ms ease, box-shadow 200ms ease, transform 200ms var(--fl-ease);
  }
  .job:not(.skeleton):hover {
    border-color: transparent;
    box-shadow: var(--fl-shadow-lift);
    transform: translateY(-2px);
  }
  .job h3 {
    font: 600 1.3rem/1.2 var(--fl-display);
    letter-spacing: 0;
  }
  .job-link {
    color: var(--fl-ink);
    text-decoration: none;
  }
  .job-link::after {
    /* whole card is the click target */
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
  }
  .job-link:hover {
    color: var(--fl-ink);
  }
  .job-link:focus-visible {
    outline: none;
  }
  .job-link:focus-visible::after {
    outline: 3px solid var(--fl-ink);
    outline-offset: 2px;
  }
  .meta {
    margin-top: 10px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    font-size: 0.875rem;
    color: var(--fl-ink-3);
  }
  .meta span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .tag {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 11px;
    border-radius: 999px;
    background: var(--fl-sand);
    color: var(--fl-ink);
    font-weight: 600;
  }
  .meta .tag svg {
    color: var(--fl-clay-ink);
  }
  .desc {
    margin-top: 12px;
    max-width: 68ch;
    line-height: 1.6;
    color: var(--fl-ink-2);
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .job-side {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    justify-content: flex-start;
    gap: 16px;
    text-align: right;
  }
  .job-side .view {
    margin-top: auto;
  }
  .price {
    display: grid;
    font-size: 1.15rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .price small {
    font-size: 0.78rem;
    font-weight: 500;
    color: var(--fl-ink-3);
  }
  .view {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    font-size: 0.9rem;
    color: var(--fl-brand-strong);
    transition: gap 200ms var(--fl-ease);
  }
  .job:hover .view {
    gap: 10px;
  }

  /* Loading skeleton */
  .skeleton {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .sk {
    display: block;
    height: 12px;
    border-radius: 6px;
    background: linear-gradient(90deg, var(--fl-press) 0%, var(--fl-hover) 50%, var(--fl-press) 100%);
    background-size: 200% 100%;
    animation: shimmer 1.4s ease-in-out infinite;
  }
  .sk-title {
    height: 18px;
    width: 45%;
  }
  .sk-meta {
    width: 30%;
  }
  .sk-line {
    width: 90%;
  }
  .sk-line.short {
    width: 60%;
  }
  @keyframes shimmer {
    from {
      background-position: 200% 0;
    }
    to {
      background-position: -200% 0;
    }
  }

  /* Empty / error states */
  .state {
    display: grid;
    justify-items: center;
    gap: 10px;
    padding: 56px 24px;
    text-align: center;
    background: var(--fl-surface);
    border: 1px dashed var(--fl-line-strong);
    border-radius: var(--fl-radius);
  }
  .state-icon {
    width: 48px;
    height: 48px;
    padding: 12px;
    border-radius: 50%;
    background: var(--fl-brand-tint);
    color: var(--fl-brand-strong);
  }
  .state-icon.danger {
    background: var(--fl-danger-tint);
    color: var(--fl-danger);
  }
  .state h2 {
    font: 700 1.2rem/1.3 var(--fl-font);
  }
  .state p {
    color: var(--fl-ink-2);
    margin-bottom: 8px;
  }

  @media (max-width: 900px) {
    padding: 0 20px;
    .layout {
      grid-template-columns: 1fr;
      gap: 16px;
    }
    .filters {
      position: static;
      display: none;
    }
    .filters[data-open="true"] {
      display: block;
    }
    .filters-close {
      display: inline-flex;
    }
    .filters-done {
      display: flex;
      width: 100%;
      margin-top: 20px;
    }
    .filters-toggle {
      display: inline-flex;
    }
    .results-bar {
      flex-wrap: wrap;
    }
    .count {
      order: 3;
      flex-basis: 100%;
    }
    .sort {
      margin-left: auto;
    }
  }
  @media (max-width: 600px) {
    .head {
      flex-direction: column;
      align-items: flex-start;
    }
    .job {
      grid-template-columns: 1fr;
      gap: 14px;
      padding: 20px;
    }
    .job-side {
      flex-direction: row;
      align-items: center;
      text-align: left;
    }
    .sort .og-opt {
      padding: 0 11px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation: none !important;
      transition: none !important;
    }
  }
`;

export default JobBoard;
