import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import styled from "styled-components";
import { FiArrowLeft, FiSearch, FiSend, FiMoreHorizontal, FiTrash2, FiAlertCircle } from "react-icons/fi";
import Navbar from "./Navbar";
import { Surface, useHidePreloader } from "./Shell";
import { Avatar } from "./People";
import { api } from "../Helpers/api";
import { statusLabel } from "./projectStatus";

// Messages: conversations on the left, the open one on the right (one panel at a time on phones).
// New messages are fetched every few seconds while the page is visible. A message shows "Sending"
// until the server has stored it, and "Not sent" with a retry if it couldn't.

const POLL_OPEN = 4000;
const POLL_LIST = 15000;

const when = (d) => {
  const t = new Date(d), now = new Date();
  const sameDay = t.toDateString() === now.toDateString();
  return sameDay
    ? new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" }).format(t)
    : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(t);
};
const short = (d) => {
  const t = new Date(d), now = new Date();
  return t.toDateString() === now.toDateString()
    ? new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" }).format(t)
    : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(t);
};
const key = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// Runs fn now and every `ms` while the tab is visible.
const usePoll = (fn, ms, on = true) => {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!on) return undefined;
    let t;
    const tick = () => {
      if (!document.hidden) ref.current();
      t = setTimeout(tick, ms);
    };
    t = setTimeout(tick, ms);
    const onVis = () => !document.hidden && ref.current();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [ms, on]);
};

