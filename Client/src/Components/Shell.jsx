import React from "react";
import styled from "styled-components";
import PixelArt from "./PixelArt";

// Shared building blocks for the inner pages in the "Bold orange" world:
// a full-bleed clay band for the page title, and a paper surface whose
// class names (prefixed fl-) style buttons, cards, form fields and states.

export const ClayBand = ({ title, lede, children, narrow, art }) => (
  <Band>
    <div className={narrow ? "band-inner narrow" : "band-inner"}>
      <div className="band-copy">
        {typeof title === "string" ? <h1>{title}</h1> : title}
        {lede && <p className="band-lede">{lede}</p>}
      </div>
      {children && <div className="band-actions">{children}</div>}
      {art && <PixelArt piece={art} className="band-art" />}
    </div>
  </Band>
);

const Band = styled.section`
  background: var(--fl-field);
  font-family: var(--fl-font);
  color: var(--fl-ink);

  .band-inner {
    max-width: var(--fl-max);
    margin: 0 auto;
    padding: 56px 40px 16px;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
  }
  .band-inner.narrow {
    max-width: 880px;
  }
  h1 {
    margin: 0;
    color: var(--fl-ink);
    font: 800 clamp(2.5rem, 6vw, 4.5rem) / 0.95 var(--fl-display);
    letter-spacing: 0;
    text-wrap: balance;
  }
  .who {
    display: flex;
    align-items: center;
    gap: 20px;
  }
  .avatar {
    width: 72px;
    height: 72px;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: var(--fl-clay);
    color: var(--fl-on-lantern);
    font: 800 1.6rem/1 var(--fl-display);
  }
  .back {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 14px;
    font-weight: 700;
    color: var(--fl-ink);
    text-decoration: none;
  }
  .back:hover {
    color: var(--fl-ink);
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .band-lede {
    margin: 14px 0 0;
    max-width: 52ch;
    font-size: 1.1rem;
    line-height: 1.5;
    color: var(--fl-ink-2);
  }
  /* The words and the picture may shrink (a fixed-width picture pushed past the edge on
     mid-size screens); the buttons keep their size. */
  .band-copy {
    min-width: 0;
  }
  .band-actions {
    flex-shrink: 0;
  }
  .band-art {
    flex: 0 1 auto;
    min-width: 0;
    width: clamp(200px, 38vw, 480px);
  }
  .band-actions {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }
  /* Tablets: three things side by side squeezed the title to a few letters a line. The words get
     their own row; the buttons and the picture share the next. */
  @media (max-width: 900px) {
    .band-inner {
      flex-wrap: wrap;
      align-items: flex-end;
    }
    .band-copy {
      flex: 1 1 100%;
    }
    .band-art {
      width: min(40%, 280px);
      margin-left: auto;
    }
  }
  @media (max-width: 640px) {
    .band-inner {
      flex-direction: column;
      align-items: flex-start;
      padding: 28px 20px 36px;
    }
    .band-art {
      order: -1;
      width: min(100%, 300px);
    }
  }
`;

