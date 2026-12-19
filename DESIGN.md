---
name: Freelansters
description: A freelance job board drawn as a pixel town at night.
colors:
  night: "#100e24"
  night-deep: "#0a0919"
  surface: "#19163a"
  field: "#1d1a42"
  hover: "#242052"
  press: "#2d285f"
  dusk: "#1f1b48"
  dusk-2: "#2a2559"
  line: "#2e2960"
  line-strong: "#463f80"
  control: "#7d74bb"
  moon: "#f6f0e4"
  moon-2: "#cbc4e2"
  moon-3: "#a69ec8"
  on-moon: "#15122e"
  lantern: "#ffc247"
  lantern-strong: "#ffd370"
  lantern-press: "#f2ac1f"
  lantern-edge: "#b9741a"
  lantern-tint: "#30270f"
  lantern-ink: "#ffd370"
  danger: "#ff8f80"
  danger-tint: "#3a1828"
  client-dusk: "#2b2163"
typography:
  display:
    fontFamily: "Pixelify Sans, Figtree, system-ui, sans-serif"
    fontSize: "5.75rem"
    fontWeight: 700
    lineHeight: 0.98
    letterSpacing: "0em"
  headline:
    fontFamily: "Pixelify Sans, Figtree, system-ui, sans-serif"
    fontSize: "3.4rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0em"
  title:
    fontFamily: "Pixelify Sans, Figtree, system-ui, sans-serif"
    fontSize: "2.2rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "0em"
  body:
    fontFamily: "Figtree, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.06rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Figtree, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.88rem"
    fontWeight: 600
    lineHeight: 1.2
  button:
    fontFamily: "Pixelify Sans, Figtree, system-ui, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.01em"
rounded:
  sm: "8px"
  md: "12px"
  pill: "10px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "20px"
  lg: "40px"
  xl: "112px"
components:
  button-primary:
    backgroundColor: "{colors.lantern}"
    textColor: "{colors.on-moon}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "0 24px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.lantern-strong}"
    textColor: "{colors.on-moon}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.moon}"
    rounded: "{rounded.sm}"
    padding: "0 22px"
    height: "46px"
  button-secondary-hover:
    backgroundColor: "{colors.hover}"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.moon}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 13px 0 11px"
    height: "36px"
  chip-selected:
    backgroundColor: "{colors.moon}"
    textColor: "{colors.on-moon}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.moon}"
    rounded: "{rounded.md}"
  input:
    backgroundColor: "{colors.field}"
    textColor: "{colors.moon}"
    rounded: "{rounded.sm}"
    height: "44px"
  nav:
    backgroundColor: "{colors.night}"
    textColor: "{colors.moon}"
    height: "76px"
---

# Design System: Freelansters

## Overview
**Creative North Star: "The Night Town"**

Freelansters is drawn as a small pixel-art town at night. The page is the night sky; panels are dusk; text is moonlight; and the one warm colour is the lantern light that marks what you can do. The Home page opens on the whole town: mountains, a moon, a meadow, a job board with a client beside it and a freelancer typing on a rock, and houses whose lit windows are the real open jobs, one window per job. Inner pages carry a smaller scene from the same town in their title band.

The world is a game's, not a costume's: the scenes are genuine pixel art drawn in code at low resolution and scaled up by whole numbers, the display type is a pixel face, and the main buttons stand on a darker step like a game menu. The wording is light adventure: headlines and empty states may talk about the town, the board and the night ("Start your freelance adventure", "The board is empty tonight", "You've wandered off the map"), while anything about money, accounts and actions stays plain ("Pay into escrow", "Post a job", "Log in").

It replaced the "warm print" grade on 14 Dec 2026, at the owner's request, using codedex.io as the reference for craft and energy. None of that site's art, characters or wording is copied.

