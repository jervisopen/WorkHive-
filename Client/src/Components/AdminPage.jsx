// WorkHive admin: disputes on projects paid up front that the two sides couldn't settle.
// The server only answers accounts listed in ADMIN_EMAILS; anyone else sees "not found" here.
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Helmet } from "react-helmet";
import { Link } from "react-router-dom";
import styled from "styled-components";
import { FiAlertTriangle, FiExternalLink, FiLock } from "react-icons/fi";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { ClayBand, Surface, useHidePreloader } from "./Shell";
import { api, rupees } from "../Helpers/api";
import { Confirm, On, Pending } from "./ProjectCard";

const Links = ({ links }) =>
  links && links.length ? (
    <ul className="links">
      {links.map((l, i) => (
        <li key={i}>
          <a href={l.url} target="_blank" rel="noopener noreferrer nofollow ugc">
            <FiExternalLink aria-hidden /> {l.label ? `${l.label} · ` : ""}
            {l.url}
          </a>
        </li>
      ))}
    </ul>
  ) : null;

function Decide({ c, onDone }) {
  const id = useId();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  const held = c.held;
  const toPaise = (v) => {
    const s = String(v).replace(/[,\s₹]/g, "");
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
    const p = Math.round(Number(s) * 100);
    return p >= 0 && p <= held ? p : null;
  };
  const p = toPaise(amount);
  const check = () => {
    if (p == null) return `Enter an amount from ₹0 to ${rupees(held)}.`;
    if (note.trim().length < 10) return "Write a short reason both sides will see.";
    return "";
  };
  const decide = async () => {
    setBusy(true);
    const r = await api("POST", `/admin/disputes/${c._id}/decide`, { toFreelancer: String(p / 100), note: note.trim() });
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return r;
    }
    onDone();
    return r;
  };
  const why = check();
  return (
    <div className="decide">
      <div className="quick" role="group" aria-label="Quick choices">
        <button type="button" className="fl-btn fl-btn-line" onClick={() => setAmount(String(held / 100))}>
          All to {c.freelancer.name}
        </button>
        <button type="button" className="fl-btn fl-btn-line" onClick={() => setAmount("0")}>
          All back to {c.client.name}
        </button>
        <button type="button" className="fl-btn fl-btn-line" onClick={() => setAmount(String(Math.round(held / 200)))}>
          Half each
        </button>
      </div>
      <div className="fl-field" data-invalid={(!!error && p == null) || undefined}>
        <label htmlFor={`${id}-amt`}>To {c.freelancer.name} (₹)</label>
        <input id={`${id}-amt`} ref={ref} inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setError(""); }} placeholder={`0 to ${held / 100}`} aria-describedby={`${id}-amt-h`} />
        <span className="hint" id={`${id}-amt-h`}>
          {p != null ? `${rupees(p)} to ${c.freelancer.name}, ${rupees(held - p)} refunded to ${c.client.name} through Razorpay.` : `Out of the ${rupees(held)} held.`}
        </span>
      </div>
      <div className="fl-field">
        <label htmlFor={`${id}-note`}>Reason (both sides see it)</label>
        <textarea id={`${id}-note`} rows={2} maxLength={1000} value={note} onChange={(e) => { setNote(e.target.value); setError(""); }} />
      </div>
      {(error || why) && amount !== "" && (
        <p className="fl-error" role="alert">
          {error || why}
        </p>
      )}
      <Confirm
        label="Decide"
        question={p != null ? `Send ${rupees(p)} to ${c.freelancer.name} and refund ${rupees(held - p)} to ${c.client.name}? This can't be undone.` : "Decide?"}
        yes="Decide"
        k={`${c._id}:decide`}
        run={decide}
        disabled={busy || !!why}
      />
    </div>
  );
}