function ConversationList({ list, activeId, q, setQ }) {
  return (
    <nav className="list" aria-label="Conversations">
      <div className="list-search">
        <FiSearch aria-hidden />
        <label htmlFor="msg-q" className="sr-only">
          Search conversations
        </label>
        <input id="msg-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or job" autoComplete="off" />
      </div>
      {list.status === "loading" && (
        <div className="list-empty" aria-busy="true">
          <span className="fl-sk" style={{ width: "80%" }} />
        </div>
      )}
      {list.status === "error" && <p className="list-empty">{list.error}</p>}
      {list.status === "ok" && list.data.length === 0 && (
        <p className="list-empty">{q ? `No conversations match “${q}”.` : "No conversations yet. Start one from a freelancer's profile or a proposal on your dashboard."}</p>
      )}
      <ul>
        {(list.data || []).map((c) => (
          <li key={c._id}>
            <Link to={`/messages/${c._id}`} className="conv" aria-current={c._id === activeId ? "page" : undefined}>
              <Avatar name={c.other ? c.other.name : "?"} size={42} />
              <span className="conv-text">
                <span className="conv-top">
                  <b>{c.other ? c.other.name : "Deleted account"}</b>
                  {c.last && <time dateTime={c.last.at}>{short(c.last.at)}</time>}
                </span>
                {c.job && <span className="conv-job">{c.job.title}</span>}
                <span className="conv-last">{c.last ? `${c.last.mine ? "You: " : ""}${c.last.body}` : "No messages yet"}</span>
              </span>
              {c.unread > 0 && (
                <span className="badge" aria-label={`${c.unread} unread`}>
                  {c.unread > 99 ? "99+" : c.unread}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ReportPanel({ target, targetType, onDone }) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [state, setState] = useState({ s: "idle" });
  const send = async (e) => {
    e.preventDefault();
    if (!reason) return setState({ s: "error", error: "Choose what is wrong." });
    setState({ s: "sending" });
    const r = await api("POST", "/reports", { targetType, target, reason, note });
    setState(r.ok ? { s: "done", text: r.data.message } : { s: "error", error: r.error });
  };
  if (state.s === "done")
    return (
      <div className="panel" role="status">
        <p>{state.text}</p>
        <button type="button" className="fl-btn fl-btn-line" onClick={onDone}>
          Close
        </button>
      </div>
    );
  return (
    <form className="panel" onSubmit={send}>
      <fieldset>
        <legend>What's wrong?</legend>
        {[
          ["spam", "Spam or advertising"],
          ["scam", "A scam, or a suspicious request for money or details"],
          ["abuse", "Rude, threatening or abusive"],
          ["fake", "Fake profile or job"],
          ["other", "Something else"],
        ].map(([v, l]) => (
          <label key={v} className="radio">
            <input type="radio" name="reason" value={v} checked={reason === v} onChange={() => setReason(v)} /> {l}
          </label>
        ))}
      </fieldset>
      <label htmlFor="rep-note" className="sr-only">
        Details
      </label>
      <textarea id="rep-note" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything we should know (optional)" />
      {state.s === "error" && <p className="fl-error">{state.error}</p>}
      <div className="panel-actions">
        <button type="submit" className="fl-btn fl-btn-ink" disabled={state.s === "sending"}>
          {state.s === "sending" ? "Sending report" : "Send report"}
        </button>
        <button type="button" className="fl-btn fl-btn-line" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function Thread({ id, onChanged }) {
  const [conv, setConv] = useState({ status: "loading" });
  const [msgs, setMsgs] = useState([]);
  const [lastSeen, setLastSeen] = useState(null);
  const [draft, setDraft] = useState("");
  const [menu, setMenu] = useState(null); // null | "menu" | "report"
  const [notice, setNotice] = useState(null);
  const endRef = useRef(null);
  const newest = useRef(null);
  const stick = useRef(true);
  const scroller = useRef(null);

  const load = useCallback(async () => {
    setConv({ status: "loading" });
    setMsgs([]);
    setLastSeen(null);
    newest.current = null;
    const [c, m] = await Promise.all([api("GET", `/conversations/${id}`), api("GET", `/conversations/${id}/messages`)]);
    if (!c.ok) return setConv({ status: c.status === 404 ? "missing" : "error", error: c.error });
    setConv({ status: "ok", data: c.data });
    if (m.ok) {
      setMsgs(m.data.data.map((x) => ({ ...x, state: "sent" })));
      const last = m.data.data[m.data.data.length - 1];
      newest.current = last ? last.createdAt : null;
      const mineRead = [...m.data.data].reverse().find((x) => x.mine && x.readAt);
      setLastSeen(mineRead ? mineRead._id : null);
    }
    stick.current = true;
    onChanged();
  }, [id, onChanged]);
  useEffect(() => {
    load();
  }, [load]);

  const poll = useCallback(async () => {
    if (conv.status !== "ok") return;
    const r = await api("GET", `/conversations/${id}/messages${newest.current ? `?after=${encodeURIComponent(newest.current)}` : ""}`);
    if (!r.ok) return;
    if (r.data.lastSeen) setLastSeen(r.data.lastSeen._id);
    if (r.data.data.length) {
      setMsgs((cur) => {
        const have = new Set(cur.map((x) => String(x._id)));
        const fresh = r.data.data.filter((x) => !have.has(String(x._id)) && !cur.some((y) => y.clientKey && y.clientKey === x.clientKey));
        return fresh.length ? [...cur, ...fresh.map((x) => ({ ...x, state: "sent" }))] : cur;
      });
      newest.current = r.data.data[r.data.data.length - 1].createdAt;
      onChanged();
    }
  }, [conv.status, id, onChanged]);
  usePoll(poll, POLL_OPEN, conv.status === "ok");

  useEffect(() => {
    if (stick.current && endRef.current) endRef.current.scrollIntoView({ block: "end" });
  }, [msgs]);

  const send = async (text, k = key()) => {
    const body = text.trim();
    if (!body) return;
    stick.current = true;
    setMsgs((cur) => [...cur.filter((x) => x.clientKey !== k), { _id: k, clientKey: k, mine: true, body, createdAt: new Date().toISOString(), state: "sending" }]);
    const r = await api("POST", `/conversations/${id}/messages`, { body, clientKey: k });
    setMsgs((cur) => cur.map((x) => (x.clientKey === k ? (r.ok ? { ...r.data, state: "sent" } : { ...x, state: "failed", error: r.error }) : x)));
    if (r.ok) {
      if (!newest.current || r.data.createdAt > newest.current) newest.current = r.data.createdAt;
      onChanged();
    } else if (r.data && (r.data.code === "blocked" || r.data.code === "blocked_by_you")) setNotice(r.error);
  };
  const onSubmit = (e) => {
    e.preventDefault();
    const text = draft;
    setDraft("");
    send(text);
  };
  const remove = async (m) => {
    const r = await api("DELETE", `/messages/${m._id}`);
    if (r.ok) setMsgs((cur) => cur.map((x) => (x._id === m._id ? { ...x, ...r.data, state: "sent" } : x)));
    else setNotice(r.error);
  };
  const block = async (blocked) => {
    const r = await api("POST", `/conversations/${id}/block`, { blocked });
    if (r.ok) {
      setConv({ status: "ok", data: r.data });
      setNotice(blocked ? "You blocked them. They can't send you messages here." : null);
    }
    setMenu(null);
  };

  if (conv.status === "loading")
    return (
      <section className="thread" aria-busy="true">
        <div className="thread-empty">
          <span className="fl-sk" style={{ width: "50%" }} />
        </div>
      </section>
    );
  if (conv.status !== "ok")
    return (
      <section className="thread">
        <div className="thread-empty">
          <p>{conv.status === "missing" ? "This conversation doesn't exist, or it isn't yours." : conv.error}</p>
          <Link to="/messages" className="fl-btn fl-btn-line">
            All messages
          </Link>
        </div>
      </section>
    );

  const c = conv.data;
  const blocked = c.blockedByMe || c.blockedByThem;
  const lastMine = [...msgs].reverse().find((m) => m.mine && m.state === "sent" && !m.deleted);

  return (
    <section className="thread" aria-label={`Conversation with ${c.other ? c.other.name : "a deleted account"}`}>
      <header className="thread-head">
        <Link to="/messages" className="back" aria-label="All conversations">
          <FiArrowLeft aria-hidden />
        </Link>
        <Avatar name={c.other ? c.other.name : "?"} size={44} />
        <div className="who">
          {c.other ? (
            <Link to={`/people/${c.other._id}`} className="who-name">
              {c.other.name}
            </Link>
          ) : (
            <b>Deleted account</b>
          )}
          <span className="who-sub">
            {c.job ? (
              <>
                About{" "}
                <Link to={`/FindJobs/${c.job._id}`} className="fl-link">
                  {c.job.title}
                </Link>
              </>
            ) : (
              (c.other && (c.other.role === "client" ? "Client" : "Freelancer")) || ""
            )}
            {c.contract && (
              <>
                {" · "}
                <Link to={c.other && c.other.role === "client" ? "/Dashboard?tab=working&view=contracts" : "/Dashboard?view=contracts"} className="fl-link">
                  Project: {statusLabel(c.contract.status)}
                </Link>
              </>
            )}
          </span>
        </div>
        <div className="menu-wrap">
          <button type="button" className="icon-btn" aria-label="Conversation options" aria-expanded={menu === "menu"} onClick={() => setMenu(menu ? null : "menu")}>
            <FiMoreHorizontal aria-hidden />
          </button>
          {menu === "menu" && (
            <div className="menu" role="menu">
              <button type="button" role="menuitem" onClick={() => block(!c.blockedByMe)}>
                {c.blockedByMe ? "Unblock" : "Block"} {c.other ? c.other.name.split(" ")[0] : ""}
              </button>
              {c.other && (
                <button type="button" role="menuitem" onClick={() => setMenu("report")}>
                  Report {c.other.name.split(" ")[0]}
                </button>
              )}
            </div>
          )}
        </div>
      </header>
      {menu === "report" && c.other && <ReportPanel target={c.other._id} targetType="user" onDone={() => setMenu(null)} />}

      <ol
        className="msgs"
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        aria-live="polite"
        aria-relevant="additions"
      >
        {msgs.length === 0 && <li className="first">Say hello. Messages stay here for both of you.</li>}
        {msgs.map((m) => (
          <li key={m._id} className="msg" data-mine={m.mine} data-state={m.state}>
            <div className="bubble">
              {m.deleted ? <i className="deleted">Message deleted</i> : <span className="text">{m.body}</span>}
            </div>
            <div className="meta">
              {m.state === "sending" && <span>Sending…</span>}
              {m.state === "failed" && (
                <span className="failed">
                  <FiAlertCircle aria-hidden /> Not sent{m.error ? `: ${m.error}` : ""}.{" "}
                  <button type="button" className="link" onClick={() => send(m.body, m.clientKey)}>
                    Retry
                  </button>
                </span>
              )}
              {m.state === "sent" && <time dateTime={m.createdAt}>{when(m.createdAt)}</time>}
              {m.state === "sent" && m.mine && lastMine && lastMine._id === m._id && <span>{lastSeen && String(lastSeen) === String(m._id) ? " · Seen" : " · Sent"}</span>}
              {m.state === "sent" && m.mine && !m.deleted && (
                <button type="button" className="del" aria-label="Delete this message" onClick={() => remove(m)}>
                  <FiTrash2 aria-hidden />
                </button>
              )}
            </div>
          </li>
        ))}
        <li ref={endRef} aria-hidden className="end" />
      </ol>

      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {blocked ? (
        <div className="blocked">
          {c.blockedByMe ? (
            <>
              You blocked this person.{" "}
              <button type="button" className="link" onClick={() => block(false)}>
                Unblock
              </button>
            </>
          ) : (
            "You can't send messages in this conversation."
          )}
        </div>
      ) : (
        <form className="composer" onSubmit={onSubmit}>
          <label htmlFor="msg-draft" className="sr-only">
            Message
          </label>
          <textarea
            id="msg-draft"
            rows={1}
            maxLength={4000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                onSubmit(e);
              }
            }}
            placeholder="Write a message"
            title="Enter sends. Shift+Enter starts a new line."
          />
          <button type="submit" className="fl-btn fl-btn-ink send" disabled={!draft.trim()}>
            <FiSend aria-hidden /> Send
          </button>
        </form>
      )}
    </section>
  );
}

const Messages = () => {
  useHidePreloader();
  const { id } = useParams();
  const navigate = useNavigate();
  const [list, setList] = useState({ status: "loading", data: [] });
  const [q, setQ] = useState("");
  const [authed, setAuthed] = useState(true);

  const loadList = useCallback(async () => {
    const r = await api("GET", `/conversations${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
    if (r.status === 401) return setAuthed(false);
    setList(r.ok ? { status: "ok", data: r.data.data } : (cur) => (cur.status === "ok" ? cur : { status: "error", error: r.error, data: [] }));
  }, [q]);
  useEffect(() => {
    const t = setTimeout(loadList, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [loadList, q]);
  usePoll(loadList, POLL_LIST, authed);
  const changed = useCallback(() => {
    loadList();
    window.dispatchEvent(new Event("fl-unread"));
  }, [loadList]);

  // open the newest conversation on wide screens
  useEffect(() => {
    if (!id && list.status === "ok" && list.data.length && window.matchMedia("(min-width: 861px)").matches) navigate(`/messages/${list.data[0]._id}`, { replace: true });
  }, [id, list, navigate]);

  return (
    <>
      <Helmet>
        <title>Messages – WorkHive</title>
      </Helmet>
      <Navbar />
      <Surface>
        <Wrap className="fl-wrap" data-open={!!id}>
          <h1 className="sr-only">Messages</h1>
          {!authed ? (
            <div className="fl-state">
              <h2>Log in to see your messages.</h2>
              <Link to="/Login?next=/messages" className="fl-btn fl-btn-ink">
                Log in
              </Link>
            </div>
          ) : (
            <div className="frame fl-card">
              <ConversationList list={list} activeId={id} q={q} setQ={setQ} />
              {id ? (
                <Thread key={id} id={id} onChanged={changed} />
              ) : (
                <section className="thread">
                  <div className="thread-empty">
                    <p>Choose a conversation.</p>
                  </div>
                </section>
              )}
            </div>
          )}
        </Wrap>
      </Surface>
    </>
  );
};

const Wrap = styled.div`
  padding-top: 28px;
  padding-bottom: 28px;

  .frame {
    display: grid;
    grid-template-columns: 340px minmax(0, 1fr);
    height: calc(100vh - 140px);
    height: calc(100dvh - 140px);
    min-height: 520px;
    padding: 0;
    overflow: hidden;
  }
  /* ---- the list */
  .list {
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-right: 1px solid var(--fl-line);
  }
  .list-search {
    position: relative;
    padding: 14px;
    border-bottom: 1px solid var(--fl-line);
  }
  .list-search svg {
    position: absolute;
    left: 28px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--fl-ink-3);
  }
  .list-search input {
    width: 100%;
    height: 42px;
    padding: 0 12px 0 38px;
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-radius-sm);
    background: var(--fl-field);
    color: var(--fl-ink);
    font: 500 0.95rem var(--fl-font);
  }
  .list-search input:focus {
    outline: none;
    border-color: var(--fl-clay);
  }
  .list ul {
    flex: 1;
    overflow-y: auto;
    margin: 0;
    padding: 6px;
    list-style: none;
  }
  .list-empty {
    padding: 20px;
    color: var(--fl-ink-2);
  }
  .conv {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    border-radius: var(--fl-radius-sm);
    color: var(--fl-ink);
    text-decoration: none;
  }
  .conv:hover {
    background: var(--fl-hover);
  }
  .conv[aria-current="page"] {
    background: var(--fl-press);
  }
  .conv:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: -3px;
  }
  .conv-text {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 2px;
  }
  .conv-top {
    display: flex;
    justify-content: space-between;
    gap: 8px;
  }
  .conv-top b {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .conv-top time {
    flex-shrink: 0;
    font-size: 0.8rem;
    color: var(--fl-ink-3);
  }
  .conv-job,
  .conv-last {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.88rem;
    color: var(--fl-ink-2);
  }
  .conv-job {
    color: var(--fl-clay-ink);
    font-weight: 600;
  }
  .badge {
    flex-shrink: 0;
    min-width: 22px;
    height: 22px;
    padding: 0 6px;
    display: inline-grid;
    place-items: center;
    border-radius: 11px;
    background: var(--fl-clay);
    color: var(--fl-on-lantern);
    font-size: 0.78rem;
    font-weight: 800;
  }
  /* ---- the thread */
  .thread {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .thread-empty {
    margin: auto;
    padding: 24px;
    display: grid;
    gap: 14px;
    justify-items: center;
    color: var(--fl-ink-2);
    text-align: center;
  }
  .thread-head {
    position: relative;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--fl-line);
  }
  .thread-head .back {
    display: none;
    color: var(--fl-ink);
    font-size: 1.3rem;
  }
  .who {
    flex: 1;
    min-width: 0;
    display: grid;
  }
  .who-name {
    font-weight: 700;
    color: var(--fl-ink);
    text-decoration: none;
  }
  .who-name:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .who-sub {
    font-size: 0.88rem;
    color: var(--fl-ink-2);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .icon-btn {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-radius-sm);
    background: var(--fl-surface);
    color: var(--fl-ink);
    font-size: 1.2rem;
  }
  .icon-btn:hover {
    background: var(--fl-hover);
  }
  .menu-wrap {
    position: relative;
  }
  .menu {
    position: absolute;
    right: 0;
    top: 46px;
    z-index: 4;
    display: grid;
    min-width: 200px;
    padding: 6px;
    border: 1px solid var(--fl-line-strong);
    border-radius: var(--fl-radius-sm);
    background: var(--fl-surface);
    box-shadow: var(--fl-shadow-lift);
  }
  .menu button {
    padding: 10px 12px;
    border: 0;
    border-radius: 6px;
    background: none;
    color: var(--fl-ink);
    font: 600 0.95rem var(--fl-font);
    text-align: left;
  }
  .menu button:hover,
  .menu button:focus-visible {
    background: var(--fl-hover);
    outline: none;
  }
  .panel {
    display: grid;
    gap: 12px;
    padding: 16px;
    border-bottom: 1px solid var(--fl-line);
    background: var(--fl-sand);
  }
  .panel fieldset {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .panel legend {
    margin-bottom: 6px;
    padding: 0;
    font: 700 1rem/1.3 var(--fl-font);
    letter-spacing: 0;
    color: var(--fl-ink);
  }
  .panel .radio {
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .panel textarea {
    padding: 10px;
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-radius-sm);
    background: var(--fl-field);
    color: var(--fl-ink);
    font: 500 0.95rem var(--fl-font);
  }
  .panel-actions {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }
  .msgs {
    flex: 1;
    overflow-y: auto;
    margin: 0;
    padding: 20px 18px;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .first {
    margin: auto;
    color: var(--fl-ink-2);
  }
  .msg {
    display: grid;
    gap: 3px;
    max-width: min(560px, 82%);
    justify-items: start;
  }
  .msg[data-mine="true"] {
    align-self: flex-end;
    justify-items: end;
  }
  .bubble {
    padding: 10px 14px;
    border-radius: 14px 14px 14px 4px;
    background: var(--fl-sand);
    border: 1px solid var(--fl-line);
    color: var(--fl-ink);
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .msg[data-mine="true"] .bubble {
    border-radius: 14px 14px 4px 14px;
    background: var(--fl-clay);
    border-color: var(--fl-clay-edge);
    color: var(--fl-on-lantern);
  }
  .msg[data-state="sending"] .bubble {
    opacity: 0.6;
  }
  .msg[data-state="failed"] .bubble {
    background: var(--fl-danger-tint);
    border-color: var(--fl-danger-line);
    color: var(--fl-ink);
  }
  .deleted {
    color: var(--fl-ink-3);
  }
  .msg[data-mine="true"] .deleted {
    color: var(--fl-on-clay);
  }
  .meta {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.78rem;
    color: var(--fl-ink-3);
  }
  .failed {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--fl-danger);
    font-weight: 600;
  }
  .link {
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .del {
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    margin-left: 2px;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: none;
    color: var(--fl-ink-3);
    opacity: 0;
  }
  .msg:hover .del,
  .del:focus-visible {
    opacity: 1;
  }
  .del:hover {
    background: var(--fl-hover);
    color: var(--fl-danger);
  }
  @media (hover: none) {
    .del {
      opacity: 1;
    }
  }
  .end {
    height: 1px;
  }
  .notice,
  .blocked {
    margin: 0;
    padding: 10px 16px;
    border-top: 1px solid var(--fl-line);
    background: var(--fl-sand);
    color: var(--fl-ink-2);
    font-size: 0.92rem;
  }
  .composer {
    display: flex;
    align-items: flex-end;
    gap: 10px;
    padding: 12px;
    border-top: 1px solid var(--fl-line);
  }
  .composer textarea {
    flex: 1;
    min-height: 46px;
    max-height: 160px;
    padding: 12px 14px;
    border: 1px solid var(--fl-line-strong);
    border-radius: var(--fl-radius-sm);
    background: var(--fl-field);
    color: var(--fl-ink);
    font: 500 1rem/1.4 var(--fl-font);
    resize: vertical;
  }
  .composer textarea:focus {
    outline: none;
    border-color: var(--fl-clay);
  }
  .send svg {
    margin-right: 6px;
  }

  @media (max-width: 860px) {
    padding-top: 12px;
    .frame {
      grid-template-columns: 1fr;
      height: calc(100vh - 110px);
      height: calc(100dvh - 110px - env(safe-area-inset-bottom));
    }
    &[data-open="true"] .list {
      display: none;
    }
    &[data-open="false"] .thread {
      display: none;
    }
    .list {
      border-right: 0;
    }
    .thread-head .back {
      display: grid;
    }
  }
`;

export default Messages;
