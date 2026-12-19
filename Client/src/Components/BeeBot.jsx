import React from "react";

// Bee, WorkHive's help assistant, as a little robot bee: a metal head with a screen face and two
// glowing eyes, antennae with lights on the tips, a striped honey body, a metal stinger and
// buzzing wings. Drawn on a 16 x 16 pixel grid; colours are fixed so it reads by day and by night.
//
// It is always gently alive: it hovers, its wings buzz, its antenna lights take turns and it blinks
// now and then. With `thinking` its eyes become a scanning light while an answer is on its way.
// With reduced motion it stands still.
const GRID = [
  "....r......r....",
  "....a......a....",
  ".....a....a.....",
  "...oooooooooo...",
  "..ommmmmmmmmmo..",
  "..omssssssssmo..",
  "..omssssssssmo..",
  "..omsssqqsssmo..",
  "..omMMMMMMMMmo..",
  "...oooooooooo...",
  "...ohhhhhhhho...",
  "..ohkkkkkkkkho..",
  "..ohhhhhhhhhho..",
  "...okkkkkkkko...",
  "....ohhhhhho....",
  "......oMMo......",
];
const COLOURS = {
  o: "#1f1a2e", // outline
  m: "#d7dee8", // metal
  M: "#9aa5b5", // metal in shade, and the stinger
  a: "#9aa5b5", // antenna
  s: "#15122e", // the screen
  q: "#7ef9ff", // a small smile on the screen
  h: "#ffc247", // honey
  k: "#2b1a06", // stripes
};
const LIGHT = "#ff6f5e";
const WING = "#cfe6ff";
const WING_EDGE = "#7d9cc4";
const EYE = "#7ef9ff";

const rects = [];
GRID.forEach((row, y) => {
  let x = 0;
  while (x < row.length) {
    const c = row[x];
    let w = 1;
    while (row[x + w] === c) w += 1;
    if (COLOURS[c]) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={w} height="1" fill={COLOURS[c]} />);
    x += w;
  }
});

// a wing is a 2 x 2 patch with a darker outer edge; `up` sits beside the head, `down` beside the body
const wing = (x, y, edgeX) => (
  <>
    <rect x={x} y={y} width="2" height="2" fill={WING} />
    <rect x={edgeX} y={y} width="1" height="2" fill={WING_EDGE} />
  </>
);

export default function BeeBot({ className, thinking = false }) {
  return (
    <svg
      className={["bb", thinking && "bb-think", className].filter(Boolean).join(" ")}
      viewBox="0 0 16 16"
      width="1em"
      height="1em"
      shapeRendering="crispEdges"
      overflow="visible"
      aria-hidden="true"
    >
      <g className="bb-body">
        <g className="bb-wings bb-up">
          {wing(0, 8, 0)}
          {wing(14, 8, 15)}
        </g>
        <g className="bb-wings bb-down">
          {wing(0, 10, 0)}
          {wing(14, 10, 15)}
        </g>
        {rects}
        <rect className="bb-light bb-l1" x="4" y="0" width="1" height="1" fill={LIGHT} />
        <rect className="bb-light bb-l2" x="11" y="0" width="1" height="1" fill={LIGHT} />
        <g className="bb-eyes">
          <rect x="5" y="5" width="2" height="2" fill={EYE} />
          <rect x="9" y="5" width="2" height="2" fill={EYE} />
        </g>
        <rect className="bb-scan" x="4" y="6" width="2" height="1" fill={EYE} />
      </g>
    </svg>
  );
}

// The motion, added to the global styles.
export const beeBotCss = `
  .bb-down,
  .bb-scan {
    opacity: 0;
  }
  .bb-eyes {
    transform-box: fill-box;
    transform-origin: 50% 100%;
  }
  .bb-think .bb-eyes {
    opacity: 0;
  }
  .bb-think .bb-scan {
    opacity: 1;
  }
  @media (prefers-reduced-motion: no-preference) {
    .bb-body { animation: bb-hover 0.9s steps(1, end) infinite; }
    .bb-up { animation: bb-flap 120ms steps(1, end) infinite; }
    .bb-down { animation: bb-flap 120ms steps(1, end) -60ms infinite; }
    .bb-l1 { animation: bb-blink-light 1.6s steps(1, end) infinite; }
    .bb-l2 { animation: bb-blink-light 1.6s steps(1, end) -0.8s infinite; }
    .bb-eyes { animation: bb-blink 4.2s steps(1, end) infinite; }
    .bb-think .bb-scan { animation: bb-scan 0.9s steps(1, end) infinite; }
    .bb-think .bb-l1,
    .bb-think .bb-l2 { animation-duration: 0.4s; }
  }
  @media (prefers-reduced-motion: reduce) {
    /* no sweeping light: the eyes stay, and the chat's own "writing" note says it's busy */
    .bb-think .bb-eyes { opacity: 1; }
    .bb-think .bb-scan { opacity: 0; }
  }
  @keyframes bb-hover {
    0%, 100% { transform: translate(0, 0); }
    50% { transform: translate(0, -1px); }
  }
  @keyframes bb-flap {
    0% { opacity: 1; }
    50% { opacity: 0; }
  }
  @keyframes bb-blink-light {
    0% { opacity: 1; }
    50% { opacity: 0.25; }
  }
  @keyframes bb-blink {
    0%, 93% { transform: scaleY(1); }
    94%, 97% { transform: scaleY(0.5); }
    98%, 100% { transform: scaleY(1); }
  }
  /* a light sweeping across the screen and back, one pixel step at a time */
  @keyframes bb-scan {
    0% { transform: translate(0, 0); }
    16% { transform: translate(1px, 0); }
    33% { transform: translate(3px, 0); }
    50% { transform: translate(6px, 0); }
    66% { transform: translate(3px, 0); }
    83% { transform: translate(1px, 0); }
  }
`;
