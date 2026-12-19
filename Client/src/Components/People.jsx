import React from "react";
import styled from "styled-components";
import { FiCheck, FiMinus } from "react-icons/fi";

// Shared pieces for showing people: initials avatar, money, "member since", skill chips, and the
// verification list. Verification only ever says what was really checked.

export const rupees = (paise) =>
  paise == null || paise === ""
    ? ""
    : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(paise) / 100);

export const monthYear = (d) => (d ? new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" }).format(new Date(d)) : "");

export const AVAILABILITY = {
  available: "Available for new work",
  limited: "Limited availability",
  unavailable: "Not taking new work",
};

export const rateLabel = (rate, rateType) => (rate ? `${rupees(rate)}${rateType === "hourly" ? " / hour" : " per project, from"}` : "");

export const initialsOf = (name = "") =>
  String(name)
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || "?";

export const Avatar = ({ name, size = 56, className }) => (
  <AvatarBox className={className} style={{ "--s": `${size}px` }} aria-hidden>
    {initialsOf(name)}
  </AvatarBox>
);

const AvatarBox = styled.span`
  flex-shrink: 0;
  display: inline-grid;
  place-items: center;
  width: var(--s);
  height: var(--s);
  border-radius: var(--fl-radius-sm);
  background: var(--fl-clay);
  color: var(--fl-on-lantern);
  box-shadow: 0 3px 0 var(--fl-clay-edge);
  font: 700 calc(var(--s) * 0.38) / 1 var(--fl-display);
`;

export const Chips = ({ items = [], label }) =>
  items.length ? (
    <ChipList aria-label={label}>
      {items.map((s) => (
        <li key={s}>{s}</li>
      ))}
    </ChipList>
  ) : null;

const ChipList = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
  li {
    padding: 6px 12px;
    border-radius: var(--fl-radius-sm);
    background: var(--fl-sand);
    border: 1px solid var(--fl-line);
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--fl-ink);
  }
`;

// What was checked, and what wasn't. Never a badge for something nobody verified.
// `completed`: finished projects on WorkHive, counted by the server from real records. For a client
// it is `v.completedAsClient` when the server sends it, else the `completed` count passed in.
export const Verification = ({ v = {}, role, completed }) => {
  const rows = [
    ["Email address confirmed", "Email address not confirmed", v.email],
    ["Phone number verified", "Phone number not verified", v.phone],
    ["Identity verified", "Identity not verified", v.identity],
  ];
  if (role === "client") {
    rows.push(["Business verified", "Business not verified", v.business]);
  }
  const done = Number(role === "client" && typeof v.completedAsClient === "number" ? v.completedAsClient : completed);
  if (Number.isFinite(done)) {
    rows.push([`${role === "client" ? "Completed" : "Finished"} ${done} ${done === 1 ? "project" : "projects"} here`, role === "client" ? "No completed projects here yet" : "No finished projects here yet", done > 0]);
  }
  return (
    <VList>
      {rows.map(([yes, no, on]) => (
        <li key={yes} data-on={!!on}>
          {on ? <FiCheck aria-hidden /> : <FiMinus aria-hidden />}
          <span>{on ? yes : no}</span>
        </li>
      ))}
    </VList>
  );
};

const VList = styled.ul`
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
  li {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 0.95rem;
    color: var(--fl-ink-2);
  }
  li[data-on="true"] {
    color: var(--fl-ink);
    font-weight: 600;
  }
  svg {
    flex-shrink: 0;
    width: 20px;
    height: 20px;
    padding: 3px;
    border-radius: 6px;
    background: var(--fl-sand);
    color: var(--fl-ink-3);
  }
  li[data-on="true"] svg {
    background: var(--fl-clay);
    color: var(--fl-on-lantern);
  }
`;
