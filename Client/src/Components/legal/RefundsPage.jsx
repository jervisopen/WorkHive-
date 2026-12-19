import React from "react";
import { Link } from "react-router-dom";
import LegalPage, { usePublicConfig } from "./LegalPage";
import { BUSINESS, UPDATED } from "../../Helpers/business";

// New projects take no payment, so there is nothing to refund on them; only calling off applies.
// The older-project rules are the ones the server still enforces for older contracts
// (Server/router/market.js: cancel, refund, release).
const RefundsPage = () => {
  const cfg = usePublicConfig();
  const reach = BUSINESS.email ? <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> : <Link to="/contact">our Contact page</Link>;
  return (
    <LegalPage
      title="Refunds and cancellations"
      art="logout"
      updated={UPDATED}
      lede="How a project is called off, and how payments on older projects are refunded."
      sections={[
        {
          id: "new",
          title: "New projects",
          body: (
            <>
              <p>
                WorkHive doesn't take payment for new projects, so there is nothing for WorkHive to refund on them. While a project is <b>In progress</b>, the
                client or the freelancer can call it off with <b>Call it off</b> on the <Link to="/Dashboard">dashboard</Link>. It then shows Called off, and the job opens again.
              </p>
              <p>
                After the work is delivered, the client either marks the project complete or asks for changes. Any payment the client and freelancer arranged
                between themselves is for the two of them to settle; WorkHive can't refund it.
              </p>
            </>
          ),
        },
        {
          id: "which",
          title: "Which rules apply to your project",
          body: (
            <p>
              Older projects (from before 19 Dec 2026) are labelled “Older project (from before 19 Dec 2026)” on your dashboard, with statuses such as
              “Awaiting payment (older project)”, “Paid, in progress”, “Work sent”, “Completed (older project)” or “Refund requested”. The rest of this page is about them. New
              projects show In progress, Work delivered, Completed or Called off.
            </p>
          ),
        },
        {
          id: "steps",
          title: "Older projects: at each step",
          body: (
            <table>
              <thead>
                <tr>
                  <th scope="col">Where the older project is</th>
                  <th scope="col">What can happen</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Awaiting payment (older project)</td>
                  <td>
                    Either the client or the freelancer can call it off, and the job opens again. If a payment for it has already arrived, it can't be called off;
                    it moves to Paid, in progress and can be refunded as below.
                  </td>
                </tr>
                <tr>
                  <td>Paid, in progress</td>
                  <td>The client can take a full refund from their dashboard. The freelancer can also refund the client.</td>
                </tr>
                <tr>
                  <td>Work sent</td>
                  <td>
                    Only the freelancer can refund the client. If you're the client and you think the work doesn't match what was agreed, message the freelancer
                    first, then contact us.
                  </td>
                </tr>
                <tr>
                  <td>Completed (older project)</td>
                  <td>The client released the payment, so it can't be refunded through the site. Contact us if something went wrong.</td>
                </tr>
              </tbody>
            </table>
          ),
        },
        {
          id: "amount",
          title: "Older projects: how much is refunded",
          body: <p>A refund returns the full contract price the client paid. The platform fee is not kept on refunded contracts.</p>,
        },
        {
          id: "timing",
          title: "Older projects: how long it takes",
          body: (
            <p>
              Card, UPI and net banking payments are refunded through Razorpay to the same account or card they came from. We ask Razorpay for the refund straight away, and
              the project shows “Refund requested”; banks usually take 5 to 7 working days to show it. If it hasn't arrived after 10 working days, contact us with the project title.
            </p>
          ),
        },
        ...(cfg && cfg.payments.crypto
          ? [
              {
                id: "crypto",
                title: "Older projects: crypto payments",
                body: <p>Crypto payments are refunded by us by hand, in the coin you paid with, to an address you give us. Contact us to arrange it.</p>,
              },
            ]
          : []),
        {
          id: "disputes",
          title: "If you disagree",
          body: (
            <p>
              Talk it through in <Link to="/messages">Messages</Link> first; most problems are a misunderstanding about the scope. If that doesn't work, write to{" "}
              {reach} with the project title and what happened, and we'll look at the messages and the project history with both of you.
            </p>
          ),
        },
      ]}
    />
  );
};

export default RefundsPage;