function Case({ c, onDone }) {
  const d = c.dispute || {};
  const last = c.submissions[c.submissions.length - 1];
  return (
    <li className="fl-card case">
      <h3>{c.title}</h3>
      <p className="who">
        Client <b>{c.client.name}</b> · Freelancer <b>{c.freelancer.name}</b> · {rupees(c.amount)} paid, {rupees(c.advanceAmount)} advance released, <b>{rupees(c.held)} held</b>
      </p>
      <div className="callout">
        <p className="c-head">
          <FiAlertTriangle aria-hidden /> Opened by the {d.openedBy} on <On d={d.openedAt} />
          {d.decideAfter && (
            <>
              {" "}
              · {new Date(d.decideAfter) > new Date() ? "they have until" : "they had until"} <On d={d.decideAfter} /> to agree
            </>
          )}
        </p>
        <p className="quote">“{d.reason}”</p>
      </div>
      {c.scope && (
        <p>
          <b>What was agreed:</b> {c.scope}
        </p>
      )}
      {last && (
        <div className="delivery">
          <p>
            <b>Latest delivery</b> (<On d={last.at} />){last.note ? `: “${last.note}”` : ""}
          </p>
          <Links links={last.links} />
          {last.finalLinks && last.finalLinks.length > 0 && (
            <>
              <p className="sub">
                <FiLock aria-hidden /> Final files (locked for the client)
              </p>
              <Links links={last.finalLinks} />
            </>
          )}
        </div>
      )}
      {c.changeRequests.length > 0 && (
        <details>
          <summary>Changes the client asked for ({c.changeRequests.length})</summary>
          <ul>
            {c.changeRequests.map((x, i) => (
              <li key={i}>
                <On d={x.at} />: “{x.note}”
              </li>
            ))}
          </ul>
        </details>
      )}
      {(d.offers || []).length > 0 && (
        <details>
          <summary>Offers between them ({d.offers.length})</summary>
          <ul>
            {d.offers.map((o, i) => (
              <li key={i}>
                The {o.by} offered {rupees(o.toFreelancer)} to the freelancer ({o.status}){o.note ? `: “${o.note}”` : ""}
              </li>
            ))}
          </ul>
        </details>
      )}
      <details>
        <summary>Their messages ({c.messages.length})</summary>
        {c.messages.length ? (
          <ol className="msgs">
            {c.messages.map((x, i) => (
              <li key={i} className={x.from}>
                <b>{x.from === "client" ? c.client.name : c.freelancer.name}</b> · <On d={x.at} />
                <br />
                {x.body}
              </li>
            ))}
          </ol>
        ) : (
          <p className="hint">They haven't messaged each other about this job.</p>
        )}
      </details>
      {d.status === "open" ? (
        <Decide c={c} onDone={onDone} />
      ) : (
        <p className="outcome">
          {d.status === "decided" ? "Decided" : "Settled by agreement"}: {rupees(d.outcome.toFreelancer)} to {c.freelancer.name}, {rupees(d.outcome.toClient)} to {c.client.name}
          {d.outcome.adminNote ? ` · “${d.outcome.adminNote}”` : ""}
        </p>
      )}
    </li>
  );
}

