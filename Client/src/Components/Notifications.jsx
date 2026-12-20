// The notification bell in the navbar and the corner toasts.
//
// Bell: a pixel bell in a box like the theme switch, with a red count (99+ at most). It rings once
// when something new lands. Pressing it opens the panel: newest first, unread ones marked, "Mark
// all read", and a switch for browser push (notifications while WorkHive is closed).
//
// Toasts: news that lands while you're on the site slides in at the top right, stays 7 seconds
// (longer while you point at it or tab into it), and opens its page when pressed.
import React, { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, m } from "framer-motion";
import styled, { keyframes } from "styled-components";
import { FiX } from "react-icons/fi";
import { PxBell } from "../pixel/icons";
import { useReducedMotion } from "../motion/motion";
import { DUR, EASE } from "../motion/tokens";
import { dismissToast, holdToast, markRead, start, stop, useNotifications } from "../notify/store";
import { disablePush, enablePush, pushStatus } from "../notify/push";

const ago = (at) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(at).getTime()) / 1000));
  if (s < 60) return "just now";
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} d ago`;
  return new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

// good news glows honey, trouble glows red, the rest stays quiet
const TONE = {
  hired: "good", funded: "good", paid: "good", released: "good", approved: "good", offer: "good", offer_accepted: "good", refunded: "good", dispute_done: "good", auto_released: "good",
  dispute: "bad", pay_failed: "bad", refund_failed: "bad", dispute_declined: "bad",
};
const toneOf = (kind) => TONE[kind] || "calm";

const countLabel = (n) => (n > 99 ? "99+" : String(n));

// ---------------------------------------------------------------- the bell
export function NotificationBell({ signedIn }) {
  const { items, unread, loaded } = useNotifications();
  const [open, setOpen] = useState(false);
  const [ring, setRing] = useState(0);
  const reduced = useReducedMotion();
  const navigate = useNavigate();
  const wrap = useRef(null);
  const btn = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (signedIn) start();
    else stop();
  }, [signedIn]);

  // ring when the count goes up (not on the first load)
  const last = useRef(null);
  useEffect(() => {
    if (!loaded) return;
    if (last.current !== null && unread > last.current) setRing((r) => r + 1);
    last.current = unread;
  }, [unread, loaded]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => wrap.current && !wrap.current.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current && btn.current.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!signedIn) return null;

  const go = (n) => {
    setOpen(false);
    if (!n.read) markRead([n._id]);
    navigate(n.link || "/Dashboard");
  };

  return (
    <BellWrap ref={wrap}>
      <button
        ref={btn}
        type="button"
        className="bell"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        onClick={() => setOpen((o) => !o)}
      >
        <span key={ring} className={ring && !reduced ? "glyph ringing" : "glyph"} aria-hidden="true">
          <PxBell />
        </span>
        <AnimatePresence initial={false}>
          {unread > 0 && (
            <m.span
              key="count"
              className="count"
              aria-hidden="true"
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1, transition: { duration: DUR.quick, ease: EASE.out } }}
              exit={{ opacity: 0, scale: 0.8, transition: { duration: DUR.exit, ease: EASE.in } }}
            >
              {countLabel(unread)}
            </m.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <m.div
            id={panelId}
            className="panel"
            role="dialog"
            aria-label="Notifications"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: DUR.base, ease: EASE.out } }}
            exit={{ opacity: 0, y: -4, transition: { duration: DUR.exit, ease: EASE.in } }}
          >
            <div className="head">
              <h2>Notifications</h2>
              {unread > 0 && (
                <button type="button" className="link" onClick={() => markRead()}>
                  Mark all read
                </button>
              )}
            </div>
            {!loaded ? (
              <p className="empty">Loading…</p>
            ) : items.length ? (
              <ul className="list">
                {items.map((n) => (
                  <li key={n._id}>
                    <button type="button" className={`item ${toneOf(n.kind)}${n.read ? "" : " unread"}`} onClick={() => go(n)}>
                      <span className="dot" aria-hidden="true" />
                      <span className="text">
                        <span className="t">
                          {n.title}
                          {!n.read && <span className="sr-only"> (unread)</span>}
                        </span>
                        {n.body && <span className="b">{n.body}</span>}
                        <span className="when">
                          {ago(n.at)} · {n.side === "client" ? "Client" : "Freelancer"}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="empty">
                <PxBell aria-hidden="true" className="big" />
                <p>All quiet in the hive. When someone acts on your jobs or projects, it lands here.</p>
              </div>
            )}
            <PushSwitch />
          </m.div>
        )}
      </AnimatePresence>
    </BellWrap>
  );
}

// ---------------------------------------------------------------- browser push on/off
function PushSwitch() {
  const [status, setStatus] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => {
    let live = true;
    pushStatus().then((s) => live && setStatus(s), () => live && setStatus("unsupported"));
    return () => {
      live = false;
    };
  }, []);
  const on = status === "on";
  const toggle = async () => {
    setBusy(true);
    setNote("");
    try {
      const r = on ? await disablePush() : await enablePush();
      setStatus(r.status);
      if (!r.ok && r.error) setNote(r.error);
    } catch (e) {
      setNote("Your browser didn't allow it. Try again, or check the site's notification setting.");
    } finally {
      setBusy(false);
    }
  };
  const why = {
    unsupported: "This browser can't show notifications while WorkHive is closed.",
    unavailable: "Notifications while WorkHive is closed aren't set up yet.",
    denied: "Notifications are blocked for WorkHive. Allow them in your browser's site settings, then come back.",
  }[status];
  return (
    <div className="push">
      {why ? (
        <p className="hint">{why}</p>
      ) : (
        <label className="switch-row">
          <span>
            <span className="t">Ping me when WorkHive is closed</span>
            <span className="hint" aria-live="polite">
              {busy && !on ? "Waiting for your browser: choose Allow in its permission question." : busy ? "Turning them off…" : on ? "On for this browser on this device." : "Browser notifications on this device."}
            </span>
          </span>
          <button type="button" role="switch" aria-checked={on} className={on ? "switch on" : "switch"} disabled={busy || status === "loading"} onClick={toggle}>
            <span className="knob" aria-hidden="true" />
            <span className="sr-only">Browser notifications</span>
          </button>
        </label>
      )}
      {note && (
        <p className="hint bad" role="alert">
          {note}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- corner toasts
export function Toaster() {
  const { toasts } = useNotifications();
  const reduced = useReducedMotion();
  const navigate = useNavigate();
  return (
    <ToastArea aria-live="polite" aria-relevant="additions">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <m.div
            key={t._id}
            layout={!reduced}
            className={`toast ${toneOf(t.kind)}`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: 40, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1, transition: reduced ? { duration: DUR.quick } : { type: "spring", stiffness: 420, damping: 34, mass: 0.8 } }}
            exit={reduced ? { opacity: 0, transition: { duration: DUR.exit } } : { opacity: 0, x: 32, transition: { duration: DUR.exit, ease: EASE.in } }}
            onPointerEnter={() => holdToast(t._id, true)}
            onPointerLeave={() => holdToast(t._id, false)}
            onFocus={() => holdToast(t._id, true)}
            onBlur={() => holdToast(t._id, false)}
          >
            <button
              type="button"
              className="open"
              onClick={() => {
                dismissToast(t._id);
                markRead([t._id]);
                navigate(t.link || "/Dashboard");
              }}
            >
              <span className="tile" aria-hidden="true">
                <PxBell />
              </span>
              <span className="text">
                <span className="t">{t.title}</span>
                {t.body && <span className="b">{t.body}</span>}
              </span>
            </button>
            <button type="button" className="close" aria-label="Dismiss" onClick={() => dismissToast(t._id)}>
              <FiX aria-hidden="true" />
            </button>
          </m.div>
        ))}
      </AnimatePresence>
    </ToastArea>
  );
}

// ---------------------------------------------------------------- styles
const BADGE = "#d42a1f"; // the red of a notification count; white on it is 5:1

// a short, stepped swing, like a sprite with four frames
const swing = keyframes`
  0% { transform: rotate(0); }
  15% { transform: rotate(-16deg); }
  35% { transform: rotate(13deg); }
  55% { transform: rotate(-9deg); }
  75% { transform: rotate(5deg); }
  100% { transform: rotate(0); }
