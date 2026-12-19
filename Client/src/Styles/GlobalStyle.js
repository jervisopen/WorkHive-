import { createGlobalStyle } from "styled-components";
import { hiveMarkCss } from "../Components/HiveMark";
import { beeBotCss } from "../Components/BeeBot";

export const GlobalStyle = createGlobalStyle`

* {
  margin: 0px;
  padding: 0px;
  box-sizing: border-box;
}
img{
user-select: none;
}
button{
cursor: var(--fl-cursor-pointer);
}
body {
  background-color: var(--fl-ground);
  color: var(--fl-ink);
  caret-color: var(--fl-clay);
}
html {
  scroll-behavior: smooth;
}

:root {
  --shady-white-color: var(--fl-ground);
  --accent-color: var(--fl-clay);
  --section-font: "Acme", sans-serif;
  --primary-font: "PT Serif", serif;
  --clr-neutral-900: hsl(207, 19%, 9%);
  --clr-neutral-100: hsl(0, 0%, 100%);
  --clr-accent-400: hsl(142, 90%, 61%);
  --padding: 1.5rem;

  /* WorkHive design tokens: the "night world" (see DESIGN.md). The pixel art keeps its indigo
     night sky; everything you read and use sits on calm graphite, with moon-cream text and one
     lantern yellow for the main actions. The names are kept from the earlier paper grade, so "ink" is the text colour
     (now light) and "on-ink" is text on an ink fill (now dark). */
  --fl-font: "Figtree", system-ui, -apple-system, "Segoe UI", sans-serif;
  /* Tiny5 is loaded with only the ten digits, so numbers come from it and every letter falls
     through to Pixelify Sans, whose 2, 3, 6 and 8 look alike at small sizes. */
  --fl-display: "Tiny5", "Pixelify Sans", "Figtree", system-ui, sans-serif;

  /* night */
  --fl-ground: #121418;        /* page: graphite, a little cool */
  --fl-surface: #1a1d23;       /* cards, the lifted sheet */
  --fl-field: #1e2128;         /* inputs */
  --fl-hover: #252a32;         /* hover fill */
  --fl-press: #2d323b;         /* pressed / selected fill */
  --fl-sand: #1d2027;          /* panels and mats */
  --fl-sand-2: #272b33;
  --fl-line: #2c3039;          /* dividers, card borders */
  --fl-line-strong: #464c58;   /* hovered borders */
  --fl-control: #7d8594;       /* input and option outlines, 5:1 on the page */
  --fl-deep: #0d0f12;          /* the deepest panels: footer, the freelancer half */

  /* moonlight: text */
  --fl-ink: #f4f0e8;           /* text: 16.2:1 on the page */
  --fl-ink-2: #c7cad1;         /* supporting text: 11.2:1 */
  --fl-ink-3: #9ea4ae;         /* meta and captions: 7.4:1, 6.5:1 on panels */
  --fl-ink-raised: #e8e0d0;
  --fl-on-ink: #15171b;        /* text on a moon-cream fill */
  --fl-on-ink-2: #3d424b;
  --fl-on-ink-3: #565c67;

  /* lantern: the one action colour. Text on it is always dark. */
  --fl-clay: #ffc247;
  --fl-clay-strong: #ffd370;   /* hover: lighter */
  --fl-clay-press: #f2ac1f;
  --fl-clay-edge: #b9741a;     /* the pixel bevel under a lantern button */
  --fl-clay-tint: #30270f;     /* a lantern-lit patch on the night */
  --fl-clay-ink: #ffd370;      /* lantern as text, on the night: 12:1 */
  --fl-on-clay: #3a2808;       /* supporting text on lantern */
  --fl-on-lantern: #15122e;    /* text on a lantern fill, in both themes */

  /* states */
  --fl-danger: #ff8f80;        /* 8:1 on the page */
  --fl-danger-tint: #3a1d1f;
  --fl-danger-line: #7a3538;

  /* aliases kept for older components */
  --fl-brand: var(--fl-ink);
  --fl-brand-strong: #ffffff;
  --fl-accent: var(--fl-clay);
  --fl-accent-strong: var(--fl-clay-strong);
  --fl-accent-tint: var(--fl-clay-tint);
  --fl-orange-tint: var(--fl-clay-tint);
  --fl-brand-tint: var(--fl-clay-tint);
  --fl-radius: 12px;
  --fl-radius-sm: 8px;
  --fl-pill: 10px;
  /* shadows: night, offset and soft, never a halo */
  --fl-shadow: 0 1px 0 rgba(255, 255, 255, 0.04) inset, 0 18px 40px -22px rgba(0, 0, 0, 0.8);
  --fl-shadow-lift: 0 1px 0 rgba(255, 255, 255, 0.06) inset, 0 26px 48px -24px rgba(0, 0, 0, 0.9);
  /* the game button: a lantern block standing on a darker step */
  --fl-bevel: 0 4px 0 var(--fl-clay-edge);

  /* parts of the world that change between night and day */
  --fl-client-half: #22262e;   /* the client half of Log in */
  --fl-client-line: #d3d7de;
  --fl-ghost-line: rgba(246, 240, 228, 0.55);
  --fl-ghost-hover: rgba(246, 240, 228, 0.08);
  --fl-hero-bg: #060a22;
  --fl-hero-lit: var(--fl-clay);
  --fl-title-glow: rgba(10, 9, 25, 0.85);
  --fl-veil: rgba(10, 9, 25, 0.82);     /* notes laid over a scene */
  --fl-veil-2: rgba(25, 22, 58, 0.86);  /* chips laid over the sky */
  --fl-nav-bg: rgba(18, 20, 24, 0.86);
  --fl-step-moon: #8a909b;              /* the step under a selected option */
  --fl-art-bg: #060a22;
  --fl-wordmark: var(--fl-clay);       /* the "Hive" in the wordmark */
  --fl-ease: cubic-bezier(0.23, 1, 0.32, 1);
  --fl-ease-travel: cubic-bezier(0.77, 0, 0.175, 1);
  --fl-max: 1240px;
  color-scheme: dark;
}

/* Day: the same town under a blue sky. Navy text on pale sky, white cards, the same lantern
   buttons. Text on a lantern fill is always --fl-on-clay; text on an ink fill is --fl-on-ink. */
:root[data-theme="light"] {
  --fl-ground: #eef4ff;
  --fl-surface: #ffffff;
  --fl-field: #ffffff;
  --fl-hover: #e2ebfa;
  --fl-press: #d3e0f6;
  --fl-sand: #e4edfb;
  --fl-sand-2: #d2dff5;
  --fl-line: #cddaf0;
  --fl-line-strong: #9fb3d9;
  --fl-control: #6c82b0;       /* 3.9:1 on white */
  --fl-deep: #dce7f9;

  --fl-ink: #1b2140;           /* 14.6:1 on the page */
  --fl-ink-2: #444f78;         /* 7.6:1 */
  --fl-ink-3: #5a6590;         /* 5.4:1 */
  --fl-ink-raised: #2a3156;
  --fl-on-ink: #ffffff;
  --fl-on-ink-2: #dfe6f5;
  --fl-on-ink-3: #c3cde6;

  --fl-clay-edge: #c8851e;
  --fl-clay-tint: #fff0c8;
  --fl-clay-ink: #8a5300;      /* lantern as text on day: 6.3:1 */

  --fl-danger: #b8322a;
  --fl-danger-tint: #fde9e6;
  --fl-danger-line: #f3c4bd;
  --fl-brand-strong: #0d1230;

  --fl-shadow: 0 1px 2px rgba(27, 33, 64, 0.06), 0 18px 40px -24px rgba(27, 33, 64, 0.32);
  --fl-shadow-lift: 0 2px 4px rgba(27, 33, 64, 0.07), 0 26px 48px -26px rgba(27, 33, 64, 0.42);

  --fl-client-half: #ffe9bd;
  --fl-client-line: #5c4714;
  --fl-ghost-line: rgba(27, 33, 64, 0.5);
  --fl-ghost-hover: rgba(27, 33, 64, 0.06);
  --fl-hero-bg: #7fd0ff;
  --fl-hero-lit: #ffc247;
  --fl-title-glow: rgba(255, 255, 255, 0.7);
  --fl-veil: rgba(255, 255, 255, 0.9);
  --fl-veil-2: rgba(255, 255, 255, 0.92);
  --fl-nav-bg: rgba(238, 244, 255, 0.9);
  --fl-step-moon: #0b0f24;
  --fl-art-bg: #8fd6ff;
  --fl-wordmark: #c26a00;              /* 4.1:1 on the day page, large text */
  color-scheme: light;
}

/* Phones and tablets. Text never grows on its own when a phone turns sideways; landscape iPhones
   keep content clear of the notch; text boxes are at least 16px so iPhones don't zoom in when you
   tap one; and anything you tap is at least 44px tall. */
html {
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
}
body {
  padding-left: env(safe-area-inset-left);
  padding-right: env(safe-area-inset-right);
  -webkit-tap-highlight-color: rgba(255, 194, 71, 0.22);
}
@media (pointer: coarse) {
  a.back,
  a.fl-link.out {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
  input:not([type="checkbox"]):not([type="radio"]),
  select,
  textarea {
    font-size: max(16px, 1em);
  }
}

/* The WorkHive wordmark: pixel hive + name, same in the navbar and the footer. */
.wordmark {
  display: inline-flex;
  align-items: center;
  gap: 0.32em;
  white-space: nowrap;
}
.wordmark .hive {
  flex-shrink: 0;
  width: 1.68em;
  height: 1.12em;
  transform: translateY(-0.06em);
}

/* Pixel cursors: a cream arrow, and a lantern hand over anything you can click. Only for a real
   mouse; touch screens have no cursor. Text fields keep the system text cursor. */
:root {
  --fl-cursor: auto;
  --fl-cursor-pointer: pointer;
}
@media (hover: hover) and (pointer: fine) {
  :root {
    --fl-cursor: url("/cursors/arrow.svg") 1 1, auto;
    --fl-cursor-pointer: url("/cursors/hand.svg") 9 1, pointer;
  }
}
html {
  cursor: var(--fl-cursor);
}
a[href], button:not(:disabled), summary, select, label[for], [role="button"], [role="tab"],
input[type="checkbox"], input[type="radio"], input[type="submit"], input[type="button"], input[type="range"] {
  cursor: var(--fl-cursor-pointer);
}
/* the old Bootstrap sheet sets a plain pointer on [type=button] buttons; this outranks it */
html [type="button"]:not(:disabled), html [type="submit"]:not(:disabled), html [type="reset"]:not(:disabled) {
  cursor: var(--fl-cursor-pointer);
}
input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="range"]), textarea, [contenteditable="true"] {
  cursor: text;
}
button:disabled, [aria-disabled="true"] {
  cursor: not-allowed;
}

body {
  background-color: var(--fl-ground);
}

/* ---- Interaction layer (see motion/MOTION.md, "Interface motion") ---- */
/* A busy button keeps its size: the label stays, hidden, under a small spinner. */
button.fl-btn[aria-busy="true"] {
  position: relative;
  opacity: 1;
  cursor: progress;
}
button.fl-btn[aria-busy="true"] .ab-label {
  visibility: hidden;
}
.ab-spin {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 18px;
  height: 18px;
  margin: -9px 0 0 -9px;
  border-radius: 50%;
  border: 2px solid currentColor;
  border-right-color: transparent;
  animation: fl-spin 700ms linear infinite;
}
.ab-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
@keyframes fl-spin {
  to {
    transform: rotate(360deg);
  }
}
/* Every page arrives with a short rise; the navbar stays put. */
@keyframes fl-page-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
.fl-page-in {
  animation: fl-page-in 320ms cubic-bezier(0.23, 1, 0.32, 1) backwards;
}
@media (prefers-reduced-motion: reduce) {
  .fl-page-in {
    animation: none;
  }
  .ab-spin {
    animation-duration: 1400ms;
  }
}

::selection {
  background: var(--fl-clay);
  color: var(--fl-on-lantern);
}

:focus-visible {
  outline: 3px solid var(--fl-ink);
  outline-offset: 2px;
}

::-webkit-scrollbar {
  width: 11px;
}
::-webkit-scrollbar-track {
  background: var(--fl-ground);
}
::-webkit-scrollbar-thumb {
  background: var(--fl-line-strong);
  border-radius: 6px;
  border: 3px solid var(--fl-ground);
}
::-webkit-scrollbar-thumb:hover {
  background: var(--fl-ink-3);
}

/*--------------------------------------------CSS FOR PROGRASSBAR-------------------------------------------------------------------- */
.progressbar{
  background-color: rgba(255, 255, 255, 0);
  height:5px;
  position: sticky;
  top:0;
  left:0;
  z-index: 4;
  width: 100%;
}

.progressbarIn{
 height:5px;
 background: var(--fl-clay);
}


/* the living hive in the navbar logo */
${hiveMarkCss}

/* Bee, the robot help assistant */
${beeBotCss}
`