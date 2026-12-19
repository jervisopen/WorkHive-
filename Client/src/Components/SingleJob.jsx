import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import styled from "styled-components";
import { FiArrowLeft, FiMapPin } from "react-icons/fi";
import ProposalBox from "./ProposalBox";
import Navbar from "./Navbar";
import Footer from "./Footer";
import GoToTop from "./GoToTop";
import { ClayBand, Surface, useHidePreloader } from "./Shell";
import { Avatar, Chips, Verification, monthYear, rupees } from "./People";
import { formatDate, formatPrice } from "../Helpers/categories";
import { api } from "../Helpers/api";

// Jobs posted before accounts were linked to jobs still take proposals by email, at the address
// the original "Send Proposal" button used.
const PROPOSAL_EMAIL = "sunkabhanu281202@gmail.com";

const LEVEL = { entry: "Entry level", intermediate: "Intermediate", expert: "Expert" };
const WORKPLACE = { remote: "Remote", hybrid: "Hybrid", onsite: "On site" };
const day = (d) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(d));

const Paras = ({ text }) =>
  String(text)
    .split(/\n{2,}/)
    .map((para, i) => <p key={i}>{para}</p>);

const JobDetail = () => {
  const { id } = useParams();
  const [state, setState] = useState({ status: "loading" });
  const load = useCallback(() => {
    setState({ status: "loading" });
    api("GET", `/jobs/${id}`).then((r) => setState(r.ok ? { status: "ok", job: r.data } : { status: r.status === 404 ? "missing" : "error", error: r.error }));
  }, [id]);
  useEffect(load, [load]);

  if (state.status === "loading") {
    return (
      <>
        <ClayBand title={<span className="fl-sk" style={{ width: "60%", height: 56 }} aria-label="Loading job" />} />
        <div className="fl-wrap">
          <span className="fl-sk" style={{ width: "80%", marginBottom: 12 }} />
          <span className="fl-sk" style={{ width: "65%" }} />
        </div>
      </>
    );
  }

  if (state.status !== "ok") {
    const isError = state.status === "error";
    return (
      <>
        <ClayBand art="lost" title={isError ? "We couldn't load this job" : "This job isn't available"} />
        <div className="fl-wrap">
          <div className="fl-state">
            <p>{isError ? state.error : "It may have been removed, or the link is wrong. Browse the jobs that are open right now."}</p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              {isError && (
                <button type="button" className="fl-btn fl-btn-ink" onClick={load}>
                  Try again
                </button>
              )}
              <Link to="/FindJobs" className={isError ? "fl-btn fl-btn-line" : "fl-btn fl-btn-ink"}>
                Browse jobs
              </Link>
            </div>
          </div>
        </div>
      </>
    );
  }

  const job = state.job;
  const client = job.client;
  const price = job.budget ? `${rupees(job.budget)}${job.payType === "hourly" ? " / hour" : ""}` : formatPrice(job.price);
  const category = job.category ? String(job.category).trim() : "";
  const closed = job.deadline && new Date(job.deadline) < new Date(new Date().toDateString());
  const clientName = client ? (client.kind === "company" && client.company && client.company.name) || client.name : "";

  return (
    <>
      <Helmet>
        <title>{job.title} – WorkHive</title>
      </Helmet>
      <ClayBand
        art="job"
        title={
          <div>
            <Link to="/FindJobs" className="back">
              <FiArrowLeft aria-hidden /> All jobs
            </Link>
            <h1>{job.title}</h1>
          </div>
        }
        lede={[category, clientName && `Posted by ${clientName}`, formatDate(job) && formatDate(job)].filter(Boolean).join(" · ")}
      />
      <Detail className="fl-wrap">
        <div className="main">
          <article className="fl-rule">
            <h2>About the job</h2>
            <Paras text={job.description || "No description was added."} />
          </article>
          {job.responsibilities && (
            <section>
              <h2>Responsibilities</h2>
              <Paras text={job.responsibilities} />
            </section>
          )}
          {job.deliverables && (
            <section>
              <h2>What to deliver</h2>
              <Paras text={job.deliverables} />
            </section>
          )}
          {job.skills && job.skills.length > 0 && (
            <section>
              <h2>Skills needed</h2>
              <Chips items={job.skills} label="Skills needed" />
            </section>
          )}
          {job.qualifications && (
            <section>
              <h2>Nice to have</h2>
              <Paras text={job.qualifications} />
            </section>
          )}
          {job.instructions && (
            <section>
              <h2>Instructions from the client</h2>
              <Paras text={job.instructions} />
            </section>
          )}

          {client && (
            <section className="client fl-card" aria-labelledby="client-h">
              <h2 id="client-h">About the client</h2>
              <div className="client-head">
                <Avatar name={clientName} size={52} />
                <div>
                  <h3>{clientName}</h3>
                  <p className="meta">
                    {[client.kind === "company" ? client.company.industry || "Company" : "Individual client", client.location, `Member since ${monthYear(client.memberSince)}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>
              <dl className="record">
                <div>
                  <dt>Jobs posted</dt>
                  <dd>{client.stats.jobsPosted}</dd>
                </div>
                <div>
                  <dt>Freelancers hired</dt>
                  <dd>{client.stats.hires}</dd>
                </div>
                <div>
                  <dt>Projects finished</dt>
                  <dd>{client.stats.completed}</dd>
                </div>
              </dl>
              <Verification v={client.verification} role="client" completed={client.stats && client.stats.completed} />
              <p className="meta">No reviews from freelancers yet.</p>
              <Link to={`/people/${client._id}`} className="fl-btn fl-btn-line">
                See the client's profile
              </Link>
            </section>
          )}
        </div>

        <aside className="facts fl-card" aria-label="Job details">
          <dl>
            <div>
              <dt>{job.payType === "hourly" ? "Hourly rate" : "Budget"}</dt>
              <dd className="big">{price || "To be discussed"}</dd>
              {job.payType && <span className="sub">{job.payType === "hourly" ? "Paid by the hour" : "Fixed price"}</span>}
            </div>
            {job.experienceLevel && (
              <div>
                <dt>Experience</dt>
                <dd>{LEVEL[job.experienceLevel]}</dd>
              </div>
            )}
            {job.workplace && (
              <div>
                <dt>Where</dt>
                <dd>
                  {WORKPLACE[job.workplace]}
                  {job.location && (
                    <span className="sub">
                      <FiMapPin aria-hidden /> {job.location}
                    </span>
                  )}
                </dd>
              </div>
            )}
            {job.duration && (
              <div>
                <dt>Duration</dt>
                <dd>{job.duration}</dd>
              </div>
            )}
            {job.deadline && (
              <div>
                <dt>{closed ? "Applications closed" : "Apply by"}</dt>
                <dd>{day(job.deadline)}</dd>
              </div>
            )}
            {job.openings > 1 && (
              <div>
                <dt>Freelancers needed</dt>
                <dd>{job.openings}</dd>
              </div>
            )}
            {category && (
              <div>
                <dt>Category</dt>
                <dd>
                  <Link to={`/FindJobs?category=${encodeURIComponent(category)}`} className="fl-link">
                    {category}
                  </Link>
                </dd>
              </div>
            )}
          </dl>
          {closed ? <p className="note">The client stopped taking proposals for this job.</p> : <ProposalBox job={job} legacyEmail={PROPOSAL_EMAIL} />}
        </aside>
      </Detail>
    </>
  );
};

const SingleJob = () => {
  useHidePreloader();
  return (
    <>
      <Navbar />
      <Surface>
        <JobDetail />
      </Surface>
      <GoToTop />
      <Footer />
    </>
  );
};

const Detail = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 56px;
  align-items: start;

  .main {
    display: grid;
    gap: 40px;
  }
  .main h2 {
    font: 700 1.45rem/1.2 var(--fl-display);
    letter-spacing: 0;
    margin-bottom: 14px;
  }
  .main p {
    max-width: 68ch;
    font-size: 1.08rem;
    line-height: 1.7;
    color: var(--fl-ink);
    margin-bottom: 16px;
  }
  .facts {
    position: sticky;
    top: 96px;
  }
  .sub {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
    font-size: 0.9rem;
    font-weight: 500;
    color: var(--fl-ink-2);
  }
  .note,
  .meta {
    color: var(--fl-ink-2);
    font-size: 0.95rem;
  }
  .client {
    display: grid;
    gap: 18px;
  }
  .client h2 {
    margin: 0;
  }
  .client-head {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .client-head h3 {
    font-size: 1.15rem;
    font-weight: 700;
  }
  .client .meta {
    margin: 2px 0 0;
  }
  .client .fl-btn {
    justify-self: start;
  }
  dl.record {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    margin: 0;
  }
  dl.record dd {
    font-size: 1.4rem;
    font-variant-numeric: tabular-nums;
  }
  dl {
    margin: 0 0 24px;
    display: grid;
    gap: 18px;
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
  }
  dd.big {
    font-size: 2rem;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }
  .full {
    width: 100%;
  }
  /* long labels ("Log in as a freelancer to send a proposal") wrap inside the narrow card */
  .facts .fl-btn {
    max-width: 100%;
    height: auto;
    min-height: 46px;
    padding-top: 10px;
    padding-bottom: 10px;
    white-space: normal;
    text-align: center;
    line-height: 1.25;
  }
  @media (max-width: 860px) {
    grid-template-columns: 1fr;
    gap: 32px;
    .facts {
      position: static;
      order: -1;
    }
  }
`;

export default SingleJob;
