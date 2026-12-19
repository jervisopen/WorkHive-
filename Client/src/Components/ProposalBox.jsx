import React, { useEffect, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import { Link } from "react-router-dom";
import styled from "styled-components";
import { FiMail, FiSend } from "react-icons/fi";
import { api, rupees } from "../Helpers/api";
import OptionGroup from "./OptionGroup";
import ActionButton from "./ActionButton";
import DoneCheck from "../motion/DoneCheck";
import { swap } from "../motion/tokens";

const DURATIONS = ["Less than a week", "1 to 4 weeks", "1 to 3 months", "3 to 6 months", "Over 6 months"];
const STATUS = { pending: "waiting for a reply", accepted: "accepted. You're hired: submit the work from your dashboard when it's ready", declined: "not taken this time", withdrawn: "withdrawn" };

// The action area on a job page: what the signed-in person can do about this job.
// Jobs posted before accounts were linked to jobs keep the old email route.
export default function ProposalBox({ job, legacyEmail }) {
  const [me, setMe] = useState({ state: "loading" });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ amount: job.price ? String(Number(job.price) || "") : "", duration: job.duration || "", coverLetter: "" });
  const [send, setSend] = useState({ state: "idle", error: "" });

  useEffect(() => {
    let live = true;
    api("GET", `/jobs/${job._id}/me`).then((r) => {
      if (!live) return;
      if (r.status === 401) setMe({ state: "guest" });
      else if (!r.ok) setMe({ state: "error", error: r.error });
      else setMe({ state: "ready", ...r.data });
    });
    return () => {
      live = false;
    };
  }, [job._id]);

  const submit = async (e) => {
    e.preventDefault();
    setSend({ state: "sending", error: "" });
    const r = await api("POST", `/jobs/${job._id}/proposals`, { amount: Number(form.amount), duration: form.duration, coverLetter: form.coverLetter });
    if (!r.ok) return setSend({ state: "idle", error: r.error });
    setSend({ state: "done", error: "" });
    setMe((m) => ({ ...m, proposal: { status: "pending", amount: r.data.amount } }));
  };

  const mail = legacyEmail && (
    <a className="fl-btn fl-btn-ink full" href={`mailto:${legacyEmail}?subject=${encodeURIComponent(`Proposal: ${job.title}`)}`}>
      <FiMail aria-hidden /> Send a proposal by email
    </a>
  );

  // Each state of the box swaps in with a short rise; the old one drops away first.
  const sent = me.proposal && (me.proposal.status === "pending" || me.proposal.status === "accepted");
  const view =
    me.state !== "ready" ? me.state : me.owner ? "owner" : me.role === "client" ? "client" : sent ? "sent" : !me.takesProposals ? "legacy" : !me.open ? "filled" : open ? "form" : "closed";
  const frame = (node) => (
    <AnimatePresence mode="wait" initial={false}>
      <m.div key={view} {...swap}>
        {node}
      </m.div>
    </AnimatePresence>
  );

  if (me.state === "loading") return frame(<span className="fl-sk" style={{ width: "100%", height: 48 }} aria-label="Loading" />);
  if (me.state === "guest")
    return frame(
      <Box>
        <Link to={`/Login?as=freelancer&next=/FindJobs/${job._id}`} className="fl-btn fl-btn-ink full">
          Log in as a freelancer to send a proposal
        </Link>
      </Box>
    );
  if (me.state === "error")
    return frame(
      <Box>
        <p className="note">{me.error}</p>
        {mail}
      </Box>
    );
  if (me.owner)
    return frame(
      <Box>
        <p className="note">
          You posted this job.{" "}
          {me.pending ? `${me.pending} proposal${me.pending === 1 ? " is" : "s are"} waiting for you.` : "No proposals yet."}
        </p>
        <Link to="/Dashboard?view=jobs" className="fl-btn fl-btn-ink full">
          Open your dashboard
        </Link>
      </Box>
    );
  if (me.role === "client")
    return frame(
      <Box>
        <p className="note">You're signed in as a client. Freelancers send proposals on jobs; clients post them and hire.</p>
        <Link to="/FindJobs/PostJobs" className="fl-btn fl-btn-line full">
          Post a job of your own
        </Link>
      </Box>
    );
  if (me.proposal && (me.proposal.status === "pending" || me.proposal.status === "accepted"))
    return frame(
      <Box>
        <p className="note done">
          <DoneCheck size={18} /> Your proposal for {rupees(me.proposal.amount)} is {STATUS[me.proposal.status]}.
        </p>
        {me.proposal.status === "accepted" ? (
          <Link to="/Dashboard?tab=working&view=contracts" className="fl-btn fl-btn-ink full">
            Open the project
          </Link>
        ) : (
          <Link to="/Dashboard?tab=working&view=proposals" className="fl-btn fl-btn-line full">
            See it on your dashboard
          </Link>
        )}
      </Box>
    );
  if (!me.takesProposals) return frame(<Box>{mail}</Box>);
  if (!me.open)
    return frame(
      <Box>
        <p className="note">This job has been filled.</p>
        <Link to="/FindJobs" className="fl-btn fl-btn-line full">
          Find another job
        </Link>
      </Box>
    );

  if (!open)
    return frame(
      <Box>
        <button type="button" className="fl-btn fl-btn-ink full" onClick={() => setOpen(true)}>
          <FiSend aria-hidden /> Send a proposal
        </button>
      </Box>
    );

  return frame(
    <Box as="form" onSubmit={submit} noValidate aria-label="Your proposal">
      <div className="fl-field">
        <label htmlFor="pp-amount">Your price (₹)</label>
        <input id="pp-amount" aria-describedby="pp-amount-hint" inputMode="numeric" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^\d]/g, "") })} placeholder="e.g. 8000" />
        <span className="hint" id="pp-amount-hint">The price you're proposing for the whole job. If you're hired, it's the agreed price you both see on the project. No payment is taken through WorkHive.</span>
      </div>
      <OptionGroup
        legend="How long you'll take"
        name="pp-duration"
        size="sm"
        value={form.duration}
        onChange={(v) => setForm({ ...form, duration: v })}
        options={DURATIONS}
      />
      <div className="fl-field">
        <label htmlFor="pp-cover">Why you</label>
        <textarea id="pp-cover" rows={6} value={form.coverLetter} onChange={(e) => setForm({ ...form, coverLetter: e.target.value })} placeholder="How you'd do the work, and similar work you've done." />
      </div>
      {send.error && (
        <p className="fl-error" role="alert">
          {send.error}
        </p>
      )}
      <ActionButton type="submit" className="fl-btn fl-btn-ink full" busy={send.state === "sending"} busyLabel="Sending your proposal">
        Send proposal
      </ActionButton>
      <button type="button" className="fl-btn fl-btn-line full" onClick={() => setOpen(false)}>
        Cancel
      </button>
    </Box>
  );
}

const Box = styled.div`
  display: grid;
  gap: 14px;
  .note {
    margin: 0;
    line-height: 1.5;
    color: var(--fl-ink-2);
  }
  .note.done {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    color: var(--fl-ink);
    font-weight: 600;
  }
  .note.done svg {
    flex-shrink: 0;
    margin-top: 3px;
    color: var(--fl-clay-ink);
  }
  .fl-error {
    margin: 0;
  }
`;
