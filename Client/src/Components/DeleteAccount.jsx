// Deleting the account, at the bottom of the Profile page. Says first what will happen and what is
// in the way, then asks for the password.
import React, { useContext, useState } from "react";
import { Link } from "react-router-dom";
import styled from "styled-components";
import { FiAlertTriangle, FiTrash2 } from "react-icons/fi";
import { UserContext } from "../Routing";
import { api, rupees } from "../Helpers/api";
import ActionButton from "./ActionButton";
import PasswordInput from "./PasswordInput";
import { statusLabel } from "./projectStatus";

// Only older paid projects can block a deletion: they may hold money.
const STATE = { awaiting_payment: "older project, checkout open", in_escrow: "older project, paid, not yet released", submitted: "older project, work sent, payment not yet released" };

export default function DeleteAccount() {
  const { dispatch } = useContext(UserContext);
  const [step, setStep] = useState("closed"); // closed | checking | open | done
  const [info, setInfo] = useState(null);
  const [password, setPassword] = useState("");
  const [send, setSend] = useState({ busy: false, error: "" });

  const open = async () => {
    setStep("checking");
    const r = await api("GET", "/account/delete");
    if (!r.ok) {
      setStep("closed");
      return setSend({ busy: false, error: r.error || "We couldn't check your account. Try again." });
    }
    setInfo(r.data);
    setSend({ busy: false, error: "" });
    setStep("open");
  };
  const remove = async (e) => {
    e.preventDefault();
    if (!password) return setSend({ busy: false, error: "Enter your password to confirm." });
    setSend({ busy: true, error: "" });
    const r = await api("POST", "/account/delete", { password });
    if (!r.ok) {
      if (r.data && r.data.contracts) setInfo((i) => ({ ...i, contracts: r.data.contracts }));
      return setSend({ busy: false, error: r.error });
    }
    setPassword("");
    dispatch({ type: "USER", payload: false });
    setStep("done");
  };

  if (step === "done")
    return (
      <Box className="fl-card" role="status">
        <h2>Your account has been deleted.</h2>
        <p>Your profile and contact details are gone. You can sign up again with the same email whenever you like.</p>
        <Link to="/" className="fl-btn fl-btn-ink">
          Back to WorkHive
        </Link>
      </Box>
    );

  const blocked = info && (info.contracts.length > 0 || info.realBalance > 0);
  return (
    <Box className="fl-card" aria-labelledby="del-h">
      <h2 id="del-h">Delete your account</h2>
      {step !== "open" ? (
        <>
          <p className="hint">This removes your profile, name, email and phone number for good. It can't be undone.</p>
          {send.error && <p className="fl-error" role="alert">{send.error}</p>}
          <ActionButton type="button" className="fl-btn danger" busy={step === "checking"} busyLabel="Checking your account" onClick={open}>
            <FiTrash2 aria-hidden /> Delete my account…
          </ActionButton>
        </>
      ) : (
        <form onSubmit={remove} noValidate>
          <ul className="what">
            <li>Your profile, name, email, phone number and photo are removed.</li>
            <li>Your open jobs are closed and proposals you're waiting on are withdrawn.</li>
            <li>Finished contracts stay in the other person's records, under "Deleted user". So do messages you sent them.</li>
            {info.cancellable > 0 && (
              <li>
                {info.cancellable === 1 ? "1 project that's still under way is" : `${info.cancellable} projects that are still under way are`} called off automatically. The other person sees{" "}
                {info.cancellable === 1 ? "it" : "them"} as Called off on their dashboard.
              </li>
            )}
            {info.testBalance > 0 && <li>The {rupees(info.testBalance)} of test money in your older-projects wallet is lost.</li>}
          </ul>
          {info.contracts.length > 0 && (
            <div className="stop" role="alert">
              <FiAlertTriangle aria-hidden />
              <div>
                <p>
                  <b>First finish, refund or call off {info.contracts.length === 1 ? "this older paid project" : "these older paid projects"}. They may hold money, so they can't be called off automatically:</b>
                </p>
                <ul>
                  {info.contracts.map((c) => (
                    <li key={c._id}>
                      {c.title} <span className="state">({STATE[c.status] || statusLabel(c.status)})</span>
                    </li>
                  ))}
                </ul>
                <Link to="/Dashboard" className="fl-link">
                  Go to your dashboard
                </Link>
              </div>
            </div>
          )}
          {info.realBalance > 0 && (
            <div className="stop" role="alert">
              <FiAlertTriangle aria-hidden />
              <p>Withdraw the {rupees(info.realBalance)} in your wallet first.</p>
            </div>
          )}
          {!blocked && (
            <div className="fl-field" data-invalid={!!send.error || undefined}>
              <label htmlFor="del-pass">Enter your password to confirm</label>
              <PasswordInput id="del-pass" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!send.error} aria-describedby={send.error ? "del-err" : undefined} />
            </div>
          )}
          {send.error && (
            <p className="fl-error" id="del-err" role="alert">
              {send.error}
            </p>
          )}
          <div className="row">
            {!blocked && (
              <ActionButton type="submit" className="fl-btn danger solid" busy={send.busy} busyLabel="Deleting your account">
                Delete my account for good
              </ActionButton>
            )}
            <button type="button" className="fl-btn fl-btn-line" onClick={() => { setStep("closed"); setPassword(""); setSend({ busy: false, error: "" }); }}>
              Keep my account
            </button>
          </div>
        </form>
      )}
    </Box>
  );
}

const Box = styled.section`
  display: grid;
  gap: 16px;
  margin-top: 28px;
  border-color: var(--fl-danger-line, var(--fl-line));
  h2 {
    margin: 0;
    font: 700 1.35rem/1.2 var(--fl-display);
  }
  p {
    margin: 0;
  }
  form {
    display: grid;
    gap: 16px;
  }
  .what {
    margin: 0;
    padding-left: 1.2em;
    display: grid;
    gap: 6px;
    color: var(--fl-ink-2);
  }
  .stop {
    display: flex;
    gap: 10px;
    padding: 12px 14px;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-danger-tint);
    border: 2px solid var(--fl-danger-line, var(--fl-danger));
    color: var(--fl-ink);
  }
  .stop > svg {
    flex: none;
    margin-top: 3px;
    color: var(--fl-danger);
  }
  .stop .state {
    color: var(--fl-ink-3);
  }
  .stop ul {
    margin: 6px 0;
    padding-left: 1.2em;
  }
  .fl-field {
    margin: 0;
    max-width: 360px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .danger {
    justify-self: start;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: transparent;
    color: var(--fl-danger);
    border: 2px solid var(--fl-danger);
  }
  .danger.solid {
    background: var(--fl-danger);
    color: var(--fl-on-ink, #fff);
  }
`;
