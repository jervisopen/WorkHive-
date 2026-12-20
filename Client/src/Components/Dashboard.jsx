import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import styled from "styled-components";
import { FiAlertCircle, FiClock, FiUser, FiX } from "react-icons/fi";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { ClayBand, Surface, useHidePreloader } from "./Shell";
import { api, rupees } from "../Helpers/api";
import ActionButton from "./ActionButton";
import MessageButton from "./MessageButton";
import Wallet from "./Wallet";
import PaymentCenter from "./PaymentCenter";
import ViewSwitch from "./ViewSwitch";
import ProjectCard, { Confirm, Pending, nameOf, needsYou } from "./ProjectCard";
import MilestoneProject from "./MilestoneProject";
import OfferForm from "./OfferForm";
import { isLegacy, moneyMode, OPEN, DONE } from "./projectStatus";
import DoneCheck from "../motion/DoneCheck";
import { SPRING_SELECT, swap, toast } from "../motion/tokens";
import { UserContext } from "../Routing";

// One dashboard, two sides. HIRING: the jobs you posted, the proposals on them, and the projects
// you hired for. WORKING: the proposals you sent and the projects you deliver.
// New projects carry no money through WorkHive: hire -> the freelancer submits the work -> the
// client marks it complete (or asks for changes). Older projects keep their own controls
// (see ProjectCard.jsx) until they close.

const PROPOSAL = { pending: "Waiting", accepted: "Hired", declined: "Not taken", withdrawn: "Withdrawn" };
const when = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");

const loadScript = (src) =>
  new Promise((ok, no) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement("script");
    s.src = src;
    s.onload = ok;
    s.onerror = no;
    document.body.appendChild(s);
  });

// What a finished action says, and what it says if it had already been done.
const DID = {
  submit: (c) => (isLegacy(c) ? "Work sent. The client has been asked to release the payment." : `Work submitted. ${nameOf(c.client)} can review it now.`),
  changes: (c) => `Request sent. ${nameOf(c.freelancer)} will see your note and send the work again.`,
  complete: () => "Project marked complete.",
  cancel: (c) => (isLegacy(c) ? "Hire called off." : "Project called off."),
  release: (c, config) =>
    ({
      route: `Release sent to Razorpay. Razorpay settles ${nameOf(c.freelancer)}'s share to their bank.`,
      test: `Released to ${nameOf(c.freelancer)}'s test-money wallet. No real money moved.`,
      tracked: "Marked as released. The payout hasn't been sent: WorkHive still owes it and settles it by hand.",
      crypto: "Marked as released. The payout hasn't been sent: WorkHive still owes it and settles it by hand.",
    }[moneyMode(c, config)]),
  refund: (c, config) =>
    ({
      test: "Test money returned. Nothing was charged.",
      crypto: "Marked for a refund. Crypto refunds aren't sent automatically; WorkHive settles them by hand.",
    }[moneyMode(c, config)] || "Refund requested from Razorpay. Banks usually take 5 to 7 working days."),
};
const SAME = {
  submit: "Your work had already been submitted.",
  changes: "The project is already back in progress.",
  complete: "This project was already marked complete.",
  cancel: "This project was already called off.",
};

// Projects that need you first, then the ones under way, then the finished ones.
const rank = (c, side) => (needsYou(c, side) ? 0 : OPEN.includes(c.status) ? 1 : 2);
const ordered = (cs, side) =>
  cs
    .map((c, i) => [c, i])
    .sort((a, b) => rank(a[0], side) - rank(b[0], side) || a[1] - b[1])
    .map(([c]) => c);

