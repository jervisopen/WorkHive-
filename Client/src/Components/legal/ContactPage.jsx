import React from "react";
import { Link } from "react-router-dom";
import { FiMail, FiPhone, FiMapPin } from "react-icons/fi";
import LegalPage from "./LegalPage";
import SupportForm from "./SupportForm";
import { BUSINESS, operator, placeLine } from "../../Helpers/business";

const ContactPage = () => {
  const hasAny = BUSINESS.email || BUSINESS.phone;
  return (
    <LegalPage title="Contact us" art="hired" lede="Questions about a job, a project, an older payment or refund, or your account: we're here.">
      <section>
        <h2>Write to us</h2>
        {hasAny ? (
          <ul className="contact-list" style={{ listStyle: "none", padding: 0 }}>
            {BUSINESS.email && (
              <li>
                <FiMail aria-hidden /> <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>
              </li>
            )}
            {BUSINESS.phone && (
              <li>
                <FiPhone aria-hidden /> <a href={`tel:${BUSINESS.phone.replace(/\s/g, "")}`}>{BUSINESS.phone}</a>
              </li>
            )}
            {(BUSINESS.address || BUSINESS.city) && (
              <li>
                <FiMapPin aria-hidden /> {operator()}, {placeLine()}
              </li>
            )}
          </ul>
        ) : null}
        <SupportForm />
        {BUSINESS.replyWithin && hasAny && <p>We answer within {BUSINESS.replyWithin}.</p>}
      </section>
      <section>
        <h2>To help us help you</h2>
        <ul>
          <li>Write while signed in to the account it's about; we answer at that account's email address.</li>
          <li>For a project, include its title. For a payment or refund on an older project, also include the date you paid.</li>
          <li>
            To report a person or a message, you can also use <b>Report</b> in the conversation on the <Link to="/messages">Messages</Link> page.
          </li>
        </ul>
      </section>
      <section>
        <h2>Keep your codes to yourself</h2>
        <p>
          We will never ask for your password, OTP, UPI PIN or card details by email, phone or message. The only way to pay through WorkHive is the “Pay” button on
          a pay-up-front project, so any other request to pay WorkHive isn't from us. If someone asks you for any of these, report them.
        </p>
      </section>
    </LegalPage>
  );
};

export default ContactPage;