// Messages sent with "Write to us" on the Contact page; they're also emailed to the admins.
function SupportInbox() {
  const [items, setItems] = useState(null);
  useEffect(() => {
    api("GET", "/admin/support").then((r) => setItems(r.ok ? r.data.items : []));
  }, []);
  if (!items) return null;
  return (
    <>
      <h2>Support messages ({items.length})</h2>
      {items.length ? (
        <ul className="cases">
          {items.map((r) => (
            <li key={r._id} className="case">
              <p>
                <b>{r.topic}</b> · {r.name} · <a href={`mailto:${r.email}`}>{r.email}</a> · {new Date(r.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                {!r.emailed && " · not emailed"}
              </p>
              <p style={{ whiteSpace: "pre-wrap" }}>{r.message}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">No support messages yet.</p>
      )}
    </>
  );
}

export default function AdminPage() {
  useHidePreloader();
  const [data, setData] = useState(null);
  const [state, setState] = useState("loading");
  const load = useCallback(async () => {
    const r = await api("GET", "/admin/disputes");
    if (r.ok) {
      setData(r.data);
      setState("ready");
    } else setState(r.status === 401 ? "signin" : r.status === 404 || r.status === 403 ? "notadmin" : "error");
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return (
    <>
      <Helmet>
        <title>Disputes – WorkHive</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <Navbar />
      <Surface>
        <ClayBand
          art="job"
          title="Disputes"
          lede={state === "ready" || state === "loading" ? "Projects paid up front where the client and freelancer couldn't agree. You decide how the held part is split." : "Where WorkHive's admin settles disputes."}
        />
        <Pending.Provider value={null}>
          <Page className="fl-wrap">
            {state === "loading" && <p className="hint">Loading…</p>}
            {state === "signin" && (
              <div className="gate">
                <FiLock aria-hidden />
                <div>
                  <h2>Log in first</h2>
                  <p>This page is for WorkHive's admin. Log in with the admin account to see it.</p>
                  <Link className="fl-btn fl-btn-ink" to="/Login">Log in</Link>
                </div>
              </div>
            )}
            {state === "notadmin" && (
              <div className="gate">
                <FiLock aria-hidden />
                <div>
                  <h2>You're not an admin</h2>
                  <p>Only WorkHive's admin can see and decide disputes. If you're in a dispute, you'll find it on your project in the dashboard.</p>
                  <Link className="fl-btn fl-btn-ink" to="/Dashboard">Go to your dashboard</Link>
                </div>
              </div>
            )}
            {state === "error" && (
              <p role="alert">
                Disputes couldn't be loaded. <button type="button" className="fl-btn fl-btn-line" onClick={load}>Try again</button>
              </p>
            )}
            {state === "ready" && (
              <>
                <h2>Open ({data.open.length})</h2>
                {data.open.length ? (
                  <ul className="cases">
                    {data.open.map((c) => (
                      <Case key={c._id} c={c} onDone={load} />
                    ))}
                  </ul>
                ) : (
                  <p className="hint">No open disputes.</p>
                )}
                {data.closed.length > 0 && (
                  <>
                    <h2>Recently closed</h2>
                    <ul className="cases">
                      {data.closed.map((c) => (
                        <Case key={c._id} c={c} onDone={load} />
                      ))}
                    </ul>
                  </>
                )}
                <SupportInbox />
              </>
            )}
          </Page>
        </Pending.Provider>
      </Surface>
      <Footer />
    </>
  );
}

const Page = styled.div`
  display: grid;
  gap: 16px;
  padding-block: 24px 48px;
  .gate {
    display: flex;
    gap: 16px;
    align-items: flex-start;
    max-width: 560px;
    padding: 20px;
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-radius);
    background: var(--fl-surface);
  }
  .gate > svg {
    flex: none;
    width: 28px;
    height: 28px;
    margin-top: 2px;
    color: var(--fl-clay);
  }
  .gate h2 {
    margin: 0 0 6px;
  }
  .gate p {
    margin: 0 0 14px;
    color: var(--fl-ink-2);
  }
  h2 {
    margin: 8px 0 0;
  }
  .cases {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 16px;
  }
  .case {
    display: grid;
    gap: 10px;
    padding: 18px;
    min-width: 0;
  }
  .case h3 {
    margin: 0;
  }
  .who,
  .case p {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .callout {
    padding: 12px 14px;
    border-radius: 12px;
    background: var(--fl-honey-soft, #fff4d6);
  }
  .c-head {
    display: flex;
    gap: 6px;
    align-items: center;
    flex-wrap: wrap;
    font-weight: 700;
    margin: 0 0 4px;
  }
  .links {
    list-style: none;
    margin: 4px 0 0;
    padding: 0;
    display: grid;
    gap: 4px;
  }
  .links a {
    overflow-wrap: anywhere;
  }
  .sub {
    display: flex;
    gap: 6px;
    align-items: center;
    margin-top: 8px !important;
    font-weight: 700;
  }
  .msgs {
    list-style: none;
    padding: 0;
    margin: 8px 0 0;
    display: grid;
    gap: 8px;
    max-height: 320px;
    overflow: auto;
  }
  .msgs li {
    padding: 8px 10px;
    border-radius: 10px;
    background: var(--fl-surface, rgba(0, 0, 0, 0.04));
    overflow-wrap: anywhere;
  }
  .decide {
    display: grid;
    gap: 10px;
    border-top: 1px solid var(--fl-line, rgba(0, 0, 0, 0.1));
    padding-top: 12px;
  }
  .quick {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .outcome {
    font-weight: 700;
  }
`;