const Dashboard = () => {
  useHidePreloader();
  const navigate = useNavigate();
  const { dispatch } = useContext(UserContext);
  const [params, setParams] = useSearchParams();
  const askedTab = params.get("tab") === "working" ? "working" : "hiring";
  const [data, setData] = useState(null);
  // A client account sees only Hiring and a freelancer only Working; an account from before the
  // split (no side) keeps both tabs.
  const role = data && data.me.role;
  const tab = role === "client" ? "hiring" : role === "freelancer" ? "working" : askedTab;
  const [state, setState] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null);
  // milestone payments: off unless the server says otherwise (GET /payments/status)
  const [pay, setPay] = useState({ on: false });
  const [offering, setOffering] = useState(null);   // the proposal an offer form is open for
  useEffect(() => {
    api("GET", "/payments/status").then((r) => r.ok && r.data && setPay(r.data));
  }, []);
  const [flash, setFlash] = useState(params.get("paid") === "crypto" ? { tone: "ok", text: "Thanks. Your crypto payment for this older project is on its way. The project shows as paid once the network confirms it, usually within a few minutes; refresh this page to check." } : null);

  // `quiet`: a refresh after an action keeps what is on screen if it fails.
  const load = useCallback(
    async (quiet = false) => {
      const r = await api("GET", "/dashboard");
      if (r.status === 401) {
        dispatch({ type: "USER", payload: false });
        return navigate("/Login", { replace: true });
      }
      if (!r.ok) {
        if (!quiet) setState("error");
        return;
      }
      dispatch({ type: "USER", payload: r.data.me.role || true });
      setData(r.data);
      setState("ready");
    },
    [navigate, dispatch]
  );
  useEffect(() => {
    load();
  }, [load]);

  // Good news clears itself after a few seconds; a problem, or something still in progress
  // ("wait"), stays until dismissed or replaced.
  useEffect(() => {
    if (!flash || flash.tone !== "ok") return undefined;
    const t = setTimeout(() => setFlash(null), 6000);
    return () => clearTimeout(t);
  }, [flash]);

  // Runs an action, refreshes the dashboard from the server (so what shows is what is stored), then
  // says how it went. A conflict (someone else changed it first) also refreshes, so the card catches up.
  // A second click on the same action while the first is still on its way shares the first request,
  // so a double-click sends one request and shows one message.
  const inFlight = useRef(new Map());
  const run = (fn, okText, key = null) => {
    if (key && inFlight.current.has(key)) return inFlight.current.get(key);
    const p = runOnce(fn, okText, key).finally(() => key && inFlight.current.delete(key));
    if (key) inFlight.current.set(key, p);
    return p;
  };
  const runOnce = async (fn, okText, key) => {
    setBusy(true);
    setPending(key);
    const r = await fn();
    if (r.ok || r.status === 409) await load(true);
    setBusy(false);
    setPending(null);
    if (!r.ok) setFlash({ tone: "bad", text: r.error });
    else {
      const text = typeof okText === "function" ? okText(r) : okText;
      if (text) setFlash({ tone: "ok", text });
    }
    return r;
  };
  // After Razorpay's checkout: ask the server to verify the payment. If Razorpay hasn't captured it
  // yet (202 { pending }), ask again every 5 s for up to 2 minutes (verifying is safe to repeat),
  // then refresh the dashboard and say plainly where things stand.
  const alive = useRef(true);
  useEffect(() => () => (alive.current = false), []);
  const confirmPayment = async (c, resp) => {
    const key = `${c._id}:pay`;
    const url = `/contracts/${c._id}/pay/razorpay/verify`;
    const isPending = (r) => r.status === 202 || Boolean(r.ok && r.data && r.data.pending);
    setBusy(true);
    setPending(key);
    let r = await api("POST", url, resp);
    if (isPending(r)) {
      setBusy(false); // other projects stay usable while this one is being confirmed
      setFlash({ tone: "wait", text: "Razorpay is still confirming your payment. We'll keep checking for up to 2 minutes; you can stay on this page." });
      const until = Date.now() + 120000;
      while (alive.current && isPending(r) && Date.now() < until) {
        await new Promise((ok) => setTimeout(ok, 5000));
        if (!alive.current) return;
        r = await api("POST", url, resp);
      }
      if (!alive.current) return;
    }
    await load(true);
    setBusy(false);
    setPending(null);
    if (isPending(r))
      return setFlash({
        tone: "bad",
        text: "Razorpay hasn't confirmed this payment yet. Don't pay twice: refresh this page in a few minutes. If it still shows as unpaid, try Pay again later or contact us.",
        link: { to: "/contact", label: "Contact us" },
      });
    if (!r.ok) return setFlash({ tone: "bad", text: r.error, link: { to: "/contact", label: "Contact us" } });
    setFlash({
      tone: "ok",
      text: moneyMode(c, data && data.config) === "route" ? `Paid through Razorpay. The project shows when Razorpay confirms the hold on ${nameOf(c.freelancer)}'s share.` : `Paid. WorkHive has received ${rupees(c.amount)} for this older project.`,
    });
  };

  const act = {
    post: (c, what, body) =>
      run(
        () => api("POST", `/contracts/${c._id}/${what}`, body),
        (r) => (r.data && r.data.unchanged && SAME[what]) || (DID[what] ? DID[what](c, data && data.config) : null),
        `${c._id}:${what}`
      ),
    proposal: (p, what) =>
      run(
        () => api("POST", `/proposals/${p._id}/${what}`),
        (r) =>
          ({
            accept: r.data && r.data.unchanged ? `${nameOf(p.freelancer)} was already hired. The project is in Projects.` : `You hired ${nameOf(p.freelancer)}. The project is in Projects; their work shows up there when they submit it.`,
            decline: "Proposal declined.",
            withdraw: "Proposal withdrawn.",
          }[what]),
        `${p._id}:${what}`
      ).then((r) => {
        if (r.ok && what === "accept") setView("contracts");
        return r;
      }),
    closeJob: (j) => run(() => api("POST", `/jobs/${j._id}/close`), "Job closed.", `${j._id}:close`),
    deleteJob: (j) => run(() => api("DELETE", `/jobs/${j._id}`), "Job deleted.", `${j._id}:delete`),
    // ---- older projects only
    payTest: (c) => run(() => api("POST", `/contracts/${c._id}/pay/test`), "Paid with test money. Nothing was charged.", `${c._id}:paytest`),
    payCrypto: async (c) => {
      const r = await run(() => api("POST", `/contracts/${c._id}/pay/crypto`), null, `${c._id}:crypto`);
      if (r.ok && r.data.url) window.location.assign(r.data.url);
    },
    payRazorpay: async (c) => {
      setBusy(true);
      setPending(`${c._id}:pay`);
      const r = await api("POST", `/contracts/${c._id}/pay/razorpay`);
      if (!r.ok) {
        setBusy(false);
        setPending(null);
        if (r.status === 409) load(true);
        return setFlash({ tone: "bad", text: r.error });
      }
      try {
        await loadScript("https://checkout.razorpay.com/v1/checkout.js");
      } catch (e) {
        setBusy(false);
        setPending(null);
        return setFlash({ tone: "bad", text: "Razorpay's checkout didn't load. Check your connection and try again." });
      }
      const o = r.data;
      const rz = new window.Razorpay({
        key: o.keyId,
        amount: o.amount,
        currency: o.currency,
        name: "WorkHive",
        description: `${o.description} (older project)`,
        order_id: o.orderId,
        prefill: o.prefill,
        theme: { color: "#ffc247" },
        handler: (resp) => confirmPayment(c, resp),
        modal: {
          ondismiss: () => {
            setBusy(false);
            setPending(null);
          },
        },
      });
      rz.on("payment.failed", (resp) => setFlash({ tone: "bad", text: (resp.error && resp.error.description) || "The payment didn't go through. Nothing was taken; you can try again." }));
      rz.open();
    },
  };

  const view = useMemo(() => {
    if (!data) return null;
    const uid = String(data.me._id);
    const asClient = ordered(
      data.contracts.filter((c) => c.client && String(c.client._id) === uid),
      "client"
    );
    const asFreelancer = ordered(
      data.contracts.filter((c) => c.freelancer && String(c.freelancer._id) === uid),
      "freelancer"
    );
    const count = (cs, statuses) => cs.filter((c) => statuses.includes(c.status)).length;
    const byJob = {};
    data.proposalsReceived.forEach((p) => {
      (byJob[p.job] = byJob[p.job] || []).push(p);
    });
    // the proposal each contract came from: the agreed time and what was pitched
    const proposals = {};
    [...data.proposalsReceived, ...data.proposalsSent].forEach((p) => {
      proposals[String(p._id)] = p;
    });
    const toReview = data.proposalsReceived.filter((p) => p.status === "pending").length;
    const waiting = data.proposalsSent.filter((p) => p.status === "pending").length;
    return {
      asClient,
      asFreelancer,
      byJob,
      proposals,
      toReview,
      waiting,
      hiring: [
        ["Open jobs", data.jobs.filter((j) => j.status === "open" || !j.status).length],
        ["Proposals to review", toReview],
        // an offer the freelancer hasn't accepted yet isn't a project yet
        ["Active projects", count(asClient, OPEN.filter((s) => s !== "offered"))],
        ["Completed", count(asClient, DONE)],
      ],
      working: [
        ["Proposals waiting", waiting],
        ["Active projects", count(asFreelancer, ["active", "awaiting_payment", "in_escrow"])],
        ["Awaiting review", count(asFreelancer, ["delivered", "submitted"])],
        ["Completed", count(asFreelancer, DONE)],
      ],
    };
  }, [data]);

  const setTab = (t) => setParams(t === "working" ? { tab: "working" } : {});
  // Which of the side's two views is showing, kept in the address so a refresh or Back keeps it.
  // With nothing chosen yet: Projects, unless there are none and the other view has something.
  const viewOf = (side) => {
    const opts = side === "hiring" ? ["contracts", "jobs"] : ["contracts", "proposals"];
    const asked = params.get("view");
    if (opts.includes(asked)) return asked;
    const contracts = side === "hiring" ? view.asClient : view.asFreelancer;
    const other = side === "hiring" ? data.jobs : data.proposalsSent;
    return contracts.length || !other.length ? "contracts" : opts[1];
  };
  const setView = (v) => {
    const next = new URLSearchParams(params);
    next.set("view", v);
    setParams(next, { replace: true });
  };
  const first = data && (data.me.firstName || (data.me.name || "").split(" ")[0]);

  return (
    <>
      <Helmet>
        <title>Dashboard – WorkHive</title>
      </Helmet>
      <Navbar />
      <Surface>
        <ClayBand
          art="job"
          title={first ? `Hi, ${first}.` : "Your dashboard"}
          lede={
            role === "client"
              ? "The jobs you've posted, the proposals on them, and the projects you've hired for."
              : role === "freelancer"
                ? "The proposals you've sent and the projects you're working on."
                : "Everything you're hiring for and working on."
          }
        />
        <Pending.Provider value={pending}>
          <Board className="fl-wrap">
            {data && data.me.admin && (
              <p className="admin-link">
                <Link to="/admin" className="fl-btn fl-btn-line">
                  <FiAlertCircle aria-hidden /> Admin: disputes
                </Link>
              </p>
            )}
            {state === "loading" && (
              <div aria-busy="true" aria-label="Loading your dashboard">
                <span className="fl-sk" style={{ width: "50%", marginBottom: 16 }} />
                <span className="fl-sk" style={{ width: "80%" }} />
              </div>
            )}
            {state === "error" && (
              <div className="fl-state" role="alert">
                <h2>We couldn't load your dashboard.</h2>
                <p>Check your connection and try again.</p>
                <button type="button" className="fl-btn fl-btn-ink" onClick={() => load()}>
                  Try again
                </button>
              </div>
            )}
            {state === "ready" && view && (
              <>
                {!role && (
                  <div className="tabs" role="tablist" aria-label="Dashboard">
                    {[
                      ["hiring", "Hiring"],
                      ["working", "Working"],
                    ].map(([k, l]) => (
                      <button key={k} type="button" role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls={`panel-${k}`} className="tab" onClick={() => setTab(k)}>
                        {l}
                        {tab === k && <m.span layoutId="dash-tab" className="tab-ink" transition={SPRING_SELECT} aria-hidden="true" />}
                      </button>
                    ))}
                  </div>
                )}
                <AnimatePresence mode="wait" initial={false}>
                  <m.div key={tab} {...swap}>
                    <dl className="stats">
                      {view[tab].map(([k, v]) => (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd>{v}</dd>
                        </div>
                      ))}
                    </dl>

                    <PaymentCenter key={tab} side={tab === "hiring" ? "client" : "freelancer"} refreshKey={data} onNotice={setFlash} />

                    {tab === "hiring" ? (
                      <m.section id="panel-hiring" role={role ? undefined : "tabpanel"} aria-labelledby={role ? undefined : "tab-hiring"}>
                        <ViewSwitch
                          id="hiring"
                          label="Your hiring"
                          value={viewOf("hiring")}
                          onChange={setView}
                          views={[
                            {
                              key: "contracts",
                              label: "Projects",
                              count: view.asClient.length,
                              content: view.asClient.length ? (
                                <ul className="list">
                                  {view.asClient.map((c) => (
                                    c.flow === "managed" ? (
                                      <MilestoneProject key={c._id} c={c} side="client" pay={pay} onChanged={() => load(true)} />
                                    ) : (
                                      <ProjectCard key={c._id} c={c} side="client" config={data.config} act={act} busy={busy} proposal={view.proposals[String(c.proposal)]} />
                                    )
                                  ))}
                                </ul>
                              ) : (
                                <div className="empty">
                                  <p>
                                    <b>No projects yet.</b>{" "}
                                    {view.toReview
                                      ? `You have ${view.toReview} proposal${view.toReview === 1 ? "" : "s"} waiting. Hire someone and the project shows up here.`
                                      : data.jobs.length
                                        ? "When you hire someone from a proposal on your jobs, the project shows up here."
                                        : "Post a job, and when you hire someone from its proposals, the project shows up here."}
                                  </p>
                                  <div className="row">
                                    {view.toReview ? (
                                      <button type="button" className="fl-btn fl-btn-ink" onClick={() => setView("jobs")}>
                                        Review proposals
                                      </button>
                                    ) : (
                                      <Link to="/FindJobs/PostJobs" className="fl-btn fl-btn-ink">
                                        Post a job
                                      </Link>
                                    )}
                                    <Link to="/FindFreelancer" className="fl-btn fl-btn-line">
                                      Find freelancers
                                    </Link>
                                  </div>
                                </div>
                              ),
                            },
                            {
                              key: "jobs",
                              label: "Your jobs",
                              count: data.jobs.length,
                              content: data.jobs.length ? (
                                <ul className="list">
                                  {data.jobs.map((j) => {
                                    const ps = view.byJob[j._id] || [];
                                    return (
                                      <li key={j._id} className="job fl-card">
                                        <div className="top">
                                          <div>
                                            <h3>
                                              <Link to={`/FindJobs/${j._id}`}>{j.title}</Link>
                                            </h3>
                                            <p className="who">
                                              Posted {when(j.createdAt)} · {ps.length} proposal{ps.length === 1 ? "" : "s"}
                                            </p>
                                          </div>
                                          <span className={`status ${j.status === "open" || !j.status ? "held" : "off"}`}>
                                            {j.status === "hired"
                                              ? data.contracts.some((c) => String(c.job && (c.job._id || c.job)) === String(j._id) && c.status === "offered")
                                                ? "Offer sent"
                                                : "Hired"
                                              : j.status === "closed"
                                                ? "Closed"
                                                : "Open"}
                                          </span>
                                        </div>
                                        {ps.length > 0 && (
                                          <ul className="proposals">
                                            {ps.map((p) => (
                                              <li key={p._id}>
                                                <div className="p-head">
                                                  <strong>{p.freelancer && p.freelancer._id ? <Link to={`/people/${p.freelancer._id}`}>{nameOf(p.freelancer)}</Link> : nameOf(p.freelancer)}</strong>
                                                  <span>
                                                    {rupees(p.amount)}
                                                    {p.duration ? ` · ${p.duration}` : ""}
                                                    {pay.on && pay.model === "p_collect" ? ` · ${p.advancePct || 30}% advance` : ""}
                                                  </span>
                                                  <span className={`tag ${p.status}`}>{PROPOSAL[p.status]}</span>
                                                </div>
                                                <Glance who={p.freelancer} />
                                                <p className="cover">{p.coverLetter}</p>
                                                <div className="actions">
                                                  {p.status === "pending" && pay.on && offering !== p._id && (
                                                    <button type="button" className="fl-btn fl-btn-ink" disabled={busy} onClick={() => setOffering(p._id)}>
                                                      Hire with milestone payments
                                                    </button>
                                                  )}
                                                  {p.status === "pending" && offering !== p._id && (
                                                    <>
                                                      <Confirm
                                                        tone={pay.on ? "line" : "ink"}
                                                        label={pay.on ? `Hire without paying through WorkHive` : `Hire ${nameOf(p.freelancer)}`}
                                                        question={`Hire ${nameOf(p.freelancer)} at ${rupees(p.amount)}${p.duration ? `, ${p.duration.toLowerCase()}` : ""}? Other proposals on this job will be declined.`}
                                                        yes="Hire"
                                                        k={`${p._id}:accept`}
                                                        run={() => act.proposal(p, "accept")}
                                                        disabled={busy}
                                                      />
                                                      <ActionButton className="fl-btn fl-btn-line" disabled={busy} busy={pending === `${p._id}:decline`} busyLabel="Declining" onClick={() => act.proposal(p, "decline")}>
                                                        Decline
                                                      </ActionButton>
                                                    </>
                                                  )}
                                                  {p.status === "accepted" && (
                                                    <button type="button" className="fl-btn fl-btn-line" onClick={() => setView("contracts")}>
                                                      Open the project
                                                    </button>
                                                  )}
                                                  {p.freelancer && p.freelancer._id && !p.freelancer.deleted && (
                                                    <Link to={`/people/${p.freelancer._id}`} className="fl-btn fl-btn-line">
                                                      <FiUser aria-hidden /> Profile and portfolio
                                                    </Link>
                                                  )}
                                                  {p.freelancer && p.freelancer._id && <MessageButton withId={p.freelancer._id} jobId={j._id} label={`Message ${nameOf(p.freelancer)}`} />}
                                                </div>
                                                {pay.on && offering === p._id && p.status === "pending" && (
                                                  <OfferForm
                                                    proposal={p}
                                                    freelancerName={nameOf(p.freelancer)}
                                                    jobTitle={j.title}
                                                    pay={pay}
                                                    busy={pending === `${p._id}:offer`}
                                                    onCancel={() => setOffering(null)}
                                                    onSend={(body) =>
                                                      run(() => api("POST", "/payments/offers", body), `Offer sent to ${nameOf(p.freelancer)}. It's in Projects; they accept it there.`, `${p._id}:offer`).then((r) => {
                                                        if (r.ok) {
                                                          setOffering(null);
                                                          setView("contracts");
                                                        }
                                                        return r;
                                                      })
                                                    }
                                                  />
                                                )}
                                              </li>
                                            ))}
                                          </ul>
                                        )}
                                        {j.status !== "hired" && (
                                          <div className="actions">
                                            {(j.status === "open" || !j.status) && (
                                              <>
                                                {!ps.length && <p className="hint">No proposals yet. Freelancers see this job on Find jobs.</p>}
                                                <Confirm label="Close job" question="Close this job? Waiting proposals will be declined." yes="Close job" tone="line" k={`${j._id}:close`} run={() => act.closeJob(j)} disabled={busy} />
                                              </>
                                            )}
                                            <Confirm label="Delete job" question="Delete this job? It will be removed from your listings and Find jobs, and waiting proposals will be declined." yes="Delete job" tone="line" k={`${j._id}:delete`} run={() => act.deleteJob(j)} disabled={busy} />
                                          </div>
                                        )}
                                      </li>
                                    );
                                  })}
                                </ul>
                              ) : (
                                <div className="empty">
                                  <p>
                                    <b>You haven't posted a job yet.</b> Describe the work, set a budget, and freelancers can send you proposals.
                                  </p>
                                  <Link to="/FindJobs/PostJobs" className="fl-btn fl-btn-ink">
                                    Post a job
                                  </Link>
                                </div>
                              ),
                            },
                          ]}
                        />
                      </m.section>
                    ) : (
                      <m.section id="panel-working" role={role ? undefined : "tabpanel"} aria-labelledby={role ? undefined : "tab-working"}>
                        <ViewSwitch
                          id="working"
                          label="Your work"
                          value={viewOf("working")}
                          onChange={setView}
                          views={[
                            {
                              key: "contracts",
                              label: "Projects",
                              count: view.asFreelancer.length,
                              content: view.asFreelancer.length ? (
                                <ul className="list">
                                  {view.asFreelancer.map((c) => (
                                    c.flow === "managed" ? (
                                      <MilestoneProject key={c._id} c={c} side="freelancer" pay={pay} onChanged={() => load(true)} />
                                    ) : (
                                      <ProjectCard key={c._id} c={c} side="freelancer" config={data.config} act={act} busy={busy} proposal={view.proposals[String(c.proposal)]} />
                                    )
                                  ))}
                                </ul>
                              ) : (
                                <div className="empty">
                                  <p>
                                    <b>No projects yet.</b>{" "}
                                    {view.waiting
                                      ? `You have ${view.waiting} proposal${view.waiting === 1 ? "" : "s"} waiting for a reply. When a client hires you, the project shows up here with what's due.`
                                      : "When a client hires you from one of your proposals, the project shows up here with what's due."}
                                  </p>
                                  <div className="row">
                                    <Link to="/FindJobs" className="fl-btn fl-btn-ink">
                                      Find jobs
                                    </Link>
                                    <Link to="/profile" className="fl-btn fl-btn-line">
                                      Complete your profile
                                    </Link>
                                  </div>
                                </div>
                              ),
                            },
                            {
                              key: "proposals",
                              label: "Proposals sent",
                              count: data.proposalsSent.length,
                              content: data.proposalsSent.length ? (
                                <ul className="list">
                                  {data.proposalsSent.map((p) => (
                                    <li key={p._id} className="sent fl-card">
                                      <div className="p-head">
                                        <strong>{p.job ? p.job.deletedAt ? p.job.title : <Link to={`/FindJobs/${p.job._id}`}>{p.job.title}</Link> : "A removed job"}</strong>
                                        <span>
                                          {rupees(p.amount)}
                                          {p.duration ? ` · ${p.duration}` : ""}
                                        </span>
                                        <span className={`tag ${p.status}`}>{PROPOSAL[p.status]}</span>
                                      </div>
                                      <p className="who">
                                        {p.client && p.client.name ? `Client: ${nameOf(p.client)}` : "Client: a removed account"}
                                        {p.createdAt ? ` · Sent ${when(p.createdAt)}` : ""}
                                        {p.job ? ` · Job ${p.job.deletedAt ? "removed" : p.job.status === "hired" ? "filled" : p.job.status === "closed" ? "closed" : "open"}` : ""}
                                      </p>
                                      <div className="actions">
                                        {p.status === "accepted" && (
                                          <button type="button" className="fl-btn fl-btn-ink" onClick={() => setView("contracts")}>
                                            Open the project
                                          </button>
                                        )}
                                        {p.status === "pending" && (
                                          <ActionButton className="fl-btn fl-btn-line" disabled={busy} busy={pending === `${p._id}:withdraw`} busyLabel="Withdrawing" onClick={() => act.proposal(p, "withdraw")}>
                                            Withdraw
                                          </ActionButton>
                                        )}
                                        {p.client && p.client._id && !p.client.deleted && p.job && <MessageButton withId={p.client._id} jobId={p.job._id} label={`Message ${nameOf(p.client)}`} />}
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <div className="empty">
                                  <p>
                                    <b>You haven't sent a proposal yet.</b> Find a job that fits, then send your price, timeline and why you.
                                  </p>
                                  <div className="row">
                                    <Link to="/FindJobs" className="fl-btn fl-btn-ink">
                                      Find jobs
                                    </Link>
                                    <Link to="/profile" className="fl-btn fl-btn-line">
                                      Complete your profile
                                    </Link>
                                  </div>
                                </div>
                              ),
                            },
                          ]}
                        />
                        <Wallet key={data.contracts.filter((c) => c.status === "released").length} onNotice={setFlash} />
                      </m.section>
                    )}
                  </m.div>
                </AnimatePresence>
              </>
            )}
          </Board>
        </Pending.Provider>
        {/* Notices rise from the bottom edge, so nothing on the page is pushed around. */}
        <ToastZone>
          <AnimatePresence>
            {flash && (
              <m.p key={flash.text} className={`toast ${flash.tone}`} role={flash.tone === "bad" ? "alert" : "status"} {...toast}>
                {flash.tone === "bad" ? <FiAlertCircle aria-hidden /> : flash.tone === "wait" ? <FiClock aria-hidden /> : <DoneCheck size={18} />}
                <span>
                  {flash.text}
                  {flash.link && (
                    <>
                      {" "}
                      <Link to={flash.link.to} className="t-link">
                        {flash.link.label}
                      </Link>
                    </>
                  )}
                </span>
                <button type="button" className="x" onClick={() => setFlash(null)} aria-label="Dismiss this notice">
                  <FiX aria-hidden />
                </button>
              </m.p>
            )}
          </AnimatePresence>
        </ToastZone>
      </Surface>
      <Footer />
    </>
  );
};

// A freelancer's public profile at a glance, beside their proposal: headline, where they are,
// availability, their usual rate, skills and how many portfolio projects they've shared.
const AVAIL = { available: "Available now", limited: "Limited availability", unavailable: "Not taking work" };
function Glance({ who }) {
  const p = (who && !who.deleted && who.profile) || null;
  if (!p) return null;
  const facts = [
    p.location,
    AVAIL[p.availability],
    p.rate ? `${rupees(p.rate)}${p.rateType === "hourly" ? " an hour" : " a project"}` : null,
    p.portfolio && p.portfolio.length ? `${p.portfolio.length} portfolio project${p.portfolio.length === 1 ? "" : "s"}` : null,
  ].filter(Boolean);
  const skills = (p.skills || []).slice(0, 5);
  if (!p.headline && !facts.length && !skills.length) return null;
  return (
    <div className="glance">
      {p.headline && <p className="g-head">{p.headline}</p>}
      {facts.length > 0 && <p className="g-facts">{facts.join(" · ")}</p>}
      {skills.length > 0 && (
        <ul className="g-skills" aria-label="Skills">
          {skills.map((k) => (
            <li key={k}>{k}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

const Board = styled.div`
  padding-top: 8px;
  padding-bottom: 32px;
  .admin-link {
    margin: 0 0 12px;
  }

  .tabs {
    display: flex;
    gap: 28px;
    border-bottom: 1px solid var(--fl-line);
    margin-bottom: 24px;
  }
  .tab {
    position: relative;
    padding: 12px 0;
    border: 0;
    background: none;
    font: 700 1.1rem/1 var(--fl-font);
    color: var(--fl-ink-3);
    cursor: var(--fl-cursor-pointer);
  }
  .tab[aria-selected="true"] {
    color: var(--fl-ink);
  }
  .tab {
    transition: color 180ms var(--fl-ease);
  }
  .tab:hover {
    color: var(--fl-ink-2);
  }
  .tab-ink {
    position: absolute;
    left: 0;
    right: 0;
    bottom: -1px;
    height: 3px;
    border-radius: 3px;
    background: var(--fl-ink);
  }
  .confirm-slot {
    display: inline-flex;
  }
  .confirm {
    display: inline-flex;
  }
  .contract,
  .job,
  .sent {
    transition: border-color 200ms var(--fl-ease), box-shadow 200ms var(--fl-ease);
  }
  .contract:hover,
  .job:hover,
  .sent:hover {
    border-color: var(--fl-line-strong);
    box-shadow: 0 14px 30px -24px rgba(60, 40, 20, 0.45);
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    margin: 0 0 40px;
  }
  .stats div {
    padding: 18px 20px;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-surface);
    border: 1px solid var(--fl-line);
  }
  .stats dt {
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--fl-ink-2);
  }
  .stats dd {
    margin: 6px 0 0;
    font: 800 1.9rem/1 var(--fl-display);
    letter-spacing: 0;
    font-variant-numeric: tabular-nums;
  }
  h2 {
    margin: 0 0 14px;
    font: 800 1.5rem/1.2 var(--fl-display);
    letter-spacing: 0;
  }
  section > h2:not(:first-child) {
    margin-top: 40px;
  }
  /* the older-projects wallet sits under the switch on the working side */
  section > .wallet {
    margin-top: 40px;
  }
  .glance {
    margin: 8px 0 0;
  }
  .glance p {
    margin: 0;
  }
  .g-head {
    color: var(--fl-ink);
    font-weight: 600;
  }
  .g-facts {
    margin-top: 2px !important;
    color: var(--fl-ink-3);
    font-size: 0.9rem;
  }
  .g-skills {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 8px 0 0;
    padding: 0;
    list-style: none;
  }
  .g-skills li {
    padding: 3px 9px;
    border: 1px solid var(--fl-line);
    border-radius: 999px;
    color: var(--fl-ink-2);
    font-size: 0.82rem;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    /* cards shrink to the column instead of pushing the page wider on phones */
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
  .fl-card {
    padding: 22px 24px;
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
  }
  h3 {
    margin: 0;
    font: 700 1.2rem/1.3 var(--fl-display);
    letter-spacing: 0;
  }
  h3 a {
    color: var(--fl-ink);
  }
  .who {
    margin: 4px 0 0;
    color: var(--fl-ink-2);
  }
  .status {
    flex-shrink: 0;
    padding: 5px 12px;
    border-radius: 999px;
    font-weight: 700;
    font-size: 0.85rem;
    white-space: nowrap;
  }
  .status.wait {
    background: var(--fl-sand);
  }
  .status.held {
    background: var(--fl-clay-tint);
    color: var(--fl-clay-ink);
  }
  .status.done {
    background: var(--fl-ink);
    color: var(--fl-on-ink);
  }
  .status.off {
    background: transparent;
    box-shadow: inset 0 0 0 1px var(--fl-line);
    color: var(--fl-ink-3);
  }
  .journey {
    margin: 16px 0 0;
  }
  /* 30 art pixels tall at the scene's scale: 4x on wide screens, 3x on phones */
  .journey .journey-art {
    height: 120px;
    border-radius: var(--fl-radius-sm);
    border: 1px solid var(--fl-line);
  }
  @media (max-width: 560px) {
    .journey .journey-art {
      height: 90px;
    }
  }
  .steps {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
    margin: 10px 0 0;
    padding: 0;
    list-style: none;
    font-size: 0.88rem;
    color: var(--fl-ink-3);
  }
  .steps li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .steps .dot {
    display: inline-grid;
    place-items: center;
    width: 16px;
    height: 16px;
    border: 2px solid var(--fl-line-strong);
    border-radius: 4px;
    font-size: 0.7rem;
  }
  .steps li.done {
    color: var(--fl-ink-2);
  }
  .steps li.done .dot {
    border-color: var(--fl-clay-edge);
    background: var(--fl-clay);
    color: var(--fl-on-lantern);
  }
  .steps li.now {
    color: var(--fl-ink);
    font-weight: 700;
  }
  .steps li.now .dot {
    border-color: var(--fl-clay);
    box-shadow: inset 0 0 0 3px var(--fl-surface), inset 0 0 0 8px var(--fl-clay);
  }
  .journey-end {
    margin: 10px 0 0;
    font-size: 0.9rem;
    font-weight: 700;
    color: var(--fl-ink-2);
  }
  .last {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 14px 0 0;
    font-size: 0.92rem;
    color: var(--fl-ink-2);
  }
  .submission {
    margin: 10px 0 0;
    padding: 12px 14px;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-field);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    margin-top: 16px;
  }
  .actions .fl-btn {
    height: 42px;
    padding: 0 18px;
    font-size: 0.95rem;
  }
  .hint {
    margin: 0;
    color: var(--fl-ink-2);
    line-height: 1.5;
  }
  .confirm {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
  .confirm .q {
    font-weight: 600;
  }
  /* ---- a project card */
  .badges {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
  }
  .tag.turn {
    background: var(--fl-clay-tint);
    color: var(--fl-clay-ink);
    box-shadow: inset 0 0 0 1px var(--fl-clay-edge);
  }
  .contract.yours {
    border-color: var(--fl-line-strong);
  }
  .legacy-note {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin: 12px 0 0;
    padding: 10px 12px;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-sand);
    color: var(--fl-ink-2);
    font-size: 0.92rem;
  }
  .legacy-note svg {
    flex-shrink: 0;
    margin-top: 3px;
  }
  .deal {
    margin: 14px 0 0;
  }
  .deal dl {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 28px;
    margin: 0 0 4px;
  }
  .deal dt {
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--fl-ink-3);
  }
  .deal dd {
    margin: 2px 0 0;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .deal .hint {
    font-size: 0.88rem;
    color: var(--fl-ink-3);
  }
  .next {
    display: grid;
    gap: 12px;
    margin-top: 16px;
    border-radius: var(--fl-radius-sm);
  }
  .next:focus {
    outline: none;
  }
  .next:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: 6px;
  }
  .next > .actions {
    margin-top: 0;
  }
  .say {
    margin: 0;
    color: var(--fl-ink-2);
    line-height: 1.5;
  }
  .say svg,
  .c-head svg {
    margin-right: 6px;
    vertical-align: -2px;
  }
  .say.done {
    color: var(--fl-ink);
    font-weight: 700;
  }
  .say.done svg {
    color: var(--fl-clay-ink);
  }
  .callout {
    padding: 12px 14px;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-clay-tint);
    border-left: 4px solid var(--fl-clay-edge);
  }
  .callout.plain {
    background: var(--fl-field);
    border-left-color: var(--fl-line-strong);
  }
  .c-head {
    margin: 0;
    font-weight: 700;
    color: var(--fl-ink);
  }
  .quote {
    margin: 6px 0 0;
    max-width: 72ch;
    color: var(--fl-ink);
    line-height: 1.55;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
  .note-form {
    display: grid;
    gap: 12px;
    width: 100%;
    max-width: 640px;
  }
  .note-form .fl-field textarea {
    min-height: 96px;
  }
  .links-set {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  .links-set legend {
    margin: 0 0 2px;
    padding: 0;
    font-weight: 700;
    font-size: 1rem;
    color: var(--fl-ink);
  }
  .links-set .hint {
    margin: 0;
    color: var(--fl-ink-3);
    font-size: 0.9rem;
  }
  .link-row {
    display: grid;
    grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) auto;
    gap: 10px;
    align-items: end;
  }
  .link-row[data-invalid] input[type="url"] {
    border-color: var(--fl-danger);
  }
  .note-form .link-remove,
  .note-form .link-add {
    height: 42px;
    padding: 0 14px;
    font-size: 0.9rem;
  }
  .link-add {
    justify-self: start;
  }
  @media (max-width: 560px) {
    .link-row {
      grid-template-columns: 1fr;
    }
    .note-form .link-remove {
      justify-self: start;
    }
  }
  .delivery-links {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 10px 0 0;
    padding: 0;
    list-style: none;
  }
  .delivery-links a {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    max-width: 100%;
    min-height: 42px;
    padding: 8px 14px;
    border: 2px solid var(--fl-line-strong);
    border-radius: var(--fl-radius-sm);
    background: var(--fl-surface, var(--fl-field));
    color: var(--fl-ink);
    font-weight: 600;
    text-decoration: none;
    flex-wrap: wrap;
    column-gap: 8px;
    row-gap: 2px;
  }
  .delivery-links .dl-name {
    overflow-wrap: anywhere;
  }
  .delivery-links a:hover {
    border-color: var(--fl-clay-edge);
  }
  .delivery-links a:focus-visible {
    outline: 3px solid var(--fl-focus, var(--fl-clay-edge));
    outline-offset: 2px;
  }
  .delivery-links .dl-host {
    white-space: nowrap;
    color: var(--fl-ink-3);
    font-weight: 500;
    font-size: 0.85rem;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    /* the old Bootstrap sheet gives .row a -15px gutter; these rows line up with their fields */
    margin: 0;
  }
  .note-form .fl-btn,
  .empty .fl-btn {
    height: 42px;
    padding: 0 18px;
    font-size: 0.95rem;
  }
  .more {
    display: grid;
    gap: 6px;
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--fl-line);
  }
  .more summary {
    padding: 6px 0;
    font-weight: 600;
    color: var(--fl-ink-2);
    border-radius: 6px;
  }
  .more summary:hover {
    color: var(--fl-ink);
  }
  .history {
    display: grid;
    gap: 6px;
    margin: 6px 0 4px;
    padding: 0;
    list-style: none;
    font-size: 0.9rem;
    color: var(--fl-ink-2);
  }
  .history li {
    display: grid;
    grid-template-columns: 7.5em 1fr;
    gap: 10px;
  }
  .history time {
    color: var(--fl-ink-3);
    font-variant-numeric: tabular-nums;
  }
  .history span {
    overflow-wrap: anywhere;
  }
  .proposals {
    list-style: none;
    margin: 18px 0 0;
    padding: 0;
    display: grid;
    gap: 12px;
  }
  .proposals > li {
    padding: 16px 0 0;
    border-top: 1px solid var(--fl-line);
  }
  .p-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
  }
  .p-head a {
    color: var(--fl-ink);
  }
  .tag {
    padding: 2px 10px;
    border-radius: 999px;
    font-size: 0.8rem;
    font-weight: 700;
    background: var(--fl-sand);
  }
  .tag.accepted {
    background: var(--fl-ink);
    color: var(--fl-on-ink);
  }
  .tag.declined,
  .tag.withdrawn {
    background: transparent;
    box-shadow: inset 0 0 0 1px var(--fl-line);
    color: var(--fl-ink-3);
  }
  .cover {
    margin: 8px 0 0;
    max-width: 72ch;
    line-height: 1.6;
    color: var(--fl-ink);
    white-space: pre-line;
  }
  .empty {
    margin: 0;
    padding: 22px 24px;
    border-radius: var(--fl-radius);
    background: var(--fl-field);
    color: var(--fl-ink-2);
  }
  .empty p {
    margin: 0 0 14px;
    max-width: 60ch;
    line-height: 1.55;
  }
  .empty b {
    color: var(--fl-ink);
  }

  @media (max-width: 760px) {
    .stats {
      grid-template-columns: 1fr 1fr;
    }
    .stats dd {
      font-size: 1.5rem;
    }
    .top {
      flex-direction: column;
    }
    .badges {
      justify-content: flex-start;
    }
  }
`;

const ToastZone = styled.div`
  position: fixed;
  left: 50%;
  bottom: calc(24px + var(--fl-fab-lift, 0px) + env(safe-area-inset-bottom));
  z-index: 50;
  width: min(560px, calc(100vw - 32px));
  transform: translateX(-50%);
  pointer-events: none;

  .toast {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    margin: 0;
    padding: 14px 14px 14px 18px;
    border-radius: 16px;
    background: var(--fl-ink);
    color: var(--fl-on-ink);
    font: 500 0.98rem/1.5 var(--fl-font);
    box-shadow: 0 20px 44px -18px rgba(23, 19, 16, 0.6);
    pointer-events: auto;
  }
  .toast.bad {
    background: #fff;
    color: var(--fl-danger);
    box-shadow: inset 0 0 0 1px var(--fl-danger-line), 0 20px 44px -18px rgba(23, 19, 16, 0.45);
  }
  .toast > svg {
    flex-shrink: 0;
    margin-top: 3px;
    color: var(--fl-clay);
  }
  .toast.bad > svg {
    color: var(--fl-danger);
  }
  .toast span {
    flex: 1;
  }
  .t-link {
    color: inherit;
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .x {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 30px;
    height: 30px;
    margin: -3px 0 -3px 4px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: inherit;
    cursor: var(--fl-cursor-pointer);
    transition: background-color 160ms var(--fl-ease);
  }
  .x:hover {
    background: rgba(127, 127, 127, 0.18);
  }
`;

export default Dashboard;
