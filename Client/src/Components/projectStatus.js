// How a contract's status reads to people, in one place for the dashboard and the messages list.
// New projects (flow 'direct') carry no money through WorkHive: active -> delivered -> completed.
// Older projects (from before 19 Dec 2026) keep their own payment statuses until they close.
// Wording rule: say only what a provider has confirmed. No "escrow", no "paid out" without a settlement.

export const STATUS = {
  // new projects
  offered: { label: "Offer waiting", tone: "wait" },
  active: { label: "In progress", tone: "wait" },
  delivered: { label: "Work delivered", tone: "wait" },
  completed: { label: "Completed", tone: "done" },
  cancelled: { label: "Called off", tone: "off" },
  // older projects (from before 19 Dec 2026)
  awaiting_payment: { label: "Awaiting payment (older project)", tone: "wait" },
  in_escrow: { label: "Paid, in progress", tone: "wait" },
  submitted: { label: "Work sent", tone: "wait" },
  released: { label: "Completed (older project)", tone: "done" },
  refunded: { label: "Refund requested", tone: "off" },
};

export const statusLabel = (s) => (STATUS[s] ? STATUS[s].label : s ? String(s).replace(/_/g, " ") : "");

const LEGACY_STATUSES = ["awaiting_payment", "in_escrow", "submitted", "released", "refunded"];

// The server says whether a contract is an older escrow one (`legacy`). If it doesn't (an older
// server), or a status only escrow projects have shows up, treat it as older: a project that may
// hold money must never look like an ordinary unpaid one.
export const isLegacy = (c) => {
  if (!c) return false;
  if (LEGACY_STATUSES.includes(c.status)) return true;
  if (typeof c.legacy === "boolean") return c.legacy;
  return c.flow !== "direct" && Boolean(c.method || c.escrow);
};

// Still under way (not finished, refunded or called off).
export const OPEN = ["offered", "active", "delivered", "awaiting_payment", "in_escrow", "submitted"];
export const DONE = ["completed", "released"];

// Where an older project's money went, so its wording stays true:
//   'test'    pretend money, kept by WorkHive's test-money wallet
//   'route'   paid to WorkHive's Razorpay account with the freelancer's share on hold until release
//   'tracked' paid to WorkHive's own Razorpay account; any payout is settled by WorkHive by hand
//   'crypto'  paid to WorkHive through the crypto checkout; any payout is settled by hand
// An unpaid one has no mode yet, so the dashboard's current setting decides.
export const moneyMode = (c, config = {}) => {
  if (c.method === "test" || c.escrow === "test") return "test";
  if (c.method === "crypto") return "crypto";
  const e = c.escrow || config.escrow;
  return e === "route" ? "route" : "tracked";
};
