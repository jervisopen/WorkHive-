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

// The box is a little window onto the sky you're in: night with pixel stars, or day with a pixel
// cloud. Inside it, the sun or moon of the world you'd switch to.
const Btn = styled.button`
  position: relative;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 2px solid var(--fl-line-strong);
  border-radius: var(--fl-radius-sm);
  background: var(--fl-hero-bg);
  color: #ffc247;
  font-size: 1.25rem;
  overflow: hidden;
  cursor: var(--fl-cursor-pointer);
  transition: border-color 160ms var(--fl-ease), background-color 240ms var(--fl-ease), transform 90ms steps(2);

  /* night: three pixel stars */
  &::before {
    content: "";
    position: absolute;
    top: 7px;
    left: 7px;
    width: 2px;
    height: 2px;
    background: #fff6d8;
    box-shadow: 26px 3px 0 #fff6d8, 4px 25px 0 rgba(255, 246, 216, 0.6), 22px 27px 0 rgba(255, 246, 216, 0.45);
    opacity: 0.9;
    transition: opacity 240ms var(--fl-ease);
  }
  /* day: a pixel cloud along the bottom */
  &::after {
    content: "";
    position: absolute;
    left: 4px;
    bottom: 4px;
    width: 10px;
    height: 4px;
    background: #ffffff;
    box-shadow: 4px -3px 0 #ffffff, 22px 0 0 #ffffff, 26px -3px 0 #ffffff;
    opacity: 0;
    transition: opacity 240ms var(--fl-ease);
  }
  :root[data-theme="light"] & {
    color: #1c2a6b;
  }
  :root[data-theme="light"] &::before {
    opacity: 0;
  }
  :root[data-theme="light"] &::after {
    opacity: 0.95;
  }
  svg {
    position: relative;
    z-index: 1;
  }

  &:hover {
    border-color: var(--fl-clay);
  }
  &:active {
    transform: translateY(2px);
  }
  &:focus-visible {
    outline: 3px solid var(--fl-ink);
    outline-offset: 2px;
  }
`;
