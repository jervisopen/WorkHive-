import React from "react";
import { Link } from "react-router-dom";
import styled from "styled-components";
import { FiMapPin, FiPhone, FiMail } from "react-icons/fi";
import { Wordmark } from "./Navbar";
import { BUSINESS, placeLine } from "../Helpers/business";

const Footer = () => (
  <Wrapper>
    <div className="inner">
      <div className="about">
        <Link to="/" className="logo" aria-label="WorkHive home"><Wordmark /></Link>
        <p>A town of freelancers and the people who hire them.</p>
      </div>

      <nav aria-label="Footer">
        <h2>Explore</h2>
        <ul>
          <li><Link to="/FindJobs">Find jobs</Link></li>
          <li><Link to="/FindFreelancer">Find freelancers</Link></li>
          <li><Link to="/FindJobs/PostJobs">Post a job</Link></li>
          <li><Link to="/FindFreelancer/GetHired">Get hired</Link></li>
        </ul>
      </nav>

      <nav aria-label="Company">
        <h2>Company</h2>
        <ul>
          <li><Link to="/about">About us</Link></li>
          <li><Link to="/pricing">Pricing</Link></li>
          <li><Link to="/contact">Contact us</Link></li>
          <li><Link to="/terms">Terms and conditions</Link></li>
          <li><Link to="/privacy">Privacy policy</Link></li>
          <li><Link to="/refunds">Refunds and cancellations</Link></li>
        </ul>
      </nav>

      <div>
        <h2>Contact</h2>
        <ul className="contact">
          {BUSINESS.email && <li><FiMail aria-hidden /> <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a></li>}
          {BUSINESS.phone && <li><FiPhone aria-hidden /> <a href={`tel:${BUSINESS.phone.replace(/\s/g, "")}`}>{BUSINESS.phone}</a></li>}
          {(BUSINESS.city || BUSINESS.address) && <li><FiMapPin aria-hidden /> {placeLine()}</li>}
          <li><Link to="/contact">All the ways to reach us</Link></li>
        </ul>
      </div>
    </div>
    <div className="legal">
      © {new Date().getFullYear()} WorkHive. All rights reserved.
    </div>
  </Wrapper>
);

const Wrapper = styled.footer`
  background: var(--fl-deep);
  color: var(--fl-ink);
  font-family: var(--fl-font);
  margin: 96px 16px 16px;
  border-radius: 28px;

  .inner {
    max-width: var(--fl-max);
    margin: 0 auto;
    padding: 64px 40px 48px;
    display: grid;
    grid-template-columns: 1.3fr 1fr 1fr 1fr;
    gap: 48px;
  }

  .logo {
    font: 800 2.2rem/1 var(--fl-display);
    letter-spacing: 0;
    color: var(--fl-ink);
  }
  .logo b {
    font-weight: 800;
    color: var(--fl-wordmark);
  }
  .logo:hover {
    color: var(--fl-ink);
    text-decoration: none;
  }
  .about p {
    margin: 18px 0 0;
    max-width: 32ch;
    font-size: 1rem;
    line-height: 1.6;
    color: var(--fl-ink-2);
  }

  h2 {
    margin: 0 0 16px;
    font: 700 0.95rem/1.2 var(--fl-font);
    color: var(--fl-ink);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 12px;
  }
  a {
    color: var(--fl-ink);
    text-decoration: none;
    text-underline-offset: 3px;
  }
  /* on touch screens each link is a 44px-tall row */
  @media (pointer: coarse) {
    ul {
      gap: 0;
    }
    ul a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
    }
  }
  a:hover {
    color: var(--fl-ink);
    text-decoration: underline;
  }
  .contact li {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .contact svg {
    color: var(--fl-accent);
    flex-shrink: 0;
  }

  .legal {
    border-top: 1px solid var(--fl-line);
    max-width: var(--fl-max);
    margin: 0 auto;
    padding: 20px 40px 28px;
    font-size: 0.875rem;
    color: var(--fl-ink-3);
  }

  @media (max-width: 1000px) {
    .inner {
      grid-template-columns: 1fr 1fr;
    }
  }
  @media (max-width: 760px) {
    margin: 72px 8px 8px;
    border-radius: 22px;
    .inner,
    .legal {
      padding-left: 24px;
      padding-right: 24px;
    }
    .inner {
      grid-template-columns: 1fr;
      gap: 36px;
      padding-top: 48px;
    }
  }
`;

export default Footer;