`;

const BellWrap = styled.div`
  position: relative;
  flex-shrink: 0;
  margin-left: 14px;

  .bell {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 2px solid var(--fl-line-strong);
    border-radius: var(--fl-radius-sm);
    background: var(--fl-surface);
    color: var(--fl-clay-ink);
    font-size: 24px;
    cursor: var(--fl-cursor-pointer);
    transition: border-color 160ms var(--fl-ease), background-color 160ms var(--fl-ease), transform 90ms steps(2);
  }
  .bell:hover,
  .bell[aria-expanded="true"] {
    border-color: var(--fl-clay);
    background: var(--fl-hover);
  }
  .bell:active {
    transform: translateY(2px);
  }
  .bell:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: 2px;
  }
  .glyph {
    display: inline-flex;
    transform-origin: 50% 8%;
  }
  .glyph.ringing {
    animation: ${swing} 720ms steps(12) 1;
  }
  .count {
    position: absolute;
    top: -9px;
    right: -10px;
    min-width: 22px;
    height: 20px;
    padding: 0 6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 2px solid var(--fl-nav-solid, var(--fl-ground));
    border-radius: 999px;
    background: ${BADGE};
    color: #fff;
    font: 700 0.72rem/1 var(--fl-font);
    font-variant-numeric: tabular-nums;
    pointer-events: none;
  }

  .panel {
    position: absolute;
    top: calc(100% + 10px);
    right: -58px;
    z-index: 60;
    width: min(380px, calc(100vw - 24px));
    max-height: min(560px, calc(100vh - 110px));
    display: flex;
    flex-direction: column;
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-radius);
    background: var(--fl-surface);
    box-shadow: var(--fl-shadow-lift);
    transform-origin: calc(100% - 80px) 0;
    overflow: hidden;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 16px 10px;
    border-bottom: 1px solid var(--fl-line);
  }
  .head h2 {
    margin: 0;
    color: var(--fl-ink);
    font: 600 1.05rem/1.2 var(--fl-display);
  }
  .link {
    padding: 6px 4px;
    border: 0;
    background: none;
    color: var(--fl-clay-ink);
    font: 600 0.88rem/1 var(--fl-font);
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: var(--fl-cursor-pointer);
  }
  .list {
    /* The panel sits inside the header, whose nav list is a flex row. */
    display: block;
    margin: 0;
    padding: 6px;
    list-style: none;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .item {
    display: flex;
    gap: 12px;
    width: 100%;
    padding: 10px;
    border: 0;
    border-radius: var(--fl-radius-sm);
    background: transparent;
    color: var(--fl-ink-2);
    text-align: left;
    font: 400 0.92rem/1.4 var(--fl-font);
    cursor: var(--fl-cursor-pointer);
    transition: background-color 140ms var(--fl-ease);
  }
  .item:hover {
    background: var(--fl-hover);
  }
  .item:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: -3px;
  }
  .item.unread {
    background: var(--fl-clay-tint);
  }
  .item.unread:hover {
    background: var(--fl-hover);
  }
  .dot {
    flex: none;
    width: 8px;
    height: 8px;
    margin-top: 7px;
    background: transparent;
  }
  .item.unread .dot {
    background: var(--fl-clay);
  }
  .item.unread.bad .dot {
    background: ${BADGE};
  }
  .text {
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .t {
    color: var(--fl-ink);
    font-weight: 600;
  }
  .item.unread .t {
    font-weight: 800;
  }
  .when {
    color: var(--fl-ink-3);
    font-size: 0.8rem;
  }
  .empty {
    display: grid;
    justify-items: center;
    gap: 10px;
    padding: 28px 24px;
    color: var(--fl-ink-2);
    text-align: center;
    font-size: 0.92rem;
  }
  .empty p {
    margin: 0;
    max-width: 30ch;
  }
  .empty .big {
    font-size: 48px;
    color: var(--fl-clay);
  }
  .push {
    padding: 12px 16px 14px;
    border-top: 1px solid var(--fl-line);
    background: var(--fl-sand);
  }
  .switch-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  .switch-row > span {
    display: grid;
    gap: 2px;
  }
  .hint {
    margin: 0;
    color: var(--fl-ink-2);
    font-size: 0.82rem;
    line-height: 1.4;
  }
  .hint.bad {
    margin-top: 8px;
    color: var(--fl-danger);
  }
  .switch {
    position: relative;
    flex: none;
    width: 52px;
    height: 30px;
    padding: 0;
    border: 2px solid var(--fl-line-strong);
    border-radius: var(--fl-radius-sm);
    background: var(--fl-surface);
    cursor: var(--fl-cursor-pointer);
    transition: background-color 180ms var(--fl-ease), border-color 180ms var(--fl-ease);
  }
  .switch .knob {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 20px;
    height: 20px;
    border-radius: 4px;
    background: var(--fl-ink-3);
    transition: transform 220ms cubic-bezier(0.23, 1, 0.32, 1), background-color 180ms var(--fl-ease);
  }
  .switch.on {
    border-color: var(--fl-clay-edge);
    background: var(--fl-clay);
  }
  .switch.on .knob {
    transform: translateX(22px);
    background: var(--fl-on-lantern);
  }
  .switch:disabled {
    opacity: 0.6;
  }
  .switch:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: 2px;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  @media (max-width: 1100px) {
    margin-left: 8px;
    .panel {
      right: -54px;
    }
  }
  @media (max-width: 600px) {
    margin-left: 0;
    .panel {
      position: fixed;
      top: 72px;
      right: 12px;
      left: 12px;
      width: auto;
      transform-origin: top right;
    }
  }
`;

const ToastArea = styled.div`
  position: fixed;
  top: 88px;
  right: 16px;
  z-index: 70;
  display: grid;
  gap: 10px;
  width: min(360px, calc(100vw - 24px));
  pointer-events: none;

  .toast {
    position: relative;
    display: flex;
    align-items: stretch;
    border: 2px solid var(--fl-line-strong);
    border-radius: var(--fl-radius);
    background: var(--fl-surface);
    box-shadow: var(--fl-shadow-lift);
    pointer-events: auto;
    overflow: hidden;
  }
  .toast.good {
    border-color: var(--fl-clay);
  }
  .toast.bad {
    border-color: ${BADGE};
  }
  .open {
    flex: 1;
    display: flex;
    gap: 12px;
    align-items: flex-start;
    min-width: 0;
    padding: 12px 6px 12px 12px;
    border: 0;
    background: none;
    color: var(--fl-ink-2);
    text-align: left;
    font: 400 0.9rem/1.4 var(--fl-font);
    cursor: var(--fl-cursor-pointer);
  }
  .open:focus-visible,
  .close:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: -3px;
  }
  .tile {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-clay-tint);
    color: var(--fl-clay-ink);
    font-size: 24px;
  }
  .toast.good .tile {
    background: var(--fl-clay);
    color: var(--fl-on-lantern);
  }
  .toast.bad .tile {
    background: ${BADGE};
    color: #fff;
  }
  .text {
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .t {
    color: var(--fl-ink);
    font: 600 1rem/1.2 var(--fl-display);
  }
  .close {
    flex: none;
    align-self: flex-start;
    width: 40px;
    height: 40px;
    margin: 4px 4px 0 0;
    border: 0;
    border-radius: var(--fl-radius-sm);
    background: none;
    color: var(--fl-ink-3);
    font-size: 1rem;
    cursor: var(--fl-cursor-pointer);
  }
  .close:hover {
    background: var(--fl-hover);
    color: var(--fl-ink);
  }

  @media (max-width: 1100px) {
    top: 76px;
  }
  @media (max-width: 600px) {
    right: 12px;
    left: 12px;
    width: auto;
  }
`;
