// Bee, the AI help assistant: a button in the corner that opens a small chat. It only answers
// questions about WorkHive (Server/lib/assistantPrompt.js) and can't do anything on the site.
// Shown only when the server has it switched on.
import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, m } from "framer-motion";
import styled from "styled-components";
import { FiSend, FiX } from "react-icons/fi";
import BeeBot from "./BeeBot";
import { api } from "../Helpers/api";
import { toast } from "../motion/tokens";

const STORE = "wh-bee";
const HELLO = "Hi, I'm Bee, WorkHive's help assistant. Ask me about hiring, proposals, delivering work, finishing a project or your account.";
const STARTERS = ["My proposal was accepted. What do I do next?", "Where do I submit my work?", "How do I mark a project complete?", "Do I have to pay before work starts?"];
const PATHS = ["/FindJobs/PostJobs", "/FindFreelancer/GetHired", "/FindJobs", "/FindFreelancer", "/Dashboard", "/messages", "/profile", "/Login", "/about", "/pricing", "/refunds", "/terms", "/privacy", "/contact"];
const PATH_RE = new RegExp(`(${PATHS.map((p) => p.replace(/\//g, "\\/")).join("|")})(?![A-Za-z/])`, "g");
// hidden where the corner is taken by something people type into
const HIDE_ON = ["/messages", "/Login", "/profile"];

// Plain text with the site's paths turned into links.
function Reply({ text, onGo }) {
  return text.split("\n").map((line, i) => {
    const parts = line.split(PATH_RE);
    const body = parts.map((p, j) =>
      PATHS.includes(p) ? (
        <Link key={j} to={p} className="fl-link" onClick={onGo}>
          {p}
        </Link>
      ) : (
        p
      )
    );
    return (
      <p key={i} className={line.startsWith("- ") ? "li" : undefined}>
        {body}
      </p>
    );
  });
}

