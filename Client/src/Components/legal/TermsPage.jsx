import React from "react";
import { Link } from "react-router-dom";
import LegalPage from "./LegalPage";
import { BUSINESS, UPDATED, operator } from "../../Helpers/business";

// Terms written to match how the site works today. Have them checked by a lawyer before relying
// on them.
const TermsPage = () => {
  const reach = BUSINESS.email ? <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> : <Link to="/contact">our Contact page</Link>;
  const courts = BUSINESS.city ? `the courts at ${BUSINESS.city}${BUSINESS.state ? `, ${BUSINESS.state}` : ""}` : "the courts of India";
  return (
    <LegalPage
      title="Terms and conditions"
      art="job"
      updated={UPDATED}
      lede="The rules for using WorkHive, as a client or a freelancer."
      sections={[
        {
          id: "agree",
          title: "Agreeing to these terms",
          body: (
            <p>
              WorkHive is run by {operator()} (“we”, “us”). By creating an account or using the site you agree to these terms and to the{" "}
              <Link to="/privacy">privacy policy</Link>. If you don't agree, please don't use the site.
            </p>
          ),
        },
        {
          id: "role",
          title: "What we are, and aren't",
          body: (
            <p>
              We run a marketplace where clients and freelancers find each other, agree projects and talk. We are not a party to the agreement between a client
              and a freelancer, we don't employ freelancers, and we don't guarantee the quality of any work or the conduct of any user. Freelancers are
              independent and are responsible for their own taxes.
            </p>
          ),
        },
        {
          id: "accounts",
          title: "Your account",
          body: (
            <ul>
              <li>You must be 18 or over and able to enter a binding contract.</li>
              <li>Give true details and keep them up to date. Confirm your email when you sign up.</li>
              <li>Each account is either a client account or a freelancer account. One person may hold one of each, with a different email address and phone number for each.</li>
              <li>Keep your password private. You're responsible for what happens on your account.</li>
            </ul>
          ),
        },
        {
          id: "jobs",
          title: "Jobs and proposals",
          body: (
            <ul>
              <li>Clients must describe real work, with an honest budget and deadline. Jobs that are misleading, illegal or a way to collect personal data will be removed.</li>
              <li>Freelancers must describe their skills, experience and portfolio truthfully, and only propose on work they can do.</li>
              <li>When a client accepts a proposal, a project is created at the proposed price. Other proposals on that job are declined.</li>
              <li>
                The freelancer submits the work on the project, and the client either marks it complete or asks for changes. While a project is in progress,
                either of you can call it off.
              </li>
            </ul>
          ),
        },
        {
          id: "payments",
          title: "Payment and fees",
          body: (
            <>
              <ul>
                <li>WorkHive charges no fee for projects started now.</li>
                <li>
                  <b>Hired without paying through WorkHive:</b> how and when the client pays the freelancer is for the two of you to agree. Agree the price, how
                  payment will happen and who owns the work in writing, for example in Messages, before work starts. WorkHive doesn't process, hold or protect
                  those payments.
                </li>
                <li>
                  <b>Paid up front through WorkHive:</b> the client pays the whole price before work starts, through Razorpay or in crypto (USDC) through Coinbase, and WorkHive holds it. The
                  freelancer's advance (10 to 50%, set in their proposal) is released to them as soon as the payment is confirmed. The freelancer delivers the work as a link
                  the client can open straight away. The rest is released when the client approves the work, or automatically 7 days after the latest delivery
                  if the client neither approves nor asks for changes. The client can ask for changes as many times as needed; each request pauses automatic
                  release until the next delivery. A dispute freezes the held balance.
                </li>
                <li>
                  Before the work is delivered, the client can call the project off and get back everything except the advance. Until the rest is released, the
                  freelancer can refund the client in full, advance included. Refunds go back the way the client paid: through Razorpay to the original payment method, or in USDC through Coinbase.
                </li>
                <li>
                  <b>Disputes:</b> after the work is delivered and before the rest is released, either side can open a dispute and say what's wrong. The held
                  part is then frozen: nothing is released or refunded until it ends (on older deliveries that came with separate final files, those stay locked
                  too). Either side can offer a split, and if the other accepts,
                  it's carried out. If they don't agree within 7 days, WorkHive's admin decides how the held part is split, after reading the delivery, the
                  dispute and their messages about the job. The advance isn't part of a dispute. The decision and its reason are shown to both sides.
                </li>
                <li>
                  Payments run in test mode: Razorpay's test mode, and Coinbase's developer sandbox for crypto, where no real crypto moves. Crypto is priced
                  at a fixed demo rate. Releases are recorded on WorkHive; they aren't paid out to a bank account or wallet.
                </li>
              </ul>
              <h3>Older projects (from before 19 Dec 2026)</h3>
              <ul>
                <li>
                  Projects started before this change keep the terms they started with until they close. How a payment on one was handled depends on the
                  project: card, UPI and net banking payments were processed by Razorpay, whose terms also apply. On some, Razorpay held the freelancer's
                  share until the client released it; on others the payment went to WorkHive's own Razorpay account, or was test money (pretend money,
                  nothing charged). Each project's card on your dashboard says which. Releasing can't be undone.
                </li>
                <li>The platform fee recorded on an older project when it was agreed still applies to it.</li>
                <li>
                  Refunds and cancellations on older projects follow the <Link to="/refunds">refund and cancellation policy</Link>.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: "conduct",
          title: "What you mustn't do",
          body: (
            <ul>
              <li>Harass, threaten or abuse anyone, or send spam.</li>
              <li>Pretend to be someone else, or create fake profiles, jobs, proposals or reviews.</li>
              <li>Ask anyone for passwords, OTPs, UPI PINs or card details.</li>
              <li>Post anything illegal, or that infringes someone else's rights.</li>
              <li>Try to get into accounts, conversations or data that aren't yours, or interfere with the site.</li>
            </ul>
          ),
        },
        {
          id: "messages",
          title: "Messages, reports and blocking",
          body: (
            <p>
              Messages are private to the two people in a conversation. You can block someone or report a person, message or job. We may read the messages
              involved in a report or a dispute in order to deal with it.
            </p>
          ),
        },
        {
          id: "content",
          title: "Your content",
          body: (
            <p>
              You keep the rights to what you post: your profile, portfolio, jobs and messages. You let us show it on the site as needed to run the service. Who
              owns the work produced under a project is for the client and freelancer to agree with each other, in writing, before work starts. For older
              projects that took a payment, unless the two agreed otherwise, it passes to the client once the payment is released.
            </p>
          ),
        },
        {
          id: "ending",
          title: "Suspending or closing accounts",
          body: (
            <p>
              We may suspend or close an account that breaks these terms or puts other users at risk, and remove content that does. You can ask us to close your
              account at any time by writing to {reach}. Older projects with a payment that hasn't been released yet are finished or refunded under the refund policy first.
            </p>
          ),
        },
        {
          id: "liability",
          title: "Liability",
          body: (
            <p>
              We provide the site as it is. To the extent the law allows, we aren't liable for losses arising from a contract between users, from a user's
              conduct, or from the site being unavailable. Nothing in these terms limits liability that can't be limited by law.
            </p>
          ),
        },
        {
          id: "law",
          title: "Law and disputes",
          body: (
            <p>
              These terms are governed by the laws of India, and disputes are for {courts}. Before going to court, please write to {reach} so we can try to
              resolve it.
            </p>
          ),
        },
        {
          id: "changes",
          title: "Changes",
          body: <p>We may update these terms. We'll change the date at the top, and tell you about significant changes by email or on the site.</p>,
        },
      ]}
    />
  );
};

export default TermsPage;
