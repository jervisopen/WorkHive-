import React, { useContext, useEffect, useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import styled from "styled-components";
import { createPortal } from "react-dom";
import ThemeToggle from "./ThemeToggle";
import { NotificationBell, Toaster } from "./Notifications";
import HiveMark from "./HiveMark";
import { api } from "../Helpers/api";
import { FiMenu, FiX } from "react-icons/fi";
import { UserContext } from "../Routing";

// Shared top bar. Props kept from the old navbar so every page keeps working:
//   change  – label of the page-specific extra link ("About Us", "Profile")
//   link    – where that link goes (optional)
//   onclick – click handler for that link (Home uses it to scroll to About)
// The WorkHive wordmark: the pixel hive, then "Work" in ink and "Hive" in honey.
export const Wordmark = ({ className, live, visit }) => (
  <span className={["wordmark", className].filter(Boolean).join(" ")}>
    <HiveMark className="hive" live={live} visit={visit} />
    <span>
      Work<b>Hive</b>
    </span>
  </span>
);

const Navbar = ({ change, link, onclick }) => {
  const [visit, setVisit] = useState(0); // pointing at the logo sends its bee home
  const { state } = useContext(UserContext);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  // unread message count for the Messages link: on load, every 30 s while visible, and whenever
  // the Messages page says something changed
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!state) return undefined;
    let live = true;
    const check = () => !document.hidden && api("GET", "/conversations/unread").then((r) => live && r.ok && setUnread(r.data.total));
    check();
    const t = setInterval(check, 30000);
    window.addEventListener("fl-unread", check);
    return () => {
      live = false;
      clearInterval(t);
      window.removeEventListener("fl-unread", check);
    };
  }, [state, pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const extra = change ? (
    link ? (
      <Link to={link} className="nav-link">
        {change}
      </Link>
    ) : (
      <button
        type="button"
        className="nav-link as-button"
        onClick={(e) => {
          setOpen(false);
          onclick && onclick(e);
        }}
      >
        {change}
      </button>
    )
  ) : null;

  return (
    <Bar data-scrolled={scrolled} data-open={open}>
      <nav className="inner" aria-label="Main">
        <Link to="/" className="brand" aria-label="WorkHive home" onPointerEnter={(e) => e.pointerType === "mouse" && setVisit((v) => v + 1)} onFocus={() => setVisit((v) => v + 1)}>
          <Wordmark live visit={visit} />
        </Link>

        <button
          type="button"
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="main-menu"
          onClick={() => setOpen((o) => !o)}
        >
          <span className="icon" data-shown={!open} aria-hidden>
            <FiMenu />
          </span>
          <span className="icon" data-shown={open} aria-hidden>
            <FiX />
          </span>
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        </button>

        <div className="menu" id="main-menu">
          <ul>
            <li>
              <NavLink to="/FindJobs" className="nav-link" end>
                Find jobs
              </NavLink>
            </li>
            <li>
              <NavLink to="/FindFreelancer" className="nav-link" end>
                Find freelancers
              </NavLink>
            </li>
            {extra && <li>{extra}</li>}
            {state && (
              <li>
                <NavLink to="/Dashboard" className="nav-link">
                  Dashboard
                  {(state === "client" || state === "freelancer") && <span className="nav-side">{state === "client" ? "Client" : "Freelancer"}</span>}
                </NavLink>
              </li>
            )}
            {state && (
              <li>
                <NavLink to="/messages" className="nav-link">
                  Messages
                  {unread > 0 && (
                    <span className="nav-badge" aria-label={`${unread} unread`}>
                      {unread > 99 ? "99+" : unread}
                    </span>
                  )}
                </NavLink>
              </li>
            )}
            {state && (
              <li>
                <NavLink to="/profile" className="nav-link">
                  Profile
                </NavLink>
              </li>
            )}
            <li>
              {state ? (
                <Link to="/Logout" className="nav-link">
                  Log out
                </Link>
              ) : (
                <NavLink to="/Login" className="nav-link">
                  Log in
                </NavLink>
              )}
            </li>
          </ul>
          {/* The main button is the next thing your side does. */}
          {state === "freelancer" ? (
            <Link to="/FindJobs" className="nav-cta">
              Find work
            </Link>
          ) : (
            <Link to="/FindJobs/PostJobs" className="nav-cta">
              Post a job
            </Link>
          )}
        </div>
        <NotificationBell signedIn={Boolean(state)} />
        <ThemeToggle className="theme-toggle" />
      </nav>
      {state && createPortal(<Toaster />, document.body)}
    </Bar>
  );
};

