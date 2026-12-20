import React from "react";
import { Link } from "react-router-dom";
import LegalPage from "./LegalPage";
import { BUSINESS, UPDATED, operator } from "../../Helpers/business";

// Written from what the code actually stores and sends (Server/model, Server/lib, public/index.html).
const PrivacyPage = () => {
  const reach = BUSINESS.email ? <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> : <Link to="/contact">our Contact page</Link>;
  return (
    <LegalPage
      title="Privacy policy"
      art="profile"
      updated={UPDATED}
      lede="What we collect, why, who it goes to, what other people can see, and how to have it changed or deleted."
      sections={[
        {
          id: "who",
          title: "Who we are",
          body: (
            <p>
              WorkHive is run by {operator()}, which decides how your personal data is used on this site. For anything about your data, write to {reach}.
            </p>
          ),
        },
        {
          id: "collect",
          title: "What we collect",
          body: (
            <>
              <h3>Your account</h3>
              <ul>
                <li>Your name, email address, phone number and whether you joined as a client or a freelancer.</li>
                <li>Your password, stored only as a one-way hash. Nobody at WorkHive can read it.</li>
                <li>The 6-digit email confirmation code, stored as a hash and deleted once used or after 10 minutes.</li>
              </ul>
              <h3>Your profile</h3>
              <ul>
                <li>What you choose to add: headline, about, location, time zone, languages, skills, rate, availability, portfolio, experience, education and certifications, or your company's name, industry, size and website.</li>
              </ul>
              <h3>What you do on the site</h3>
              <ul>
                <li>Jobs you post, proposals you send or receive, projects, and their history, including the notes sent with delivered work and change requests.</li>
                <li>Messages you send and receive, when they were read, and any blocks or reports you make.</li>
                <li>
                  Questions you ask Bee, the help assistant. We don't store them: the conversation stays in your browser tab until you close it, and each question
                  is sent to the AI service below to write the answer. We count questions per hour to stop overuse.
                </li>
                <li>If you have a wallet from older test-money projects, its withdrawals: the amount and a masked destination (the last four digits of an account, part of a UPI ID or address).</li>
              </ul>
              <h3>Payments on older projects</h3>
              <ul>
                <li>
                  On new pay-up-front projects (test mode), card and UPI details go straight to Razorpay and crypto payments go through Coinbase; we never see or
                  store card, bank or wallet details. Projects hired without paying through WorkHive take no payment at all.
                </li>
                <li>
                  For older projects that took a payment: card, UPI and bank details entered at checkout went straight to Razorpay, and we never saw or stored
                  them. We keep Razorpay's order, payment, transfer and refund references, and each older project's payment status.
                </li>
                <li>
                  If you set up a payout account for older projects, your legal name, address, bank account number and IFSC were sent to Razorpay to create it.
                  We keep only the last four digits of the account number and Razorpay's account reference.
                </li>
              </ul>
              <h3>Technical</h3>
              <ul>
                <li>A login cookie that keeps you signed in for up to 30 days. It can't be read by scripts on the page.</li>
                <li>Your day or night theme choice, saved in your browser.</li>
                <li>A count of recent wrong passwords on your account, used to pause log-in after too many.</li>
              </ul>
            </>
          ),
        },
        {
          id: "why",
          title: "Why we use it",
          body: (
            <ul>
              <li>To run your account and keep it secure.</li>
              <li>To show your profile, jobs and proposals to the people you're working with.</li>
              <li>To deliver messages and show who has read them.</li>
              <li>For projects paid through WorkHive: to take, hold, release and refund their payments, and to keep their records.</li>
              <li>
                To decide a dispute on a project paid up front: WorkHive's admin reads the project's delivery (the final files included), the dispute, the offers
                and the two people's messages about that job.
              </li>
              <li>For older projects that took a payment: to finish releasing or refunding their payments, and to keep their records.</li>
              <li>To send account emails, such as your confirmation code. We don't send marketing emails.</li>
              <li>To look into reports of spam, scams or abuse.</li>
            </ul>
          ),
        },
        {
          id: "public",
          title: "What other people can see",
          body: (
            <>
              <p>
                Your public profile shows your name, the profile details you added, when you joined, and figures counted from the site (jobs posted, people hired,
                finished projects). It also shows which checks you've passed, such as a confirmed email.
              </p>
              <p>
                <b>Your email address and phone number are never shown</b> on your profile, in job listings or in Find freelancers. Messages are visible only to the
                two people in the conversation, and to WorkHive's admin when one of them opens a dispute on the project they're about.
              </p>
            </>
          ),
        },
        {
          id: "share",
          title: "Who we share it with",
          body: (
            <>
              <p>We don't sell your data or use advertising trackers. We use these services to run the site, and each gets only what its job needs:</p>
              <ul>
                <li>
                  <b>Razorpay</b>: card, UPI and net banking payments and refunds on projects paid up front (in test mode), and payments, refunds and
                  payouts on older projects that took a payment.
                </li>
                <li>
                  <b>Coinbase (its developer sandbox)</b>: crypto payments and refunds on projects paid up front, in test mode. It gets the amount and a
                  WorkHive reference for the invoice, never your name, email or other details.
                </li>
                <li>
                  <b>MongoDB Atlas</b>: stores the site's database.
                </li>
                <li>
                  <b>Vercel</b>: hosts the website and its server.
                </li>
                <li>
                  <b>Brevo</b>: sends account emails.
                </li>
                <li>
                  <b>NOWPayments</b>: crypto payments on older projects, only where crypto was chosen.
                </li>
                <li>
                  <b>NVIDIA (the NIM API)</b>: writes Bee's answers, only when you ask Bee a question. It receives the question and the earlier messages in
                  that chat, so don't put personal details in them.
                </li>
                <li>
                  <b>Google Fonts and public file servers</b> (cdnjs.cloudflare.com, unpkg.com, code.jquery.com, kit.fontawesome.com and unicons.iconscout.com):
                  fonts, icons and style files your browser downloads, which means they see your IP address.
                </li>
              </ul>
              <p>We may also share data when the law requires it.</p>
            </>
          ),
        },
        {
          id: "keep",
          title: "How long we keep it",
          body: (
            <p>
              We keep your data while your account is open. When you delete your account, we remove your profile, name, email, phone number and photo straight
              away. We keep project and payment records for as long as tax and accounting law requires, shown to the other person under "Deleted user", and
              messages that are part of a reported problem until it's resolved.
            </p>
          ),
        },
        {
          id: "rights",
          title: "Your rights",
          body: (
            <>
              <p>
                Under India's Digital Personal Data Protection Act, 2023, you can ask us for a summary of the data we hold about you, ask us to correct or complete
                it, and ask us to erase it. You can edit most of your profile, and delete your account, yourself on the <Link to="/profile">Profile</Link> page. For
                anything else, write to {reach} from your account's email address.
              </p>
              <p>If you're not satisfied with our answer, you can complain to the Data Protection Board of India.</p>
            </>
          ),
        },
        {
          id: "security",
          title: "Security",
          body: (
            <p>
              The site runs over HTTPS, passwords are hashed, log-in pauses after repeated wrong passwords, and only the people in a conversation or project can
              open it. No system is perfectly secure; if we learn of a breach affecting you, we will tell you as the law requires.
            </p>
          ),
        },
        {
          id: "age",
          title: "Age",
          body: <p>WorkHive is for people aged 18 or over.</p>,
        },
        {
          id: "changes",
          title: "Changes to this policy",
          body: <p>If we change this policy, we'll update the date at the top. For a significant change, we'll tell you by email or on the site.</p>,
        },
      ]}
    />
  );
};

export default PrivacyPage;
