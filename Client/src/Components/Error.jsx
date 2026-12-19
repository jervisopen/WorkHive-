import React from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet";
import styled from "styled-components";
import PixelArt from "./PixelArt";
import { useHidePreloader } from "./Shell";
import { Wordmark } from "./Navbar";

const Error = () => {
  useHidePreloader();
  return (
    <Wrapper>
      <Helmet>
        <title>Page not found – WorkHive</title>
      </Helmet>
      <div className="inner">
        <Link to="/" className="brand" aria-label="WorkHive home">
          <Wordmark />
        </Link>
        <div className="body">
        <div className="copy">
        <p className="code" aria-hidden>
          404
        </p>
        <h1>You've wandered off the map.</h1>
        <p className="lede">This page doesn't exist; the link may be old or mistyped. Every open job is back on the board in town.</p>
        <div className="actions">
          <Link to="/FindJobs" className="btn ink">
            Browse jobs
          </Link>
          <Link to="/" className="btn line">
            Back to town
          </Link>
        </div>
        </div>
        <PixelArt piece="lost" className="art" />
        </div>
      </div>
    </Wrapper>
  );
};

const Wrapper = styled.main`
  min-height: 100vh;
    min-height: 100dvh;
  background: var(--fl-ground);
  color: var(--fl-ink);
  font-family: var(--fl-font);
  display: flex;
  align-items: center;

  .inner {
    width: 100%;
    max-width: var(--fl-max);
    margin: 0 auto;
    padding: 48px 24px;
  }
  .brand {
    font: 800 1.4rem/1 var(--fl-display);
    letter-spacing: 0;
    color: var(--fl-ink);
    text-decoration: none;
  }
  .brand b {
    font-weight: 800;
    color: var(--fl-wordmark);
  }
  .body {
    display: grid;
    grid-template-columns: 1fr minmax(280px, 560px);
    align-items: end;
    gap: 40px;
  }
  @media (max-width: 820px) {
    .body {
      grid-template-columns: 1fr;
    }
    .art {
      order: -1;
      margin-top: 32px;
      max-width: 340px;
    }
  }
  .code {
    margin: 48px 0 0;
    font: 800 clamp(6rem, 22vw, 16rem) / 0.8 var(--fl-display);
    letter-spacing: 0;
    color: var(--fl-clay);
  }
  h1 {
    margin: 24px 0 0;
    font: 800 clamp(2rem, 5vw, 3.5rem) / 1 var(--fl-display);
    letter-spacing: 0;
    color: var(--fl-ink);
  }
  .lede {
    margin: 16px 0 0;
    max-width: 46ch;
    font-size: 1.15rem;
    line-height: 1.5;
    color: var(--fl-ink-2);
  }
  .actions {
    margin-top: 32px;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    height: 48px;
    padding: 0 22px;
    border-radius: var(--fl-pill);
    font-weight: 600;
    text-decoration: none;
  }
  .ink {
    background: var(--fl-clay);
    box-shadow: var(--fl-bevel);
    color: var(--fl-on-lantern);
  }
  .ink:hover {
    background: var(--fl-clay-strong);
    color: var(--fl-on-lantern);
  }
  .line {
    box-shadow: inset 0 0 0 1.5px var(--fl-ink);
    color: var(--fl-ink);
  }
  .line:hover {
    background: var(--fl-ink);
    color: var(--fl-on-ink);
  }
`;

export default Error;
