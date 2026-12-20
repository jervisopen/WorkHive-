// Hiring with milestone payments: the client splits the proposal's price into milestones and sends
// it as an offer. Nothing is paid here; each milestone is paid later, after the freelancer accepts.
// The server checks everything again (POST /payments/offers): the totals, the cap, the proposal.
import React, { useId, useMemo, useRef, useState } from "react";
import { FiPlus, FiX } from "react-icons/fi";
import { rupees } from "../Helpers/api";
import styled from "styled-components";
import ActionButton from "./ActionButton";

const toPaise = (v) => {
  const s = String(v || "").replace(/[,\s₹]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [w, f = ""] = s.split(".");
  return Number(w) * 100 + Number((f + "00").slice(0, 2));
};
// the same rounding the server uses: basis points, half up
const commissionOf = (paise, bps) => Math.floor((paise * bps + 5000) / 10000);

export default function OfferForm(props) {
  return props.pay.model === "p_collect" ? <UpfrontOffer {...props} /> : <MilestoneOffer {...props} />;
}

// Pay up front: one payment for the whole price; the advance is what the freelancer set in the
// proposal. The client only adds what's included; the server builds the payment from the proposal.
function UpfrontOffer({ proposal, freelancerName, pay, onSend, onCancel, busy }) {
  const uid = useId();
  const [scope, setScope] = useState("");
  const [revisions, setRevisions] = useState(1);
  const total = proposal.amount;
  const pct = Math.min(50, Math.max(10, proposal.advancePct || 30));
  const advance = Math.round((total * pct) / 10000) * 100;
  const tooBig = total > pay.maxMilestone;
  const submit = async (e) => {
    e.preventDefault();
    if (tooBig) return;
    await onSend({ proposal: proposal._id, terms: { scope: scope.trim(), revisionsAllowed: revisions } });
  };
  return (
    <Form className="offer-form" onSubmit={submit} noValidate aria-labelledby={`${uid}-h`}>
      <h4 id={`${uid}-h`}>Offer to {freelancerName}, paid up front</h4>
      <dl className="upfront">
        <div>
          <dt>You pay first</dt>
          <dd>{rupees(total)}</dd>
        </div>
        <div>
          <dt>{freelancerName}'s advance ({pct}%)</dt>
          <dd>{rupees(advance)}</dd>
        </div>
        <div>
          <dt>Released when you approve</dt>
          <dd>{rupees(total - advance)}</dd>
        </div>
      </dl>
      <p className="hint">
        After {freelancerName} accepts, you pay the whole {rupees(total)} through {pay.providerName}. WorkHive holds it: the advance goes to {freelancerName} straight away so they can start, and the rest when you approve the work. You review the preview first. The remaining balance is due for automatic release after seven days if you take no action. A revision request pauses the deadline, and a dispute freezes the balance. Final file links open on release.
      </p>
      {tooBig && <p className="fl-error" role="alert">{`A project paid through WorkHive can be at most ${rupees(pay.maxMilestone)}. Hire without paying through WorkHive instead.`}</p>}
      <div className="fl-field">
        <label htmlFor={`${uid}-scope`}>What's included (optional)</label>
        <textarea id={`${uid}-scope`} rows={2} maxLength={4000} value={scope} onChange={(e) => setScope(e.target.value)} placeholder="The work, what you'll receive, and how many rounds of changes." />
      </div>
      <div className="fl-field">
        <label htmlFor={`${uid}-revisions`}>Included revision rounds</label>
        <select id={`${uid}-revisions`} value={revisions} onChange={(e) => setRevisions(Number(e.target.value))}>
          {Array.from({ length: 11 }, (_, n) => <option key={n} value={n}>{n} {n === 1 ? "round" : "rounds"}</option>)}
        </select>
        <p className="hint">The freelancer agrees to this limit when accepting the offer. Unresolved problems can be raised through a dispute.</p>
      </div>
      <div className="row">
        <ActionButton type="submit" busy={busy} busyLabel="Sending the offer" disabled={tooBig}>
          Send the offer
        </ActionButton>
        <button type="button" className="fl-btn fl-btn-line" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </Form>
  );
}

function MilestoneOffer({ proposal, freelancerName, jobTitle, pay, onSend, onCancel, busy }) {
  const uid = useId();
  const total = proposal.amount;
  const [rows, setRows] = useState([{ title: jobTitle ? `${jobTitle}` : "", amount: String(total / 100) }]);
  const [scope, setScope] = useState("");
  const [error, setError] = useState("");
  const firstRef = useRef(null);

  const parsed = rows.map((r) => toPaise(r.amount));
  const sum = parsed.reduce((n, p) => n + (p || 0), 0);
  const left = total - sum;
  const fee = useMemo(() => parsed.reduce((n, p) => n + (p ? commissionOf(p, pay.commissionBps) : 0), 0), [parsed, pay.commissionBps]);
  const pct = pay.commissionBps / 100;

  const set = (i, k) => (e) => {
    const next = rows.slice();
    next[i] = { ...next[i], [k]: e.target.value };
    setRows(next);
    if (error) setError("");
  };
  const add = () => rows.length < 10 && setRows([...rows, { title: "", amount: left > 0 ? String(left / 100) : "" }]);
  const remove = (i) => setRows(rows.filter((_, j) => j !== i));

  const submit = async (e) => {
    e.preventDefault();
    const bad = rows.findIndex((r, i) => !r.title.trim() || !parsed[i]);
    if (bad >= 0) return setError(`Give milestone ${bad + 1} a title and a price.`);
    const over = parsed.findIndex((p) => p > pay.maxMilestone);
    if (over >= 0) return setError(`Milestone ${over + 1} is over ${rupees(pay.maxMilestone)}, the most one milestone can be.`);
    if (left !== 0) return setError(`The milestones add up to ${rupees(sum)}, but the proposal is for ${rupees(total)}. Make them add up exactly.`);
    setError("");
    await onSend({ proposal: proposal._id, milestones: rows.map((r) => ({ title: r.title.trim(), amount: r.amount })), terms: { scope: scope.trim() } });
  };

  return (
    <Form className="offer-form" onSubmit={submit} noValidate aria-labelledby={`${uid}-h`}>
      <h4 id={`${uid}-h`}>Offer to {freelancerName}, paid by milestone</h4>
      <p className="hint">
        Split the {rupees(total)} into milestones. After {freelancerName} accepts, you pay each milestone through {pay.providerName}
        {pay.model === "f1_direct"
          ? `, straight into ${freelancerName}'s own account there. WorkHive never holds the money.`
          : `, which holds ${freelancerName}'s share until you approve that milestone's work. WorkHive never holds the money.`}
      </p>
      {pay.testMoney && <p className="test-note">Test payments: nothing real is charged or paid out.</p>}

      <div className="fl-field">
        <label htmlFor={`${uid}-scope`}>What's included (optional)</label>
        <textarea id={`${uid}-scope`} rows={2} maxLength={4000} value={scope} onChange={(e) => setScope(e.target.value)} placeholder="The work, what you'll receive, and how many rounds of changes." />
      </div>

      <ol className="ms-edit">
        {rows.map((r, i) => (
          <li key={i}>
            <div className="fl-field">
              <label htmlFor={`${uid}-t${i}`}>Milestone {i + 1}</label>
              <input id={`${uid}-t${i}`} ref={i === 0 ? firstRef : undefined} value={r.title} onChange={set(i, "title")} maxLength={120} placeholder="e.g. First draft" />
            </div>
            <div className="fl-field amt">
              <label htmlFor={`${uid}-a${i}`}>Price (₹)</label>
              <input id={`${uid}-a${i}`} value={r.amount} onChange={set(i, "amount")} inputMode="decimal" />
            </div>
            {rows.length > 1 && (
              <button type="button" className="icon-btn" onClick={() => remove(i)} aria-label={`Remove milestone ${i + 1}`}>
                <FiX aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ol>
      {rows.length < 10 && (
        <button type="button" className="fl-btn fl-btn-line add" onClick={add}>
          <FiPlus aria-hidden /> Add a milestone
        </button>
      )}

      <dl className="sums" aria-live="polite">
        <div>
          <dt>Milestones add up to</dt>
          <dd className={left === 0 ? "" : "off"}>
            {rupees(sum)} of {rupees(total)}
            {left !== 0 && <span className="diff"> ({left > 0 ? `${rupees(left)} left` : `${rupees(-left)} over`})</span>}
          </dd>
        </div>
        <div>
          <dt>You pay</dt>
          <dd>{rupees(total)}</dd>
        </div>
        <div>
          <dt>WorkHive's fee ({pct}%), from {freelancerName}'s share</dt>
          <dd>{rupees(fee)}</dd>
        </div>
        <div>
          <dt>{freelancerName} receives, before {pay.providerName}'s own charges</dt>
          <dd>{rupees(sum - fee)}</dd>
        </div>
      </dl>

      {error && (
        <p className="fl-error" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <ActionButton type="submit" busy={busy} busyLabel="Sending the offer">
          Send the offer
        </ActionButton>
        <button type="button" className="fl-btn fl-btn-line" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </Form>
  );
}

const Form = styled.form`
  display: grid;
  gap: 14px;
  margin-top: 12px;
  padding: 16px;
  border: 2px solid var(--fl-line-strong);
  border-radius: var(--fl-radius);
  background: var(--fl-ground);
  h4 {
    margin: 0;
    font: 700 1.15rem/1.2 var(--fl-display);
    letter-spacing: 0;
  }
  .hint {
    max-width: 68ch;
  }
  .fl-field textarea {
    min-height: 76px;
  }
  .upfront {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    margin: 0;
  }
  .upfront div {
    min-width: 0;
  }
  .upfront dt {
    font-size: 0.8rem;
    color: var(--fl-ink-3);
  }
  .upfront dd {
    margin: 2px 0 0;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 520px) {
    .upfront {
      grid-template-columns: 1fr;
    }
  }
  .test-note {
    margin: 0;
    padding: 8px 12px;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-sand-2);
    color: var(--fl-ink-2);
    font-size: 0.9rem;
  }
  .ms-edit {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 10px;
  }
  .ms-edit li {
    display: grid;
    grid-template-columns: 1fr 150px 50px;
    align-items: end;
    gap: 10px;
  }
  .ms-edit .amt input {
    font-variant-numeric: tabular-nums;
  }
  .icon-btn {
    display: inline-grid;
    place-items: center;
    width: 50px;
    height: 50px;
    border: 0;
    border-radius: var(--fl-radius-sm);
    background: transparent;
    color: var(--fl-ink-2);
    box-shadow: inset 0 0 0 2px var(--fl-line-strong);
    cursor: pointer;
  }
  .icon-btn:hover {
    background: var(--fl-hover);
    color: var(--fl-ink);
  }
  .icon-btn:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: 2px;
  }
  .add {
    justify-self: start;
  }
  .sums {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
    gap: 10px;
    margin: 0;
  }
  .sums div {
    padding: 10px 12px;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-field);
  }
  .sums dt {
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--fl-ink-3);
  }
  .sums dd {
    margin: 4px 0 0;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .sums dd.off {
    color: var(--fl-danger);
  }
  .diff {
    font-weight: 600;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  @media (max-width: 640px) {
    .ms-edit li {
      grid-template-columns: 1fr 104px 50px;
    }
  }
`;
