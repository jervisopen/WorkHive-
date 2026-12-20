import React, { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../Helpers/api";
import { UserContext } from "../../Routing";
import ActionButton from "../ActionButton";

const TOPICS = [
  ["project", "A project"],
  ["payment", "A payment or refund"],
  ["account", "My account"],
  ["report", "Reporting someone"],
  ["other", "Something else"],
];

// "Write to us": sent to WorkHive's team, who answer by email at the address on your account.
export default function SupportForm() {
  const { state: signedIn } = useContext(UserContext);
  const [topic, setTopic] = useState("project");
  const [message, setMessage] = useState("");
  const [send, setSend] = useState({ state: "idle", error: "" });

  if (!signedIn)
    return (
      <p>
        <Link to="/Login?next=/contact" className="fl-link">
          Log in
        </Link>{" "}
        to write to us, so we can see which account you mean and answer at its email address. For quick questions about how WorkHive works, ask Bee
        (bottom right).
      </p>
    );

  if (send.state === "sent")
    return (
      <p className="fl-notice" role="status">
        Thanks. We've got your message and will answer by email at the address on your account.
      </p>
    );

  const submit = async (e) => {
    e.preventDefault();
    if (message.trim().length < 20) return setSend({ state: "idle", error: "Tell us a little more: at least 20 characters." });
    setSend({ state: "sending", error: "" });
    const r = await api("POST", "/support", { topic, message });
    setSend(r.ok ? { state: "sent", error: "" } : { state: "idle", error: r.error });
  };

  return (
    <form onSubmit={submit} noValidate className="support-form">
      <div className="fl-field">
        <label htmlFor="support-topic">What it's about</label>
        <select id="support-topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
          {TOPICS.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="fl-field">
        <label htmlFor="support-message">Your message</label>
        <textarea
          id="support-message"
          rows={5}
          maxLength={3000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="What happened, and the project title if it's about one."
          aria-invalid={Boolean(send.error)}
          aria-describedby={send.error ? "support-err" : undefined}
        />
        {send.error && (
          <span className="fl-error" id="support-err" role="alert">
            {send.error}
          </span>
        )}
      </div>
      <ActionButton type="submit" busy={send.state === "sending"} busyLabel="Sending your message">
        Send message
      </ActionButton>
    </form>
  );
}
