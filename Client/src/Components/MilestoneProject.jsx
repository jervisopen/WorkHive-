// A project paid by milestone (flow 'managed'), seen from either side. Everything about money on
// this card comes from the server's words (lib/payments/words.js), which only say "paid", "held",
// "released" or "in your bank" once the payment provider has confirmed it. The card never decides a
// money status itself: it starts a payment, hands the checkout's answer to the server, or asks the
// server to check again with the provider.
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import styled from "styled-components";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { FiAlertTriangle, FiCheck, FiClock, FiCopy, FiHexagon, FiLock, FiPackage, FiRefreshCw, FiRotateCcw } from "react-icons/fi";
import { api, rupees } from "../Helpers/api";
import ActionButton from "./ActionButton";
import MessageButton from "./MessageButton";
import PayChooser from "./PayChooser";
import { Confirm, On, nameOf, SubmitWork, DeliveryLinks, checkLink, MAX_LINKS } from "./ProjectCard";

// Razorpay's checkout script, loaded once, only when someone pays
const loadScript = (src) =>
  new Promise((ok, no) => {
    if (window.Razorpay) return ok();
    const s = document.createElement("script");
    s.src = src;
    s.onload = ok;
    s.onerror = no;
    document.body.appendChild(s);
  });

const CONTRACT = {
  offered: { label: "Offer waiting", tone: "wait" },
  active: { label: "In progress", tone: "wait" },
  completed: { label: "Completed", tone: "done" },
  cancelled: { label: "Offer ended", tone: "off" },
};
const MONEY_TONE = {
  unpaid: "", payment_pending: "wait", payment_failed: "bad", paid_to_freelancer: "ok", held_by_provider: "ok", collected: "ok", held_by_workhive: "ok", released_by_workhive: "done", release_requested: "wait",
  released: "ok", settled: "done", refund_pending: "wait", refunded: "off", partially_refunded: "off", disputed: "bad",
};
const MONEY_LABEL = {
  unpaid: "Not paid", payment_pending: "Being confirmed", payment_failed: "Payment failed", paid_to_freelancer: "Paid", held_by_provider: "Paid, held", collected: "Paid", held_by_workhive: "Paid, held", released_by_workhive: "Released",
  release_requested: "Release requested", released: "Released", settled: "In the bank", refund_pending: "Refund pending", refunded: "Refunded",
  partially_refunded: "Part refunded", disputed: "Disputed",
};
// statuses that only change when the provider reports something; "Check again" asks it
// a provider name can start a sentence ("the test provider checks ..."): capital letter after a full stop
const cap = (t) => String(t || "").replace(/(^|[.!?]\s+)([a-z])/g, (_, a, b) => a + b.toUpperCase());
const WAITING = ["payment_pending", "release_requested", "released", "refund_pending"];
const PAYABLE = ["unpaid", "payment_failed"];

export default function MilestoneProject({ c: listed, side, pay, onChanged }) {
  const [v, setV] = useState(null);
  const [vendor, setVendor] = useState(undefined);
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);
  const [checkout, setCheckout] = useState(null);
  const headId = useId();
  const nextRef = useRef(null);
  const other = side === "client" ? listed.freelancer : listed.client;
  const otherName = nameOf(other);
  const flName = side === "client" ? otherName : "you";

  const load = useCallback(async () => {
    const r = await api("GET", `/payments/contracts/${listed._id}`);
    if (r.ok) setV(r.data);
    else setMsg({ tone: "bad", text: r.error });
  }, [listed._id]);
  const loadVendor = useCallback(async () => {
    const r = await api("GET", "/payments/vendor");
    setVendor(r.ok ? r.data.vendor : null);
  }, []);
  useEffect(() => {
    load();
  }, [load, listed.updatedAt]);
  useEffect(() => {
    if (side === "freelancer" && v && v.status === "offered" && v.paymentMode !== "p_collect") loadVendor();
  }, [side, v, loadVendor]);

  // one action at a time; afterwards the card shows what the server now has
  const act = async (key, fn, okText) => {
    setBusy(key);
    setMsg(null);
    const r = await fn();
    setBusy(null);
    if (r.ok && r.data && r.data.milestones) setV(r.data);
    if (r.ok && r.okText) okText = r.okText;
    else if (r.ok || r.status === 409) await load();
    // a bad link is shown next to the link itself, not again at the top
    if (!r.ok && !(r.data && r.data.field === "links")) setMsg({ tone: "bad", text: r.error });
    else if (okText) setMsg({ tone: "ok", text: cap(typeof okText === "function" ? okText(r) : okText) });
    if (r.ok && onChanged) onChanged();
    requestAnimationFrame(() => nextRef.current && nextRef.current.focus());
    return r;
  };
  const post = (path, body) => api("POST", path, body);

  if (!v)
    return (
      <li className="contract fl-card ms-card" aria-labelledby={headId}>
        <h3 id={headId}>{listed.title}</h3>
        {msg ? <p className="fl-error">{msg.text}</p> : <p className="hint">Loading the milestones…</p>}
      </li>
    );

  const st = CONTRACT[v.status] || { label: v.status, tone: "wait" };
  const P = v.providerName;
  const held = v.paymentMode === "d_split_hold";
  const yours = isYourTurn(v, side, vendor);
  const pct = v.feeSchedule ? v.feeSchedule.commissionBps / 100 : 0;
  // the "test money" wording is for the internal test provider, which only runs locally
  const testMode = v.providerMode === "test" && v.provider === "fake";
  const upfront = v.plan === "upfront";
  const advance = upfront && v.milestones[0] ? v.milestones[0].advanceAmount : 0;

  return (
    <Card as="li" className={`contract fl-card ms-card${yours ? " yours" : ""}`} aria-labelledby={headId}>
      <div className="top">
        <div>
          <h3 id={headId}>{listed.job ? <Link to={`/FindJobs/${listed.job}`}>{v.title}</Link> : v.title}</h3>
          <p className="who">
            {v.status === "offered" || v.status === "cancelled"
              ? side === "client"
                ? `Your offer to ${otherName}`
                : `${otherName}'s offer to you`
              : side === "client"
              ? `You hired ${otherName}`
              : `${otherName} hired you`}
            {v.acceptance.client ? (
              <>
                {" "}
                · sent <On d={v.acceptance.client} />
              </>
            ) : null}
          </p>
        </div>
        <div className="badges">
          {testMode && <span className="tag test">Test money</span>}
          {yours && <span className="tag turn">Your turn</span>}
          <span className={`status ${st.tone}`}>
            <span className="sr-only">Status: </span>
            {st.label}
          </span>
        </div>
      </div>

      <div className="deal">
        {upfront ? (
          <dl>
            <div>
              <dt>Price, paid up front</dt>
              <dd>{rupees(v.totals.price)}</dd>
            </div>
            <div>
              <dt>Advance ({v.advancePct}%)</dt>
              <dd>{rupees(advance)}</dd>
            </div>
            <div>
              <dt>Released on approval</dt>
              <dd>{rupees(v.totals.price - advance)}</dd>
            </div>
          </dl>
        ) : (
        <dl>
          <div>
            <dt>Price</dt>
            <dd>{rupees(v.totals.price)}</dd>
          </div>
          {v.paymentMode !== "p_collect" && (
            <>
              <div>
                <dt>WorkHive's fee ({pct}%)</dt>
                <dd>{rupees(v.totals.commission)}</dd>
              </div>
              <div>
                <dt>{side === "freelancer" ? "You receive" : `${otherName} receives`}</dt>
                <dd>{rupees(v.totals.freelancerGross)}</dd>
              </div>
            </>
          )}
          <div>
            <dt>Milestones</dt>
            <dd>{v.milestones.length}</dd>
          </div>
        </dl>
        )}
        <p className="hint">
          {upfront
            ? `The client pays the whole price first and WorkHive holds it. The advance goes to ${side === "freelancer" ? "you" : otherName} as soon as it's paid; the rest when ${side === "client" ? "you approve" : "the client approves"} the work, or automatically ${v.autoReleaseDays} days after delivery. The final files open for the client once it's released.`
            : v.paymentMode === "p_collect"
            ? `Each milestone is paid through ${P}'s checkout. Payouts to freelancers aren't connected, so payments aren't passed on to ${side === "freelancer" ? "you" : otherName}.`
            : held
            ? `Each milestone is paid through ${P}, which holds ${side === "freelancer" ? "your" : `${otherName}'s`} share until ${side === "client" ? "you approve" : "the client approves"} the work. WorkHive never holds the money. The fee comes out of the freelancer's share; ${P}'s own charges show once it reports them.`
            : `Each milestone is paid through ${P} straight into the freelancer's own account there. WorkHive never holds the money.`}
          {testMode ? " These are test payments: nothing real is charged or paid out." : ""}
        </p>
      </div>

      <div className="next" ref={nextRef} tabIndex={-1} role="group" aria-label={`Next step for ${v.title}`}>
        {msg && (
          <p className={msg.tone === "bad" ? "fl-error" : "say ok-msg"} role={msg.tone === "bad" ? "alert" : "status"}>
            {msg.text}
          </p>
        )}
        {v.status === "offered" && (
          <Offer v={v} side={side} otherName={otherName} vendor={vendor} P={P} busy={busy} act={act} post={post} loadVendor={loadVendor} testMode={pay && pay.mode === "fake"} />
        )}
        {v.status === "completed" && (
          <p className="say done">
            <FiCheck aria-hidden /> Every milestone is finished.
          </p>
        )}
      </div>

      {v.status !== "offered" && v.status !== "cancelled" && (
        <ol className="milestones" aria-label="Milestones">
          {v.milestones.map((m) => (
            <Milestone key={m._id} m={m} v={v} side={side} otherName={otherName} flName={flName} P={P} busy={busy} act={act} post={post} openCheckout={setCheckout} checkout={checkout} fakeMode={pay && pay.mode === "fake"} crypto={(pay && pay.crypto) || null} />
          ))}
        </ol>
      )}

      <div className="actions">
        {other && other._id && <MessageButton withId={other._id} jobId={listed.job} label={`Message ${otherName}`} />}
      </div>

      {(v.payments.length > 0 || v.refunds.length > 0) && (
        <div className="more">
          <details>
            <summary>Payments and refunds ({v.payments.length + v.refunds.length})</summary>
            <History v={v} />
          </details>
        </div>
      )}
    </Card>
  );
}

