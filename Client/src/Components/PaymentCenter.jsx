import React, { useCallback, useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { FiArrowUpRight, FiDownload, FiRefreshCw } from "react-icons/fi";
import { api, rupees } from "../Helpers/api";
import ActionButton from "./ActionButton";

const providerName = (provider) =>
  ({ razorpay: "Razorpay", coinbase: "Crypto · USDC", fake: "Test provider", nowpayments: "Crypto (older projects)", test: "Older test money" }[provider] || provider);
const when = (at) => at ? new Date(at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";
const statusName = (status) => ({
  captured: "Payment confirmed", recorded: "Recorded", simulated: "Test withdrawal completed",
  partially_refunded: "Partially refunded", refunded: "Refunded", processed: "Refund confirmed",
  created: "Checkout opened", pending: "Pending", authorized: "Authorized", submitted: "Processing",
  requested: "Requested", failed: "Failed", expired: "Expired", released: "Released",
  settled: "Settled", disputed: "Disputed",
}[status] || status);

function downloadReceipt(item) {
  const lines = [
    "WorkHive payment record",
    item.type,
    `Project: ${item.title}`,
    `Date: ${when(item.at)}`,
    `Provider: ${providerName(item.provider)}`,
    `Amount: INR ${(item.amount / 100).toFixed(2)}`,
    `Status: ${statusName(item.status)}`,
    `Mode: ${item.mode === "test" ? "Test / sandbox" : item.mode}`,
    `Reference: ${item.reference || item.id}`,
    ...(item.receipt ? [`WorkHive ledger receipt: ${item.receipt}`] : []),
    ...(item.mode === "test" ? ["This is a test-mode record. No real bank or crypto payout is represented by it."] : []),
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `WorkHive-receipt-${item.id}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function WalletPanel({ wallet, refresh, onNotice }) {
  const [provider, setProvider] = useState(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef(null);
  const active = wallet.balances.find((b) => b.provider === provider);
  const total = wallet.balances.reduce((n, b) => n + b.lifetime, 0);
  const visible = wallet.balances.filter((b) => b.provider !== "fake" || b.lifetime || b.withdrawn || b.available);
  const open = (id) => {
    setProvider(id);
    setAmount("");
    setError("");
    request.current = null;
  };
  const submit = async (e) => {
    e.preventDefault();
    if (busy || !active) return;
    const valid = /^\d+(\.\d{1,2})?$/.test(amount.trim());
    const paise = Math.round(Number(amount) * 100);
    if (!valid || !Number.isSafeInteger(paise) || paise < 1 || paise > active.available) {
      setError(`Enter an amount from ₹0.01 to ${rupees(active.available)}.`);
      return;
    }
    if (!request.current || request.current.provider !== provider || request.current.amount !== paise) {
      request.current = { provider, amount: paise, requestId: crypto.randomUUID() };
    }
    setBusy(true);
    setError("");
    const r = await api("POST", "/payments/wallet/withdraw", request.current);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      await refresh();
      return;
    }
    setProvider(null);
    setAmount("");
    request.current = null;
    await refresh();
    onNotice?.({ tone: "ok", text: `Test withdrawal of ${rupees(paise)} recorded. Your receipt is in Payment history.` });
  };
  return (
    <div className="fl-card finance-card">
      <div className="finance-head">
        <div><h3>Wallet</h3><p className="hint">Test earnings released from your prepaid projects</p></div>
        <div className="lifetime"><span>Lifetime earnings</span><strong>{rupees(total)}</strong></div>
      </div>
      <div className="wallet-grid">
        {visible.map((b) => (
          <div key={b.provider} className="wallet-balance">
            <h4>{providerName(b.provider)}</h4>
            <span className="minor">Available to withdraw</span>
            <div className="balance-display">
              <strong className="balance">{rupees(b.available)}</strong>
              {b.provider === "coinbase" && <span className="minor">≈ {(b.available / 8800).toFixed(4)} USDC at the demo rate</span>}
            </div>
            <dl>
              <div><dt>Lifetime earnings</dt><dd>{rupees(b.lifetime)}</dd></div>
              <div><dt>Awaiting project settlement</dt><dd>{rupees(b.pending)}</dd></div>
              <div><dt>Test withdrawals</dt><dd>{rupees(b.withdrawn)}</dd></div>
            </dl>
            <button type="button" className="fl-btn fl-btn-ink" disabled={busy || !wallet.withdrawalsEnabled || b.available < 1} onClick={() => open(b.provider)}>
              <FiArrowUpRight aria-hidden /> {b.available < 1 ? "Nothing to withdraw yet" : "Withdraw"}
            </button>
          </div>
        ))}
      </div>
      <p className="hint">Earnings reflect confirmed WorkHive releases, less refunds. Advances become withdrawable after the project is settled. Withdrawals are simulated in test mode.</p>
      {active && (
        <form className="withdraw-form" onSubmit={submit}>
          <h4>Withdraw from {providerName(active.provider)}</h4>
          <div className="withdraw-row">
            <div className="fl-field">
              <label htmlFor="managed-withdraw-amount">Amount (₹{active.provider === "coinbase" ? " equivalent" : ""})</label>
              <input id="managed-withdraw-amount" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setError(""); }} placeholder="0.00" disabled={busy} required />
            </div>
            <button type="button" className="fl-btn fl-btn-line" onClick={() => setAmount((active.available / 100).toFixed(2))} disabled={busy}>All</button>
          </div>
          {error && <p role="alert" className="fl-error">{error}</p>}
          <p className="hint">A test withdrawal reduces this wallet balance and creates a receipt. No bank or blockchain transfer is sent.</p>
          <div className="withdraw-row">
            <ActionButton type="submit" busy={busy} busyLabel="Recording withdrawal">Confirm test withdrawal</ActionButton>
            <button type="button" className="fl-btn fl-btn-line" disabled={busy} onClick={() => setProvider(null)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

function PaymentHistory({ items }) {
  const [provider, setProvider] = useState("all");
  const [limit, setLimit] = useState(10);
  const providers = [...new Set(items.map((item) => item.provider).filter(Boolean))];
  const filtered = items.filter((item) => provider === "all" || item.provider === provider);
  return (
    <details className="fl-card finance-card history-card">
      <summary><span>Payment history</span><span className="minor">{items.length} records</span></summary>
      {items.length === 0 ? <p className="hint">Payment, release, refund and withdrawal records will appear here.</p> : (
        <>
          <div className="fl-field history-filter">
            <label htmlFor="payment-history-provider">Filter by payment method</label>
            <select id="payment-history-provider" value={provider} onChange={(e) => { setProvider(e.target.value); setLimit(10); }}>
              <option value="all">All methods</option>
              {providers.map((p) => <option key={p} value={p}>{providerName(p)}</option>)}
            </select>
          </div>
          <div className="history-scroll">
            <table>
              <thead><tr><th>Transaction</th><th>Method</th><th>Amount</th><th>Status</th><th>Reference / receipt</th></tr></thead>
              <tbody>
                {filtered.slice(0, limit).map((item) => (
                  <tr key={item.id}>
                    <td data-label="Transaction"><div><strong>{item.type}</strong><small>{item.title}</small><small>{when(item.at)}</small></div></td>
                    <td data-label="Method"><div>{providerName(item.provider)}<small>{item.mode === "test" ? "Test / sandbox" : item.mode}</small></div></td>
                    <td data-label="Amount" className="num"><div>{rupees(item.amount)}</div></td>
                    <td data-label="Status"><div>{statusName(item.status)}</div></td>
                    <td data-label="Reference"><div><small className="reference">{item.reference || "—"}</small><button type="button" className="fl-btn fl-btn-line receipt" onClick={() => downloadReceipt(item)}><FiDownload aria-hidden /> Receipt</button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!filtered.length && <p className="hint">No records for this payment method.</p>}
          {filtered.length > limit && <button type="button" className="fl-btn fl-btn-line" onClick={() => setLimit((n) => n + 10)}>Show more</button>}
        </>
      )}
    </details>
  );
}

export default function PaymentCenter({ side, refreshKey, onNotice }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const version = useRef(0);
  const load = useCallback(async () => {
    const current = ++version.current;
    const r = await api("GET", `/payments/history?side=${side}`);
    if (current !== version.current) return;
    if (r.ok) { setData(r.data); setError(""); }
    else setError(r.error);
  }, [side]);
  const invalidate = useCallback(() => { version.current++; }, []);
  useEffect(() => {
    load();
    return invalidate;
  }, [load, refreshKey, invalidate]);
  // a project on this page paid, released or refunded something: show it without a manual Refresh
  useEffect(() => {
    let t;
    const later = () => {
      clearTimeout(t);
      t = setTimeout(load, 400);
    };
    window.addEventListener("workhive:payments-changed", later);
    return () => {
      clearTimeout(t);
      window.removeEventListener("workhive:payments-changed", later);
    };
  }, [load]);
  return (
    <Box aria-label="Payments">
      <div className="finance-header"><h2>Payments</h2><button className="fl-btn fl-btn-line" type="button" onClick={load}><FiRefreshCw aria-hidden /> Refresh</button></div>
      {error && <p className="fl-error" role="alert">{error}</p>}
      {!data && !error && <p className="hint" aria-live="polite">Loading payment records…</p>}
      {data && (
        <>
          {side === "freelancer" && data.wallet && <WalletPanel wallet={data.wallet} refresh={load} onNotice={onNotice} />}
          <PaymentHistory items={data.items} />
        </>
      )}
    </Box>
  );
}

const Box = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  gap: 12px;
  margin: 20px 0;
  .finance-header, .finance-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
  .finance-header h2, .finance-head h3, h4 { margin: 0; }
  .finance-card { display: grid; gap: 16px; }
  .finance-head p { margin: 5px 0 0; }
  .lifetime { display: grid; gap: 4px; text-align: right; }
  .lifetime span, .minor { font-size: .85rem; color: var(--fl-ink-2); }
  .lifetime strong { font: 800 1.65rem/1.2 var(--fl-font); font-variant-numeric: tabular-nums; color: var(--fl-clay-ink); }
  .wallet-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); gap: 12px; }
  .wallet-balance { display: grid; grid-template-rows: auto auto minmax(3.5rem, auto) 1fr auto; gap: 9px; min-width: 0; padding: 16px; border: 1px solid var(--fl-line); border-radius: var(--fl-radius); background: var(--fl-field); }
  .balance-display { display: flex; flex-direction: column; gap: 4px; }
  .balance { font: 800 1.6rem/1.2 var(--fl-font); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .wallet-balance dl { display: grid; gap: 8px; margin: 5px 0; }
  .wallet-balance dl div { display: flex; justify-content: space-between; gap: 12px; font-size: .85rem; }
  .wallet-balance dt { color: var(--fl-ink-2); }
  .wallet-balance dd { margin: 0; font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; }
  .wallet-balance > button { align-self: end; width: 100%; }
  @supports (grid-template-rows: subgrid) {
    .wallet-balance { grid-row: span 5; grid-template-rows: subgrid; }
  }
  @media (max-width: 540px) {
    .lifetime { text-align: left; }
    .wallet-balance { grid-row: auto; grid-template-rows: auto; }
  }
  .withdraw-form { display: grid; gap: 12px; border-top: 1px solid var(--fl-line); padding-top: 16px; }
  .withdraw-row { display: flex; align-items: end; flex-wrap: wrap; gap: 10px; }
  .withdraw-row .fl-field { flex: 1 1 180px; max-width: 320px; }
  .history-card summary { display: flex; justify-content: space-between; align-items: center; gap: 10px; cursor: pointer; font-weight: 700; }
  .history-card summary::before { content: "▸"; color: var(--fl-clay); }
  .history-card[open] summary::before { content: "▾"; }
  .history-card summary span:first-child { flex: 1; }
  .history-card[open] > :not(summary) { margin-top: 16px; }
  .history-filter { max-width: 260px; }
  .history-card, .history-scroll { min-width: 0; max-width: 100%; }
  .history-scroll { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; text-align: left; font-size: .88rem; }
  th, td { padding: 12px 10px; border-bottom: 1px solid var(--fl-line); vertical-align: top; }
  th { color: var(--fl-ink-2); font-weight: 600; }
  td small { display: block; margin-top: 4px; color: var(--fl-ink-2); }
  .num { white-space: nowrap; font-variant-numeric: tabular-nums; }
  .reference { overflow-wrap: anywhere; min-width: 105px; max-width: 220px; }
  .receipt { margin-top: 7px; font-size: .82rem; }
  /* Phones: each record is a small card instead of a five-column table wider than the screen. */
  @media (max-width: 540px) {
    table, tbody, tr, td { display: block; width: 100%; }
    thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    tr { padding: 12px 0; border-bottom: 1px solid var(--fl-line); }
    td { display: grid; grid-template-columns: 6.5rem 1fr; gap: 8px; padding: 4px 0; border: 0; }
    td::before { content: attr(data-label); color: var(--fl-ink-2); font-size: .8rem; }
    .num { white-space: normal; }
    .reference { min-width: 0; max-width: none; }
  }
`;
