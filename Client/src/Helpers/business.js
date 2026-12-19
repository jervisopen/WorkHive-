// The business behind WorkHive, shown on the Contact, Terms, Privacy and Refunds pages and
// in the footer. Fill these in with real details; anything left empty is simply not shown.
export const BUSINESS = {
  brand: "WorkHive",
  legalName: "",        // the registered or legal name of the person or company running the site
  email: "",            // where people write for support, refunds and privacy requests
  phone: "",            // optional, e.g. "+91 98765 43210"
  address: "",          // optional postal address
  city: "",             // e.g. "Mumbai"
  state: "",            // e.g. "Maharashtra"; also sets the courts named in the Terms
  replyWithin: "2 working days", // how fast you promise to answer
};

export const operator = () => BUSINESS.legalName || BUSINESS.brand;
export const placeLine = () => [BUSINESS.address, BUSINESS.city, BUSINESS.state, "India"].filter(Boolean).join(", ");
export const UPDATED = "14 December 2026";