export const Surface = styled.main`
  /* every page arrives with a short rise (the navbar stays put) */
  animation: fl-page-in 320ms cubic-bezier(0.23, 1, 0.32, 1) backwards;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  font-family: var(--fl-font);
  color: var(--fl-ink);
  background: var(--fl-ground);
  -webkit-font-smoothing: antialiased;

  h1,
  h2,
  h3 {
    margin: 0;
    color: var(--fl-ink);
  }
  p {
    margin: 0;
  }
  a:hover {
    text-decoration: none;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  .fl-wrap {
    max-width: var(--fl-max);
    margin: 0 auto;
    padding: 40px 40px 0;
  }
  .fl-wrap.narrow {
    max-width: 880px;
  }
  @media (max-width: 640px) {
    .fl-wrap {
      padding: 28px 20px 0;
    }
  }

  /* Buttons */
  .fl-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: 48px;
    padding: 0 22px;
    border-radius: var(--fl-pill);
    border: 0;
    font: 600 1rem/1 var(--fl-font);
    text-decoration: none;
    white-space: nowrap;
    cursor: var(--fl-cursor-pointer);
    -webkit-tap-highlight-color: transparent;
    transition: background-color 180ms var(--fl-ease), color 180ms var(--fl-ease), box-shadow 180ms var(--fl-ease), transform 180ms var(--fl-ease);
  }
  /* Press: a quick, small give; released, it eases back. */
  .fl-btn:active {
    transform: scale(0.97);
    transition-duration: 110ms;
  }
  .fl-btn:disabled {
    cursor: not-allowed;
    transform: none;
    box-shadow: none;
  }
  /* A button waiting on the server keeps its colour and shows a spinner; only truly unavailable ones fade. */
  .fl-btn:disabled:not([aria-busy="true"]) {
    /* Grey, not a faded accent: a dimmed yellow still reads as clickable. */
    opacity: 1;
    background: var(--fl-line);
    color: var(--fl-ink-3);
    transform: none;
    box-shadow: none;
  }
  /* Primary actions lift a little on hover; secondary ones only change colour. */
  .fl-btn-ink {
    background: var(--fl-clay);
    box-shadow: var(--fl-bevel);
    color: var(--fl-on-lantern);
  }
  .fl-btn-ink {
    margin-bottom: 4px;
    font-family: var(--fl-display);
    font-weight: 600;
  }
  .fl-btn-ink:hover:not(:disabled) {
    background: var(--fl-clay-strong);
    color: var(--fl-on-lantern);
    box-shadow: var(--fl-bevel);
  }
  .fl-btn-ink:active:not(:disabled) {
    transform: translateY(4px);
    box-shadow: 0 0 0 var(--fl-clay-edge);
    transition-duration: 60ms;
  }
  .fl-btn-clay {
    background: var(--fl-clay);
    color: var(--fl-on-lantern);
  }
  .fl-btn-clay:hover:not(:disabled) {
    background: var(--fl-clay-strong);
    color: var(--fl-on-lantern);
    transform: translateY(-1px);
    box-shadow: 0 10px 22px -12px rgba(169, 58, 21, 0.7);
  }
  .fl-btn-clay:active:not(:disabled) {
    transform: translateY(0) scale(0.97);
  }
  .fl-btn-line {
    background: transparent;
    color: var(--fl-ink);
    box-shadow: inset 0 0 0 2px var(--fl-ink);
  }
  .fl-btn-line:hover:not(:disabled) {
    background: var(--fl-ink);
    color: var(--fl-on-ink);
  }
  .fl-link {
    font-weight: 700;
    color: var(--fl-ink);
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }
  .fl-link:hover {
    color: var(--fl-clay-ink);
    text-decoration: underline;
  }

  /* Cards */
  .fl-card {
    background: var(--fl-surface);
    border: 1px solid var(--fl-line);
    border-radius: var(--fl-radius);
    padding: 28px;
    transition: border-color 200ms var(--fl-ease), box-shadow 200ms var(--fl-ease);
  }
  .fl-rule {
    border-top: 1px solid var(--fl-line);
    padding-top: 20px;
  }
  .fl-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: 999px;
    background: var(--fl-clay-tint);
    color: var(--fl-clay-ink);
    font-weight: 700;
    font-size: 0.85rem;
  }

  /* Form fields */
  .fl-field {
    display: grid;
    gap: 8px;
  }
  .fl-field label {
    margin: 0;
    font-weight: 700;
    font-size: 0.95rem;
  }
  .fl-field .hint {
    font-size: 0.875rem;
    color: var(--fl-ink-2);
  }
  .fl-field input,
  .fl-field select,
  .fl-field textarea {
    width: 100%;
    min-height: 50px;
    padding: 12px 14px;
    border: 1px solid var(--fl-control);
    border-radius: 14px;
    background: var(--fl-surface);
    font: 500 1rem/1.4 var(--fl-font);
    color: var(--fl-ink);
    caret-color: var(--fl-clay);
    transition: border-color 150ms ease, box-shadow 150ms ease;
  }
  .fl-field textarea {
    min-height: 160px;
    resize: vertical;
  }
  .fl-field input::placeholder,
  .fl-field textarea::placeholder {
    color: var(--fl-ink-3);
  }
  .fl-field input:focus,
  .fl-field select:focus,
  .fl-field textarea:focus {
    outline: none;
    border-color: var(--fl-ink);
    box-shadow: 0 0 0 3px rgba(23, 19, 16, 0.1);
  }
  .fl-field[data-invalid="true"] input,
  .fl-field[data-invalid="true"] textarea {
    border-color: var(--fl-danger);
  }
  .fl-error {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--fl-danger);
  }
  .fl-notice {
    padding: 14px 16px;
    border-radius: 12px;
    background: var(--fl-danger-tint);
    color: var(--fl-danger);
    font-weight: 600;
  }

  /* Loading / empty / error states */
  .fl-state {
    display: grid;
    justify-items: start;
    gap: 10px;
    padding: 40px 0;
  }
  .fl-state h2 {
    font: 800 1.6rem/1.15 var(--fl-display);
    letter-spacing: 0;
  }
  .fl-state p {
    color: var(--fl-ink-2);
    max-width: 52ch;
    line-height: 1.55;
  }
  .fl-state .fl-btn {
    margin-top: 8px;
  }
  .done-mark {
    animation: fl-pop 420ms var(--fl-ease) both;
    width: 52px;
    height: 52px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: var(--fl-orange-tint);
    color: var(--fl-ink);
    font-size: 1.5rem;
  }
  .fl-sk {
    display: block;
    height: 14px;
    border-radius: 7px;
    background: linear-gradient(90deg, var(--fl-press), var(--fl-hover), var(--fl-press));
    background-size: 200% 100%;
    animation: fl-shimmer 1.2s linear infinite;
  }
  @keyframes fl-pop {
    from {
      transform: scale(0.6);
      opacity: 0;
    }
  }
  @keyframes fl-shimmer {
    to {
      background-position: -200% 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    *:not(.ab-spin),
    *::before,
    *::after {
      animation: none !important;
      transition: none !important;
    }
  }
`;

// Hides the index.html spinner once a page has mounted.
export const useHidePreloader = () => {
  React.useEffect(() => {
    const preloader = document.getElementById("preloader");
    if (preloader) preloader.style.display = "none";
  }, []);
};
