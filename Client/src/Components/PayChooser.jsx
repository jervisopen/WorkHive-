// One "Pay ₹X" button for a project paid up front. When crypto is offered, pressing it opens a
// small panel in place: a Razorpay | Crypto switch (the same lantern pill as the dashboard's view
// switch), a line saying what that way of paying means, and a button that names the choice.
// Without crypto the button goes straight to Razorpay, as before.
//
// Keyboard: the switch is a radio group (arrow keys, Home, End); Escape closes the panel and
// gives focus back to the Pay button.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, m, useMotionValue } from "framer-motion";
import styled from "styled-components";
import { FiCreditCard, FiHexagon } from "react-icons/fi";
import ActionButton from "./ActionButton";
import { rupees } from "../Helpers/api";
import { useReducedMotion } from "../motion/motion";
import { swap } from "../motion/tokens";

const PAD = 4;
// the same rounding as the server's invoice (lib/payments/coinbase.js)
const usdcFor = (paise, rate) => (Math.round(paise / rate) / 100).toFixed(2);

export default function PayChooser({ id, amount, retry, crypto, busy, disabled, onPay }) {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [via, setVia] = useState("card");
  const payBtn = useRef(null);
  const radios = useRef([]);
  const coin = crypto && crypto[0];
  const usdc = coin ? usdcFor(amount, coin.rate) : null;
  const label = `${retry ? "Try paying again" : "Pay"} ${rupees(amount)}`;

  const OPTIONS = [
    { key: "card", label: "Razorpay", icon: <FiCreditCard aria-hidden />, says: "Card, UPI or net banking, in Razorpay's test mode." },
    { key: "crypto", label: "Crypto", icon: <FiHexagon aria-hidden />, says: coin ? `${usdc} USDC on Base at the demo rate of ₹${coin.rate} = 1 USDC. Coinbase's sandbox: no real crypto moves.` : "" },
  ];
  const idx = via === "crypto" ? 1 : 0;

  // ---------------------------------------------------------------- the sliding lantern
  // The panel mounts only after the Pay button has faded out, so the track is measured as it
  // mounts (and on every resize), not when "open" changes.
  const x = useMotionValue(0);
  const [segW, setSegW] = useState(0);
  const viaRef = useRef(via);
  viaRef.current = via;
  const ro = useRef(null);
  const track = useCallback(
    (el) => {
      if (ro.current) ro.current.disconnect();
      ro.current = null;
      if (!el) return;
      const measure = () => {
        const w = (el.clientWidth - PAD * 2) / 2;
        setSegW(w);
        x.set((viaRef.current === "crypto" ? 1 : 0) * w);
      };
      measure();
      ro.current = new ResizeObserver(measure);
      ro.current.observe(el);
    },
    [x]
  );
  useEffect(() => {
    if (!open) return undefined;
    const c = animate(x, idx * segW, reduced ? { duration: 0.12 } : { type: "spring", stiffness: 520, damping: 44, mass: 0.9 });
    return () => c.stop();
  }, [idx, segW, x, reduced, open]);

  // Focus the chosen way of paying when the panel opens, and the Pay button when it closes. Each
  // only mounts after the other has animated out, so focus is given as it mounts.
  const focusNext = useRef(null);
  const toggle = (to) => {
    focusNext.current = to ? "radio" : "pay";
    setOpen(to);
  };
  const grabPay = (el) => {
    payBtn.current = el;
    if (el && focusNext.current === "pay") {
      focusNext.current = null;
      el.focus();
    }
  };

  if (!coin) {
    return (
      <ActionButton busy={busy === "card"} busyLabel="Opening the checkout" disabled={disabled} onClick={() => onPay("card")}>
        {label}
      </ActionButton>
    );
  }

  const onKey = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      toggle(false);
      return;
    }
    const n = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: 0, ArrowUp: 0, Home: 0, End: 1 }[e.key];
    if (n === undefined) return;
    e.preventDefault();
    setVia(OPTIONS[n].key);
    radios.current[n] && radios.current[n].focus();
  };

  return (
    <Wrap>
      <AnimatePresence mode="wait" initial={false}>
        {!open ? (
          <m.div key="closed" className="pc-closed" variants={swap} initial="initial" animate="animate" exit="exit">
            <button ref={grabPay} type="button" className="fl-btn fl-btn-ink" disabled={disabled} aria-expanded="false" aria-controls={`${id}-pc`} onClick={() => toggle(true)}>
              {label}
            </button>
          </m.div>
        ) : (
          <m.div key="open" id={`${id}-pc`} className="pc-panel" role="group" aria-labelledby={`${id}-pc-h`} variants={swap} initial="initial" animate="animate" exit="exit" onKeyDown={onKey}>
            <p className="pc-head" id={`${id}-pc-h`}>
              How do you want to pay {rupees(amount)}?
            </p>
            <div className="pc-track" ref={track} role="radiogroup" aria-labelledby={`${id}-pc-h`}>
              <m.span className="pc-pill" style={{ x }} aria-hidden="true" />
              {OPTIONS.map((o, i) => {
                const on = o.key === via;
                return (
                  <button
                    key={o.key}
                    ref={(el) => {
                      radios.current[i] = el;
                      if (el && on && focusNext.current === "radio") {
                        focusNext.current = null;
                        el.focus();
                      }
                    }}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-describedby={on ? `${id}-pc-says` : undefined}
                    tabIndex={on ? 0 : -1}
                    className={`pc-opt${on ? " on" : ""}`}
                    disabled={!!busy}
                    onClick={() => setVia(o.key)}
                  >
                    {o.icon}
                    {o.label}
                  </button>
                );
              })}
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <m.p key={via} id={`${id}-pc-says`} className="pc-says" initial={{ opacity: 0, x: idx ? 8 : -8 }} animate={{ opacity: 1, x: 0, transition: { duration: 0.2 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
                {OPTIONS[idx].says}
              </m.p>
            </AnimatePresence>
            <div className="pc-row">
              <ActionButton busy={busy === via} busyLabel={via === "crypto" ? "Creating the crypto invoice" : "Opening the checkout"} disabled={disabled} onClick={() => onPay(via)}>
                {via === "crypto" ? <>Pay {usdc} USDC</> : <>Pay {rupees(amount)} with Razorpay</>}
              </ActionButton>
              <button type="button" className="fl-btn fl-btn-line" disabled={!!busy} onClick={() => toggle(false)}>
                Cancel
              </button>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </Wrap>
  );
}

const Wrap = styled.div`
  flex-basis: 100%;
  .pc-panel {
    display: grid;
    gap: 12px;
    max-width: 440px;
    padding: 14px;
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-radius);
    background: var(--fl-surface);
  }
  .pc-head {
    margin: 0;
    color: var(--fl-ink);
    font: 700 1rem/1.3 var(--fl-font);
  }
  .pc-track {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    padding: ${PAD}px;
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-radius);
    background: var(--fl-sand);
    user-select: none;
    -webkit-user-select: none;
  }
  .pc-pill {
    position: absolute;
    top: ${PAD}px;
    bottom: ${PAD}px;
    left: ${PAD}px;
    width: calc(50% - ${PAD}px);
    border-radius: var(--fl-radius-sm);
    background: var(--fl-clay);
    box-shadow: 0 2px 0 var(--fl-clay-edge);
  }
  .pc-opt {
    position: relative;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 14px;
    border: 0;
    border-radius: var(--fl-radius-sm);
    background: transparent;
    color: var(--fl-ink-2);
    font: 600 1rem/1 var(--fl-font);
    white-space: nowrap;
    cursor: pointer;
    transition: color 180ms var(--fl-ease), background-color 180ms var(--fl-ease);
  }
  .pc-opt:not(.on):hover {
    color: var(--fl-ink);
    background: var(--fl-hover);
  }
  /* chosen: dark text on the lantern, and heavier, so it doesn't rest on colour alone */
  .pc-opt.on {
    color: var(--fl-on-lantern);
    font-weight: 800;
  }
  .pc-opt:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: 2px;
  }
  .pc-says {
    margin: 0;
    min-height: 2.6em;
    color: var(--fl-ink-2);
    font-size: 0.92rem;
    line-height: 1.4;
  }
  .pc-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
`;
