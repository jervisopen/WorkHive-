// One project on the dashboard, seen from either side.
//
// New projects (flow 'direct') are about the work only: the client hires from a proposal, the
// freelancer submits the work with a note, and the client marks it complete or asks for changes.
// No money moves through WorkHive for them.
//
// Older projects (from before 19 Dec 2026) took a payment. They keep the controls they had (pay an unfunded one
// that already has a checkout, release, refund, call off) until they close, and say what they are.
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import { Link } from "react-router-dom";
import { FiCheck, FiClock, FiLock, FiPackage, FiRotateCcw, FiArchive, FiExternalLink } from "react-icons/fi";
import { rupees } from "../Helpers/api";
import ActionButton from "./ActionButton";
import PixelArt from "./PixelArt";
import MessageButton from "./MessageButton";
import { swap } from "../motion/tokens";
import { STATUS, isLegacy, moneyMode } from "./projectStatus";

// The full name: a first word alone can mislead ("WorkHive QA Client" would read as "WorkHive").
export const nameOf = (u) => (u ? (u.name || u.firstName || "Someone").trim() : "Someone");
const fullDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const iso = (d) => {
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? undefined : t.toISOString();
};
export const On = ({ d }) => (d ? <time dateTime={iso(d)}>{fullDate(d)}</time> : null);

// Which action is waiting on the server, so only the button that was pressed shows a spinner.
export const Pending = createContext(null);

// The last event of a type, with its position in the list.
const lastOf = (c, type) => {
  const ev = c.events || [];
  for (let i = ev.length - 1; i >= 0; i--) if (ev[i].type === type) return { ...ev[i], i };
  return null;
};

// A button that asks once before doing something you can't take back. The question takes focus
// when it opens; "Not now" or Escape puts focus back on the button that opened it.
export function Confirm({ label, question, yes, run, tone = "ink", disabled, k, icon }) {
  const [asking, setAsking] = useState(false);
  const pending = useContext(Pending);
  const focusTo = useRef(null);
  const askRef = useRef(null);
  const live = useRef(true);
  useEffect(() => () => (live.current = false), []);
  const grab = (which, selector) => (el) => {
    if (which === "ask") askRef.current = el;
    if (el && focusTo.current === which) {
      focusTo.current = null;
      const t = el.querySelector(selector);
      if (t) t.focus();
    }
  };
  const close = () => {
    focusTo.current = "ask";
    setAsking(false);
  };
  const go = () => {
    focusTo.current = "ask";
    setAsking(false);
    Promise.resolve(run()).then(() => {
      // if the button is still here and nothing else took focus, give it back
      const b = live.current && askRef.current && askRef.current.querySelector("button");
      if (b && !b.disabled && (document.activeElement === document.body || !document.activeElement)) b.focus();
    });
  };
  return (
    <AnimatePresence mode="wait" initial={false}>
      {!asking ? (
        <m.span key="ask" ref={grab("ask", "button")} className="confirm-slot" {...swap}>
          <ActionButton
            className={`fl-btn fl-btn-${tone}`}
            onClick={() => {
              focusTo.current = "sure";
              setAsking(true);
            }}
            disabled={disabled}
            busy={!!k && pending === k}
            busyLabel="Working on it"
          >
            {icon}
            {label}
          </ActionButton>
        </m.span>
      ) : (
        <m.span
          key="sure"
          ref={grab("sure", ".q")}
          className="confirm"
          role="group"
          aria-label={question}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              close();
            }
          }}
          {...swap}
        >
          <span className="q" tabIndex={-1}>
            {question}
          </span>
          <button type="button" className="fl-btn fl-btn-ink" onClick={go}>
            {yes}
          </button>
          <button type="button" className="fl-btn fl-btn-line" onClick={close}>
            Not now
          </button>
        </m.span>
      )}
    </AnimatePresence>
  );
}