**Key Characteristics:**
- Night indigo everywhere; one lantern yellow for actions.
- Pixel art scenes in every title band, drawn in code (`Client/src/pixel/`).
- Pixelify Sans for display and buttons, Figtree for reading.
- Lit windows = real open jobs; the caption says so.
- Characters move at 8 frames a second like an old game, and hold still for reduced motion.

## Colors
A night palette: indigo ground, dusk violet panels, moon-cream text and one lantern yellow.

### Primary
- **Lantern** (#ffc247): main buttons, the selection highlight, the caret, the lit word in the Home title, step numbers' accent text. Text on it is always On-moon (#15122e). Hover goes lighter (#ffd370); the step under the button is Lantern edge (#b9741a).
- **Lantern tint** (#30270f) with **Lantern ink** (#ffd370): a lantern-lit patch on the night, for notices and tags.

### Neutral
- **Night** (#100e24): the page. **Night deep** (#0a0919): the footer and the freelancer half of Log in.
- **Surface** (#19163a), **Field** (#1d1a42), **Dusk** (#1f1b48, #2a2559): cards, inputs, panels and art mats, each a step lighter than the night.
- **Line** (#2e2960) and **Line strong** (#463f80): 2px borders; **Control** (#7d74bb): input and option outlines (4.4:1 on Night).
- **Moon** (#f6f0e4, 16.9:1), **Moon 2** (#cbc4e2, 11:1), **Moon 3** (#a69ec8, 7.4:1): text, supporting text, meta.
- **On-moon** (#15122e): text on a Moon or Lantern fill.
- **Client dusk** (#2b2163): the client half of Log in.

### Named Rules
**The One Lantern Rule.** Lantern yellow marks something you can press or something that is lit; it is never a background for reading or a decoration.

**The Moonlight Text Rule.** The token names come from the earlier paper grade: `--fl-ink` is the text colour (now light) and `--fl-on-ink` is text on an ink fill (now dark). Text on a Lantern or Moon fill is always `--fl-on-ink`.

## Typography
**Display Font:** Pixelify Sans (Google Fonts), a readable pixel face, used for headings, the wordmark and button labels, always at 0 tracking.
**Body Font:** Figtree, for paragraphs, labels, form fields and data.

### Hierarchy
- **Display** (700, clamp 2.9–5.75rem, 0.98): the Home title only.
- **Headline** (700, clamp 2.2–3.4rem, 1): section titles ("Choose your path", "Every open job, on one board") and page-title bands (up to 4.5rem).
- **Title** (700, 1.7–2.2rem, 1.05): card titles.
- **Body** (400, 1.06–1.2rem, 1.5–1.55, measure ≤ 46ch in cards): reading text.
- **Label** (600, 0.88rem): chips, meta, nav.

**The Zero Tracking Rule.** Pixel letters are built on a grid; negative letter-spacing makes their pixels collide. Every Pixelify Sans line uses `letter-spacing: 0`.

## Layout
Content sits in a 1240px container with 40px side padding (20px on phones). The Home hero fills the first screen (`max(660px, 100svh − 72px)`), words centred in the sky and the town along the bottom; on phones the hero grows with its content and keeps 250px of landscape under it. Sections are separated by 88–112px; cards in a pair sit 20px apart (12px on phones). Breakpoints in use: 900px (paths stack), 760px (Log in halves stack), 640px (phone layout).

## Elevation & Depth
Depth is tonal first: each panel is a lighter step of the night. Shadows are soft and dark, never glows.

**Shadow Vocabulary**
- `--fl-shadow`: `0 1px 0 rgba(255,255,255,.04) inset, 0 18px 40px -22px rgba(0,0,0,.8)`, for cards.
- `--fl-shadow-lift`: the same, deeper, for a lifted card.
- `--fl-bevel`: `0 4px 0 #b9741a`, only under lantern buttons.

**The One Step Rule.** The hard 4px step belongs to lantern buttons alone, as the game-menu button of this world; pressing moves the button down onto its step. No other element, text or box gets a hard offset shadow.

## Shapes
Small, squarish radii: 8px for buttons, chips and inputs; 12px for cards, art frames and the search bar. Borders are 2px in Line or Line strong. Pixel scenes sit in 12px frames (none when full-bleed). Category icons are pixel icons on a 10 × 10 grid (`Client/src/pixel/icons.jsx`).

## Components
**Lantern button** (`.go`, `.pill.lantern`, `.fl-btn-ink`, `.nav-cta`): Lantern fill, On-moon text in Pixelify Sans 600, 8px radius, `--fl-bevel` step. Hover: lighter lantern. Active: moves down 4px onto its step. Disabled: 55% opacity, no step. Busy: keeps its size and shows a spinner.

**Line button** (`.pill.line`, `.fl-btn-line`, `.ghost`): transparent with a 2px Line strong inset border and Moon text; hover fills with Hover.

**Chips** (Home categories): Surface at 86% over the sky, 2px Line strong border, pixel icon in Lantern ink, count in Moon 3. Hover: Lantern border, lifts 2px.

**Option groups** (filters, forms): Surface pills with a Control outline; selected is a Moon fill with On-moon text standing on a 3px lavender step.

**Search bar** (Home): Surface, 2px Line strong border turning Lantern on focus, 12px radius, lantern Search button inside.

**Cards**: Surface, 2px Line border, 12px radius. The job rail cycles Lantern, Dusk, sky blue (#7fd3ff), Surface and pink (#ff9cc8) cards; the light ones use On-moon text.

**Navigation**: night bar at 86% opacity with blur, Pixelify wordmark ("freelan" moon, "sters" lantern), Figtree links with a growing underline, lantern CTA.

**Pixel scenes (signature)**: `<PixelArt piece="…">` draws a scene from `Client/src/pixel/world.js` (home, jobs, job, people, hired, post, profile, lost, logout) at low resolution, scaled by whole numbers with crisp pixels, at 8 frames a second, paused off screen and in background tabs, still under reduced motion. The Home scene fills its box and lights one window per open job.

## Day Theme

The same town by day, chosen with the sun/moon switch in the navigation (saved per browser; every first visit opens on day). Every scene keeps its composition and characters; only the light changes: a blue sky with drifting clouds and birds replaces the stars, a sun replaces the moon, butterflies replace fireflies, houses turn pastel and their lamps go out. Lit windows (one per open job) stay lantern yellow.

- Page `#eef4ff`, cards `#ffffff`, text navy `#1b2140` (14.6:1), secondary `#444f78`.
- Lantern buttons are identical in both themes; text on a lantern fill is always `--fl-on-lantern` (#15122e).
- Lantern used as text by day is `--fl-clay-ink` #8a5300; the wordmark accent is `--fl-wordmark` #c26a00 (large text only).
- The hero's lantern word gets a navy outline by day so it holds against the bright sky.
- Theme-dependent colours live in tokens (`--fl-client-half`, `--fl-veil`, `--fl-nav-bg`, `--fl-art-bg`, …); never hard-code a night-only colour in a component.

## Do's and Don'ts
### Do:
- **Do** draw new art as pixel scenes in `Client/src/pixel/world.js` with the shared palette, outlined characters and seeded randomness.
- **Do** keep the lit windows honest: one per real open job, with the caption saying what they mean.
- **Do** use `--fl-on-ink` for text on any Lantern or Moon fill.
- **Do** keep money, account and action wording plain; save the adventure voice for headlines and empty states.

### Don't:
- **Don't** use negative letter-spacing on Pixelify Sans.
- **Don't** put a hard offset shadow on anything but a lantern button.
- **Don't** bring back thin line icons for categories; use the pixel icons.
- **Don't** smooth-scale pixel art or draw it at fractional scales; scale by whole numbers with `image-rendering: pixelated`.
- **Don't** show invented counts, reviews or testimonials in scenes or copy.
