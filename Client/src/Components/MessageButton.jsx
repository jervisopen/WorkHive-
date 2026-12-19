import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiMessageSquare } from "react-icons/fi";
import { api } from "../Helpers/api";

// Opens (or starts) the conversation with someone, optionally about a job. If the server says
// no (not allowed, not logged in), the reason is shown right under the button.
export default function MessageButton({ withId, jobId, label = "Message", className = "fl-btn fl-btn-line" }) {
  const navigate = useNavigate();
  const [state, setState] = useState({ s: "idle" });
  const open = async () => {
    setState({ s: "busy" });
    const r = await api("POST", "/conversations", { with: withId, ...(jobId ? { job: jobId } : {}) });
    if (r.ok) return navigate(`/messages/${r.data._id}`);
    if (r.status === 401) return navigate(`/Login?next=${encodeURIComponent(window.location.pathname)}`);
    setState({ s: "error", error: r.error });
  };
  return (
    <span className="msg-btn-wrap" style={{ display: "inline-grid", gap: 6 }}>
      <button type="button" className={className} onClick={open} disabled={state.s === "busy"} aria-busy={state.s === "busy"}>
        <FiMessageSquare aria-hidden style={{ marginRight: 6 }} />
        {state.s === "busy" ? "Opening" : label}
      </button>
      {state.s === "error" && (
        <span className="fl-error" role="alert">
          {state.error}
        </span>
      )}
    </span>
  );
}