// A short note form behind a button: "Ask for changes". The field takes focus when it opens and
// focus goes back to the button when it closes without sending.
function NoteForm({ id, open: openLabel, label, hint, send, sendBusy, emptyError, onSend, disabled, k }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const pending = useContext(Pending);
  const openerRef = useRef(null);
  const fieldRef = useRef(null);
  const back = useRef(false);
  useEffect(() => {
    if (open && fieldRef.current) fieldRef.current.focus();
    if (!open && back.current && openerRef.current) {
      back.current = false;
      const b = openerRef.current.querySelector("button");
      if (b) b.focus();
    }
  }, [open]);
  const close = () => {
    back.current = true;
    setOpen(false);
    setError("");
  };
  const submit = async (e) => {
    e.preventDefault();
    const text = note.trim();
    if (!text) {
      setError(emptyError);
      if (fieldRef.current) fieldRef.current.focus();
      return;
    }
    setError("");
    const r = await onSend(text);
    if (r && r.ok) {
      setNote("");
      setOpen(false);
    }
  };
  if (!open)
    return (
      <span ref={openerRef} className="confirm-slot">
        <button type="button" className="fl-btn fl-btn-line" onClick={() => setOpen(true)} disabled={disabled}>
          <FiRotateCcw aria-hidden /> {openLabel}
        </button>
      </span>
    );
  return (
    <form
      id={`${id}-form`}
      className="note-form"
      onSubmit={submit}
      noValidate
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div className="fl-field" data-invalid={!!error || undefined}>
        <label htmlFor={`${id}-note`}>{label}</label>
        <textarea
          id={`${id}-note`}
          ref={fieldRef}
          rows={3}
          maxLength={2000}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            if (error) setError("");
          }}
          aria-invalid={!!error}
          aria-describedby={`${id}-hint${error ? ` ${id}-err` : ""}`}
        />
        <span className="hint" id={`${id}-hint`}>
          {hint}
        </span>
        {error && (
          <span className="fl-error" id={`${id}-err`} role="alert">
            {error}
          </span>
        )}
      </div>
      <div className="row">
        <ActionButton type="submit" disabled={disabled} busy={pending === k} busyLabel={sendBusy}>
          {send}
        </ActionButton>
        <button type="button" className="fl-btn fl-btn-line" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// The freelancer's delivery: a note and a button. Shows the client's latest change request above it.
// The same checks the server makes, so a mistake shows before anything is sent.
export const MAX_LINKS = 5;
// n numbers the link in a list; without it (a single link field) it is "The link".
export const checkLink = (text, n) => {
  const L = n ? `Link ${n}` : "The link";
  const t = text.trim();
  if (!t) return null;
  if (t.length > 500) return `${L} is too long. Use a shorter share link.`;
  let u;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
  } catch (e) {
    return `${L} isn't a web address. Paste the full link, like https://drive.google.com/…`;
  }
  if (!/^https?:$/.test(u.protocol)) return `${L} must be a web link starting with https://.`;
  if (u.username || u.password) return `${L} has a login in it. Share a link that doesn't include a password.`;
  if (!u.hostname.includes(".") || /\s/.test(t)) return `${L} isn't a web address. Paste the full link, like https://drive.google.com/…`;
  return null;
};

