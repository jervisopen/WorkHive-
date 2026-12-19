import React from "react";

// A button for an action that takes time. While `busy`, its label stays in place (so the button
// keeps its size) but is hidden behind a small spinner, it ignores further presses, and screen
// readers hear `busyLabel`. Styles: `.fl-btn[aria-busy]` in Styles/GlobalStyle.js.
export default function ActionButton({ busy = false, busyLabel, children, disabled, className = "fl-btn fl-btn-ink", type = "button", ...rest }) {
  return (
    <button type={type} className={className} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      <span className="ab-label">{children}</span>
      {busy && (
        <>
          <span className="ab-spin" aria-hidden="true" />
          {busyLabel && <span className="sr-only">{busyLabel}</span>}
        </>
      )}
    </button>
  );
}
