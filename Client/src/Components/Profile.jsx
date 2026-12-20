import React, { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet";
import styled from "styled-components";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import { UserContext } from "../Routing";
import Navbar from "./Navbar";
import Footer from "./Footer";
import OptionGroup from "./OptionGroup";
import ActionButton from "./ActionButton";
import { ClayBand, Surface, useHidePreloader } from "./Shell";
import { Avatar } from "./People";
import { api } from "../Helpers/api";
import DeleteAccount from "./DeleteAccount";

// Your profile: what other people see about you, and the private account details only you see.
// Freelancers fill in the things a client checks before hiring; clients fill in who they are.

const ENTRY_KINDS = {
  portfolio: {
    title: "Portfolio",
    hint: "Real projects you did: what it was, your part in it, and a link if it's online.",
    add: "Add a project",
    max: 12,
    fields: [
      ["title", "Project title", "e.g. Online ordering for a bakery"],
      ["role", "Your role", "e.g. Sole developer"],
      ["year", "Year", "2025", "short"],
      ["skills", "Skills used (comma separated)", "React, Stripe"],
      ["link", "Link (https://…)", "https://"],
      ["description", "What you did", "The problem, what you built, and how it turned out.", "long"],
    ],
  },
  experience: {
    title: "Experience",
    add: "Add experience",
    max: 12,
    fields: [
      ["title", "Role", "e.g. Frontend developer"],
      ["org", "Company or client", "e.g. Shopkeep"],
      ["from", "From", "2022", "short"],
      ["to", "To (empty if current)", "2025", "short"],
      ["description", "What you did", "", "long"],
    ],
  },
  education: {
    title: "Education",
    add: "Add education",
    max: 8,
    fields: [
      ["degree", "Degree or course", "e.g. B.Sc. Computer Science"],
      ["school", "School", "e.g. University of Pune"],
      ["from", "From", "2018", "short"],
      ["to", "To", "2021", "short"],
    ],
  },
  certifications: {
    title: "Certifications",
    hint: "Shown as added by you. Add a link where people can check it.",
    add: "Add a certification",
    max: 12,
    fields: [
      ["name", "Certification", "e.g. AWS Cloud Practitioner"],
      ["issuer", "Issued by", "e.g. Amazon Web Services"],
      ["year", "Year", "2024", "short"],
      ["url", "Link to check it (https://…)", "https://"],
    ],
  },
};

const toForm = (me) => {
  const p = me.profile || {};
  const join = (a) => (Array.isArray(a) ? a.join(", ") : a || "");
  return {
    headline: p.headline || "",
    about: p.about || "",
    location: p.location || "",
    timezone: p.timezone || "",
    languages: join(p.languages),
    skills: join(p.skills),
    rate: p.rate ? String(p.rate / 100) : "",
    rateType: p.rateType || "hourly",
    availability: p.availability || "",
    hoursPerWeek: p.hoursPerWeek != null ? String(p.hoursPerWeek) : "",
    kind: p.kind || "individual",
    company: { name: "", industry: "", size: "", website: "", ...(p.company || {}) },
    portfolio: (p.portfolio || []).map((w) => ({ ...w, skills: join(w.skills) })),
    experience: p.experience || [],
    education: p.education || [],
    certifications: p.certifications || [],
  };
};

function EntryList({ kind, items, onChange, errorFor }) {
  const spec = ENTRY_KINDS[kind];
  const set = (i, k, v) => onChange(items.map((e, j) => (j === i ? { ...e, [k]: v } : e)));
  return (
    <fieldset className="entries">
      <legend>{spec.title}</legend>
      {spec.hint && <p className="hint">{spec.hint}</p>}
      {items.map((e, i) => (
        <div key={i} className="entry">
          <div className="entry-grid">
            {spec.fields.map(([k, label, ph, size]) => {
              const id = `${kind}-${i}-${k}`;
              const error = errorFor && errorFor(id);
              const a11y = { "aria-invalid": Boolean(error), "aria-describedby": error ? `${id}-err` : undefined };
              return (
                <div key={k} className={`fl-field ${size || ""}`}>
                  <label htmlFor={id}>{label}</label>
                  {size === "long" ? (
                    <textarea id={id} value={e[k] || ""} placeholder={ph} onChange={(ev) => set(i, k, ev.target.value)} {...a11y} />
                  ) : (
                    <input id={id} value={e[k] || ""} placeholder={ph} onChange={(ev) => set(i, k, ev.target.value)} {...a11y} />
                  )}
                  {error && (
                    <span className="fl-error" id={`${id}-err`} role="alert">
                      {error}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <button type="button" className="fl-btn fl-btn-line remove" onClick={() => onChange(items.filter((_, j) => j !== i))}>
            <FiTrash2 aria-hidden /> Remove
          </button>
        </div>
      ))}
      {items.length < spec.max && (
        <button type="button" className="fl-btn fl-btn-line add" onClick={() => onChange([...items, {}])}>
          <FiPlus aria-hidden /> {spec.add}
        </button>
      )}
    </fieldset>
  );
}

const Field = ({ id, label, hint, error, children }) => (
  <div className="fl-field">
    <label htmlFor={id}>{label}</label>
    {children}
    {error ? (
      <span className="fl-error" id={`${id}-err`} role="alert">
        {error}
      </span>
    ) : (
      hint && <span className="hint" id={`${id}-hint`}>{hint}</span>
    )}
  </div>
);

// Matches the server: empty, or a full web address.
const LINK_ERROR = "This isn't a web address. Paste the full link, starting with https://";
const linkOk = (v) => !String(v || "").trim() || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(String(v).trim());

// The first field that would be refused on save, as the id of its input.
const firstProblem = (form, isFreelancer, isClient) => {
  if (isFreelancer) {
    const rate = rateProblem(form.rate);
    if (rate) return { field: "pf-rate", error: rate };
    for (const [kind, key] of [["portfolio", "link"], ["certifications", "url"]]) {
      const i = (form[kind] || []).findIndex((e) => !linkOk(e[key]));
      if (i >= 0) return { field: `${kind}-${i}-${key}`, error: LINK_ERROR };
    }
  }
  if (isClient && !linkOk(form.company && form.company.website)) return { field: "pf-web", error: LINK_ERROR };
  return null;
};
// The server names fields with dots ("portfolio.0.link"); the page's inputs use dashes.
const fieldId = (f) => (f === "rate" ? "pf-rate" : f === "company.website" ? "pf-web" : String(f || "").replace(/\./g, "-"));

// Matches the server: empty, or a whole rupee amount (paise allowed) from ₹100 to ₹10,00,000.
const RATE_ERROR = "Enter a rate between ₹100 and ₹10,00,000, or leave it empty.";
const rateProblem = (v) => {
  const s = String(v || "").replace(/[,₹\s]/g, "");
  if (!s) return null;
  const n = Number(s);
  return /^\d+(\.\d{1,2})?$/.test(s) && n >= 100 && n <= 1000000 ? null : RATE_ERROR;
};

const Profile = () => {
  useHidePreloader();
  const { dispatch } = useContext(UserContext);
  const [me, setMe] = useState(null);
  const [form, setForm] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ok | signed-out | error
  const [save, setSave] = useState({ state: "idle" }); // idle | saving | saved | failed

  useEffect(() => {
    api("GET", "/profile").then((r) => {
      if (r.status === 401) return setStatus("signed-out");
      if (!r.ok) return setStatus("error");
      setMe(r.data);
      setForm(toForm(r.data));
      setStatus("ok");
      dispatch({ type: "USER", payload: r.data.role || true });
    });
  }, [dispatch]);

  const isClient = me && me.role === "client";
  const errorFor = (id) => (save.state === "failed" && save.field === id ? save.error : null);
  const rateError = errorFor("pf-rate");
  const isFreelancer = me && me.role !== "client";
  const set = (k) => (e) => {
    const v = e && e.target ? e.target.value : e;
    setForm((f) => ({ ...f, [k]: v }));
    setSave({ state: "idle" });
  };
  const setCompany = (k) => (e) => {
    setForm((f) => ({ ...f, company: { ...f.company, [k]: e.target.value } }));
    setSave({ state: "idle" });
  };

  const onSave = async (e) => {
    e.preventDefault();
    const problem = firstProblem(form, isFreelancer, isClient);
    if (problem) {
      setSave({ state: "failed", ...problem });
      document.getElementById(problem.field)?.focus();
      return;
    }
    setSave({ state: "saving" });
    const r = await api("PUT", "/me/profile", form);
    if (!r.ok) {
      const field = r.data && r.data.field ? fieldId(r.data.field) : undefined;
      setSave({ state: "failed", error: r.error, field });
      if (field) document.getElementById(field)?.focus();
      return;
    }
    setMe(r.data);
    setForm(toForm(r.data));
    setSave({ state: "saved" });
  };

  return (
    <>
      <Helmet>
        <title>Your profile – WorkHive</title>
      </Helmet>
      <Navbar />
      <Surface>
        {status === "ok" ? (
          <ClayBand
            art="profile"
            title={
              <div className="who">
                <Avatar name={me.name} size={64} />
                <h1>{me.name}</h1>
              </div>
            }
            lede={
              isClient
                ? "Tell freelancers who they'd be working for. This is what they see before they send you a proposal."
                : "This is what clients see before they hire you. The more real detail, the easier the yes."
            }
          >
            <Link to={`/people/${me._id}`} className="fl-btn fl-btn-line">
              See your public profile
            </Link>
          </ClayBand>
        ) : (
          <ClayBand art="profile" title="Your profile" />
        )}

        <Body className="fl-wrap narrow">
          {status === "loading" && (
            <div className="fl-card" aria-busy="true">
              <span className="fl-sk" style={{ width: "40%", marginBottom: 16 }} />
              <span className="fl-sk" style={{ width: "70%" }} />
            </div>
          )}
          {status === "signed-out" && (
            <div className="fl-state">
              <h2>Log in to see your profile.</h2>
              <Link to="/Login" className="fl-btn fl-btn-ink">
                Log in
              </Link>
            </div>
          )}
          {status === "error" && (
            <div className="fl-state">
              <h2>We couldn't load your profile.</h2>
              <p>Check your connection and try again.</p>
              <button type="button" className="fl-btn fl-btn-ink" onClick={() => window.location.reload()}>
                Try again
              </button>
            </div>
          )}

          {status === "ok" && (
            <form onSubmit={onSave} noValidate>
              <section className="fl-card">
                <h2>{isClient ? "Who you are" : "Your work"}</h2>
                {isClient && (
                  <OptionGroup
                    legend="Hiring as"
                    name="kind"
                    value={form.kind}
                    onChange={set("kind")}
                    options={[
                      { value: "individual", label: "An individual" },
                      { value: "company", label: "A company" },
                    ]}
                    size="sm"
                  />
                )}
                {isClient && form.kind === "company" && (
                  <div className="pair">
                    <Field id="pf-cname" label="Company name">
                      <input id="pf-cname" value={form.company.name} onChange={setCompany("name")} placeholder="e.g. Sweet Crumbs Bakery" />
                    </Field>
                    <Field id="pf-industry" label="Industry">
                      <input id="pf-industry" value={form.company.industry} onChange={setCompany("industry")} placeholder="e.g. Food and drink" />
                    </Field>
                    <Field id="pf-size" label="Company size">
                      <select id="pf-size" value={form.company.size} onChange={setCompany("size")}>
                        <option value="">Choose</option>
                        {["Just me", "2-10", "11-50", "51-200", "201-1000", "1000+"].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </Field>
                    <Field id="pf-web" label="Website" hint="Must start with https://" error={errorFor("pf-web")}>
                      <input
                        id="pf-web"
                        type="url"
                        value={form.company.website}
                        onChange={setCompany("website")}
                        placeholder="https://"
                        aria-invalid={Boolean(errorFor("pf-web"))}
                        aria-describedby={errorFor("pf-web") ? "pf-web-err" : "pf-web-hint"}
                      />
                    </Field>
                  </div>
                )}
                <Field id="pf-headline" label={isClient ? "One line about what you hire for" : "Headline"} hint={isClient ? "" : "What you do, for whom. Up to 100 characters."}>
                  <input id="pf-headline" maxLength={100} value={form.headline} onChange={set("headline")} placeholder={isClient ? "e.g. Family bakery hiring for web and design work" : "e.g. React developer for small shops"} />
                </Field>
                <Field id="pf-about" label="About">
                  <textarea id="pf-about" rows={6} maxLength={3000} value={form.about} onChange={set("about")} placeholder={isClient ? "What your business does and what working with you is like." : "Your experience, how you work, and what clients get."} />
                </Field>
                {isFreelancer && (
                  <>
                    <Field id="pf-skills" label="Skills" hint="Comma separated, up to 20.">
                      <input id="pf-skills" value={form.skills} onChange={set("skills")} placeholder="React, Node.js, Figma" />
                    </Field>
                    <div className="pair">
                      <Field id="pf-rate" label="Your rate (₹)" hint="₹100 to ₹10,00,000. Leave empty to hide it." error={rateError}>
                        <input
                          id="pf-rate"
                          type="number"
                          inputMode="decimal"
                          min="100"
                          max="1000000"
                          step="any"
                          value={form.rate}
                          onChange={set("rate")}
                          placeholder="e.g. 1200"
                          aria-invalid={Boolean(rateError)}
                          aria-describedby={rateError ? "pf-rate-err" : "pf-rate-hint"}
                        />
                      </Field>
                      <OptionGroup
                        legend="Charged"
                        name="rateType"
                        value={form.rateType}
                        onChange={set("rateType")}
                        options={[
                          { value: "hourly", label: "Per hour" },
                          { value: "project", label: "Per project, from" },
                        ]}
                        size="sm"
                      />
                    </div>
                    <OptionGroup
                      legend="Availability"
                      name="availability"
                      value={form.availability}
                      onChange={set("availability")}
                      options={[
                        { value: "available", label: "Available" },
                        { value: "limited", label: "Limited" },
                        { value: "unavailable", label: "Not taking work" },
                      ]}
                      size="sm"
                    />
                    <Field id="pf-hours" label="Hours a week you can give">
                      <input id="pf-hours" type="number" min="0" max="80" value={form.hoursPerWeek} onChange={set("hoursPerWeek")} placeholder="e.g. 30" />
                    </Field>
                  </>
                )}
                <div className="pair">
                  <Field id="pf-loc" label="Location">
                    <input id="pf-loc" value={form.location} onChange={set("location")} placeholder="e.g. Pune, India" />
                  </Field>
                  <Field id="pf-tz" label="Time zone">
                    <input id="pf-tz" value={form.timezone} onChange={set("timezone")} placeholder="e.g. Asia/Kolkata" list="pf-tz-list" />
                    <datalist id="pf-tz-list">
                      {["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "Europe/Berlin", "America/New_York", "America/Los_Angeles", "Australia/Sydney"].map((t) => (
                        <option key={t} value={t} />
                      ))}
                    </datalist>
                  </Field>
                </div>
                <Field id="pf-lang" label="Languages" hint="Comma separated.">
                  <input id="pf-lang" value={form.languages} onChange={set("languages")} placeholder="English, Hindi" />
                </Field>
              </section>

              {isFreelancer &&
                ["portfolio", "experience", "education", "certifications"].map((k) => (
                  <section key={k} className="fl-card">
                    <EntryList kind={k} items={form[k]} onChange={(v) => set(k)(v)} errorFor={errorFor} />
                  </section>
                ))}

              <section className="fl-card private">
                <h2>Private account details</h2>
                <p className="hint">Only you see these. They are never shown on your public profile.</p>
                <dl>
                  <div>
                    <dt>Email</dt>
                    <dd>{me.email}</dd>
                  </div>
                  <div>
                    <dt>Phone</dt>
                    <dd>{me.phone}</dd>
                  </div>
                  <div>
                    <dt>Account type</dt>
                    <dd>{isClient ? "Client" : me.role === "freelancer" ? "Freelancer" : "Not chosen yet"}</dd>
                  </div>
                </dl>
              </section>

              <div className="save-row" aria-live="polite">
                <ActionButton type="submit" busy={save.state === "saving"} busyLabel="Saving your profile">
                  Save profile
                </ActionButton>
                {save.state === "saved" && (
                  <span className="saved">
                    Saved.{" "}
                    <Link to={`/people/${me._id}`} className="fl-link">
                      See it as others do
                    </Link>
                  </span>
                )}
                {save.state === "failed" && save.field && (
                  <span className="fl-error">
                    Not saved. Fix the highlighted field above.
                  </span>
                )}
                {save.state === "failed" && !save.field && (
                  <span className="fl-error" role="alert">
                    {save.error}
                  </span>
                )}
              </div>
            </form>
          )}
          {status === "ok" && <DeleteAccount />}
        </Body>
      </Surface>
      <Footer />
    </>
  );
};

const Body = styled.div`
  form {
    display: grid;
    gap: 24px;
  }
  section.fl-card {
    display: grid;
    gap: 22px;
  }
  h2 {
    font: 700 1.35rem/1.2 var(--fl-display);
    letter-spacing: 0;
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
    align-items: start;
  }
  .hint {
    color: var(--fl-ink-2);
    font-size: 0.92rem;
  }
  fieldset.entries {
    display: grid;
    gap: 18px;
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  fieldset.entries legend {
    padding: 0;
    margin-bottom: 4px;
    font: 700 1.35rem/1.2 var(--fl-display);
  }
  .entry {
    display: grid;
    gap: 14px;
    padding: 18px;
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-radius);
    background: var(--fl-sand);
  }
  .entry-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
  }
  .entry-grid .fl-field {
    grid-column: span 2;
  }
  .entry-grid .fl-field.short {
    grid-column: span 1;
  }
  .entry-grid .fl-field.long {
    grid-column: 1 / -1;
  }
  .entry .remove {
    justify-self: start;
    height: 38px;
    font-size: 0.9rem;
  }
  .add {
    justify-self: start;
  }
  .fl-btn svg {
    margin-right: 6px;
  }
  .private dl {
    display: grid;
    margin: 0;
  }
  .private dl > div {
    display: grid;
    grid-template-columns: 140px 1fr;
    gap: 16px;
    padding: 12px 0;
    border-top: 1px solid var(--fl-line);
  }
  .private dt {
    font-weight: 600;
    color: var(--fl-ink-2);
  }
  .private dd {
    margin: 0;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .save-row {
    position: sticky;
    bottom: calc(16px + env(safe-area-inset-bottom));
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 16px;
    padding: 14px 18px;
    border-radius: var(--fl-radius);
    background: var(--fl-veil-2);
    border: 2px solid var(--fl-line-strong);
    z-index: 5;
  }
  .saved {
    font-weight: 600;
  }
  @media (max-width: 700px) {
    .pair {
      grid-template-columns: 1fr;
    }
    .entry-grid {
      grid-template-columns: 1fr 1fr;
    }
    .entry-grid .fl-field {
      grid-column: 1 / -1;
    }
    .entry-grid .fl-field.short {
      grid-column: span 1;
    }
    .private dl > div {
      grid-template-columns: 1fr;
      gap: 4px;
    }
  }
`;

export default Profile;
