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
              <b>WorkHive charges nothing for new projects, and doesn't take payment for them.</b> When a client accepts a proposal, the project starts
              straight away. There is no deposit before work starts and no pay button. The project shows the agreed price for reference only.
            </p>
            <p>
              How and when the client pays the freelancer is for the two of you to agree. Agree the price, how payment will happen and who owns the finished
              work with each other in writing, for example in <Link to="/messages">Messages</Link>, before work starts. WorkHive doesn't process, hold or
              protect those payments.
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