const isYourTurn = (v, side, vendor) => {
  if (v.status === "offered") return side === "freelancer";
  if (v.status !== "active") return false;
  return v.milestones.some((m) =>
    m.moneyStatus === "disputed"
      ? Boolean(m.dispute && (m.dispute.offers || []).some((o) => o.status === "pending" && o.by !== side))
      : side === "client"
      ? (PAYABLE.includes(m.moneyStatus) && m.workStatus !== "cancelled" && v.milestones.filter((x) => x.seq < m.seq).every((x) => x.moneyStatus !== "unpaid")) || m.workStatus === "submitted"
      : ["in_progress", "changes_requested"].includes(m.workStatus) || (m.workStatus === "not_started" && ["held_by_provider", "paid_to_freelancer", "collected"].includes(m.moneyStatus))
  );
};

// ---------------------------------------------------------------- the offer, before anyone pays
function Offer({ v, side, otherName, vendor, P, busy, act, post, loadVendor, testMode }) {
  // pay-in only: nothing is paid out, so the freelancer needs no payout account
  const collect = v.paymentMode === "p_collect";
  if (side === "client")
    return (
      <>
        <p className="say">
          <FiClock aria-hidden /> Waiting for {otherName} to accept.{collect ? "" : ` Before they can, they set up a payment account with ${P}.`}
        </p>
        <MilestonePreview v={v} side={side} />
        <div className="actions">
          <Confirm label="Withdraw the offer" question="Withdraw this offer? The job opens for proposals again." yes="Withdraw" tone="line" k="withdraw" run={() => act("withdraw", () => post(`/payments/contracts/${v._id}/withdraw`), "Offer withdrawn.")} disabled={!!busy} />
        </div>
      </>
    );
  const ready = collect || (vendor && vendor.status === "active");
  return (
    <>
      <p className="say">{ready ? "Read the offer. If it's right, accept it." : `Read the offer. If it's right, set up a payment account with ${P}, then accept it.`}</p>
      {v.plan === "upfront" && <p className="hint">{v.terms?.revisionsAllowed ?? 1} included revision rounds. Each delivery has a seven-day review period.</p>}
      {v.terms && v.terms.scope && (
        <div className="callout plain">
          <p className="c-head">What's included</p>
          <p className="quote">{v.terms.scope}</p>
        </div>
      )}
      <MilestonePreview v={v} side={side} />
      {!collect && <PayoutSetup vendor={vendor} P={P} busy={busy} act={act} post={post} loadVendor={loadVendor} testMode={testMode} provider={v.provider} />}
      <div className="actions">
        <Confirm
          label="Accept the offer"
          icon={<FiCheck aria-hidden />}
          question={
            v.plan === "upfront"
              ? `Accept ${rupees(v.totals.price)}, paid up front? You get ${rupees(v.milestones[0].advanceAmount)} as soon as the client pays, and the rest when they approve your work, or ${v.autoReleaseDays} days after you send it.`
              : collect
              ? `Accept ${v.milestones.length} milestone${v.milestones.length === 1 ? "" : "s"} for ${rupees(v.totals.price)}? Payouts to freelancers aren't connected, so these payments won't reach your bank.`
              : `Accept ${v.milestones.length} milestone${v.milestones.length === 1 ? "" : "s"} for ${rupees(v.totals.price)}, with WorkHive's fee of ${rupees(v.totals.commission)} from your share?`
          }
          yes="Accept"
          k="accept"
          run={() => act("accept", () => post(`/payments/contracts/${v._id}/accept`, { termsHash: v.terms.hash }), "Offer accepted. The client can pay the first milestone now.")}
          disabled={!!busy || !ready}
        />
        <Confirm label="Decline" question="Decline this offer?" yes="Decline" tone="line" k="decline" run={() => act("decline", () => post(`/payments/contracts/${v._id}/decline`), "Offer declined.")} disabled={!!busy} />
      </div>
      {!ready && <p className="hint">You can accept once {P} has confirmed your payment account.</p>}
    </>
  );
}

function MilestonePreview({ v, side }) {
  return (
    <ol className="ms-preview">
      {v.milestones.map((m) => (
        <li key={m._id}>
          <span className="n" aria-hidden="true">
            {m.seq}
          </span>
          <span className="t">{m.title}</span>
          <span className="a">
            {rupees(m.amount)}
            {side === "freelancer" && v.paymentMode !== "p_collect" && <small> · you receive {rupees(m.freelancerShare)}</small>}
            {v.plan === "upfront" && m.advanceAmount > 0 && <small> · {rupees(m.advanceAmount)} advance</small>}
          </span>
        </li>
      ))}
    </ol>
  );
}

