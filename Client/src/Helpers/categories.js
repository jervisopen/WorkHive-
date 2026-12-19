import { PxWriting, PxProgramming, PxAdmin, PxDesign, PxBusiness, PxMarketing, PxOthers } from "../pixel/icons";

// The job categories WorkHive uses (same list the Find Jobs filter offers).
export const CATEGORIES = [
  { name: "Writing & Translation", Icon: PxWriting },
  { name: "Programming & Development", Icon: PxProgramming },
  { name: "Administrative & Secretarial", Icon: PxAdmin },
  { name: "Design & Art", Icon: PxDesign },
  { name: "Business & Finance", Icon: PxBusiness },
  { name: "Sales & Marketing", Icon: PxMarketing },
  { name: "Others", Icon: PxOthers },
];

// Jobs store category as free text; compare loosely so " Design & Art" still matches.
export const sameCategory = (a, b) =>
  (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();

// Newest first: prefer the server's createdAt, fall back to the job's own date.
export const jobTime = (job) => {
  const t = Date.parse(job.createdAt || job.date || "");
  return Number.isNaN(t) ? 0 : t;
};

export const formatDate = (job) => {
  const t = jobTime(job);
  if (!t) return job.date || "";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(t);
};

export const formatPrice = (price) => {
  if (price === undefined || price === null || String(price).trim() === "") return "";
  const n = Number(String(price).replace(/[^\d.]/g, ""));
  if (!n) return String(price);
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
};
