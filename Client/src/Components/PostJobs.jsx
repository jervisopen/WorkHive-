import React, { useContext, useState } from "react";
import { UserContext } from "../Routing";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet";
import styled from "styled-components";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { ClayBand, Surface, useHidePreloader } from "./Shell";
import { CATEGORIES } from "../Helpers/categories";
import OptionGroup from "./OptionGroup";
import ActionButton from "./ActionButton";
import DoneCheck from "../motion/DoneCheck";
import { api } from "../Helpers/api";

const DURATIONS = ["Less than a week", "1 to 4 weeks", "1 to 3 months", "3 to 6 months", "Over 6 months"];

const EMPTY = {
  title: "", category: "", description: "", responsibilities: "", deliverables: "", skills: "", qualifications: "", instructions: "",
  experienceLevel: "", payType: "fixed", budget: "", duration: "", workplace: "remote", location: "", deadline: "", openings: "1",
};
const today = () => new Date().toISOString().slice(0, 10);
const yearOut = () => { const d = new Date(); d.setFullYear(d.getFullYear() + 1); return d.toISOString().slice(0, 10); };

const PostJobs = () => {
  useHidePreloader();
  const { state: who } = useContext(UserContext);
  const [job, setJob] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | sending | done | failed | login | side
  const [serverProblems, setServerProblems] = useState([]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setJob((j) => ({ ...j, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const pick = (name) => (value) => onChange({ target: { name, value } });

  // The same rules the server applies, checked here first so mistakes show next to their field.
  const validate = () => {
    const er = {};
    if (job.title.trim().length < 8) er.title = "Give the job a title of at least 8 characters.";
    if (!job.category) er.category = "Pick the category that fits best.";
    if (job.description.trim().length < 50) er.description = `Describe the work in at least 50 characters (${job.description.trim().length} so far).`;
    const n = Number(job.budget);
    const [min, max] = job.payType === "hourly" ? [100, 50000] : [100, 10000000];
    if (!job.budget || !Number.isFinite(n) || n < min || n > max)
      er.budget = job.payType === "hourly" ? "Set an hourly rate between ₹100 and ₹50,000." : "Set a budget between ₹100 and ₹1,00,00,000.";
    if (job.deadline && (job.deadline < today() || job.deadline > yearOut())) er.deadline = "Pick a date between today and a year from now.";
    if (job.workplace !== "remote" && job.location.trim().length < 2) er.location = "Say where the work happens.";
    const o = Number(job.openings);
    if (!Number.isInteger(o) || o < 1 || o > 50) er.openings = "Between 1 and 50.";
    return er;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const er = validate();
    setErrors(er);
    setServerProblems([]);
    if (Object.keys(er).length) {
      const first = document.querySelector(`[name="${Object.keys(er)[0]}"]`);
      if (first) first.focus();
      return;
    }
    setStatus("sending");
    const r = await api("POST", "/Jobs", { ...job, title: job.title.trim(), description: job.description.trim() });
    if (r.status === 401) return setStatus("login");
    if (r.status === 403) return setStatus("side");
    if (r.status === 422) {
      setServerProblems((r.data && r.data.problems) || [r.error]);
      return setStatus("idle");
    }
    if (!r.ok) return setStatus("failed");
    setStatus("done");
  };

  const err = (k) => errors[k] && <span className="fl-error" id={`pj-${k}-err`}>{errors[k]}</span>;
  const aria = (k) => ({ "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `pj-${k}-err` : undefined });

  return (
    <>
      <Helmet>
        <title>Post a job – WorkHive</title>
      </Helmet>
      <Navbar />
      <Surface>
        <ClayBand
          narrow
          art="post"
          title="Post a job"
          lede="Pin it to the board once. Freelancers browsing Find jobs will see it, with its budget and timeline."
        />

        <div className="fl-wrap narrow">
          {who === "freelancer" || status === "side" ? (
            <div className="fl-state">
              <h2>Jobs are posted from client accounts.</h2>
              <p>You're signed in as a freelancer. To hire someone, log out and log in (or sign up) on the Client side.</p>
              <Form as="div" className="done-actions">
                <Link to="/FindJobs" className="fl-btn fl-btn-ink">
                  Find work instead
                </Link>
                <Link to="/Logout" className="fl-btn fl-btn-line">
                  Log out
                </Link>
              </Form>
            </div>
          ) : status === "done" ? (
            <div className="fl-state">
              <span className="done-mark" aria-hidden>
                <DoneCheck size={26} stroke={2.6} delay={0.2} />
              </span>
              <h2>Your job is posted.</h2>
              <p>“{job.title.trim()}” is now on the job board for freelancers to find.</p>
              <Form as="div" className="done-actions">
                <Link to="/FindJobs" className="fl-btn fl-btn-ink">
                  See it on Find Jobs
                </Link>
                <button
                  type="button"
                  className="fl-btn fl-btn-line"
                  onClick={() => {
                    setJob(EMPTY);
                    setStatus("idle");
                  }}
                >
                  Post another job
                </button>
              </Form>
            </div>
          ) : (
            <Form className="fl-card" onSubmit={onSubmit} noValidate>
              <h2 className="part">The job</h2>
              <div className="fl-field" data-invalid={!!errors.title}>
                <label htmlFor="pj-title">Job title</label>
                <input id="pj-title" name="title" maxLength={120} value={job.title} onChange={onChange} placeholder="e.g. Logo and brand kit for a bakery" {...aria("title")} />
                {err("title")}
              </div>
              <div className="fl-field">
                <OptionGroup legend="Category" name="category" value={job.category} onChange={pick("category")} options={CATEGORIES.map(({ name }) => name)} invalid={!!errors.category} describedBy={errors.category ? "pj-category-err" : undefined} />
                {err("category")}
              </div>
              <div className="fl-field" data-invalid={!!errors.description}>
                <label htmlFor="pj-description">Describe the work</label>
                <textarea id="pj-description" name="description" rows={6} maxLength={8000} value={job.description} onChange={onChange} placeholder="What needs doing, why, and what a finished job looks like." {...aria("description")} />
                {err("description")}
              </div>
              <div className="fl-field">
                <label htmlFor="pj-responsibilities">Responsibilities</label>
                <textarea id="pj-responsibilities" name="responsibilities" rows={4} maxLength={4000} value={job.responsibilities} onChange={onChange} placeholder="What the freelancer will be in charge of." />
              </div>
              <div className="fl-field">
                <label htmlFor="pj-deliverables">What to deliver</label>
                <textarea id="pj-deliverables" name="deliverables" rows={3} maxLength={3000} value={job.deliverables} onChange={onChange} placeholder="e.g. Logo in SVG and PNG, a one-page brand guide, and the source files." />
              </div>

              <h2 className="part">Who you need</h2>
              <div className="fl-field">
                <label htmlFor="pj-skills">Skills needed</label>
                <input id="pj-skills" name="skills" value={job.skills} onChange={onChange} placeholder="Comma separated, e.g. Illustrator, Branding" />
                <span className="hint">Up to 15.</span>
              </div>
              <OptionGroup
                legend="Experience level"
                name="experienceLevel"
                value={job.experienceLevel}
                onChange={pick("experienceLevel")}
                options={[
                  { value: "", label: "Any" },
                  { value: "entry", label: "Entry level" },
                  { value: "intermediate", label: "Intermediate" },
                  { value: "expert", label: "Expert" },
                ]}
                size="sm"
              />
              <div className="fl-field">
                <label htmlFor="pj-qualifications">Nice to have</label>
                <textarea id="pj-qualifications" name="qualifications" rows={3} maxLength={2000} value={job.qualifications} onChange={onChange} placeholder="Preferred qualifications or experience." />
              </div>

              <h2 className="part">Pay and timing</h2>
              <OptionGroup
                legend="How you'll pay"
                name="payType"
                value={job.payType}
                onChange={pick("payType")}
                options={[
                  { value: "fixed", label: "Fixed price" },
                  { value: "hourly", label: "By the hour" },
                ]}
                size="sm"
              />
              <div className="fl-pair">
                <div className="fl-field" data-invalid={!!errors.budget}>
                  <label htmlFor="pj-budget">{job.payType === "hourly" ? "Hourly rate (₹)" : "Budget (₹)"}</label>
                  <input id="pj-budget" name="budget" type="number" inputMode="numeric" min="100" value={job.budget} onChange={onChange} placeholder={job.payType === "hourly" ? "e.g. 800" : "e.g. 8000"} {...aria("budget")} />
                  {err("budget")}
                </div>
                <div className="fl-field" data-invalid={!!errors.openings}>
                  <label htmlFor="pj-openings">Freelancers needed</label>
                  <input id="pj-openings" name="openings" type="number" min="1" max="50" value={job.openings} onChange={onChange} {...aria("openings")} />
                  {err("openings")}
                </div>
              </div>
              <OptionGroup
                legend="How long will it take?"
                name="duration"
                value={job.duration}
                onChange={pick("duration")}
                options={[{ value: "", label: "Not sure yet" }, ...DURATIONS.map((d) => ({ value: d, label: d }))]}
                size="sm"
              />
              <div className="fl-field" data-invalid={!!errors.deadline}>
                <label htmlFor="pj-deadline">Take proposals until</label>
                <input id="pj-deadline" name="deadline" type="date" min={today()} max={yearOut()} value={job.deadline} onChange={onChange} {...aria("deadline")} />
                <span className="hint">Leave empty to keep it open until you hire.</span>
                {err("deadline")}
              </div>

              <h2 className="part">Where</h2>
              <OptionGroup
                legend="Where the work happens"
                name="workplace"
                value={job.workplace}
                onChange={pick("workplace")}
                options={[
                  { value: "remote", label: "Remote" },
                  { value: "hybrid", label: "Hybrid" },
                  { value: "onsite", label: "On site" },
                ]}
                size="sm"
              />
              {job.workplace !== "remote" && (
                <div className="fl-field" data-invalid={!!errors.location}>
                  <label htmlFor="pj-location">Location</label>
                  <input id="pj-location" name="location" value={job.location} onChange={onChange} placeholder="e.g. Salt Lake, Kolkata" {...aria("location")} />
                  {err("location")}
                </div>
              )}
              <div className="fl-field">
                <label htmlFor="pj-instructions">Anything else freelancers should know</label>
                <textarea id="pj-instructions" name="instructions" rows={3} maxLength={2000} value={job.instructions} onChange={onChange} placeholder="e.g. Mention your favourite logo you've made in your proposal." />
              </div>

              {serverProblems.length > 0 && (
                <div className="fl-notice" role="alert">
                  The job wasn't posted. Please fix: {serverProblems.join("; ")}.
                </div>
              )}
              {status === "login" && (
                <p className="fl-notice" role="alert">
                  Log in as a client to post a job, so the proposals can reach you.{" "}
                  <Link to="/Login?as=client&next=/FindJobs/PostJobs" className="fl-link">
                    Log in
                  </Link>
                </p>
              )}
              {status === "failed" && (
                <p className="fl-notice" role="alert">
                  We couldn't post your job. Check your connection and try again.
                </p>
              )}

              <div className="submit-row">
                <ActionButton type="submit" busy={status === "sending"} busyLabel="Posting your job">
                  Post job
                </ActionButton>
                <Link to="/FindJobs" className="fl-link">
                  Cancel
                </Link>
              </div>
            </Form>
          )}
        </div>
      </Surface>
      <Footer />
    </>
  );
};

const Form = styled.form`
  display: grid;
  gap: 24px;

  .part {
    margin-top: 12px;
    padding-top: 22px;
    border-top: 1px solid var(--fl-line);
    font: 700 1.3rem/1.2 var(--fl-display);
    letter-spacing: 0;
  }
  .part:first-child {
    margin-top: 0;
    padding-top: 0;
    border-top: 0;
  }

  .fl-pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
  }
  .submit-row {
    display: flex;
    align-items: center;
    gap: 20px;
  }
  &.done-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 8px;
  }
  @media (max-width: 600px) {
    .fl-pair {
      grid-template-columns: 1fr;
    }
  }
`;

export default PostJobs;
