import { PxOthers } from "../pixel/icons";
import { CATEGORIES, sameCategory } from "./categories";

// Categories are told apart by their icon and name, never by a colour of their own.
export const categoryIcon = (category) =>
  (CATEGORIES.find((c) => sameCategory(c.name, category)) || {}).Icon || PxOthers;

// Short labels for tight spaces.
const SHORT = {
  "programming & development": "Programming",
  "administrative & secretarial": "Admin & Secretarial",
};

export const shortCategory = (category) => {
  const c = String(category || "").trim();
  return SHORT[c.toLowerCase()] || c;
};

// The rail cycles a fixed rhythm of brand tones by position, not by category.
export const RAIL_TONES = [
  { bg: "var(--fl-clay)", fg: "#15122e", sub: "rgba(21, 18, 46, 0.82)", pill: "rgba(21, 18, 46, 0.14)" },
  { bg: "var(--fl-sand)", fg: "var(--fl-ink)", sub: "var(--fl-ink-2)", pill: "var(--fl-sand-2)" },
  { bg: "#7fd3ff", fg: "#15122e", sub: "rgba(21, 18, 46, 0.78)", pill: "rgba(21, 18, 46, 0.14)" },
  { bg: "var(--fl-surface)", fg: "var(--fl-ink)", sub: "var(--fl-ink-2)", pill: "var(--fl-clay-tint)", line: true },
  { bg: "#ff9cc8", fg: "#15122e", sub: "rgba(21, 18, 46, 0.78)", pill: "rgba(21, 18, 46, 0.14)" },
];
