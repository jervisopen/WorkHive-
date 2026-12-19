// The test-money wallet from older projects: payments released on those projects wait here
// until they are withdrawn. New projects never put anything in it (no money moves through WorkHive
// for them), so it only shows for someone who has a balance, money still held on an older project,
// or a withdrawal history. Everyone else sees nothing at all. See Server/lib/wallet.js.
import React, { useCallback, useEffect, useState } from "react";
import styled from "styled-components";
import { FiArrowDownLeft, FiArrowUpRight } from "react-icons/fi";
import { api, rupees } from "../Helpers/api";
import ActionButton from "./ActionButton";

const when = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const EMPTY = { amount: "" };

export default function Wallet({ onNotice }) {
  const [w, setW] = useState({ state: "loading" });
  const [f, setF] = useState(EMPTY);
  const [send, setSend] = useState({ busy: false, error: "", field: "" });
  const load = useCallback(() => api("GET", "/wallet").then((r) => setW(r.ok ? { state: "ready", ...r.data } : { state: "error", error: r.error })), []);
  useEffect(() => {
    load();
  }, [load]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const amount = Number(String(f.amount).replace(/[,\s₹]/g, ""));
    if (!(amount > 0)) return setSend({ busy: false, error: "Enter how much to withdraw.", field: "amount" });
    if (amount * 100 > w.balance) return setSend({ busy: false, error: `You have ${rupees(w.balance)} in your wallet.`, field: "amount" });
    setSend({ busy: true, error: "", field: "" });
    const r = await api("POST", "/wallet/withdraw", { amount });
    if (!r.ok) return setSend({ busy: false, error: r.error, field: (r.data && r.data.field) || "" });
    setSend({ busy: false, error: "", field: "" });
    setF(EMPTY);
    if (onNotice) onNotice({ tone: "ok", text: `Withdrew ${rupees(amount * 100)} of test money. Nothing was sent anywhere.` });
    load();
  };

  // Nothing shows while loading, or if it can't load: most people never had a wallet, and a
  // skeleton or an error about one would only confuse them.
  if (w.state !== "ready") return null;
  if (!(w.balance > 0 || w.held > 0 || (w.entries && w.entries.length > 0))) return null;

  const field = (k, label, props = {}) => (
    <div className="fl-field" data-invalid={send.field === k || undefined}>
      <label htmlFor={`wd-${k}`}>{label}</label>
      <input id={`wd-${k}`} value={f[k]} onChange={set(k)} aria-invalid={send.field === k} aria-describedby={send.field === k ? "wd-error" : undefined} {...props} />
    </div>
  );
  const canWithdraw = w.enabled && w.balance >= w.minimum;

  return (
    <Box as="section" className="wallet" aria-labelledby="wallet-h">
      <h2 id="wallet-h">Test-money wallet from older projects</h2>
      <div className="fl-card body">
      <dl className="sums">
        <div className="main">
          <dt>In your wallet</dt>
          <dd>{rupees(w.balance)}</dd>
        </div>
        <div>
          <dt>Test money on unreleased older projects</dt>
          <dd>{rupees(w.held)}</dd>
        </div>
        <div>
          <dt>Withdrawn</dt>
          <dd>{rupees(w.withdrawn)}</dd>
        </div>
      </dl>
      <p className="hint">Some older projects (from before 19 Dec 2026) were paid with test money: pretend money, so nothing was ever charged. When a client released one, the test money landed here. New projects don't use this wallet, and withdrawing sends nothing anywhere, so no bank or UPI details are needed.</p>

      {!w.enabled ? (
        <p className="hint">Withdrawals from the test-money wallet are switched off.</p>
      ) : !canWithdraw ? (
        <p className="hint">{w.balance ? `You can withdraw once you have at least ${rupees(w.minimum)}.` : "Nothing to withdraw yet."}</p>
      ) : (
        <form className="withdraw" onSubmit={submit} noValidate>
          <div className="amount-row">
            {field("amount", "Amount to withdraw (₹)", { inputMode: "decimal", placeholder: String(w.balance / 100) })}
            <button type="button" className="fl-btn fl-btn-line" onClick={() => setF({ ...f, amount: String(w.balance / 100) })}>
              All of it
            </button>
          </div>
          {send.error && (
            <p className="fl-error" id="wd-error" role="alert">
              {send.error}
            </p>
          )}
          <ActionButton type="submit" busy={send.busy} busyLabel="Withdrawing">
            Withdraw{Number(f.amount) > 0 ? ` ${rupees(Number(f.amount) * 100)}` : ""}
          </ActionButton>
        </form>
      )}

      {w.entries.length > 0 && (
        <>
          <h3 className="hist-h">History</h3>
          <ul className="hist">
            {w.entries.map((e) => (
              <li key={e._id} data-kind={e.kind}>
                <span className="ic" aria-hidden="true">{e.kind === "credit" ? <FiArrowDownLeft /> : <FiArrowUpRight />}</span>
                <span className="what">
                  <b>{e.kind === "credit" ? `From “${e.title || "a contract"}”` : "Test withdrawal (nothing sent)"}</b>
                  <small>
                    {when(e.at)} · {e.note}
                  </small>
                </span>
                <span className="amt">
                  <span className="sr-only">{e.kind === "credit" ? "in" : "out"} </span>
                  {e.kind === "credit" ? "+" : "−"}
                  {rupees(e.amount)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      </div>
    </Box>
  );
}

const Box = styled.div`
  .body {
    display: grid;
    gap: 16px;
  }
  .sums {
    margin: 0;
    display: grid;
    grid-template-columns: 1.4fr 1fr 1fr;
    gap: 12px;
  }
  .sums div {
    padding: 14px;
    border: 2px solid var(--fl-line);
    border-radius: var(--fl-radius-sm);
    background: var(--fl-field);
  }
  .sums .main {
    border-color: var(--fl-clay);
  }
  .sums dt {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--fl-ink-2);
  }
  .sums dd {
    margin: 6px 0 0;
    font: 800 1.35rem/1 var(--fl-display);
    font-variant-numeric: tabular-nums;
    color: var(--fl-ink);
  }
  .sums .main dd {
    font-size: 1.8rem;
  }
  @media (max-width: 560px) {
    .sums {
      grid-template-columns: 1fr 1fr;
    }
    .sums .main {
      grid-column: span 2;
    }
  }
  .hint {
    margin: 0;
  }
  .withdraw {
    display: grid;
    gap: 14px;
    max-width: 560px;
  }
  .amount-row {
    display: flex;
    align-items: flex-end;
    gap: 10px;
  }
  .amount-row .fl-field {
    flex: 1;
    margin: 0;
  }
  .amount-row .fl-btn {
    flex: none;
    min-height: 44px;
  }
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .grid .fl-field:first-child {
    grid-column: span 2;
  }
  @media (max-width: 560px) {
    .grid {
      grid-template-columns: 1fr;
    }
    .grid .fl-field:first-child {
      grid-column: auto;
    }
  }
  .fl-field {
    margin: 0;
  }
  .withdraw > .fl-btn,
  .withdraw > button[type="submit"] {
    justify-self: start;
  }
  .hist-h {
    margin: 8px 0 0;
    font: 700 1rem/1.2 var(--fl-display);
  }
  .hist {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
  }
  .hist li {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 12px;
    padding: 10px 0;
    border-top: 1px solid var(--fl-line);
  }
  .hist .ic {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--fl-field);
    border: 2px solid var(--fl-line);
  }
  .hist li[data-kind="credit"] .ic {
    border-color: var(--fl-clay);
  }
  .hist .what {
    display: grid;
    min-width: 0;
  }
  .hist .what b {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .hist small {
    color: var(--fl-ink-3);
    font-size: 0.82rem;
  }
  .hist .amt {
    font: 700 1rem/1 var(--fl-display);
    font-variant-numeric: tabular-nums;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
`;
