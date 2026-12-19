import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import styled from "styled-components";
import { FiExternalLink, FiMapPin, FiClock, FiGlobe } from "react-icons/fi";
import Navbar from "./Navbar";
import Footer from "./Footer";
import GoToTop from "./GoToTop";
import { ClayBand, Surface, useHidePreloader } from "./Shell";
import { Avatar, Chips, Verification, AVAILABILITY, rateLabel, monthYear, rupees } from "./People";
import { api } from "../Helpers/api";
import MessageButton from "./MessageButton";

// The profile anyone can open: what a client checks before hiring a freelancer, and what a
// freelancer checks before working for a client. Only public details; numbers come from real
// records on the server.
const PublicProfile = () => {
  useHidePreloader();
  const { id } = useParams();
  const [state, setState] = useState({ status: "loading" });
  const [meId, setMeId] = useState(null);

  useEffect(() => {
    let live = true;
    setState({ status: "loading" });
    api("GET", `/people/${id}`).then((r) => live && setState(r.ok ? { status: "ok", p: r.data } : { status: r.status === 404 ? "missing" : "error", error: r.error }));
    api("GET", "/getdata").then((r) => live && r.ok && setMeId(r.data._id));
    return () => {
      live = false;
    };
  }, [id]);

  const p = state.p;
  const isClient = p && p.role === "client";
  const displayName = p ? (isClient && p.kind === "company" && p.company && p.company.name) || p.name : "";

  return (
    <>
      <Helmet>
        <title>{p ? `${displayName} – WorkHive` : "Profile – WorkHive"}</title>
      </Helmet>
      <Navbar />
      <Surface>
        {state.status === "loading" && (
          <>
            <ClayBand art="profile" title={<span className="fl-sk" style={{ width: "50%", height: 56 }} aria-label="Loading profile" />} />
            <div className="fl-wrap">
              <span className="fl-sk" style={{ width: "70%", marginBottom: 12 }} />
              <span className="fl-sk" style={{ width: "55%" }} />
            </div>
          </>
        )}
        {(state.status === "missing" || state.status === "error") && (
          <>
            <ClayBand art="lost" title={state.status === "missing" ? "This profile doesn't exist" : "We couldn't load this profile"} />
            <div className="fl-wrap">
              <div className="fl-state">
                <p>{state.status === "missing" ? "The link may be old, or the account was removed." : state.error}</p>
                <Link to="/FindFreelancer" className="fl-btn fl-btn-ink">
                  Find freelancers
                </Link>
              </div>
            </div>
          </>
        )}
        {state.status === "ok" && (
          <>
            <ClayBand
              art={isClient ? "post" : "profile"}
              title={
                <Head>
                  <Avatar name={displayName} size={72} />
                  <div>
                    <h1>{displayName}</h1>
                    {(p.headline || (isClient && p.company && p.company.industry)) && <p className="headline">{p.headline || p.company.industry}</p>}
                  </div>
                </Head>
              }
              lede={[isClient ? (p.kind === "company" ? "Company" : "Individual client") : "Freelancer", p.location, `Member since ${monthYear(p.memberSince)}`]
                .filter(Boolean)
                .join(" · ")}
            >
              {!isClient && (!meId || String(meId) !== String(p._id)) && <MessageButton withId={p._id} label={`Message ${p.firstName || p.name.split(" ")[0]}`} className="fl-btn fl-btn-ink" />}
              {meId && String(meId) === String(p._id) && (
                <Link to={isClient ? "/FindJobs/Profile" : "/FindFreelancer/Profile"} className="fl-btn fl-btn-ink">
                  Edit your profile
                </Link>
              )}
            </ClayBand>

            <Body className="fl-wrap">
              <div className="main">
                <section>
                  <h2>About</h2>
                  {p.about ? (
                    p.about.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)
                  ) : (
                    <p className="muted">{p.firstName || p.name} hasn't written about {isClient ? "their business" : "their work"} yet.</p>
                  )}
                </section>

                {!isClient && (
                  <>
                    {p.skills.length > 0 && (
                      <section>
                        <h2>Skills</h2>
                        <Chips items={p.skills} label="Skills" />
                      </section>
                    )}
                    <section>
                      <h2>Portfolio</h2>
                      {p.portfolio.length ? (
                        <ul className="entries portfolio">
                          {p.portfolio.map((w, i) => (
                            <li key={i} className="fl-card">
                              <h3>{w.title || "Untitled project"}</h3>
                              <p className="meta">{[w.role, w.year].filter(Boolean).join(" · ")}</p>
                              {w.description && <p>{w.description}</p>}
                              <Chips items={w.skills} label="Skills used" />
                              {w.link && (
                                <a className="fl-link out" href={w.link} target="_blank" rel="noopener noreferrer nofollow">
                                  See the project <FiExternalLink aria-hidden />
                                </a>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="muted">No portfolio projects yet.</p>
                      )}
                    </section>
                    {p.experience.length > 0 && (
                      <section>
                        <h2>Experience</h2>
                        <ul className="entries">
                          {p.experience.map((e, i) => (
                            <li key={i}>
                              <h3>{[e.title, e.org].filter(Boolean).join(", ")}</h3>
                              <p className="meta">{[e.from, e.to || "now"].filter(Boolean).join(" – ")}</p>
                              {e.description && <p>{e.description}</p>}
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                    {p.education.length > 0 && (
                      <section>
                        <h2>Education</h2>
                        <ul className="entries">
                          {p.education.map((e, i) => (
                            <li key={i}>
                              <h3>{[e.degree, e.school].filter(Boolean).join(", ")}</h3>
                              <p className="meta">{[e.from, e.to].filter(Boolean).join(" – ")}</p>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                    {p.certifications.length > 0 && (
                      <section>
                        <h2>Certifications</h2>
                        <ul className="entries">
                          {p.certifications.map((c, i) => (
                            <li key={i}>
                              <h3>{c.name}</h3>
                              <p className="meta">
                                {[c.issuer, c.year].filter(Boolean).join(" · ")}
                                {c.url && (
                                  <>
                                    {" · "}
                                    <a className="fl-link" href={c.url} target="_blank" rel="noopener noreferrer nofollow">
                                      Check it
                                    </a>
                                  </>
                                )}
                              </p>
                              <p className="note">Added by {p.firstName || p.name}; not checked by WorkHive.</p>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                  </>
                )}

                {isClient && (
                  <section>
                    <h2>Open jobs</h2>
                    {p.stats.openJobs.length ? (
                      <ul className="entries jobs">
                        {p.stats.openJobs.map((j) => (
                          <li key={j._id}>
                            <Link to={`/FindJobs/${j._id}`} className="job-link">
                              <h3>{j.title}</h3>
                              <span className="meta">
                                {[j.category, j.budget ? `${rupees(j.budget)}${j.payType === "hourly" ? " / hour" : ""}` : j.price && `₹${j.price}`].filter(Boolean).join(" · ")}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted">No open jobs right now.</p>
                    )}
                  </section>
                )}

                <section>
                  <h2>Reviews</h2>
                  <p className="muted">
                    No reviews yet. Reviews appear here after finished projects, written by the {isClient ? "freelancers they hired" : "clients they worked for"}.
                  </p>
                </section>
              </div>

              <aside className="side">
                <div className="fl-card">
                  {!isClient ? (
                    <dl>
                      {p.rate ? (
                        <div>
                          <dt>Rate</dt>
                          <dd className="big">{rateLabel(p.rate, p.rateType)}</dd>
                        </div>
                      ) : null}
                      {p.availability && (
                        <div>
                          <dt>Availability</dt>
                          <dd>
                            {AVAILABILITY[p.availability]}
                            {p.hoursPerWeek ? `, about ${p.hoursPerWeek} hours a week` : ""}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt>Finished projects on WorkHive</dt>
                        <dd>{p.stats.completed}</dd>
                      </div>
                      {p.stats.active > 0 && (
                        <div>
                          <dt>Working on now</dt>
                          <dd>{p.stats.active}</dd>
                        </div>
                      )}
                    </dl>
                  ) : (
                    <dl>
                      {p.company && p.company.industry && (
                        <div>
                          <dt>Industry</dt>
                          <dd>{p.company.industry}</dd>
                        </div>
                      )}
                      {p.company && p.company.size && (
                        <div>
                          <dt>Company size</dt>
                          <dd>{p.company.size} people</dd>
                        </div>
                      )}
                      {p.company && p.company.website && (
                        <div>
                          <dt>Website</dt>
                          <dd>
                            <a className="fl-link" href={p.company.website} target="_blank" rel="noopener noreferrer nofollow">
                              {p.company.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                            </a>
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt>Jobs posted</dt>
                        <dd>{p.stats.jobsPosted}</dd>
                      </div>
                      <div>
                        <dt>Freelancers hired</dt>
                        <dd>{p.stats.hires}</dd>
                      </div>
                      <div>
                        <dt>Projects finished</dt>
                        <dd>{p.stats.completed}</dd>
                      </div>
                    </dl>
                  )}
                  <ul className="facts">
                    {p.location && (
                      <li>
                        <FiMapPin aria-hidden /> {p.location}
                      </li>
                    )}
                    {p.timezone && (
                      <li>
                        <FiClock aria-hidden /> {p.timezone.replace(/_/g, " ")}
                      </li>
                    )}
                    {p.languages.length > 0 && (
                      <li>
                        <FiGlobe aria-hidden /> {p.languages.join(", ")}
                      </li>
                    )}
                  </ul>
                </div>
                <div className="fl-card">
                  <h2 className="side-h">What we've checked</h2>
                  <Verification v={p.verification} role={p.role} completed={p.stats && p.stats.completed} />
                </div>
              </aside>
            </Body>
          </>
        )}
      </Surface>
      <GoToTop />
      <Footer />
    </>
  );
};

const Head = styled.div`
  display: flex;
  align-items: center;
  gap: 20px;
  h1 {
    overflow-wrap: anywhere;
  }
  .headline {
    margin-top: 6px;
    font-size: 1.15rem;
    font-weight: 600;
    color: var(--fl-ink-2);
  }
`;

const Body = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 56px;
  align-items: start;

  .main {
    display: grid;
    gap: 44px;
  }
  h2 {
    font: 700 1.45rem/1.2 var(--fl-display);
    letter-spacing: 0;
    margin-bottom: 14px;
  }
  .main p {
    max-width: 68ch;
    line-height: 1.7;
    margin-bottom: 12px;
  }
  .muted {
    color: var(--fl-ink-2);
  }
  .entries {
    display: grid;
    gap: 22px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .entries h3 {
    font-size: 1.08rem;
    font-weight: 700;
  }
  .entries .meta {
    margin: 2px 0 6px;
    font-size: 0.92rem;
    color: var(--fl-ink-2);
  }
  .entries .note {
    font-size: 0.85rem;
    color: var(--fl-ink-3);
  }
  .portfolio {
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 20px;
  }
  .portfolio li {
    display: grid;
    gap: 8px;
    align-content: start;
  }
  .portfolio p {
    margin: 0;
  }
  .out {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
  }
  .jobs .job-link {
    display: block;
    padding: 14px 0;
    border-bottom: 1px solid var(--fl-line);
    color: var(--fl-ink);
    text-decoration: none;
  }
  .jobs .job-link:hover h3 {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .side {
    display: grid;
    gap: 20px;
    position: sticky;
    top: 96px;
  }
  .side-h {
    font-size: 1.1rem;
  }
  dl {
    display: grid;
    gap: 16px;
    margin: 0;
  }
  dt {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--fl-ink-2);
  }
  dd {
    margin: 4px 0 0;
    font-weight: 700;
    font-size: 1.05rem;
    font-variant-numeric: tabular-nums;
  }
  dd.big {
    font-size: 1.6rem;
  }
  .facts {
    display: grid;
    gap: 8px;
    margin: 20px 0 0;
    padding: 16px 0 0;
    border-top: 1px solid var(--fl-line);
    list-style: none;
    color: var(--fl-ink-2);
  }
  .facts li {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  @media (max-width: 900px) {
    grid-template-columns: 1fr;
    gap: 32px;
    .side {
      position: static;
      order: -1;
    }
  }
`;

export default PublicProfile;
