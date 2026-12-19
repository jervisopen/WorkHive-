import React, { useContext } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet";
import styled from "styled-components";
import Navbar from "./Navbar";
import Footer from "./Footer";
import { ClayBand, Surface, useHidePreloader } from "./Shell";
import { UserContext } from "../Routing";

// How a freelancer gets found: a real profile clients can open, then proposals on posted jobs.
const GetHired = () => {
  useHidePreloader();
  const { state } = useContext(UserContext);
  const freelancer = state === "freelancer";
  const client = state === "client";
  return (
    <>
      <Helmet>
        <title>Get hired – WorkHive</title>
      </Helmet>
      <Navbar />
      <Surface>
        <ClayBand narrow art="hired" title="Get hired" lede="Clients find you two ways: on Find freelancers, and through the proposals you send on their jobs." />
        <Steps className="fl-wrap narrow">
          <ol>
            <li className="fl-card">
              <h2>Fill in your profile</h2>
              <p>Your headline, skills, rate and real portfolio projects. It's what a client reads before they say yes.</p>
              {freelancer ? (
                <Link to="/profile" className="fl-btn fl-btn-ink">
                  Edit your profile
                </Link>
              ) : client ? (
                <p className="note">You're logged in as a client. Freelancer profiles belong to freelancer accounts.</p>
              ) : (
                <Link to="/Login?as=freelancer" className="fl-btn fl-btn-ink">
                  Sign up as a freelancer
                </Link>
              )}
            </li>
            <li className="fl-card">
              <h2>Send proposals</h2>
              <p>Open a job, check who posted it, and send your price, timeline and why you.</p>
              <Link to="/FindJobs" className="fl-btn fl-btn-line">
                Browse jobs
              </Link>
            </li>
            <li className="fl-card">
              <h2>Do the work</h2>
              <p>When a client hires you, the project shows up on your dashboard with the agreed price and time. Message them there, submit the work with links to it and a note, and they mark it complete or ask for changes.</p>
              {freelancer && (
                <Link to="/Dashboard?tab=working&view=contracts" className="fl-btn fl-btn-line">
                  See your projects
                </Link>
              )}
            </li>
          </ol>
        </Steps>
      </Surface>
      <Footer />
    </>
  );
};

const Steps = styled.div`
  ol {
    display: grid;
    gap: 20px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    gap: 12px;
    justify-items: start;
  }
  h2 {
    font: 700 1.35rem/1.2 var(--fl-display);
    letter-spacing: 0;
  }
  p {
    color: var(--fl-ink-2);
    max-width: 60ch;
  }
`;

export default GetHired;
