import React from "react";
import { Link } from "react-router-dom";
import LegalPage from "./LegalPage";
import { BUSINESS, operator, placeLine } from "../../Helpers/business";

// The project steps and labels here match the dashboard: In progress -> Work delivered -> Completed.
const AboutPage = () => (
  <LegalPage
    title="About WorkHive"
    art="people"
    lede="A marketplace where clients post work, freelancers send proposals, and the two of you take a project from hire to done."
    sections={[
      {
        id: "what",
        title: "What WorkHive is",
        body: (
          <>
            <p>
              WorkHive is an online marketplace for freelance work in India. Clients post jobs with a description, budget and deadline. Freelancers build a
              profile with their skills, rate and portfolio, and send proposals on the jobs that fit them.
            </p>
            <p>
              WorkHive is run by {operator()}
              {placeLine() !== "India" ? `, ${placeLine()}` : ""}. We provide the website, the job board, messaging and a simple way to track each project.
              A client can hire without paying through WorkHive, or pay up front: then WorkHive holds the payment and releases it to the freelancer as the work is
              approved. Payments currently run in test mode, so no real money moves. We are not an employer or agency: each project is an agreement between the
              client and the freelancer.
            </p>
          </>
        ),
      },
      {
        id: "how",
        title: "How a project works",
        body: (
          <ol className="steps">
            <li>A client posts a job on the board.</li>
            <li>Freelancers send proposals with their price and timeline. Both sides can message each other.</li>
            <li>
              The client accepts one proposal. They can hire without paying through WorkHive, or pay the whole price up front through WorkHive: then the
              freelancer's advance (10 to 50%, set in their proposal) is released as soon as the client pays, and the rest when the client approves the work,
              or automatically 7 days after it's delivered.
            </li>
            <li>
              The freelancer does the work, then uses <b>Submit the work</b> on the project, with links to the work and a note. It now shows <b>Work delivered</b>.
            </li>
            <li>
              The client reviews it and presses <b>Mark complete</b>, and the project shows <b>Completed</b>. If something needs fixing, the client uses{" "}
              <b>Ask for changes</b> instead, and the project goes back to In progress.
            </li>
          </ol>
        ),
      },
      {
        id: "cost",
        title: "What it costs",
        body: (
          <p>
            Joining, posting jobs, sending proposals, messaging and running a project are free. WorkHive charges nothing for new projects. See{" "}
            <Link to="/pricing">Pricing</Link>.
          </p>
        ),
      },
      {
        id: "faq",
        title: "Common questions",
        body: (
          <>
            <h3>My proposal was accepted. What do I do next?</h3>
            <p>
              Your proposal shows “Hired” and the project appears on your <Link to="/Dashboard?tab=working">dashboard</Link> as In progress. There's no payment
              step to wait for. Agree the details with the client in <Link to="/messages">Messages</Link>, do the work, then submit it from the project.
            </p>
            <h3>Where do I submit my work?</h3>
            <p>
              On your <Link to="/Dashboard?tab=working">dashboard</Link>, open the project and use <b>Submit the work</b>. Write a note saying what you
              delivered, and add up to 5 links to the work: a Google Drive or Dropbox folder, a GitHub repo, a Figma file or a live site. WorkHive doesn't host
              files, so set each link's sharing so the client can open it.
            </p>
            <h3>How do I mark a project complete?</h3>
            <p>
              If you're the client: once the project shows Work delivered, open it on your <Link to="/Dashboard">dashboard</Link>, read the note, press{" "}
              <b>Mark complete</b> and confirm. Only the client can do this, and only after the work has been delivered. Not happy yet? Use{" "}
              <b>Ask for changes</b>.
            </p>
            <h3>Do I have to deposit money before work starts?</h3>
            <p>
              Only if you choose to pay up front. With “Hire without paying through WorkHive” there's no deposit and no pay button; the agreed price is shown
              for reference. With pay up front, the client pays the whole price first and WorkHive holds it. The freelancer's advance is released straight away,
              and the rest when the client approves the work, or automatically 7 days after the latest delivery if the client doesn't approve or ask for changes.
              Payments currently run in test mode. See <Link to="/pricing">Pricing</Link>.
            </p>
            <h3>If I pay here, who receives the money?</h3>
            <p>
              On a pay-up-front project, the client pays with the “Pay” button on the project (Razorpay's checkout, or crypto through Coinbase), WorkHive holds
              the money, and it goes to the freelancer as described above, or back to the client if it's refunded. These payments currently run in test mode. On a
              project hired without paying through WorkHive, nothing is paid on the site: how and when the client pays is for the two of you to agree in writing
              before work starts. If anyone asks you to pay WorkHive any other way, or for a password, code or PIN, don't, and <Link to="/contact">tell us</Link>.
            </p>
            <h3>What happens to a payment from an older project?</h3>
            <p>
              Projects started before this change (19 Dec 2026) keep working as they did until they close: a payment on one can still be released or
              refunded under the <Link to="/refunds">refund and cancellation policy</Link>. You can tell them apart on your dashboard: they're labelled “Older
              project (from before 19 Dec 2026)” and show statuses like “Paid, in progress” or “Awaiting payment (older project)”. New projects show In progress,
              Work delivered and Completed. For a question about a particular payment, <Link to="/contact">contact us</Link> with the project title.
            </p>
          </>
        ),
      },
      {
        id: "contact",
        title: "Get in touch",
        body: (
          <p>
            Questions, problems or feedback: see the <Link to="/contact">Contact page</Link>
            {BUSINESS.email ? (
              <>
                {" "}
                or write to <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>
              </>
            ) : null}
            .
          </p>
        ),
      },
    ]}
  />
);

export default AboutPage;