// The freelancer's account at the payment provider: the provider does the identity and bank checks
// on its own pages; WorkHive keeps only the account's status and the last digits it reports.
// Razorpay Route needs the payout details from us (it has no onboarding pages of its own for a
// linked account). They go to Razorpay in one request and aren't stored by WorkHive.
const PAYOUT_FIELDS = [
  { k: "legalName", label: "Full name, as on your bank account", type: "text", auto: "name" },
  { k: "email", label: "Email", type: "email", auto: "email" },
  { k: "phone", label: "Mobile number", type: "tel", auto: "tel-national", inputMode: "numeric" },
  { k: "accountNumber", label: "Bank account number", type: "text", auto: "off", inputMode: "numeric" },
  { k: "ifsc", label: "IFSC", type: "text", auto: "off" },
];
function RazorpayPayoutForm({ P, busy, act, post, after }) {
  const id = useId();
  const [f, setF] = useState({ legalName: "", email: "", phone: "", accountNumber: "", ifsc: "" });
  const [problems, setProblems] = useState({});
  const refs = useRef({});
  const submit = (e) => {
    e.preventDefault();
    act("vendor", async () => {
      const r = await post("/payments/vendor", { details: f });
      if (!r.ok && r.data && r.data.problems) {
        setProblems(r.data.problems);
        const first = PAYOUT_FIELDS.find((x) => r.data.problems[x.k]);
        if (first && refs.current[first.k]) requestAnimationFrame(() => refs.current[first.k].focus());
      }
      return after(r);
    }, "Your payout account is set up.");
  };
  return (
    <form onSubmit={submit} noValidate className="payout-form">
      <p className="c-head">Set up payouts with {P}</p>
      <p className="hint">{P} pays your share into this bank account. WorkHive sends these details to {P} and keeps only the last two digits of the account.</p>
      <p className="hint">Payments are processed in Razorpay test mode.</p>
      <div className="pf-grid">
        {PAYOUT_FIELDS.map((x) => (
          <div className="fl-field" key={x.k} data-invalid={problems[x.k] ? true : undefined}>
            <label htmlFor={`${id}-${x.k}`}>{x.label}</label>
            <input
              id={`${id}-${x.k}`}
              ref={(el) => (refs.current[x.k] = el)}
              type={x.type}
              autoComplete={x.auto}
              inputMode={x.inputMode}
              spellCheck={false}
              value={f[x.k]}
              onChange={(e) => {
                setF({ ...f, [x.k]: e.target.value });
                if (problems[x.k]) setProblems({ ...problems, [x.k]: undefined });
              }}
              aria-invalid={!!problems[x.k]}
              aria-describedby={problems[x.k] ? `${id}-${x.k}-err` : undefined}
            />
            {problems[x.k] && (
              <span className="fl-error" id={`${id}-${x.k}-err`}>
                {problems[x.k]}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="row">
        <ActionButton type="submit" busy={busy === "vendor"} busyLabel="Setting up" disabled={!!busy}>
          Set up payouts
        </ActionButton>
      </div>
    </form>
  );
}

function PayoutSetup({ vendor, P, busy, act, post, loadVendor, testMode, provider }) {
  if (vendor === undefined) return <p className="hint">Checking your payment account…</p>;
  if (vendor && vendor.status === "active")
    return (
      <p className="say done">
        <FiCheck aria-hidden /> Your payment account with {P} is ready{vendor.settlementDestinationMasked ? `, paying into the bank account ${vendor.settlementDestinationMasked}` : ""}.
      </p>
    );
  const after = async (r) => {
    await loadVendor();
    return r;
  };
  return (
    <div className="callout payout">
      {!vendor && provider === "razorpay" ? (
        <RazorpayPayoutForm P={P} busy={busy} act={act} post={post} after={after} />
      ) : !vendor ? (
        <>
          <p className="c-head">Set up payments with {P}</p>
          <p className="hint">{cap(`${P} checks your identity and bank account on its own pages. WorkHive never sees your full bank details; it keeps only your account's status.`)}</p>
          <div className="row">
            <ActionButton busy={busy === "vendor"} busyLabel="Setting up" disabled={!!busy} onClick={() => act("vendor", () => post("/payments/vendor").then(after))}>
              Set up payments
            </ActionButton>
          </div>
        </>
      ) : (
        <>
          <p className="c-head">{cap(`${P} is checking your account (${vendor.status.replace(/_/g, " ")})`)}</p>
          {vendor.requirements && vendor.requirements.length > 0 && <p className="hint">Still needed: {vendor.requirements.map((x) => x.replace(/_/g, " ")).join(", ")}.</p>}
          <div className="row">
            {testMode && vendor.testAccountId ? (
              <ActionButton
                busy={busy === "vendor-test"}
                busyLabel="Finishing"
                disabled={!!busy}
                onClick={() => act("vendor-test", () => post(`/payments/fake/vendors/${vendor.testAccountId}`, { status: "active" }).then(after), "The test provider confirmed your account.")}
              >
                Finish sign-up at the test provider
              </ActionButton>
            ) : vendor.onboardingUrl ? (
              <a className="fl-btn fl-btn-ink" href={vendor.onboardingUrl} target="_blank" rel="noreferrer">
                Continue at {P}
              </a>
            ) : null}
            <ActionButton className="fl-btn fl-btn-line" busy={busy === "vendor-check"} busyLabel="Checking" disabled={!!busy} onClick={() => act("vendor-check", () => api("GET", "/payments/vendor").then(after))}>
              <FiRefreshCw aria-hidden /> Check again
            </ActionButton>
          </div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- one milestone
function Milestone({ m, v, side, otherName, flName, P, busy, act, post, openCheckout, checkout, fakeMode, crypto }) {
  const id = useId();
  const k = (what) => `${m._id}:${what}`;
  const path = (what) => `/payments/milestones/${m._id}/${what}`;
  const lastSub = m.submissions && m.submissions.length ? m.submissions[m.submissions.length - 1] : null;
  const lastAsk = m.changeRequests && m.changeRequests.length ? m.changeRequests[m.changeRequests.length - 1] : null;
  const pays = v.payments.filter((p) => p.milestone === m._id);
  const live = pays.find((p) => ["captured", "refunded", "partially_refunded"].includes(p.status)) || pays[pays.length - 1];
  const refund = v.refunds.filter((r) => r.milestone === m._id).slice(-1)[0];
  const isOpen = checkout && checkout.milestoneId === m._id;
  const done = m.workStatus === "approved" && ["settled", "paid_to_freelancer", "collected", "released_by_workhive"].includes(m.moneyStatus);
  const held = v.paymentMode === "d_split_hold";

  const canCrypto = Boolean(crypto && crypto.length && v.plan === "upfront");
  const startPay = (via = "card") =>
    act(k(via === "crypto" ? "crypto" : "pay"), async () => {
      const r = await post(path("pay"), via === "crypto" ? { via: "crypto", coin: "USDC" } : undefined);
      if (!r.ok) return { ...r, data: null };
      const co = r.data.checkout;
      if (co && co.provider === "razorpay") return payWithRazorpay(r.data);
      openCheckout({ milestoneId: m._id, ...r.data });
      return { ...r, data: null };
    });
  // Razorpay's own checkout window. Its answer goes to the server, which checks the signature against
  // the order it stored and asks Razorpay for the payment; only that changes the milestone.
  const payWithRazorpay = async (start) => {
    try {
      await loadScript("https://checkout.razorpay.com/v1/checkout.js");
    } catch (e) {
      return { ok: false, error: "Razorpay's checkout didn't load. Check your connection and try again." };
    }
    const co = start.checkout;
    const answer = await new Promise((resolve) => {
      const rz = new window.Razorpay({
        key: co.keyId,
        amount: co.amount,
        currency: co.currency || "INR",
        name: "WorkHive",
        description: `${v.title}: ${m.title}`,
        order_id: co.orderId,
        theme: { color: "#ffc247" },
        handler: (resp) => resolve({ paid: resp }),
        modal: { ondismiss: () => resolve({ closed: true }) },
      });
      rz.on("payment.failed", (resp) => resolve({ failed: (resp && resp.error && resp.error.description) || "The payment didn't go through." }));
      rz.open();
    });
    if (answer.paid) {
      const r = await post(path("confirm"), { providerOrderId: start.providerOrderId, params: answer.paid });
      return r.ok ? { ...r, data: r.data && r.data.milestones ? r.data : null, okText: "Paid. Razorpay confirmed the payment." } : r;
    }
    // a failed attempt or a closed window: ask the server what Razorpay has, so the card is current
    await post(path("resync"));
    if (answer.failed) return { ok: false, error: `${answer.failed} Nothing was taken; you can try again.` };
    return { ok: true, data: null };
  };

  return (
    <li className={`ms${done ? " fin" : ""}`} aria-labelledby={`${id}-t`}>
      <div className="ms-head">
        <span className="n" aria-hidden="true">
          {done ? <FiCheck /> : m.seq}
        </span>
        <h4 id={`${id}-t`}>
          <span className="sr-only">Milestone {m.seq}: </span>
          {m.title}
        </h4>
        <span className="amt">{rupees(m.amount)}</span>
      </div>
      <dl className="two">
        <div>
          <dt>Work</dt>
          <dd>
            <span className="chip">{m.work}</span>
          </dd>
        </div>
        <div>
          <dt>Money</dt>
          <dd>
            <span className={`chip money ${MONEY_TONE[m.moneyStatus] || ""}`}>{MONEY_LABEL[m.moneyStatus] || m.moneyStatus}</span>
          </dd>
        </div>
      </dl>
      <p className="money-words">{m.money}</p>
      {refund && refund.status === "failed" && m.moneyStatus !== "refund_pending" && (
        <p className="hint refund-failed">
          {cap(`The last refund failed at ${P}${refund.failureReason ? ` (${refund.failureReason})` : ""}. Nothing was refunded.`)}
        </p>
      )}

      {lastAsk && m.workStatus === "changes_requested" && (
        <div className="callout">
          <p className="c-head">
            <FiRotateCcw aria-hidden /> {side === "client" ? "You" : otherName} asked for changes on <On d={lastAsk.at} />
          </p>
          <p className="quote">“{lastAsk.note}”</p>
        </div>
      )}
      {lastSub && ["submitted", "changes_requested", "approved"].includes(m.workStatus) && (
        <div className={`callout${side === "client" && m.workStatus === "submitted" ? "" : " plain"}`}>
          <p className="c-head">
            <FiPackage aria-hidden /> {side === "freelancer" ? "You" : otherName} sent the work on <On d={lastSub.at} />
          </p>
          {v.plan === "upfront" && <p className="c-sub">Review preview · delivery {m.submissionNumber || m.submissions.length}</p>}
          <DeliveryLinks links={lastSub.links} />
          {side === "client" && v.plan === "upfront" && !lastSub.links?.length && <p className="hint">This delivery has no preview link. Request a reviewable preview or open a dispute if you cannot inspect the work.</p>}
          {lastSub.note && <p className="quote">“{lastSub.note}”</p>}
          {lastSub.finalLinks && lastSub.finalLinks.length > 0 && (
            <>
              <p className="c-sub">{side === "freelancer" && m.moneyStatus !== "released_by_workhive" ? "Final files (the client gets these once the payment is released)" : "Final files"}</p>
              <DeliveryLinks links={lastSub.finalLinks} />
            </>
          )}
          {lastSub.finalLinksLocked > 0 && (
            <p className="locked">
              <FiLock aria-hidden />
              <span>
                {m.workStatus === "cancelled" ? (
                  <>{lastSub.finalLinksLocked === 1 ? "1 final file link stays" : `${lastSub.finalLinksLocked} final file links stay`} locked: nothing was released for it.</>
                ) : m.moneyStatus === "disputed" || m.moneyStatus === "refund_pending" ? (
                  <>
                    {lastSub.finalLinksLocked === 1 ? "1 final file link opens" : `${lastSub.finalLinksLocked} final file links open`} if the dispute ends with money
                    released to {otherName}.
                  </>
                ) : (
                  <>
                    {lastSub.finalLinksLocked === 1 ? "1 final file link opens" : `${lastSub.finalLinksLocked} final file links open`} when you approve
                    {m.autoReleaseAt ? <>, or automatically on <On d={m.autoReleaseAt} /> if you don't answer</> : ""}.
                  </>
                )}
              </span>
            </p>
          )}
        </div>
      )}

      {m.dispute && <DisputePanel m={m} side={side} otherName={otherName} busy={busy} act={act} post={post} k={k} path={path} />}

      {isOpen && checkout.provider === "coinbase" && <CryptoCheckout checkout={checkout} m={m} v={v} act={act} post={post} close={() => openCheckout(null)} busy={busy} />}
      {isOpen && checkout.provider !== "coinbase" && <TestCheckout checkout={checkout} m={m} P={P} fakeMode={fakeMode} act={act} post={post} close={() => openCheckout(null)} busy={busy} />}

      {v.status === "active" && !isOpen && (
        <div className="actions">
          {side === "client" && PAYABLE.includes(m.moneyStatus) && m.workStatus !== "cancelled" && (
            <PayChooser
              id={`pay-${m._id}`}
              amount={m.amount}
              retry={m.moneyStatus === "payment_failed"}
              crypto={canCrypto ? crypto : null}
              busy={busy === k("pay") ? "card" : busy === k("crypto") ? "crypto" : busy ? "other" : null}
              disabled={!!busy}
              onPay={startPay}
            />
          )}
          {side === "client" && PAYABLE.includes(m.moneyStatus) && m.workStatus !== "cancelled" && v.provider === "razorpay" && (
            <p className="pay-note">Payments are processed in Razorpay test mode{canCrypto ? "; crypto in Coinbase's sandbox" : ""}.</p>
          )}
          {side === "client" && m.moneyStatus === "payment_pending" && (
            <ActionButton
              className="fl-btn fl-btn-line"
              busy={busy === k(m.via === "coinbase" ? "crypto" : "pay")}
              busyLabel="Opening the checkout"
              disabled={!!busy}
              onClick={() => startPay(m.via === "coinbase" ? "crypto" : "card")}
            >
              Back to the checkout
            </ActionButton>
          )}
          {side === "freelancer" && m.workStatus === "not_started" && ["held_by_provider", "paid_to_freelancer", "collected"].includes(m.moneyStatus) && (
            <ActionButton busy={busy === k("start")} busyLabel="Starting" disabled={!!busy} onClick={() => act(k("start"), () => post(path("start")), "Started. Submit the work when it's ready.")}>
              Start this milestone
            </ActionButton>
          )}
          {side === "freelancer" && ["in_progress", "changes_requested"].includes(m.workStatus) && m.moneyStatus !== "disputed" && (
            <SubmitMilestone
              upfront={v.plan === "upfront"}
              m={m}
              otherName={otherName}
              busy={busy}
              sending={busy === k("submit")}
              send={(body) => act(k("submit"), () => post(path("submit"), body), `Work sent. ${otherName} can review it now.`)}
            />
          )}
          {side === "client" && m.workStatus === "submitted" && v.plan === "upfront" && m.moneyStatus === "held_by_workhive" && (
            <UpfrontReview key={m.submissionNumber} m={m} v={v} otherName={otherName} busy={busy} act={act} post={post} k={k} path={path} id={id} />
          )}
          {side === "client" && m.workStatus === "submitted" && v.plan !== "upfront" && m.moneyStatus !== "disputed" && (
            <>
              <Confirm
                label="Approve the work"
                icon={<FiCheck aria-hidden />}
                question={held ? `Approve this milestone and ask ${P} to release ${rupees(m.freelancerShare)} to ${otherName}? This can't be undone.` : `Approve this milestone's work?`}
                yes="Approve"
                k={k("approve")}
                run={() => act(k("approve"), () => post(path("approve")), held ? `Approved. ${P} was asked to release ${otherName}'s share.` : "Approved.")}
                disabled={!!busy}
              />
              <NoteAction
                id={`${id}-chg`}
                open="Ask for changes"
                icon={<FiRotateCcw aria-hidden />}
                label={`What should ${otherName} change?`}
                hint={`${otherName} sees this note and sends the work again.`}
                send="Send the request"
                busy={busy === k("changes")}
                disabled={!!busy}
                onSend={(note) => act(k("changes"), () => post(path("changes"), { note }), `Request sent to ${otherName}.`)}
              />
            </>
          )}
          {m.canRefund && (
            <Confirm
              label={v.plan === "upfront" ? (side === "client" ? "Call off the project" : "Call off and refund in full") : side === "client" ? "Ask for a refund" : "Refund the client"}
              question={
                v.plan === "upfront"
                  ? side === "client"
                    ? `Call off the project and get ${rupees(m.amount - m.advanceAmount)} back through ${P}? The ${rupees(m.advanceAmount)} advance stays with ${otherName}.`
                    : `Refund the full ${rupees(m.amount)} to ${otherName} through ${P}, your advance included? The project ends.`
                  : `Refund ${rupees(m.amount - m.refundedAmount)} to the client through ${P}? ${side === "client" ? "The milestone ends." : "You won't be paid for this milestone."}`
              }
              yes="Refund"
              tone="line"
              k={k("refund")}
              run={() => act(k("refund"), () => post(path("refund"), { reason: side === "client" ? "Client asked before the work was submitted" : "Freelancer refunded" }), `Refund requested from ${P}. It shows as refunded once ${P} has processed it.`)}
              disabled={!!busy}
            />
          )}
          {v.plan === "upfront" && m.moneyStatus === "held_by_workhive" && ["submitted", "changes_requested"].includes(m.workStatus) && (
            <NoteAction
              id={`${id}-dsp`}
              open={side === "client" ? "Report a problem / open dispute" : "Open a dispute"}
              icon={<FiAlertTriangle aria-hidden />}
              label={side === "client" ? "What's wrong with the work?" : "What's the problem?"}
              hint={`The remaining ${rupees(m.held)} and final files stay locked during the dispute. You and ${otherName} can agree a split, or WorkHive reviews the dispute after 7 days.`}
              minLength={10}
              send="Open the dispute"
              busy={busy === k("dispute")}
              disabled={!!busy}
              onSend={(reason) => act(k("dispute"), () => post(path("dispute"), { reason }), `Dispute opened. ${otherName} can see it now.`)}
            />
          )}
          {WAITING.includes(m.moneyStatus) && (
            <ActionButton className="fl-btn fl-btn-line" busy={busy === k("resync")} busyLabel={`Checking with ${P}`} disabled={!!busy} onClick={() => act(k("resync"), () => post(path("resync")))}>
              <FiRefreshCw aria-hidden /> Check with {P}
            </ActionButton>
          )}
        </div>
      )}

      {fakeMode && <TestProviderControls m={m} live={live} refund={refund} act={act} post={post} busy={busy} flName={flName} />}
    </li>
  );
}

// The client reviews the latest prepaid delivery before releasing its balance.
function UpfrontReview({ m, v, otherName, busy, act, post, k, path, id }) {
  const [reviewed, setReviewed] = useState(false);
  const remaining = m.revisionsRemaining;
  return (
    <section className="callout review-delivery" aria-labelledby={`${id}-review-title`}>
      <h5 id={`${id}-review-title`}>Review delivery {m.submissionNumber}</h5>
      <p>Open the preview links above, read the delivery note, and check the work against your agreement. Request changes or open a dispute if a preview is inaccessible or the work falls short.</p>
      {v.terms?.scope && <p className="review-scope"><strong>Agreed work</strong><br />{v.terms.scope}</p>}
      {m.autoReleaseAt && (
        <p className="review-deadline"><FiClock aria-hidden /> <strong>Review deadline</strong> <time dateTime={m.autoReleaseAt}>{new Date(m.autoReleaseAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</time>. The balance is due for automatic release after this deadline if you take no action.</p>
      )}
      <p><strong>{rupees(m.held)} awaiting release</strong> from your upfront payment. Approval unlocks the final file links.</p>
      <label className="review-check">
        <input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} disabled={!!busy} />
        <span>I reviewed this delivery and am satisfied it matches the agreed work.</span>
      </label>
      <Confirm
        key={reviewed ? "confirmed" : "unconfirmed"}
        label="Approve and release"
        icon={<FiCheck aria-hidden />}
        question={`Release ${rupees(m.held)} from your already-funded balance to ${otherName}? This records your approval and opens the final file links. This can't be undone.`}
        yes="Release balance"
        k={k("approve")}
        run={() => act(k("approve"), () => post(path("approve"), { reviewed, submissionNumber: m.submissionNumber }), `Work approved. ${rupees(m.held)} released from your upfront payment and final files are open.`)}
        disabled={!reviewed || !!busy}
      />
      {remaining > 0 ? (
        <>
          <p className="hint">{remaining} included revision {remaining === 1 ? "round remaining" : "rounds remaining"}. A change request pauses automatic release until a new delivery is submitted.</p>
          <NoteAction id={`${id}-review-changes`} open="Request changes" icon={<FiRotateCcw aria-hidden />} label={`What should ${otherName} change?`} hint="Describe the specific issue within the agreed work." send="Send revision request" minLength={10} busy={busy === k("changes")} disabled={!!busy} onSend={(note) => act(k("changes"), () => post(path("changes"), { note, submissionNumber: m.submissionNumber }), `Revision requested from ${otherName}.`)} />
        </>
      ) : (
        <p className="hint">All included revision rounds have been used. If the work still falls short, open a dispute below.</p>
      )}
    </section>
  );
}

// "Submit the work" opens the same links-and-note form regular projects use.
function SubmitMilestone({ m, otherName, busy, sending, send, upfront }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button type="button" className="fl-btn fl-btn-ink" onClick={() => setOpen(true)} disabled={!!busy}>
        <FiPackage aria-hidden /> Submit the work
      </button>
    );
  if (upfront) return <SubmitUpfront m={m} otherName={otherName} busy={busy} sending={sending} send={send} close={() => setOpen(false)} />;
  return (
    <SubmitWork
      c={{ _id: m._id }}
      idKey={`ms-${m._id}`}
      who={otherName}
      busy={!!busy}
      sending={sending}
      send={send}
      onDone={() => setOpen(false)}
      onCancel={() => setOpen(false)}
      hintText={`${otherName} opens the links, then approves this milestone or asks for changes.`}
    />
  );
}

// A dispute on a project paid up front: what was said, the offers, and a form to offer a split.
const whoName = (by, side, otherName) => (by === side ? "You" : otherName);
function DisputePanel({ m, side, otherName, busy, act, post, k, path }) {
  const d = m.dispute;
  const id = useId();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const amountRef = useRef(null);
  const held = m.held;
  const offers = d.offers || [];
  const pending = offers.filter((o) => o.status === "pending").slice(-1)[0];
  const theirs = pending && pending.by !== side;
  const fl = side === "freelancer" ? "you" : otherName;
  const cl = side === "client" ? "you" : otherName;
  const split = (o) => `${rupees(o.toFreelancer)} to ${o.by === "freelancer" ? (side === "freelancer" ? "you" : otherName) : fl}, ${rupees(held - o.toFreelancer)} back to ${cl}`;
  const entered = (() => {
    const s = String(amount).replace(/[,\s₹]/g, "");
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
    const p = Math.round(Number(s) * 100);
    return p >= 0 && p <= held ? p : null;
  })();
  const send = (e) => {
    e.preventDefault();
    if (entered == null) {
      setError(`Enter an amount from ₹0 to ${rupees(held)}.`);
      amountRef.current && amountRef.current.focus();
      return;
    }
    setError("");
    act(k("offer"), () => post(path("dispute/offer"), { toFreelancer: String(entered / 100), note: note.trim() }), `Offer sent to ${otherName}.`).then((r) => {
      if (r && r.ok) {
        setAmount("");
        setNote("");
      }
    });
  };
  if (d.status !== "open")
    return (
      <div className="callout plain dispute">
        <p className="c-head">
          <FiAlertTriangle aria-hidden /> {d.outcome && d.outcome.by === "admin" ? "WorkHive decided the dispute" : "The dispute was settled by agreement"}
          {d.outcome && <> on <On d={d.outcome.at} /></>}
        </p>
        {d.outcome && (
          <p className="hint">
            {rupees(d.outcome.toFreelancer)} to {fl}, {rupees(d.outcome.toClient)} back to {cl}.
          </p>
        )}
        {d.outcome && d.outcome.adminNote && <p className="quote">WorkHive: “{d.outcome.adminNote}”</p>}
      </div>
    );
  return (
    <div className="callout dispute" role="group" aria-labelledby={`${id}-h`}>
      <p className="c-head" id={`${id}-h`}>
        <FiAlertTriangle aria-hidden /> {whoName(d.openedBy, side, otherName)} opened a dispute on <On d={d.openedAt} />
      </p>
      <p className="quote">“{d.reason}”</p>
      <p className="hint">
        WorkHive holds {rupees(held)} and the final files stay locked. Agree how to split it here. If you can't agree by <On d={d.decideAfter} />, WorkHive
        decides after looking at the work and your messages.
      </p>
      {pending && (
        <div className="offer">
          <p>
            <b>{theirs ? `${otherName} offers` : "Your offer"}:</b> {split(pending)}.{pending.note ? ` “${pending.note}”` : ""}
            {!theirs && ` Waiting for ${otherName} to answer.`}
          </p>
          {theirs && (
            <div className="row">
              <Confirm
                label="Accept this split"
                icon={<FiCheck aria-hidden />}
                question={`Accept ${split(pending)}? This ends the dispute and can't be undone.`}
                yes="Accept"
                k={k("accept")}
                run={() => act(k("accept"), () => post(path("dispute/answer"), { accept: true }), "Split accepted. The dispute is over.")}
                disabled={!!busy}
              />
              <ActionButton className="fl-btn fl-btn-line" busy={busy === k("decline")} busyLabel="Turning it down" disabled={!!busy} onClick={() => act(k("decline"), () => post(path("dispute/answer"), { accept: false }), "Offer turned down.")}>
                Turn it down
              </ActionButton>
            </div>
          )}
        </div>
      )}
      <form className="offer-form-d" onSubmit={send} noValidate>
        <div className="fl-field" data-invalid={!!error || undefined}>
          <label htmlFor={`${id}-amt`}>{pending && !theirs ? "Change your offer: " : "Offer a split: "}how much goes to {side === "freelancer" ? "you" : otherName}? (₹)</label>
          <input id={`${id}-amt`} ref={amountRef} inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); if (error) setError(""); }} placeholder={`0 to ${held / 100}`} aria-invalid={!!error} aria-describedby={`${id}-amt-h`} />
          <span className="hint" id={`${id}-amt-h`}>
            {entered != null ? `${rupees(entered)} to ${fl}, ${rupees(held - entered)} back to ${cl}.` : `Out of the ${rupees(held)} WorkHive holds. The rest goes back to ${cl}.`}
          </span>
          {error && (
            <span className="fl-error" role="alert">
              {error}
            </span>
          )}
        </div>
        <div className="fl-field">
          <label htmlFor={`${id}-note`}>Note (optional)</label>
          <input id={`${id}-note`} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="row">
          <ActionButton type="submit" className="fl-btn fl-btn-line" busy={busy === k("offer")} busyLabel="Sending the offer" disabled={!!busy}>
            Send offer
          </ActionButton>
        </div>
      </form>
    </div>
  );
}

// Pay up front: preview links the client sees now, and the final files, which stay locked until
// the payment is released. The server checks the links again and hides the final ones.
const blankLinks = () => [{ url: "", label: "" }];
function LinkRows({ id, legend, hint, rows, setRows, bad, refs, placeholder }) {
  const set = (i, key, value) => setRows(rows.map((l, j) => (j === i ? { ...l, [key]: value } : l)));
  return (
    <fieldset className="links-set" aria-describedby={`${id}-hint`}>
      <legend>{legend}</legend>
      <p className="hint" id={`${id}-hint`}>
        {hint}
      </p>
      {rows.map((l, i) => (
        <div className="link-row" key={i} data-invalid={bad === i || undefined}>
          <div className="fl-field">
            <label htmlFor={`${id}-url-${i}`}>Link {rows.length > 1 ? i + 1 : ""}</label>
            <input id={`${id}-url-${i}`} ref={(el) => (refs.current[i] = el)} type="url" inputMode="url" autoComplete="off" spellCheck={false} maxLength={500} placeholder="https://" value={l.url} onChange={(e) => set(i, "url", e.target.value)} aria-invalid={bad === i} />
          </div>
          <div className="fl-field">
            <label htmlFor={`${id}-label-${i}`}>Name (optional)</label>
            <input id={`${id}-label-${i}`} type="text" maxLength={60} placeholder={placeholder} value={l.label} onChange={(e) => set(i, "label", e.target.value)} />
          </div>
          {rows.length > 1 && (
            <button type="button" className="fl-btn fl-btn--line link-remove" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label={`Remove link ${i + 1}`}>
              Remove
            </button>
          )}
        </div>
      ))}
      {rows.length < MAX_LINKS && (
        <button type="button" className="fl-btn fl-btn--line link-add" onClick={() => setRows([...rows, { url: "", label: "" }])}>
          + Add another link
        </button>
      )}
    </fieldset>
  );
}
function SubmitUpfront({ m, otherName, busy, sending, send, close }) {
  const id = `up-${m._id}`;
  const [preview, setPreview] = useState(blankLinks);
  const [final, setFinal] = useState(blankLinks);
  const [note, setNote] = useState("");
  const [error, setError] = useState(null); // { set: 'links' | 'finalLinks' | 'note', index, text }
  const pRefs = useRef([]);
  const fRefs = useRef([]);
  const noteRef = useRef(null);
  const show = (set, index, text) => {
    setError({ set, index, text });
    const el = set === "links" ? pRefs.current[index] : set === "finalLinks" ? fRefs.current[index] : noteRef.current;
    if (el) el.focus();
  };
  const filled = (rows) => rows.filter((l) => l.url.trim()).map((l) => ({ url: l.url.trim(), ...(l.label.trim() ? { label: l.label.trim() } : {}) }));
  const submit = async (e) => {
    e.preventDefault();
    for (const [set, rows] of [["links", preview], ["finalLinks", final]])
      for (let i = 0; i < rows.length; i++) {
        const why = checkLink(rows[i].url, i + 1);
        if (why) return show(set, i, set === "finalLinks" ? why.replace(/^Link /, "Final link ") : why);
      }
    if (!filled(preview).length) return show("links", 0, "Add at least one reviewable preview link.");
    if (!filled(final).length) return show("finalLinks", 0, `Add at least one link to the final files. ${otherName} gets them once the payment is released to you.`);
    const linkIdentity = (text) => { const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`); url.hash = ""; return url.href; };
    const previewUrls = new Set(filled(preview).map((link) => linkIdentity(link.url)));
    const duplicate = final.findIndex((link) => link.url.trim() && previewUrls.has(linkIdentity(link.url.trim())));
    if (duplicate !== -1) return show("finalLinks", duplicate, "Use a separate link for the locked final files.");
    if (note.trim().length < 10) return show("note", 0, "Describe what you delivered and what the client should review.");
    setError(null);
    const r = await send({ note: note.trim(), links: filled(preview), finalLinks: filled(final) });
    if (r && r.ok) close();
    else if (r && r.data) {
      const field = r.data.field || ({ preview_required: "links", final_links: "finalLinks", same_delivery_link: "finalLinks", review_note: "note" })[r.data.code];
      if (["links", "finalLinks", "note"].includes(field)) show(field, typeof r.data.index === "number" ? r.data.index : 0, r.data.error || "Check the delivery.");
    }
  };
  const errFor = (set) =>
    error && error.set === set ? (
      <p className="fl-error" role="alert">
        {error.text}
      </p>
    ) : null;
  return (
    <form className="note-form submit-work" onSubmit={submit} noValidate>
      <LinkRows id={`${id}-p`} legend="Review preview (required)" hint={`${otherName} sees these immediately. Share a view-only demo, screenshots, or a watermarked sample that shows the agreed work. Keep editable files, downloads and credentials in the separate final files section.`} rows={preview} setRows={(r) => { setPreview(r); setError(null); }} bad={error && error.set === "links" ? error.index : -1} refs={pRefs} placeholder="Preview" />
      {errFor("links")}
      <LinkRows id={`${id}-f`} legend="Locked final files (required)" hint={`Use separate links. WorkHive reveals them when the remaining payment is released. Set permissions so ${otherName} can access the files once the links are revealed.`} rows={final} setRows={(r) => { setFinal(r); setError(null); }} bad={error && error.set === "finalLinks" ? error.index : -1} refs={fRefs} placeholder="Final files" />
      {errFor("finalLinks")}
      <div className="fl-field">
        <label htmlFor={`${id}-note`}>Delivery note (required)</label>
        <textarea id={`${id}-note`} ref={noteRef} rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What you delivered, and anything they should check first." />
      </div>
      {errFor("note")}
      <div className="row">
        <ActionButton type="submit" disabled={!!busy} busy={sending} busyLabel="Submitting your work">
          <FiPackage aria-hidden /> Submit the work
        </ActionButton>
        <button type="button" className="fl-btn fl-btn-line" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// A short note behind a button (ask for changes).
function NoteAction({ id, open: openLabel, icon, label, hint, send, onSend, busy, disabled, ink, minLength = 1 }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const ref = useRef(null);
  useEffect(() => {
    if (open && ref.current) ref.current.focus();
  }, [open]);
  if (!open)
    return (
      <button type="button" className={`fl-btn ${ink ? "fl-btn-ink" : "fl-btn-line"}`} onClick={() => setOpen(true)} disabled={disabled}>
        {icon} {openLabel}
      </button>
    );
  const submit = async (e) => {
    e.preventDefault();
    if (note.trim().length < minLength) {
      setError(minLength > 1 ? `Write at least ${minLength} characters explaining the issue.` : "Write a short note first.");
      ref.current && ref.current.focus();
      return;
    }
    const r = await onSend(note.trim());
    if (r && r.ok) {
      setOpen(false);
      setNote("");
    }
  };
  return (
    <form className="note-form" onSubmit={submit} noValidate onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <div className="fl-field" data-invalid={!!error || undefined}>
        <label htmlFor={id}>{label}</label>
        <textarea id={id} ref={ref} rows={3} maxLength={4000} value={note} onChange={(e) => { setNote(e.target.value); if (error) setError(""); }} aria-invalid={!!error} aria-describedby={`${id}-h`} />
        <span className="hint" id={`${id}-h`}>
          {hint}
        </span>
        {error && (
          <span className="fl-error" role="alert">
            {error}
          </span>
        )}
      </div>
      <div className="row">
        <ActionButton type="submit" busy={busy} busyLabel="Sending">
          {send}
        </ActionButton>
        <button type="button" className="fl-btn fl-btn-line" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- the checkout
// With a real provider this is where its own checkout opens. The test provider has none, so this
// panel stands in for it: the result goes to the server exactly as a real checkout's would, and the
// server checks its signature and asks the provider before anything shows as paid.
// Crypto through Coinbase's sandbox. The invoice (a deposit address and a USDC amount) comes from
// Coinbase; "Send test USDC" asks the server to have Coinbase's sandbox simulate the deposit. The
// card only shows paid once the server has fetched the transfer from Coinbase and checked it.
function CryptoCheckout({ checkout, m, v, act, post, close, busy }) {
  const h = useRef(null);
  const co = checkout.checkout || {};
  const depositAddress = typeof co.address === "string" ? co.address.trim() : "";
  const pay = v.payments.find((p) => p.providerOrderId === checkout.providerOrderId);
  const status = pay ? pay.status : "pending";
  const step = ["captured", "refunded", "partially_refunded"].includes(status) ? 3 : status === "authorized" ? 2 : 1;
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const left = co.expiresAt ? Math.max(0, new Date(co.expiresAt).getTime() - now) : null;
  useEffect(() => {
    if (h.current) h.current.focus();
  }, []);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  // while Coinbase is confirming, ask again every few seconds
  const ask = useRef(null);
  ask.current = () => act(`${m._id}:cresync`, () => post(`/payments/milestones/${m._id}/resync`));
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (step !== 2 || tries >= 20) return undefined;
    const t = setTimeout(async () => {
      await ask.current();
      setTries((n) => n + 1);
    }, 3000);
    return () => clearTimeout(t);
  }, [step, tries]);
  useEffect(() => {
    if (step === 3) close();
  }, [step, close]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(depositAddress);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      /* the address is on screen to copy by hand */
    }
  };
  const send = () =>
    act(`${m._id}:send`, () => post(`/payments/milestones/${m._id}/crypto/send`, { providerOrderId: checkout.providerOrderId }), (r) =>
      r.data && r.data.milestones && r.data.milestones.some((x) => x._id === m._id && x.moneyStatus === "held_by_workhive")
        ? `Paid ${co.coinAmount} test USDC. Coinbase confirmed the transfer.`
        : "Sent. Waiting for Coinbase to confirm the transfer."
    );
  const mmss = left == null ? "" : `${String(Math.floor(left / 60000)).padStart(2, "0")}:${String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}`;
  return (
    <section className="checkout crypto" aria-labelledby={`cco-${m._id}`}>
      <div className="cc-top">
        <span className="coin" aria-hidden="true">
          $
        </span>
        <div>
          <h5 id={`cco-${m._id}`} tabIndex={-1} ref={h}>
            Pay {co.coinAmount} USDC
          </h5>
          <p className="hint">
            {rupees(checkout.amount)} at the demo rate of ₹{co.rate} = 1 USDC · {co.network}
          </p>
        </div>
        {left != null && step === 1 && (
          <span className={`timer${left < 120000 ? " low" : ""}`} aria-label={`Invoice expires in ${mmss}`}>
            <FiClock aria-hidden /> {mmss}
          </span>
        )}
      </div>
      {depositAddress && (
        <div className="deposit-qr">
          <QRCodeSVG value={depositAddress} size={184} level="M" marginSize={4} title="Coinbase sandbox deposit address QR code" role="img" aria-label="Coinbase sandbox deposit address QR code" />
          <div>
            <strong>Sandbox deposit QR</strong>
            <p className="hint">This code contains the deposit address. Use Send test USDC to simulate the payment. Do not send real cryptocurrency.</p>
          </div>
        </div>
      )}
      <div className="addr">
        <span className="lbl">Sandbox deposit address</span>
        <code>{depositAddress || "Deposit address unavailable"}</code>
        <button type="button" className="fl-btn fl-btn-line sm" onClick={copy} disabled={!depositAddress}>
          <FiCopy aria-hidden /> {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <ol className="cc-steps" aria-label="Payment progress">
        <li className="done">
          <FiCheck aria-hidden /> Invoice created at Coinbase
        </li>
        <li className={step >= 2 ? "done" : step === 1 ? "now" : ""}>
          {step >= 2 ? <FiCheck aria-hidden /> : <span className="dot" aria-hidden="true" />} Test USDC sent
        </li>
        <li className={step >= 3 ? "done" : step === 2 ? "now" : ""} aria-live="polite">
          {step >= 3 ? <FiCheck aria-hidden /> : <span className="dot" aria-hidden="true" />} {step === 2 ? "Coinbase is confirming…" : "Confirmed by Coinbase"}
        </li>
      </ol>
      {step === 1 && (
        <div className="row">
          <ActionButton busy={busy === `${m._id}:send`} busyLabel="Sending through Coinbase" disabled={!!busy || left === 0} onClick={send}>
            <FiHexagon aria-hidden /> Send test USDC
          </ActionButton>
          <button type="button" className="fl-btn fl-btn-line" onClick={close} disabled={!!busy}>
            Close
          </button>
        </div>
      )}
      <p className="pay-note">Coinbase sandbox: no real crypto moves. The deposit is simulated by Coinbase and checked by WorkHive before the project counts as paid.</p>
    </section>
  );
}

function TestCheckout({ checkout, m, P, fakeMode, act, post, close, busy }) {
  const h = useRef(null);
  useEffect(() => {
    if (h.current) h.current.focus();
  }, []);
  if (!fakeMode || !checkout.checkout || checkout.checkout.provider !== "fake")
    return (
      <div className="checkout" role="group" aria-label="Checkout">
        <p className="hint">This provider's checkout isn't connected yet.</p>
        <button type="button" className="fl-btn fl-btn-line" onClick={close}>
          Close
        </button>
      </div>
    );
  const finish = (outcome) =>
    act(
      `${m._id}:checkout`,
      async () => {
        const done = await post(`/payments/fake/checkout/${checkout.providerOrderId}`, { outcome });
        if (!done.ok) return done;
        close();
        if (outcome === "pending") return { ok: true, data: null };
        return post(`/payments/milestones/${m._id}/confirm`, { providerOrderId: checkout.providerOrderId, params: done.data.returnParams });
      },
      outcome === "success" ? null : outcome === "fail" ? "The test payment failed. Nothing was charged." : `The test payment is waiting for the bank. It shows as paid once ${P} confirms it.`
    );
  return (
    <section className="checkout" aria-labelledby={`co-${m._id}`}>
      <h5 id={`co-${m._id}`} tabIndex={-1} ref={h}>
        Test checkout · {rupees(checkout.amount)}
      </h5>
      <p className="hint">This stands in for {P}'s own checkout page. Pick what happens; no real money moves either way.</p>
      <div className="row">
        <ActionButton busy={busy === `${m._id}:checkout`} busyLabel="Paying" disabled={!!busy} onClick={() => finish("success")}>
          Pay {rupees(checkout.amount)}
        </ActionButton>
        <button type="button" className="fl-btn fl-btn-line" disabled={!!busy} onClick={() => finish("fail")}>
          Make it fail
        </button>
        <button type="button" className="fl-btn fl-btn-line" disabled={!!busy} onClick={() => finish("pending")}>
          Leave it with the bank
        </button>
        <button type="button" className="fl-btn fl-btn-line" disabled={!!busy} onClick={close}>
          Close
        </button>
      </div>
    </section>
  );
}

// What the provider would do on its own later (the bank confirming, settling, processing a
// refund). Test mode only: these call the test provider, which then tells the server as a real
// provider would.
function TestProviderControls({ m, live, refund, act, post, busy, flName }) {
  const controls = [];
  if (m.moneyStatus === "payment_pending" && live && live.providerPaymentId && live.status !== "failed")
    controls.push(["bank", "The bank confirms the payment", () => post(`/payments/fake/payments/${live.providerPaymentId}/capture`)]);
  if (m.moneyStatus === "released" && live && live.providerPaymentId)
    controls.push(["settle", `Settle to ${flName === "you" ? "your" : `${flName}'s`} bank`, () => post(`/payments/fake/splits/${encodeURIComponent(`${live.providerPaymentId}:0`)}/settle`)]);
  if (m.moneyStatus === "refund_pending" && refund && refund.providerRefundId) {
    controls.push(["rf-ok", "Process the refund", () => post(`/payments/fake/refunds/${refund.providerRefundId}`, { outcome: "processed" })]);
    controls.push(["rf-bad", "Make the refund fail", () => post(`/payments/fake/refunds/${refund.providerRefundId}`, { outcome: "failed" })]);
  }
  if (!controls.length) return null;
  return (
    <div className="test-controls" role="group" aria-label="Test provider controls">
      <span className="tc-label">Test provider:</span>
      {controls.map(([key, label, fn]) => (
        <ActionButton key={key} className="fl-btn fl-btn-line" busy={busy === `${m._id}:${key}`} busyLabel="Working" disabled={!!busy} onClick={() => act(`${m._id}:${key}`, async () => { const r = await fn(); return r.ok ? { ok: true, data: null } : r; })}>
          {label}
        </ActionButton>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- payments and refunds, with references
const PAY_STATUS = { created: "Started", pending: "Waiting", authorized: "Waiting for the bank", captured: "Paid", failed: "Failed", expired: "Expired", refunded: "Refunded", partially_refunded: "Part refunded", disputed: "Disputed" };
const REFUND_STATUS = { requested: "Requested", submitted: "With the provider", processed: "Processed", failed: "Failed" };
function History({ v }) {
  const title = (id) => (v.milestones.find((m) => m._id === id) || {}).title || "Milestone";
  const rows = [
    ...v.payments.map((p) => ({ at: p.capturedAt || p.createdAt, what: `${p.provider === "coinbase" ? "Coinbase sandbox payment" : "Payment"} for “${title(p.milestone)}”`, amount: p.amount, status: PAY_STATUS[p.status] || p.status, ref: p.providerPaymentId || p.providerOrderId, fee: p.fee, tax: p.tax, utr: p.split && p.split.utr })),
    ...v.refunds.map((r) => ({ at: r.processedAt || r.createdAt, what: `Refund for “${title(r.milestone)}”`, amount: r.amount, status: REFUND_STATUS[r.status] || r.status, ref: r.providerRefundId, why: r.failureReason })),
  ].sort((a, b) => new Date(a.at) - new Date(b.at));
  return (
    <table className="ledger">
      <thead>
        <tr>
          <th scope="col">Date</th>
          <th scope="col">What</th>
          <th scope="col">Amount</th>
          <th scope="col">Status</th>
          <th scope="col">Provider reference</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            <td>
              <On d={r.at} />
            </td>
            <td>
              {r.what}
              {r.fee != null && r.fee > 0 ? <small> · provider fee {rupees(r.fee)}, as reported</small> : null}
              {r.utr ? <small> · bank ref {r.utr}</small> : null}
              {r.why ? <small> · {r.why}</small> : null}
              <small className="m-only">
                <On d={r.at} /> · Provider ref <span className="ref">{r.ref || "—"}</span>
              </small>
            </td>
            <td className="num">{rupees(r.amount)}</td>
            <td>{r.status}</td>
            <td className="ref">{r.ref || "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const Card = styled.li`
  .tag.test {
    background: var(--fl-sand-2);
    color: var(--fl-ink-2);
    box-shadow: inset 0 0 0 1px var(--fl-line-strong);
  }
  .ok-msg {
    color: var(--fl-ink);
  }
  .ms-preview,
  .milestones {
    list-style: none;
    margin: 16px 0 0;
    padding: 0;
    display: grid;
    gap: 10px;
  }
  .ms-preview li {
    display: grid;
    grid-template-columns: 28px 1fr auto;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-field);
  }
  .ms-preview .a {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .ms-preview small {
    font-weight: 500;
    color: var(--fl-ink-3);
  }
  .n {
    display: inline-grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 6px;
    background: var(--fl-sand-2);
    color: var(--fl-ink-2);
    font: 700 0.95rem/1 var(--fl-display);
    letter-spacing: 0;
  }
  .ms {
    padding: 14px 16px 16px;
    border: 2px solid var(--fl-line);
    border-radius: var(--fl-radius);
    background: var(--fl-ground);
  }
  .ms.fin .n {
    background: var(--fl-clay);
    color: var(--fl-on-lantern);
  }
  .ms-head {
    display: grid;
    grid-template-columns: 28px 1fr auto;
    align-items: center;
    gap: 12px;
  }
  .ms-head h4 {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 700;
  }
  .amt {
    font: 700 1.1rem/1 var(--fl-display);
    letter-spacing: 0;
    font-variant-numeric: tabular-nums;
  }
  .two {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 24px;
    margin: 12px 0 0;
  }
  .two div {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .two dt {
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--fl-ink-3);
  }
  .two dd {
    margin: 0;
  }
  .chip {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 6px;
    background: var(--fl-sand-2);
    color: var(--fl-ink);
    font-size: 0.85rem;
    font-weight: 600;
  }
  .chip.money.wait {
    background: var(--fl-clay-tint);
    color: var(--fl-clay-ink);
  }
  .chip.money.ok,
  .chip.money.done {
    background: var(--fl-ink);
    color: var(--fl-on-ink);
  }
  .chip.money.bad {
    background: var(--fl-danger-tint);
    color: var(--fl-danger);
  }
  .chip.money.off {
    color: var(--fl-ink-3);
  }
  .refund-failed {
    margin-top: 6px;
    color: var(--fl-danger);
  }
  .money-words {
    margin: 8px 0 0;
    max-width: 68ch;
    color: var(--fl-ink-2);
    line-height: 1.5;
  }
  .ms .callout {
    margin-top: 12px;
  }
  .ms .actions {
    margin-top: 14px;
  }
  .review-delivery {
    flex: 1 1 100%;
    display: grid;
    gap: 10px;
    min-width: 0;
  }
  .review-delivery h5, .review-delivery p {
    margin: 0;
  }
  .review-delivery h5 {
    font-size: 1.1rem;
  }
  .review-scope, .review-deadline {
    padding: 8px 10px;
    border-radius: 8px;
    background: var(--fl-surface);
  }
  .review-check {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    font-weight: 600;
  }
  .review-check input {
    flex: none;
    width: 18px;
    height: 18px;
    margin-top: 3px;
    accent-color: var(--fl-ink);
  }
  .payout {
    display: grid;
    gap: 8px;
  }
  .payout-form {
    display: grid;
    gap: 10px;
  }
  .pf-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 14px;
  }
  @media (max-width: 560px) {
    .pf-grid {
      grid-template-columns: 1fr;
    }
  }
  .dispute .offer {
    margin: 10px 0;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--fl-surface, rgba(255, 255, 255, 0.6));
  }
  .dispute .offer p {
    margin: 0 0 8px;
  }
  .offer-form-d {
    display: grid;
    gap: 10px;
    margin-top: 10px;
  }
  .c-sub {
    margin: 10px 0 4px;
    font-weight: 700;
    font-size: 0.9rem;
  }
  .locked {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    margin: 10px 0 0;
    font-size: 0.9rem;
    color: var(--fl-ink-2);
  }
  .locked svg {
    flex: none;
    margin-top: 3px;
  }
  .checkout.crypto {
    display: grid;
    gap: 12px;
    padding: 16px;
    border-radius: 14px;
    border: 2px solid #2775ca;
    background: linear-gradient(160deg, rgba(39, 117, 202, 0.1), rgba(255, 194, 71, 0.08));
  }
  .crypto .cc-top {
    display: flex;
    gap: 12px;
    align-items: center;
  }
  .crypto .cc-top > div {
    flex: 1;
    min-width: 0;
  }
  .crypto h5 {
    margin: 0;
    font-size: 1.15rem;
  }
  .crypto .hint {
    margin: 2px 0 0;
  }
  .crypto .coin {
    flex: none;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: #2775ca;
    color: #fff;
    font-weight: 800;
    font-size: 1.2rem;
  }
  .crypto .timer {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
  }
  .crypto .timer.low {
    color: #b42318;
  }
  .crypto .deposit-qr {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px 16px;
  }
  .crypto .deposit-qr svg {
    display: block;
    flex: none;
    max-width: 100%;
    height: auto;
    border-radius: 8px;
    background: #fff;
  }
  .crypto .deposit-qr > div {
    flex: 1 1 160px;
    min-width: 0;
  }
  .crypto .addr {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 4px 8px;
    align-items: center;
  }
  .crypto .addr .lbl {
    grid-column: 1 / -1;
    font-size: 0.85rem;
    font-weight: 700;
  }
  .crypto .addr code {
    padding: 8px 10px;
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.06);
    font-size: 0.85rem;
    overflow-wrap: anywhere;
  }
  .crypto .cc-steps {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 6px;
  }
  .crypto .cc-steps li {
    display: flex;
    gap: 8px;
    align-items: center;
    opacity: 0.55;
  }
  .crypto .cc-steps li.done,
  .crypto .cc-steps li.now {
    opacity: 1;
  }
  .crypto .cc-steps li.done svg {
    color: #1a7f37;
  }
  .crypto .cc-steps .dot {
    width: 10px;
    height: 10px;
    margin: 0 3px;
    border-radius: 50%;
    border: 2px solid currentColor;
  }
  .crypto .cc-steps li.now .dot {
    background: #2775ca;
    border-color: #2775ca;
    animation: ccpulse 1.2s ease-in-out infinite;
  }
  @keyframes ccpulse {
    50% {
      transform: scale(1.35);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .crypto .cc-steps li.now .dot {
      animation: none;
    }
  }
  .pay-note {
    flex-basis: 100%;
    margin: 0;
    color: var(--fl-ink-3);
    font-size: 0.85rem;
  }
  .checkout {
    display: grid;
    gap: 10px;
    margin-top: 14px;
    padding: 14px 16px;
    border: 2px solid var(--fl-clay-edge);
    border-radius: var(--fl-radius);
    background: var(--fl-clay-tint);
  }
  .checkout h5 {
    margin: 0;
    font: 700 1.1rem/1.2 var(--fl-display);
    letter-spacing: 0;
    color: var(--fl-clay-ink);
  }
  .checkout h5:focus {
    outline: none;
  }
  .checkout .hint {
    color: var(--fl-ink);
  }
  .checkout .row,
  .payout .row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .test-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 2px dashed var(--fl-line);
  }
  .test-controls .fl-btn {
    height: 36px;
    padding: 0 12px;
    font-size: 0.85rem;
  }
  .tc-label {
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--fl-ink-3);
  }
  .ledger {
    width: 100%;
    margin-top: 10px;
    border-collapse: collapse;
    font-size: 0.88rem;
  }
  .ledger th,
  .ledger td {
    padding: 8px 10px 8px 0;
    border-bottom: 1px solid var(--fl-line);
    text-align: left;
    vertical-align: top;
  }
  .ledger th {
    font-weight: 600;
    color: var(--fl-ink-3);
  }
  .ledger .num {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .ledger .ref {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.8rem;
    color: var(--fl-ink-3);
    word-break: break-all;
  }
  .ledger small {
    color: var(--fl-ink-3);
  }
  .ledger .m-only {
    display: none;
  }
  @media (max-width: 640px) {
    .ledger th:nth-child(1),
    .ledger td:nth-child(1),
    .ledger th:nth-child(5),
    .ledger td:nth-child(5) {
      display: none;
    }
    .ledger .m-only {
      display: block;
      margin-top: 4px;
    }
  }
`;
