import React from "react";
import styled from "styled-components";
import { useTheme } from "../theme";
import { PxSun, PxMoon } from "../pixel/icons";

// Switches between the day and night worlds. Shows where you'd go: a sun at night, a moon by day.
export default function ThemeToggle({ className }) {
  const [theme, toggle] = useTheme();
  const toLight = theme !== "light";
  return (
    <Btn type="button" className={className} onClick={toggle} aria-label={toLight ? "Switch to the light theme" : "Switch to the dark theme"} title={toLight ? "Day" : "Night"}>
      {toLight ? <PxSun aria-hidden="true" /> : <PxMoon aria-hidden="true" />}
    </Btn>
  );
}

const Btn = styled.button`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 2px solid var(--fl-line-strong);
  border-radius: var(--fl-radius-sm);
  background: var(--fl-surface);
  color: var(--fl-clay-ink);
  font-size: 1.25rem;
  cursor: var(--fl-cursor-pointer);
  transition: border-color 160ms var(--fl-ease), background-color 160ms var(--fl-ease), transform 90ms steps(2);

  &:hover {
    border-color: var(--fl-clay);
    background: var(--fl-hover);
  }
  &:active {
    transform: translateY(2px);
  }
  &:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: 2px;
  }
`;
