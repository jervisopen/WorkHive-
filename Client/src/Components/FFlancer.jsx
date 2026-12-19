import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import styled from "styled-components";
import { FiSearch, FiCheckCircle, FiBriefcase } from "react-icons/fi";
import { ClayBand } from "./Shell";
import { Avatar, Chips, AVAILABILITY, rateLabel } from "./People";
import { api } from "../Helpers/api";

// Real freelancer accounts, newest profiles first. Searching asks the server (name, headline,
// skills). Nothing here is made up: no sample people and no ratings until real reviews exist.
const FFlancer = () => {
  const [q, setQ] = useState("");
  const [state, setState] = useState({ status: "loading", people: [] });

  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      api("GET", `/freelancers${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`).then((r) => {
        if (live) setState(r.ok ? { status: "ok", people: r.data.data } : { status: "error", people: [], error: r.error });
      });
    }, q ? 250 : 0);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const people = state.people;

  return (
    <>
      <ClayBand art="people" title="Find freelancers" lede="Real people with real profiles. Open one to see their work, skills and record before you hire." />

      <Wrap className="fl-wrap">
        <form className="search" role="search" onSubmit={(e) => e.preventDefault()}>
          <FiSearch aria-hidden />
          <label htmlFor="ff-search" className="sr-only">
            Search freelancers by name or skill
          </label>
          <input
            id="ff-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or skill, e.g. React"
            autoComplete="off"
          />
        </form>

        {state.status === "loading" ? (
          <ul className="grid" aria-busy="true" aria-label="Loading freelancers">
            {[0, 1, 2].map((i) => (
              <li key={i} className="person fl-card">
                <span className="fl-sk" style={{ width: "60%" }} />
                <span className="fl-sk" style={{ width: "80%" }} />
              </li>
            ))}
          </ul>
        ) : state.status === "error" ? (
          <div className="fl-state">
            <h2>We couldn't load freelancers.</h2>
            <p>{state.error}</p>
            <button type="button" className="fl-btn fl-btn-ink" onClick={() => setQ((x) => x + "")}>
              Try again
            </button>
          </div>
        ) : people.length === 0 ? (
          <div className="fl-state">
            {q.trim() ? (
              <>
                <h2>No freelancers match “{q.trim()}”.</h2>
                <p>Try a broader skill, like “developer” or “design”.</p>
                <button type="button" className="fl-btn fl-btn-line" onClick={() => setQ("")}>
                  Clear search
                </button>
              </>
            ) : (
              <>
                <h2>No freelancers have joined yet.</h2>
                <p>Post your job anyway: freelancers browsing the board will find it and send proposals.</p>
                <Link to="/FindJobs/PostJobs" className="fl-btn fl-btn-ink">
                  Post a job
                </Link>
              </>
            )}
          </div>
        ) : (
          <>
            <p className="count">
              {people.length} {people.length === 1 ? "freelancer" : "freelancers"}
              {q.trim() ? ` matching “${q.trim()}”` : ""}
            </p>
            <ul className="grid">
              {people.map((p) => (
                <li key={p._id}>
                  <Link to={`/people/${p._id}`} className="person fl-card">
                    <div className="who">
                      <Avatar name={p.name} size={52} />
                      <div>
                        <h3>{p.name}</h3>
                        <p className="role">{p.headline || "Freelancer"}</p>
                      </div>
                    </div>
                    <Chips items={p.skills} label="Skills" />
                    <div className="facts">
                      {p.availability && <span>{AVAILABILITY[p.availability]}</span>}
                      <span>
                        <FiBriefcase aria-hidden /> {p.completed} finished {p.completed === 1 ? "project" : "projects"}
                      </span>
                      {p.emailVerified && (
                        <span>
                          <FiCheckCircle aria-hidden /> Email confirmed
                        </span>
                      )}
                    </div>
                    <div className="price">{p.rate ? <b>{rateLabel(p.rate, p.rateType)}</b> : <span>Rate not set yet</span>}</div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Wrap>
    </>
  );
};

const Wrap = styled.div`
  .search {
    position: relative;
    display: flex;
    align-items: center;
    max-width: 640px;
  }
  .search svg {
    position: absolute;
    left: 18px;
    color: var(--fl-ink-3);
    font-size: 1.15rem;
  }
  .search input {
    width: 100%;
    height: 54px;
    padding: 0 18px 0 50px;
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-pill);
    background: var(--fl-surface);
    font: 500 1rem/1 var(--fl-font);
    color: var(--fl-ink);
  }
  .search input:focus {
    outline: none;
    border-color: var(--fl-ink);
    box-shadow: 0 0 0 3px var(--fl-hover);
  }
  .count {
    margin: 18px 0 20px;
    font-weight: 600;
    color: var(--fl-ink-2);
  }
  .grid {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 18px;
  }
  .person {
    display: grid;
    gap: 16px;
    align-content: start;
    height: 100%;
    padding: 24px;
    color: var(--fl-ink);
    text-decoration: none;
    transition: border-color 160ms var(--fl-ease), transform 160ms var(--fl-ease);
  }
  .person:hover {
    border-color: var(--fl-clay);
    transform: translateY(-2px);
  }
  .person:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: 2px;
  }
  .who {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .avatar {
    width: 56px;
    height: 56px;
    flex-shrink: 0;
    border-radius: 50%;
    object-fit: cover;
    background: var(--fl-clay-tint);
  }
  .initials {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    color: var(--fl-clay-ink);
  }
  .person h3 {
    font: 600 1.25rem/1.15 var(--fl-display);
    letter-spacing: 0;
  }
  .role {
    margin-top: 2px;
    color: var(--fl-ink-2);
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    font-size: 0.92rem;
    color: var(--fl-ink-2);
  }
  .facts span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .price {
    border-top: 1px solid var(--fl-line);
    padding-top: 14px;
    color: var(--fl-ink-2);
    font-size: 0.95rem;
  }
  .price b {
    color: var(--fl-ink);
    font-size: 1.25rem;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    margin-right: 4px;
  }
  @media (max-width: 960px) {
    .grid {
      grid-template-columns: repeat(2, 1fr);
    }
  }
  @media (max-width: 600px) {
    .grid {
      grid-template-columns: 1fr;
    }
  }
`;

export default FFlancer;