const Bar = styled.header`
  position: sticky;
  top: 0;
  z-index: 50;
  background: var(--fl-nav-bg);
  backdrop-filter: saturate(1.4) blur(12px);
  -webkit-backdrop-filter: saturate(1.4) blur(12px);
  box-shadow: 0 1px 0 transparent;
  transition: box-shadow 200ms ease;
  font-family: var(--fl-font);

  &[data-scrolled="true"] {
    box-shadow: 0 1px 0 var(--fl-line);
  }

  .inner {
    max-width: var(--fl-max);
    margin: 0 auto;
    padding: 0 40px;
    height: 76px;
    display: flex;
    align-items: center;
    gap: 24px;
  }

  .brand {
    flex-shrink: 0;
    font: 800 1.5rem/1 var(--fl-display);
    letter-spacing: 0;
    color: var(--fl-ink);
    text-decoration: none;
  }
  .nav-badge {
    display: inline-grid;
    place-items: center;
    min-width: 20px;
    height: 20px;
    margin-left: 6px;
    padding: 0 6px;
    border-radius: 10px;
    background: var(--fl-clay);
    color: var(--fl-on-lantern);
    font-size: 0.75rem;
    font-weight: 800;
    vertical-align: 1px;
  }
  .brand b {
    font-weight: 800;
    color: var(--fl-wordmark);
  }
  .brand:hover {
    color: var(--fl-ink);
    text-decoration: none;
  }

  .menu {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 18px;
  }

  ul {
    display: flex;
    align-items: center;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .nav-side {
    margin-left: 8px;
    padding: 3px 8px;
    border-radius: 999px;
    background: var(--fl-sand);
    font: 700 0.72rem/1.2 var(--fl-font);
    letter-spacing: 0.02em;
    color: var(--fl-ink-2);
  }
  .nav-link {
    white-space: nowrap;
    position: relative;
    display: inline-flex;
    align-items: center;
    height: 40px;
    padding: 0 12px;
    font: 500 0.95rem/1 var(--fl-font);
    color: var(--fl-ink);
    text-decoration: none;
    background: none;
    border: 0;
    cursor: var(--fl-cursor-pointer);
  }
  /* The underline grows from the left instead of appearing. */
  .nav-link::after {
    content: "";
    position: absolute;
    left: 12px;
    right: 12px;
    bottom: 6px;
    height: 2px;
    border-radius: 2px;
    background: currentColor;
    transform: scaleX(0);
    transform-origin: left;
    transition: transform 220ms var(--fl-ease);
  }
  .nav-link:hover {
    color: var(--fl-ink);
    text-decoration: none;
  }
  .nav-link:hover::after,
  .nav-link.active::after {
    transform: scaleX(1);
  }
  .nav-link.active {
    font-weight: 600;
  }

  .nav-cta {
    display: inline-flex;
    align-items: center;
    height: 44px;
    padding: 0 20px;
    border-radius: var(--fl-pill);
    background: var(--fl-clay);
    box-shadow: var(--fl-bevel);
    color: var(--fl-on-lantern);
    font: 600 0.95rem/1 var(--fl-font);
    text-decoration: none;
    transition: background-color 150ms ease, transform 140ms var(--fl-ease);
  }
  .nav-cta:hover {
    background: var(--fl-clay-strong);
    color: var(--fl-on-lantern);
    text-decoration: none;
  }
  .nav-cta {
    margin-bottom: 4px;
    font-family: var(--fl-display);
    font-weight: 600;
    border-radius: var(--fl-radius-sm);
  }
  .nav-cta:active {
    transform: translateY(4px);
    box-shadow: 0 0 0 var(--fl-clay-edge);
  }

  .theme-toggle {
    margin-left: 14px;
  }
  @media (max-width: 1100px) {
    .theme-toggle {
      margin-left: 10px;
    }
  }
  .menu-toggle {
    display: none;
    flex-shrink: 0;
    position: relative;
    margin-left: auto;
    width: 44px;
    height: 44px;
    border-radius: var(--fl-pill);
    border: 1px solid var(--fl-line);
    background: var(--fl-surface);
    color: var(--fl-ink);
    font-size: 1.2rem;
  }
  .menu-toggle .icon {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform 200ms var(--fl-ease), opacity 160ms ease;
  }
  .menu-toggle .icon[data-shown="false"] {
    opacity: 0;
    transform: rotate(-45deg) scale(0.9);
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  @media (max-width: 1100px) {
    .inner {
      height: 64px;
      padding: 0 20px;
    }
    .menu-toggle {
      display: inline-flex;
    }
    /* The panel unrolls from under the bar; it never pops in. */
    .menu {
      position: absolute;
      top: 64px;
      left: 0;
      right: 0;
      flex-direction: column;
      align-items: stretch;
      gap: 12px;
      padding: 8px 20px 20px;
      background: var(--fl-ground);
      box-shadow: 0 24px 40px -28px rgba(60, 40, 20, 0.45);
      clip-path: inset(0 0 100% 0);
      visibility: hidden;
      transition: clip-path 160ms ease-in, visibility 0s linear 160ms;
    }
    &[data-open="true"] .menu {
      clip-path: inset(0 0 -40px 0);
      visibility: visible;
      transition: clip-path 260ms var(--fl-ease), visibility 0s;
    }
    ul {
      flex-direction: column;
      align-items: stretch;
    }
    .nav-link {
      width: 100%;
      height: 50px;
      font-size: 1.05rem;
      border-bottom: 1px solid var(--fl-line);
    }
    .nav-link::after {
      display: none;
    }
    .nav-cta {
      justify-content: center;
      height: 50px;
    }
  }

  /* phones: the menu, bell and theme buttons sit close together and never squeeze */
  @media (max-width: 600px) {
    .inner {
      gap: 8px;
      padding: 0 14px;
    }
    .menu-toggle {
      flex-shrink: 0;
    }
    .theme-toggle {
      margin-left: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .menu,
    &[data-open="true"] .menu,
    .menu-toggle .icon {
      transition: none;
    }
  }
`;

export default Navbar;
