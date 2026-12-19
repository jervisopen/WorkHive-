import React, { useId } from "react";
import styled from "styled-components";
import { m } from "framer-motion";
import { DUR, EASE, SPRING_SELECT } from "../motion/tokens";

// A set of options where one is chosen, drawn as pills (or a segmented bar). Built on native
// radio inputs, so arrow keys, Tab, touch and screen readers work as they always do. The chosen
// option is marked three ways at once: an ink pill that glides over from the last choice, a tick
// that draws itself, and the pill lifting a pixel. Hover, focus and disabled each have a state.
//
// options: [{ value, label, count?, disabled? }] or plain strings.
export default function OptionGroup({ legend, hideLegend = false, name, value, onChange, options, variant = "pills", size = "md", className, invalid, describedBy }) {
  const uid = useId();
  const items = options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  return (
    <Group className={className} data-variant={variant} data-size={size} data-invalid={invalid || undefined} aria-describedby={describedBy}>
      <legend className={hideLegend ? "sr-only" : "og-legend"}>{legend}</legend>
      <div className="og-list">
        {items.map((o) => {
          const on = value === o.value;
          return (
            <label key={o.value} className="og-opt" data-on={on || undefined} data-disabled={o.disabled || undefined}>
              <input type="radio" className="og-input" name={name || uid} value={o.value} checked={on} disabled={o.disabled} onChange={() => onChange(o.value)} />
              {on && <m.span layoutId={`${uid}-pill`} className="og-pill" transition={SPRING_SELECT} aria-hidden="true" />}
              {variant === "pills" && (
                <span className="og-mark" aria-hidden="true">
                  {on && (
                    <svg viewBox="0 0 16 16" fill="none">
                      <m.path d="M3.5 8.4l2.9 2.9L12.6 5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: DUR.base, ease: EASE.out, delay: 0.08 }} />
                    </svg>
                  )}
                </span>
              )}
              <span className="og-label">{o.label}</span>
              {o.count !== undefined && <span className="og-count">{o.count}</span>}
            </label>
          );
        })}
      </div>
    </Group>
  );
}

const Group = styled.fieldset`
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;

  .og-legend {
    margin: 0 0 10px;
    padding: 0;
    font: 700 0.95rem/1.3 var(--fl-font);
    color: var(--fl-ink);
  }
  .og-list {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .og-opt {
    position: relative;
    isolation: isolate;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 42px;
    margin: 0;
    padding: 0 16px 0 10px;
    border-radius: 999px;
    background: var(--fl-surface);
    box-shadow: inset 0 0 0 1px var(--fl-control);
    font: 600 0.95rem/1.2 var(--fl-font);
    color: var(--fl-ink);
    cursor: var(--fl-cursor-pointer);
    user-select: none;
    -webkit-tap-highlight-color: transparent;
    transition: box-shadow 180ms var(--fl-ease), background-color 180ms var(--fl-ease), color 180ms var(--fl-ease), transform 180ms var(--fl-ease);
  }
  .og-input {
    position: absolute;
    inset: 0;
    opacity: 0;
    margin: 0;
    cursor: inherit;
  }
  .og-pill {
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: inherit;
    background: var(--fl-ink);
    box-shadow: 0 3px 0 var(--fl-step-moon);
  }
  .og-mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1.5px var(--fl-ink-3);
    transition: box-shadow 180ms var(--fl-ease), background-color 180ms var(--fl-ease);
  }
  .og-mark svg {
    width: 14px;
    height: 14px;
  }
  .og-count {
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    color: var(--fl-ink-3);
    transition: color 180ms var(--fl-ease);
  }

  .og-opt:hover {
    background: var(--fl-hover);
    box-shadow: inset 0 0 0 1px var(--fl-ink-3);
  }
  .og-opt:hover .og-mark {
    box-shadow: inset 0 0 0 1.5px var(--fl-ink-3);
  }
  .og-opt:active {
    transform: scale(0.97);
    transition-duration: 110ms;
  }
  .og-opt[data-on] {
    color: var(--fl-on-ink);
    background: transparent;
    box-shadow: none;
    transform: translateY(-1px);
  }
  .og-opt[data-on]:active {
    transform: translateY(-1px) scale(0.97);
  }
  .og-opt[data-on] .og-mark {
    background: var(--fl-clay);
    box-shadow: none;
    color: var(--fl-on-lantern);
  }
  .og-opt[data-on] .og-count {
    color: var(--fl-on-ink-2);
  }
  .og-opt:has(.og-input:focus-visible) {
    outline: 3px solid var(--fl-clay);
    outline-offset: 2px;
  }
  .og-opt[data-disabled] {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .og-opt[data-disabled]:hover {
    background: var(--fl-surface);
    box-shadow: inset 0 0 0 1px var(--fl-control);
  }
  .og-opt[data-disabled]:active {
    transform: none;
  }
  &[data-invalid] .og-opt:not([data-on]) {
    box-shadow: inset 0 0 0 1px var(--fl-danger);
  }

  &[data-size="sm"] .og-opt {
    min-height: 36px;
    padding: 0 13px 0 8px;
    font-size: 0.9rem;
  }

  /* Segmented: a single track, the pill slides along it. */
  &[data-variant="segmented"] .og-list {
    display: inline-flex;
    flex-wrap: nowrap;
    gap: 2px;
    padding: 3px;
    border-radius: 999px;
    background: var(--fl-press);
  }
  &[data-variant="segmented"] .og-opt {
    min-height: 34px;
    padding: 0 14px;
    background: transparent;
    box-shadow: none;
    font-size: 0.9rem;
    color: var(--fl-ink-2);
  }
  &[data-variant="segmented"] .og-opt:hover {
    color: var(--fl-ink);
    background: var(--fl-hover);
  }
  &[data-variant="segmented"] .og-opt[data-on] {
    color: var(--fl-ink);
    transform: none;
  }
  &[data-variant="segmented"] .og-pill {
    background: var(--fl-press);
    box-shadow: inset 0 0 0 2px var(--fl-line-strong);
  }
`;
