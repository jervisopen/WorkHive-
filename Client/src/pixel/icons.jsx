import React from "react";

// Pixel icons for the job categories, drawn on a 10 x 10 grid in the current text colour, so they
// drop in wherever a react-icons icon was used (1em square, currentColor).
const GRIDS = {
  writing: [
    ".......##.",
    "......#..#",
    ".....#..#.",
    "....#..#..",
    "...#..#...",
    "..#..#....",
    ".#..#.....",
    "#.##......",
    "##........",
    "..........",
  ],
  programming: [
    "##########",
    "#........#",
    "#.#......#",
    "#..#.....#",
    "#.#..###.#",
    "#........#",
    "##########",
    "....##....",
    "..######..",
    "..........",
  ],
  admin: [
    "...####...",
    ".###..###.",
    ".#......#.",
    ".#.####.#.",
    ".#......#.",
    ".#.###..#.",
    ".#......#.",
    ".#.####.#.",
    ".#......#.",
    ".########.",
  ],
  design: [
    "..######..",
    ".#......#.",
    "#..#..#..#",
    "#........#",
    "#.#....##.",
    "#.....#...",
    "#..#..#...",
    ".#.....#..",
    "..######..",
    "..........",
  ],
  business: [
    "...####...",
    "...#..#...",
    "##########",
    "#........#",
    "#........#",
    "####..####",
    "#...##...#",
    "#........#",
    "##########",
    "..........",
  ],
  marketing: [
    "........#.",
    "......###.",
    "....##..#.",
    "####....#.",
    "#.......#.",
    "#.......#.",
    "####....#.",
    ".#..##..#.",
    ".#....###.",
    ".##.....#.",
  ],
  sun: [
    "....#.....",
    ".#..#..#..",
    "..#...#...",
    "...###....",
    "##.###.##.",
    "...###....",
    "..#...#...",
    ".#..#..#..",
    "....#.....",
    "..........",
  ],
  moon: [
    "...####...",
    ".###......",
    ".##.......",
    "##........",
    "##........",
    "##........",
    ".##......#",
    ".####..###",
    "...#####..",
    "..........",
  ],
  // 12 x 12: a dome, straight sides, a flared lip and the clapper; "o" is a half-tone shade
  bell: [
    ".....##.....",
    "....####....",
    "...######...",
    "..########..",
    "..#o######..",
    "..#o######..",
    "..#o######..",
    "..########..",
    ".##########.",
    "############",
    "....####....",
    ".....##.....",
  ],
  others: [
    "..........",
    ".###..###.",
    ".###..###.",
    ".###..###.",
    "..........",
    "..........",
    ".###..###.",
    ".###..###.",
    ".###..###.",
    "..........",
  ],
};

const rectsFor = (rows) => {
  const out = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === "#" || ch === "o") {
        let w = 1;
        while (row[x + w] === ch) w++;
        out.push([x, y, w, ch === "o"]);
        x += w;
      } else x++;
    }
  });
  return out;
};

const make = (key) => {
  const rects = rectsFor(GRIDS[key]);
  const n = GRIDS[key].length;
  const PixelIcon = ({ className, ...rest }) => (
    <svg viewBox={`0 0 ${n} ${n}`} width="1em" height="1em" fill="currentColor" shapeRendering="crispEdges" className={className} focusable="false" {...rest}>
      {rects.map(([x, y, w, half]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height={1} fillOpacity={half ? 0.45 : undefined} />
      ))}
    </svg>
  );
  PixelIcon.displayName = `Pixel${key[0].toUpperCase()}${key.slice(1)}`;
  return PixelIcon;
};

export const PxWriting = make("writing");
export const PxProgramming = make("programming");
export const PxAdmin = make("admin");
export const PxDesign = make("design");
export const PxBusiness = make("business");
export const PxMarketing = make("marketing");
export const PxOthers = make("others");
export const PxSun = make("sun");
export const PxMoon = make("moon");
export const PxBell = make("bell");