// Also used by milestone projects: `send` posts { note, links } and resolves to the api result,
// `who` names the client, `sending` says it's in flight, `onCancel` adds a Cancel button.
export function SubmitWork({ c, act, busy, onDone, legacy, send, who, idKey, sending, onCancel, hintText }) {
  const pending = useContext(Pending);
  const [note, setNote] = useState("");
  const [links, setLinks] = useState([{ url: "", label: "" }]);
  const [error, setError] = useState("");
  const [badLink, setBadLink] = useState(-1);
  const noteRef = useRef(null);
  const linkRefs = useRef([]);
  const id = `sub-${idKey || c._id}`;
  const client = who || nameOf(c.client);
  const setLink = (i, key, value) => {
    setLinks((ls) => ls.map((l, j) => (j === i ? { ...l, [key]: value } : l)));
    if (error) {
      setError("");
      setBadLink(-1);
    }
  };
  const addLink = () => {
    setLinks((ls) => [...ls, { url: "", label: "" }]);
    requestAnimationFrame(() => linkRefs.current[links.length] && linkRefs.current[links.length].focus());
  };
  const removeLink = (i) => {
    setLinks((ls) => ls.filter((_, j) => j !== i));
    setBadLink(-1);
    setError("");
  };
  const showError = (text, i) => {
    setError(text);
    setBadLink(i);
    const el = i >= 0 ? linkRefs.current[i] : noteRef.current;
    if (el) el.focus();
  };
  const submit = async (e) => {
    e.preventDefault();
    const text = note.trim();
    for (let i = 0; i < links.length; i++) {
      const why = checkLink(links[i].url, i + 1);
      if (why) return showError(why, i);
    }
    const filled = links.filter((l) => l.url.trim()).map((l) => ({ url: l.url.trim(), ...(l.label.trim() ? { label: l.label.trim() } : {}) }));
    if (!filled.length && !text) return showError(`Add a link to the work, or a note telling ${client} where to find it.`, 0);
    setError("");
    setBadLink(-1);
    const r = send ? await send({ note: text, links: filled }) : await act.post(c, "submit", { note: text, links: filled });
    if (r && r.ok) onDone && onDone();
    else if (r && r.data && r.data.field === "links") showError(r.data.error || "Check the links.", typeof r.data.index === "number" ? r.data.index : 0);
  };
  return (
    <form className="note-form submit-work" onSubmit={submit} noValidate>
      <fieldset className="links-set" aria-describedby={`${id}-links-hint`}>
        <legend>Links to the work</legend>
        <p className="hint" id={`${id}-links-hint`}>
          A Google Drive or Dropbox folder, a GitHub repo, a Figma file or a live site. Set sharing so {client} can open it.
        </p>
        {links.map((l, i) => (
          <div className="link-row" key={i} data-invalid={badLink === i || undefined}>
            <div className="fl-field">
              <label htmlFor={`${id}-url-${i}`}>Link {links.length > 1 ? i + 1 : ""}</label>
              <input
                id={`${id}-url-${i}`}
                ref={(el) => (linkRefs.current[i] = el)}
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                maxLength={500}
                placeholder="https://"
                value={l.url}
                onChange={(e) => setLink(i, "url", e.target.value)}
                aria-invalid={badLink === i}
                aria-describedby={badLink === i ? `${id}-err` : undefined}
              />
            </div>
            <div className="fl-field">
              <label htmlFor={`${id}-label-${i}`}>Name (optional)</label>
              <input id={`${id}-label-${i}`} type="text" maxLength={60} placeholder="Final files" value={l.label} onChange={(e) => setLink(i, "label", e.target.value)} />
            </div>
            {links.length > 1 && (
              <button type="button" className="fl-btn fl-btn--line link-remove" onClick={() => removeLink(i)} aria-label={`Remove link ${i + 1}`}>
                Remove
              </button>
            )}
          </div>
        ))}
        {error && badLink >= 0 && (
          <p className="fl-error" id={`${id}-err`} role="alert">
            {error}
          </p>
        )}
        {links.length < MAX_LINKS && (
          <button type="button" className="fl-btn fl-btn--line link-add" onClick={addLink}>
            + Add another link
          </button>
        )}
      </fieldset>
      <div className="fl-field" data-invalid={(!!error && badLink < 0) || undefined}>
        <label htmlFor={id}>Note for {client}</label>
        <textarea
          id={id}
          ref={noteRef}
          rows={3}
          maxLength={2000}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            if (error) {
              setError("");
              setBadLink(-1);
            }
          }}
          placeholder="What you delivered, and anything they should check first."
          aria-describedby={`${id}-hint`}
        />
        <span className="hint" id={`${id}-hint`}>
          {hintText || (legacy ? `${client} opens the links, then releases the payment.` : `${client} opens the links, then marks the project complete or asks for changes.`)}
        </span>
      </div>
      {error && badLink < 0 && (
        <p className="fl-error" id={`${id}-err`} role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <ActionButton type="submit" disabled={busy} busy={sending !== undefined ? sending : pending === `${c._id}:submit`} busyLabel="Submitting your work">
          <FiPackage aria-hidden /> Submit the work
        </ActionButton>
        {onCancel && (
          <button type="button" className="fl-btn fl-btn-line" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

// The delivery's links as buttons. The site name shows next to each, so the client can see where a
// link goes before opening it.
const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch (e) {
    return "";
  }
};
export function DeliveryLinks({ links }) {
  if (!links || !links.length) return null;
  return (
    <ul className="delivery-links" aria-label="Links to the work">
      {links.map((l, i) => (
        <li key={i}>
          <a href={l.url} target="_blank" rel="noopener noreferrer nofollow ugc">
            <FiExternalLink aria-hidden /> <span className="dl-name">{l.label || hostOf(l.url)}</span>
            {l.label && <span className="dl-host">{hostOf(l.url)}</span>}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- the journey strip
const DIRECT_STEPS = ["Hired", "Work delivered", "Completed"];
const DIRECT_AT = { active: 1, delivered: 2, completed: 3 };
const LEGACY_STEPS = ["Agreed", "Paid", "Work sent", "Completed"];
const LEGACY_AT = { awaiting_payment: 1, in_escrow: 2, submitted: 3, released: 4 };

function Steps({ steps, at, finished }) {
  return (
    <ol className="steps" aria-label="Progress">
      {steps.map((s, i) => {
        const done = i < at || finished;
        const now = !done && i === at;
        return (
          <li key={s} className={done ? "done" : now ? "now" : ""} aria-current={now ? "step" : undefined}>
            <span className="dot" aria-hidden="true">
              {done ? <FiCheck /> : null}
            </span>
            {s}
            <span className="sr-only">{done ? " (done)" : now ? " (next)" : " (later)"}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Journey({ c, side, config, legacy }) {
  const mood = useMemo(() => ({ state: c.status, legacy }), [c.status, legacy]);
  const freelancer = side === "freelancer" ? "you" : nameOf(c.freelancer);
  const client = side === "client" ? "you" : nameOf(c.client);
  let alt;
  let end = null;
  let steps;
  if (!legacy) {
    alt = {
      active: `${side === "freelancer" ? "You are" : `${freelancer} is`} working on it. Nothing has been delivered yet.`,
      delivered: `The work has been delivered to ${client} for review.`,
      completed: "The work was delivered and the project is complete.",
      cancelled: "The project was called off.",
    }[c.status];
    if (c.status === "cancelled") end = "Called off";
    else steps = <Steps steps={DIRECT_STEPS} at={DIRECT_AT[c.status] != null ? DIRECT_AT[c.status] : 1} finished={c.status === "completed"} />;
  } else {
    const who = side === "client" ? "you" : "the client";
    const mode = moneyMode(c, config);
    const amount = rupees(c.amount);
    const fl = freelancer === "you" ? "you" : freelancer;
    const flPos = side === "freelancer" ? "your" : `${freelancer}'s`;
    // Razorpay only holds a share once it has made the transfer for it (the webhook records it)
    const heldAtRazorpay = Boolean(c.razorpay && c.razorpay.transferId);
    const where = {
      test: `${amount} of test money is recorded on this project until it is released. Test money is pretend: nothing was charged.`,
      route: heldAtRazorpay
        ? `${amount} was paid through Razorpay. Razorpay is holding ${flPos} share until it is released.`
        : `${amount} was paid through Razorpay. Razorpay hasn't confirmed the hold on ${flPos} share yet.`,
      tracked: `${amount} was paid to WorkHive's own Razorpay account for this older project.`,
      crypto: `${amount} was paid to WorkHive in crypto for this older project.`,
    }[mode];
    const settledByHand = c.payout === "paid" ? `WorkHive has recorded the payout to ${fl} as settled by hand.` : `WorkHive still owes ${fl} this payout and settles it by hand.`;
    alt = {
      awaiting_payment: `${amount} is still with ${who}. Nothing has been paid yet.`,
      in_escrow: where,
      submitted: `The work has been sent. ${where}`,
      released: {
        test: `Completed with test money, so nothing was paid. The test money went to ${flPos} test-money wallet.`,
        route: `Completed. The client released the payment and Razorpay lifted the hold; Razorpay settles the share to ${fl === "you" ? "your" : `${freelancer}'s`} bank.`,
        tracked: `Completed. ${settledByHand}`,
        crypto: `Completed. ${settledByHand}`,
      }[mode],
      refunded:
        mode === "test"
          ? `The test money went back to ${who}. Nothing was charged.`
          : mode === "crypto"
          ? `A refund of ${amount} to ${who} was requested. WorkHive settles crypto refunds by hand.`
          : `A refund of ${amount} to ${who} was requested from Razorpay. Banks usually take 5 to 7 working days.`,
      cancelled: "Called off before any payment.",
    }[c.status];
    if (LEGACY_AT[c.status] == null) end = c.status === "refunded" ? `Refund requested for ${side === "client" ? "you" : "the client"}` : "Called off";
    else steps = <Steps steps={LEGACY_STEPS} at={LEGACY_AT[c.status]} finished={c.status === "released"} />;
  }
  return (
    <div className="journey">
      <PixelArt piece="journey" fill mood={mood} label={alt || "How far this project has come."} className="journey-art" />
      {end ? <p className="journey-end">{end}</p> : steps}
    </div>
  );
}

// ---------------------------------------------------------------- what needs doing, and by whom
export const needsYou = (c, side) => {
  if (c.flow === "managed") return side === "freelancer" && c.status === "offered";
  if (isLegacy(c)) return side === "client" ? c.status === "awaiting_payment" || c.status === "submitted" : c.status === "in_escrow";
  return side === "client" ? c.status === "delivered" : c.status === "active";
};

const Person = ({ u }) => {
  const n = u && u.name ? u.name : nameOf(u);
  return u && u._id && n !== "Deleted user" ? (
    <Link to={`/people/${u._id}`} className="fl-link">
      {n}
    </Link>
  ) : (
    <b>{n}</b>
  );
};

const EVENT = {
  hired: "Hired",
  submitted: "Work submitted",
  changes_requested: "Changes asked for",
  completed: "Marked complete",
  cancelled: "Called off",
  switched_to_direct: "Moved to the new way of working: no payment through WorkHive",
  funded: "Paid (older project)",
  released: "Client approved the release (older project)",
  refunded: "Refund requested",
};

// older escrow states that still have steps left
const OPEN_LEGACY = ["awaiting_payment", "in_escrow", "submitted"];

export default function ProjectCard({ c, side, config, act, busy, proposal }) {
  const legacy = isLegacy(c);
  const st = STATUS[c.status] || { label: c.status, tone: "wait" };
  const other = side === "client" ? c.freelancer : c.client;
  const otherName = nameOf(other);
  const yours = needsYou(c, side);
  const nextRef = useRef(null);
  const focusNext = () => requestAnimationFrame(() => nextRef.current && nextRef.current.focus());
  const headId = `p-${c._id}-h`;

  const sub = lastOf(c, "submitted");
  const ch = lastOf(c, "changes_requested");
  // the server keeps the open change request as `changesRequest`; older replies only have the event
  const changes = c.changesRequest && c.changesRequest.note ? c.changesRequest : ch && (!sub || ch.i > sub.i) ? ch : null;
  const deliveryNote = (c.delivery && c.delivery.note) || c.submission || (sub && sub.note !== "Work submitted" ? sub.note : "");
  const deliveryLinks = (c.submissionLinks && c.submissionLinks.length ? c.submissionLinks : sub && sub.links) || [];
  const deliveredAt = c.deliveredAt || (c.delivery && c.delivery.at) || (sub && sub.at);
  const done = lastOf(c, legacy ? "released" : "completed");
  const completedAt = c.completedAt || (done && done.at) || (c.status === "completed" || c.status === "released" ? c.updatedAt : null);
  const cancelled = lastOf(c, "cancelled");
  const hiredAt = (lastOf(c, "hired") || {}).at || c.createdAt;

  const after = (r) => {
    if (r && r.ok) focusNext();
    return r;
  };
  const post = (what, body) => act.post(c, what, body).then(after);

  return (
    <li className={`contract fl-card${yours ? " yours" : ""}`} aria-labelledby={headId}>
      <div className="top">
        <div>
          <h3 id={headId}>
            {c.job ? <Link to={`/FindJobs/${c.job}`}>{c.title}</Link> : c.title}
          </h3>
          <p className="who">
            {side === "client" ? (
              <>
                You hired <Person u={c.freelancer} />
              </>
            ) : (
              <>
                <Person u={c.client} /> hired you
              </>
            )}
            {hiredAt ? (
              <>
                {" "}
                on <On d={hiredAt} />
              </>
            ) : null}
          </p>
        </div>
        <div className="badges">
          {yours && <span className="tag turn">Your turn</span>}
          <span className={`status ${st.tone}`}>
            <span className="sr-only">Status: </span>
            {st.label}
          </span>
        </div>
      </div>

      {legacy ? (
        <p className="legacy-note">
          <FiArchive aria-hidden />{" "}
          {OPEN_LEGACY.includes(c.status)
            ? "Older project (from before 19 Dec 2026). It keeps its old payment steps until it closes."
            : "Older project (from before 19 Dec 2026)."}
        </p>
      ) : (
        <div className="deal">
          <dl>
            <div>
              <dt>Agreed price</dt>
              <dd>{rupees(c.amount)}</dd>
            </div>
            {proposal && proposal.duration ? (
              <div>
                <dt>Time agreed</dt>
                <dd>{proposal.duration}</dd>
              </div>
            ) : null}
          </dl>
          <p className="hint">No payment is taken through WorkHive for this project.</p>
        </div>
      )}

      <Journey c={c} side={side} config={config} legacy={legacy} />

      {/* the next step, in words, with its controls. Focus lands here after an action. */}
      <div className="next" ref={nextRef} tabIndex={-1} role="group" aria-label={`Next step for ${c.title}`}>
        {legacy ? (
          <LegacyNext c={c} side={side} config={config} act={act} busy={busy} post={post} />
        ) : side === "freelancer" ? (
          <>
            {c.status === "active" && (
              <>
                {changes && (
                  <div className="callout">
                    <p className="c-head">
                      <FiRotateCcw aria-hidden /> {otherName} asked for changes on <On d={changes.at} />
                    </p>
                    {changes.note && <p className="quote">“{changes.note}”</p>}
                  </div>
                )}
                <p className="say">
                  {changes ? "Make the changes, then submit the work again." : "When the work is ready, send it to " + otherName + " with a short note."}
                </p>
                <SubmitWork c={c} act={act} busy={busy} onDone={focusNext} />
              </>
            )}
            {c.status === "delivered" && (
              <>
                <p className="say">
                  <FiClock aria-hidden /> Waiting for {otherName} to review. You sent the work on <On d={deliveredAt} />.
                </p>
                {(deliveryNote || deliveryLinks.length > 0) && (
                  <div className="callout plain">
                    <p className="c-head">What you sent</p>
                    {deliveryNote && <p className="quote">“{deliveryNote}”</p>}
                    <DeliveryLinks links={deliveryLinks} />
                  </div>
                )}
              </>
            )}
            {c.status === "completed" && (
              <>
                <p className="say done">
                  <FiCheck aria-hidden /> Completed on <On d={completedAt} />.
                </p>
                <DeliveryLinks links={deliveryLinks} />
              </>
            )}
            {c.status === "cancelled" && (
              <p className="say">
                Called off{cancelled ? (
                  <>
                    {" "}
                    on <On d={cancelled.at} />
                  </>
                ) : null}
                .
              </p>
            )}
          </>
        ) : (
          <>
            {c.status === "active" && (
              <>
                <p className="say">
                  <FiClock aria-hidden /> Waiting for {otherName}'s work.
                  {sub ? " They'll send it again once they've made the changes." : " You'll see it here, with their note, when they submit it."}
                </p>
                {changes && (
                  <div className="callout plain">
                    <p className="c-head">
                      You asked for changes on <On d={changes.at} />
                    </p>
                    {changes.note && <p className="quote">“{changes.note}”</p>}
                  </div>
                )}
              </>
            )}
            {c.status === "delivered" && (
              <>
                <div className="callout">
                  <p className="c-head">
                    <FiPackage aria-hidden /> {otherName} delivered the work on <On d={deliveredAt} />
                  </p>
                  {deliveryNote && <p className="quote">“{deliveryNote}”</p>}
                  <DeliveryLinks links={deliveryLinks} />
                  {!deliveryNote && !deliveryLinks.length && <p className="quote">They didn't add a link or a note. Ask them in messages where to find it.</p>}
                </div>
                <p className="say">
                  {deliveryLinks.length ? "Open the links and check the work." : "Check the work."} If it's what you agreed, mark the project complete. If not, ask for changes.
                  {deliveryLinks.length > 0 && " If a link won't open, ask them in messages to change its sharing."}
                </p>
              </>
            )}
            {c.status === "completed" && (
              <>
                <p className="say done">
                  <FiCheck aria-hidden /> Completed on <On d={completedAt} />.
                </p>
                <DeliveryLinks links={deliveryLinks} />
              </>
            )}
            {c.status === "cancelled" && (
              <p className="say">
                Called off{cancelled ? (
                  <>
                    {" "}
                    on <On d={cancelled.at} />
                  </>
                ) : null}
                .
              </p>
            )}
          </>
        )}
      </div>

      <div className="actions">
        {!legacy && side === "client" && c.status === "delivered" && (
          <>
            <Confirm
              label="Mark complete"
              icon={<FiCheck aria-hidden />}
              question={`Mark "${c.title}" complete? ${otherName} will see it as finished.`}
              yes="Mark complete"
              k={`${c._id}:complete`}
              run={() => post("complete")}
              disabled={busy}
            />
            <NoteForm
              id={`chg-${c._id}`}
              open="Ask for changes"
              label={`What should ${otherName} change?`}
              hint={`${otherName} sees this note on their dashboard and the project goes back to In progress.`}
              send="Send the request"
              sendBusy="Sending your request"
              emptyError={`Say what needs changing, so ${otherName} knows what to fix.`}
              k={`${c._id}:changes`}
              disabled={busy}
              onSend={(note) => post("changes", { note })}
            />
          </>
        )}
        {other && other._id && <MessageButton withId={other._id} jobId={c.job} label={`Message ${otherName}`} />}
        {!legacy && c.status === "active" && (
          <Confirm
            label="Call it off"
            question={side === "client" ? `Call off this project with ${otherName}? The job opens for proposals again.` : `Call off this project? ${otherName} will see it was called off.`}
            yes="Call it off"
            tone="line"
            k={`${c._id}:cancel`}
            run={() => post("cancel")}
            disabled={busy}
          />
        )}
      </div>

      {(proposal && proposal.coverLetter) || (c.events && c.events.length > 1) ? (
        <div className="more">
          {proposal && proposal.coverLetter && (
            <details>
              <summary>{side === "freelancer" ? "Your proposal" : `${otherName}'s proposal`}</summary>
              <p className="cover">{proposal.coverLetter}</p>
            </details>
          )}
          {c.events && c.events.length > 1 && (
            <details>
              <summary>History</summary>
              <ol className="history">
                {c.events.map((e, i) => (
                  <li key={i}>
                    <On d={e.at} />
                    <span>
                      {EVENT[e.type] || (e.type ? e.type.replace(/_/g, " ") : "Update")}
                      {e.note && e.note !== EVENT[e.type] && e.type !== "hired" ? `: ${e.note}` : ""}
                    </span>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </div>
      ) : null}
    </li>
  );
}

// The controls an older project had, unchanged in what they do.
function LegacyNext({ c, side, config, busy, act, post }) {
  const pending = useContext(Pending);
  const share = c.amount - (c.fee || 0);
  const last = c.events && c.events[c.events.length - 1];
  const routeBlocked = !config.testMoney && side === "client" && config.escrow === "route" && !(c.freelancer && c.freelancer.payoutReady);
  const mode = moneyMode(c, config);
  const fl = nameOf(c.freelancer);
  const settledByHand = "Marked as released. The payout hasn't been sent: WorkHive still owes it and settles it by hand.";
  return (
    <>
      <p className="who">
        {rupees(c.amount)}
        {side === "freelancer" && c.fee ? ` · your share ${rupees(share)}` : ""}
      </p>
      {last && !(c.status === "submitted" && c.submission) && last.note && (
        <p className="last">
          <FiClock aria-hidden /> <On d={last.at} />: {last.note}
        </p>
      )}
      {c.status === "submitted" && c.submission && <p className="submission">“{c.submission}”</p>}
      {(c.status === "submitted" || c.status === "released") && <DeliveryLinks links={c.submissionLinks} />}
      <div className="actions">
        {side === "client" && c.status === "awaiting_payment" && (
          <>
            {config.testMoney && (
              <ActionButton disabled={busy} busy={pending === `${c._id}:paytest`} busyLabel="Paying with test money" onClick={() => act.payTest(c)}>
                <FiLock aria-hidden /> Pay {rupees(c.amount)} with test money
              </ActionButton>
            )}
            {!config.testMoney && config.razorpay && (
              <ActionButton disabled={busy || routeBlocked} busy={pending === `${c._id}:pay`} busyLabel="Opening Razorpay" onClick={() => act.payRazorpay(c)}>
                <FiLock aria-hidden /> {mode === "route" ? `Pay ${rupees(c.amount)} (held for ${fl} until you release it)` : `Pay ${rupees(c.amount)} to WorkHive (older project)`}
              </ActionButton>
            )}
            {!config.testMoney && config.crypto && (
              <ActionButton className="fl-btn fl-btn-line" disabled={busy} busy={pending === `${c._id}:crypto`} busyLabel="Opening the crypto checkout" onClick={() => act.payCrypto(c)}>
                Pay with crypto
              </ActionButton>
            )}
            {config.testMoney ? (
              <p className="hint">Test mode: this is pretend money. Nothing is charged.</p>
            ) : (
              !config.razorpay && !config.crypto && <p className="hint">Payments aren't switched on right now.</p>
            )}
            <Confirm label="Call it off" question="Call off this hire?" yes="Call it off" tone="line" k={`${c._id}:cancel`} run={() => post("cancel")} disabled={busy} />
            {routeBlocked && config.razorpay && <p className="hint">Card and UPI aren't available for this older project. You can call it off.</p>}
          </>
        )}
        {side === "client" && (c.status === "in_escrow" || c.status === "submitted") && (
          <>
            <Confirm
              label={
                mode === "tracked" || mode === "crypto"
                  ? `${c.status === "submitted" ? "Approve and mark" : "Mark"} ${rupees(share)} as released`
                  : `${c.status === "submitted" ? "Approve and release" : "Release"} ${rupees(share)}`
              }
              question={mode === "tracked" || mode === "crypto" ? `Mark ${rupees(share)} as released to ${fl}? This can't be undone.` : `Release ${rupees(share)} to ${fl}? This can't be undone.`}
              yes={mode === "tracked" || mode === "crypto" ? "Mark as released" : "Release payment"}
              k={`${c._id}:release`}
              run={() => post("release")}
              disabled={busy}
            />
            {c.status === "in_escrow" && (
              <Confirm label="Get a refund" question={`Refund ${rupees(c.amount)} to you and end the contract?`} yes="Refund me" tone="line" k={`${c._id}:refund`} run={() => post("refund")} disabled={busy} />
            )}
          </>
        )}
        {side === "freelancer" && c.status === "awaiting_payment" && (
          <>
            <p className="hint">This older project starts once {nameOf(c.client)} has paid for it.</p>
            <Confirm label="Call it off" question="Call off this job?" yes="Call it off" tone="line" k={`${c._id}:cancel`} run={() => post("cancel")} disabled={busy} />
          </>
        )}
        {side === "freelancer" && c.status === "in_escrow" && <SubmitWork c={c} act={act} busy={busy} legacy onDone={() => {}} />}
        {side === "freelancer" && (c.status === "in_escrow" || c.status === "submitted") && (
          <Confirm label="Refund the client" question={`Refund ${rupees(c.amount)} to ${nameOf(c.client)}?`} yes="Refund" tone="line" k={`${c._id}:refund`} run={() => post("refund")} disabled={busy} />
        )}
        {c.method === "test" && c.status === "released" && (
          <p className="hint">
            {side === "freelancer" ? `${rupees(share)} went to your test-money wallet.` : `${rupees(share)} went to ${nameOf(c.freelancer)}'s test-money wallet.`} This was test money, so no real money moved.
          </p>
        )}
        {c.method === "test" && c.status === "refunded" && <p className="hint">This was test money, so no real money moved.</p>}
        {c.status === "released" && c.payout === "due" && <p className="hint">{settledByHand}</p>}
        {c.status === "refunded" && c.payout === "refund_due" && <p className="hint">Marked for a refund. Crypto refunds aren't sent automatically; WorkHive settles them by hand.</p>}
      </div>
    </>
  );
}
