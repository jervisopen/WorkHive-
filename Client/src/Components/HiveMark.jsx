import React, { useEffect, useState } from "react";

// WorkHive's pixel mark: a striped honey skep with its little door, and a bee coming home.
// Drawn on an 18 x 12 grid. The colours are fixed so the mark is the same by day and by night:
// the honey reads on the dark sky, the dark outline reads on the light one.
//
// With `live`, the bee is alive: it flies in once when the site opens, hovers with buzzing wings,
// and each time `visit` changes (the logo is pointed at or focused) it flies home through the door,
// the door lights up, the hive hops, and the bee comes back out. With reduced motion it sits still.
const GRID = [
  "....oooooo........",
  "...ollhhhho.......",
  "..ollhhhhhho..yky.",
  "..ossssssssoo.....",
  ".olhhhhhhhhho.....",
  ".ohhhhhhhhhho.....",
  ".ossssssssssoo....",
  "ohhhhhhhhhhhho....",
  "ohhhhhddhhhhho....",
  "osssssddssssso....",
  "ohhhhhddhhhhho....",
  "oooooooooooooo....",
];

const COLOURS = {
  o: "#6b3a05", // outline
  h: "#ffc247", // honey
  l: "#ffe08a", // light catching the top-left
  s: "#d98c1c", // straw bands
  d: "#2b1a06", // the door
  y: "#ffc247", // bee
  k: "#2b1a06", // bee stripe
};
const WING = "#e8f4ff";
const BEE = new Set(["y", "k"]);

// Runs of the same colour on a row become one rectangle.
const RECTS = [];
GRID.forEach((row, y) => {
  let x = 0;
  while (x < row.length) {
    const c = row[x];
    let w = 1;
    while (row[x + w] === c) w += 1;
    if (COLOURS[c]) RECTS.push({ x, y, w, fill: COLOURS[c], part: BEE.has(c) ? "bee" : c === "d" ? "door" : "hive" });
    x += w;
  }
});
const draw = (part) =>
  RECTS.filter((r) => r.part === part).map((r) => <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height="1" fill={r.fill} />);

// The bee's arrival plays once per visit to the site, not on every page.
let arrived = false;

const HiveMark = ({ className, title, live = false, visit = 0 }) => {
  const [entering, setEntering] = useState(() => live && !arrived);
  const [visiting, setVisiting] = useState(false);
  useEffect(() => {
    if (live) arrived = true;
  }, [live]);
  useEffect(() => {
    if (live && visit) setVisiting(true);
  }, [live, visit]);

  const cls = ["hm", live && "hm-live", entering && "hm-enter", visiting && "hm-visit", className].filter(Boolean).join(" ");
  return (
    <svg
      className={cls}
      viewBox="0 0 18 12"
      width="1.5em"
      height="1em"
      shapeRendering="crispEdges"
      overflow="visible"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title && <title>{title}</title>}
      <g className="hm-hive">{draw("hive")}</g>
      <g className="hm-door">
        {draw("door")}
        <rect className="hm-door-glow" x="6" y="8" width="2" height="3" fill="#ffe08a" />
      </g>
      <g
        className="hm-bee"
        onAnimationEnd={(e) => {
          if (e.animationName === "hm-visit") setVisiting(false);
          if (e.animationName === "hm-enter") setEntering(false);
        }}
      >
        <rect className="hm-wing hm-wing-up" x="16" y="1" width="1" height="1" fill={WING} />
        <rect className="hm-wing hm-wing-down" x="16" y="3" width="1" height="1" fill={WING} />
        {draw("bee")}
      </g>
    </svg>
  );
};

export default HiveMark;

// The motion for live marks, added to the global styles.
export const hiveMarkCss = `
  .hm-wing-down,
  .hm-door-glow {
    opacity: 0;
  }
  @media (prefers-reduced-motion: no-preference) {
    .hm-live .hm-wing-up { animation: hm-flap 160ms steps(1, end) infinite; }
    .hm-live .hm-wing-down { animation: hm-flap 160ms steps(1, end) -80ms infinite; }
    .hm-live .hm-bee { animation: hm-hover 1.4s steps(1, end) infinite; }
    .hm-live.hm-enter .hm-bee { animation: hm-enter 1.1s linear both, hm-hover 1.4s steps(1, end) 1.1s infinite; }
    .hm-live.hm-visit .hm-bee { animation: hm-visit 1.5s linear both; }
    .hm-live.hm-visit .hm-door-glow { animation: hm-glow 1.5s steps(1, end) both; }
    .hm-live.hm-visit .hm-hive { animation: hm-hop 1.5s steps(1, end) both; }
  }
  @keyframes hm-flap {
    0% { opacity: 1; }
    50% { opacity: 0; }
  }
  @keyframes hm-hover {
    0%, 100% { transform: translate(0, 0); }
    50% { transform: translate(0, -1px); }
  }
  /* in from the right in a lazy curve, a whole pixel at a time */
  @keyframes hm-enter {
    0% { transform: translate(11px, -4px); opacity: 0; animation-timing-function: steps(6, end); }
    12% { opacity: 1; }
    45% { transform: translate(5px, -5px); animation-timing-function: steps(4, end); }
    75% { transform: translate(1px, -2px); animation-timing-function: steps(2, end); }
    100% { transform: translate(0, 0); opacity: 1; }
  }
  /* home: down to the door, in, a moment inside, out again and back up */
  @keyframes hm-visit {
    0% { transform: translate(0, 0); opacity: 1; animation-timing-function: steps(5, end); }
    30% { transform: translate(-5px, 3px); animation-timing-function: steps(4, end); }
    48% { transform: translate(-9px, 7px); opacity: 1; }
    52% { transform: translate(-9px, 7px); opacity: 0; }
    66% { transform: translate(-9px, 7px); opacity: 0; }
    70% { transform: translate(-9px, 7px); opacity: 1; animation-timing-function: steps(9, end); }
    100% { transform: translate(0, 0); opacity: 1; }
  }
  @keyframes hm-glow {
    0%, 49% { opacity: 0; }
    50%, 69% { opacity: 1; }
    70%, 100% { opacity: 0; }
  }
  /* the hive gives a one-pixel hop while its bee is inside */
  @keyframes hm-hop {
    0%, 53% { transform: translate(0, 0); }
    54%, 59% { transform: translate(0, -1px); }
    60%, 100% { transform: translate(0, 0); }
  }
`;
