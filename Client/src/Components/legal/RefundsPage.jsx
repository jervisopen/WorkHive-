import React from "react";
import { Link } from "react-router-dom";
import LegalPage, { usePublicConfig } from "./LegalPage";
import { BUSINESS, UPDATED } from "../../Helpers/business";

// New projects: hired without paying through WorkHive (nothing to refund), or paid up front (refunds through Razorpay).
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
      lede="How a project is called off and refunded: first for projects started now, then for older projects from before 19 Dec 2026."
      sections={[
        {
          id: "new",
          title: "New projects",
          body: (
            <>
              <p>
                This section covers every project started now. Payments currently run in test mode (Razorpay's test mode and Coinbase's sandbox), so a refund
                returns test money.
              </p>
              <h3>Paid up front through WorkHive</h3>
              <p>
                Before the work is delivered, the client can use <b>Call off the project</b> and gets back everything except the freelancer's advance, which
                stays with the freelancer. Until the rest of the payment is released, the freelancer can use <b>Call off and refund in full</b>, which returns
                everything, advance included. Once the client approves the work, or 7 days after delivery with no answer, the payment is released and can't be
                refunded here. If there's a disagreement after delivery, either side can open a dispute instead: the two of them can agree a split, or WorkHive
                decides after 7 days, and the client's part is refunded. Crypto payments are refunded in USDC through Coinbase's sandbox straight away. Other refunds go back through Razorpay to the original payment method; banks usually take 5 to 7 working days after Razorpay processes
                them.
              </p>
              <h3>Hired without paying through WorkHive</h3>
              <p>
                WorkHive takes no payment on these projects, so there is nothing for WorkHive to refund on them. While a project is <b>In progress</b>, the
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
              Projects started now follow “New projects” above. Only older projects (from before 19 Dec 2026) follow the rest of this page; they're labelled
              “Older project (from before 19 Dec 2026)” on your dashboard, with statuses such as “Awaiting payment (older project)”, “Paid, in progress”,
              “Work sent”, “Completed (older project)” or “Refund requested”.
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
