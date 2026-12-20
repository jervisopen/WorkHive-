import React from "react";
import { Link } from "react-router-dom";
import LegalPage from "./LegalPage";

// New projects take no payment and no fee. Older contracts keep the fee stored on each one,
// so no live fee figure is quoted here.
const PricingPage = () => (
  <LegalPage
    title="Pricing"
    art="post"
    lede="Free to join, free to post, free to propose, and nothing charged on new projects."
    sections={[
      {
        id: "free",
        title: "What's free",
        body: (
          <ul>
            <li>Creating an account, as a client or a freelancer.</li>
            <li>Posting jobs, and receiving proposals on them.</li>
            <li>Building your profile and sending proposals.</li>
            <li>Messaging between clients and freelancers.</li>
            <li>Running a project: hiring, delivering the work and marking it complete.</li>
          </ul>
        ),
      },
      {
        id: "projects",
        title: "Paying for the work",
        body: (
          <>
            <p>
              <b>WorkHive charges no fee on new projects.</b> When a client accepts a proposal, they choose one of two ways to hire.
            </p>
            <p>
              <b>Pay up front through WorkHive.</b> The client sends an offer; once the freelancer accepts, the client presses <b>Pay</b> and pays the whole
              price, with Razorpay or in crypto (USDC) through Coinbase. WorkHive holds it. The freelancer's advance (10 to 50%, set in their proposal) is
              released straight away, and the rest when the client approves the work, or automatically 7 days after the latest delivery if the client neither
              approves nor asks for changes. Payments currently run in test mode, so no real money moves.
            </p>
            <p>
              <b>Hire without paying through WorkHive.</b> The project starts straight away, with no deposit and no pay button; the agreed price is shown for
              reference. How and when the client pays is for the two of you to agree in writing, for example in <Link to="/messages">Messages</Link>, before
              work starts. WorkHive doesn't process, hold or protect those payments.
            </p>
          </>
        ),
      },
      {
        id: "older",
        title: "Older projects (from before 19 Dec 2026)",
        body: (
          <>
            <p>
              Projects started before this change keep the rules they started with until they close. The platform fee
              recorded on each one when it was agreed still applies, and a payment on one is released or refunded as before. See the{" "}
              <Link to="/refunds">refund and cancellation policy</Link>.
            </p>
            <p>
              On your <Link to="/Dashboard">dashboard</Link> they're labelled “Older project (from before 19 Dec 2026)”, with statuses such as “Awaiting payment
              (older project)” or “Paid, in progress”. New projects show “In progress”, “Work delivered” and “Completed”.
            </p>
          </>
        ),
      },
      {
        id: "refunds",
        title: "Calling a project off",
        body: (
          <p>
            While a new project is in progress, the client or the freelancer can call it off from the dashboard. Nothing was paid through WorkHive, so there's nothing for us to
            refund. For older projects, see the <Link to="/refunds">refund and cancellation policy</Link>.
          </p>
        ),
      },
    ]}
  />
);

export default PricingPage;