export default function Assistant() {
  const { pathname } = useLocation();
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch (e) {
      return [];
    }
  });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef(null);
  const opener = useRef(null);
  const list = useRef(null);
  const hidden = HIDE_ON.some((p) => pathname.toLowerCase().startsWith(p.toLowerCase()));

  useEffect(() => {
    let live = true;
    api("GET", "/public/config").then((r) => live && r.ok && setOn(Boolean(r.data.assistant)));
    return () => {
      live = false;
    };
  }, []);
  // lift the back-to-top button above this one
  useEffect(() => {
    const root = document.documentElement;
    if (on && !hidden) root.style.setProperty("--fl-fab-lift", "64px");
    else root.style.removeProperty("--fl-fab-lift");
    return () => root.style.removeProperty("--fl-fab-lift");
  }, [on, hidden]);
  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(msgs.slice(-20)));
    } catch (e) {}
  }, [msgs]);
  useEffect(() => {
    if (open && input.current) input.current.focus();
  }, [open]);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [msgs, busy, open]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const close = () => {
    setOpen(false);
    if (opener.current) opener.current.focus();
  };
  const send = async (question) => {
    const q = String(question || "").trim();
    if (!q || busy) return;
    const next = [...msgs, { role: "user", content: q.slice(0, 1500) }];
    setMsgs(next);
    setText("");
    setError("");
    setBusy(true);
    const r = await api("POST", "/assistant", { messages: next }, { timeout: 25000, slowError: "Bee took too long to answer. Try again in a moment." });
    setBusy(false);
    if (!r.ok) {
      setError(r.error || "Bee couldn't answer just now. Try again.");
      return;
    }
    setMsgs([...next, { role: "assistant", content: r.data.reply }]);
  };

  if (!on || hidden) return null;
  return (
    <Wrap>
      <AnimatePresence>
        {open && (
          <m.section className="panel" role="dialog" aria-label="Ask Bee, WorkHive's help assistant" {...toast}>
            <header>
              <BeeBot className="bee-icon" thinking={busy} />
              <div>
                <h2>Ask Bee</h2>
                <p>WorkHive's AI helper. It can be wrong, and never needs your password or codes.</p>
              </div>
              <button type="button" className="x" onClick={close} aria-label="Close the help chat">
                <FiX aria-hidden />
              </button>
            </header>
            <div className="msgs" ref={list} aria-live="polite">
              <div className="msg bee">
                <p>{HELLO}</p>
              </div>
              {msgs.map((msg, i) => (
                <div key={i} className={`msg ${msg.role === "user" ? "me" : "bee"}`}>
                  <span className="sr-only">{msg.role === "user" ? "You: " : "Bee: "}</span>
                  {msg.role === "user" ? <p>{msg.content}</p> : <Reply text={msg.content} onGo={() => setOpen(false)} />}
                </div>
              ))}
              {busy && (
                <div className="msg bee typing" role="status">
                  <span className="dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="sr-only">Bee is writing an answer</span>
                </div>
              )}
              {!msgs.length && !busy && (
                <div className="starters">
                  {STARTERS.map((s) => (
                    <button key={s} type="button" onClick={() => send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
              {error && (
                <p className="err" role="alert">
                  {error}
                </p>
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(text);
              }}
            >
              <label htmlFor="bee-q" className="sr-only">
                Your question
              </label>
              <textarea
                id="bee-q"
                ref={input}
                rows={1}
                maxLength={1500}
                value={text}
                placeholder="Ask about WorkHive…"
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(text);
                  }
                }}
              />
              <button type="submit" className="send" disabled={busy || !text.trim()} aria-label="Send">
                <FiSend aria-hidden />
              </button>
            </form>
          </m.section>
        )}
      </AnimatePresence>
      <button type="button" ref={opener} className="fab" onClick={() => (open ? close() : setOpen(true))} aria-expanded={open} aria-label={open ? "Close the help chat" : "Ask Bee, WorkHive's help assistant"}>
        {open ? <FiX aria-hidden /> : <BeeBot className="bee-icon" />}
        <span className="lbl">{open ? "Close" : "Ask Bee"}</span>
      </button>
    </Wrap>
  );
}

const Wrap = styled.div`
  .fab {
    position: fixed;
    right: calc(2rem + env(safe-area-inset-right));
    bottom: calc(1.5rem + env(safe-area-inset-bottom));
    z-index: 1000;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 3rem;
    padding: 0 16px 0 12px;
    border: 0;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-clay);
    color: var(--fl-on-lantern, #2b1a06);
    box-shadow: var(--fl-bevel);
    font: 700 0.95rem/1 var(--fl-display);
    cursor: var(--fl-cursor-pointer, pointer);
  }
  .fab .bee-icon {
    width: 1.75em;
    height: 1.75em;
    transition: transform 160ms var(--fl-ease);
  }
  /* pointing at the button: Bee perks up a little */
  .fab:hover .bee-icon {
    transform: translateY(-2px) rotate(-6deg);
  }
  .fab:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: 3px;
  }
  .panel {
    position: fixed;
    right: calc(1.25rem + env(safe-area-inset-right));
    bottom: calc(5.25rem + env(safe-area-inset-bottom));
    z-index: 1001;
    width: min(390px, calc(100vw - 2.5rem));
    height: min(580px, calc(100dvh - 7.5rem));
    display: flex;
    flex-direction: column;
    background: var(--fl-surface);
    color: var(--fl-ink);
    border: 2px solid var(--fl-line-strong);
    border-radius: var(--fl-radius-md, 14px);
    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
    overflow: hidden;
  }
  header {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 14px 12px 12px 16px;
    border-bottom: 2px solid var(--fl-line);
  }
  header .bee-icon {
    flex: none;
    width: 40px;
    height: 40px;
    margin-top: -2px;
  }
  header h2 {
    margin: 0;
    font: 700 1.1rem/1.2 var(--fl-display);
  }
  header p {
    margin: 2px 0 0;
    font-size: 0.8rem;
    line-height: 1.35;
    color: var(--fl-ink-3);
  }
  .x {
    margin-left: auto;
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: var(--fl-radius-sm);
    background: transparent;
    color: var(--fl-ink-2);
    font-size: 1.2rem;
    cursor: var(--fl-cursor-pointer, pointer);
  }
  .x:hover {
    background: var(--fl-hover);
  }
  .msgs {
    flex: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 14px 14px 6px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .msg {
    max-width: 88%;
    padding: 9px 12px;
    border-radius: 12px;
    font-size: 0.94rem;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  .msg p {
    margin: 0;
  }
  .msg p + p {
    margin-top: 6px;
  }
  .msg p.li {
    padding-left: 0.9em;
    text-indent: -0.9em;
  }
  .msg.bee {
    align-self: flex-start;
    background: var(--fl-field);
    border: 1px solid var(--fl-line);
    border-bottom-left-radius: 4px;
  }
  .msg.me {
    align-self: flex-end;
    background: var(--fl-clay);
    color: var(--fl-on-lantern, #2b1a06);
    border-bottom-right-radius: 4px;
    white-space: pre-wrap;
  }
  .typing .dots {
    display: inline-flex;
    gap: 4px;
    padding: 4px 2px;
  }
  .typing i {
    width: 7px;
    height: 7px;
    background: var(--fl-ink-3);
    animation: bee-dot 1s infinite ease-in-out;
  }
  .typing i:nth-child(2) {
    animation-delay: 0.15s;
  }
  .typing i:nth-child(3) {
    animation-delay: 0.3s;
  }
  @keyframes bee-dot {
    0%,
    80%,
    100% {
      opacity: 0.3;
      transform: translateY(0);
    }
    40% {
      opacity: 1;
      transform: translateY(-3px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .typing i {
      animation: none;
      opacity: 0.6;
    }
    .fab .bee-icon,
    .fab:hover .bee-icon {
      transition: none;
      transform: none;
    }
  }
  .starters {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 2px;
  }
  .starters button {
    min-height: 36px;
    padding: 6px 11px;
    border: 2px solid var(--fl-line-strong);
    border-radius: 999px;
    background: transparent;
    color: var(--fl-ink);
    font: 600 0.85rem/1.2 var(--fl-font);
    text-align: left;
    cursor: var(--fl-cursor-pointer, pointer);
  }
  .starters button:hover {
    background: var(--fl-hover);
  }
  @media (pointer: coarse) {
    .starters button {
      min-height: 44px;
    }
  }
  .err {
    margin: 0;
    color: var(--fl-danger);
    font-size: 0.88rem;
  }
  form {
    display: flex;
    align-items: flex-end;
    gap: 8px;
    padding: 10px 12px 12px;
    border-top: 2px solid var(--fl-line);
  }
  textarea {
    flex: 1;
    min-height: 44px;
    max-height: 120px;
    padding: 11px 12px;
    resize: none;
    border: 2px solid var(--fl-line-strong);
    border-radius: var(--fl-radius-sm);
    background: var(--fl-field);
    color: var(--fl-ink);
    font: 400 1rem/1.35 var(--fl-font);
  }
  textarea:focus-visible {
    outline: none;
    border-color: var(--fl-clay);
  }
  .send {
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-clay);
    color: var(--fl-on-lantern, #2b1a06);
    font-size: 1.05rem;
    cursor: var(--fl-cursor-pointer, pointer);
  }
  .send:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  /* phones: the chat is a full-height sheet, and the button drops its label */
  /* Phones and tablets: a small round button with just Bee, so it covers less of the page under it.
     The button keeps its spoken name (aria-label). */
  @media (max-width: 900px) {
    .fab {
      right: calc(0.75rem + env(safe-area-inset-right));
      bottom: calc(0.75rem + env(safe-area-inset-bottom));
      width: 3rem;
      padding: 0;
      justify-content: center;
      border-radius: 50%;
    }
    .fab .lbl {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
  }
  @media (max-width: 520px) {
    .panel {
      inset: 0;
      width: auto;
      height: auto;
      border: 0;
      border-radius: 0;
      padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
    }
    .panel ~ .fab {
      display: none;
    }
  }
`;
