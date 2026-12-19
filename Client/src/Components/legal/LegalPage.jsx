import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet";
import styled from "styled-components";
import Navbar from "../Navbar";
import Footer from "../Footer";
import GoToTop from "../GoToTop";
import { ClayBand, Surface, useHidePreloader } from "../Shell";
import { api } from "../../Helpers/api";

// The live settings the pages quote (for example which payment methods older projects used), so the
// text always matches the site.
export const usePublicConfig = () => {
  const [cfg, setCfg] = useState(null);
  useEffect(() => {
    let live = true;
    api("GET", "/public/config").then((r) => live && r.ok && setCfg(r.data));
    return () => {
      live = false;
    };
  }, []);
  return cfg;
};

// A readable page of sections with a contents list beside it on wide screens.
export default function LegalPage({ title, lede, art = "job", updated, sections, children }) {
  useHidePreloader();
  return (
    <>
      <Helmet>
        <title>{title} – WorkHive</title>
        {lede && <meta name="description" content={lede} />}
      </Helmet>
      <Navbar />
      <Surface>
        <ClayBand narrow art={art} title={title} lede={lede} />
        <Body className="fl-wrap" data-toc={sections && sections.length > 3}>
          {sections && sections.length > 3 && (
            <nav className="toc" aria-label="On this page">
              <p className="toc-h">On this page</p>
              <ol>
                {sections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`}>{s.title}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <article className="doc">
            {updated && <p className="updated">Last updated {updated}</p>}
            {children}
            {sections &&
              sections.map((s) => (
                <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`}>
                  <h2 id={`${s.id}-h`}>{s.title}</h2>
                  {s.body}
                </section>
              ))}
          </article>
        </Body>
      </Surface>
      <GoToTop />
      <Footer />
    </>
  );
}

const Body = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 56px;
  align-items: start;

  &[data-toc="true"] {
    grid-template-columns: 240px minmax(0, 1fr);
  }
  .toc {
    position: sticky;
    top: 100px;
    font-size: 0.95rem;
  }
  .toc-h {
    margin-bottom: 10px;
    font-weight: 700;
    color: var(--fl-ink-2);
  }
  .toc ol {
    display: grid;
    gap: 8px;
    margin: 0;
    padding-left: 20px;
    color: var(--fl-ink-3);
  }
  .toc a {
    color: var(--fl-ink-2);
    text-decoration: none;
  }
  @media (pointer: coarse) {
    .toc ol {
      gap: 0;
    }
    .toc a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
    }
  }
  .toc a:hover {
    color: var(--fl-ink);
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .doc {
    max-width: 72ch;
  }
  .updated {
    margin-bottom: 28px;
    font-size: 0.92rem;
    color: var(--fl-ink-2);
  }
  section {
    scroll-margin-top: 100px;
    margin-bottom: 40px;
  }
  h2 {
    margin-bottom: 14px;
    font: 700 1.45rem/1.25 var(--fl-display);
    letter-spacing: 0;
  }
  h3 {
    margin: 20px 0 8px;
    font-size: 1.08rem;
    font-weight: 700;
  }
  p,
  li {
    line-height: 1.7;
  }
  p {
    margin-bottom: 12px;
  }
  ul,
  ol.steps {
    margin: 0 0 12px;
    padding-left: 22px;
    display: grid;
    gap: 6px;
  }
  a {
    color: var(--fl-ink);
    text-underline-offset: 3px;
  }
  table {
    width: 100%;
    margin: 8px 0 16px;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }
  th,
  td {
    padding: 12px 10px;
    border-bottom: 1px solid var(--fl-line);
    text-align: left;
    vertical-align: top;
  }
  th {
    font-size: 0.9rem;
    color: var(--fl-ink-2);
  }
  .callout {
    margin: 0 0 24px;
    padding: 18px 20px;
    border: 2px solid var(--fl-line-strong);
    border-radius: var(--fl-radius);
    background: var(--fl-sand);
  }
  .callout p:last-child {
    margin-bottom: 0;
  }
  .big {
    font: 700 2.4rem/1 var(--fl-display);
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 900px) {
    &[data-toc="true"] {
      grid-template-columns: 1fr;
      gap: 24px;
    }
    .toc {
      position: static;
    }
  }
`;
