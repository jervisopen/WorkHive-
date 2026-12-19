// WorkHive payment cost model -- reproducible example costs.
// Run: node costs.mjs   (prints markdown tables)
// All rates come from provider pages accessed 19 Dec 2026 (see D-costs.md).
// COMMISSION = 10% is a TEST ASSUMPTION -- not an existing contractual rate.
// Rounding: every fee line rounded to paise (2 dp) half-up, as computed separately;
// providers may round differently (e.g. per settlement), so expect +/- a few paise.

const COMMISSION = 0.10; // TEST ASSUMPTION
const GST = 0.18;
const PRICES = [500, 1000, 2500, 5000, 10000];
const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
const fmt = (x) => (x === null ? "PCR" : r2(x).toFixed(2));

// --- Model definitions -------------------------------------------------------
// pg:        processing (platform) fee rate on the amount the client pays
// gstPgBase: rate on which GST is computed for the PG fee (Cashfree offer: GST on notional 1.95%)
// split:     split/route fee rate
// splitBase: "order" = on client amount, "transfer" = on amount transferred to freelancer
// payout:    fixed payout/vendor-settlement fee per job (0 = none published / PCR flagged in doc)
// gstExemptCardUpTo: Zoho -- no GST on domestic card txns up to Rs 2,000
// feeBearer: "workhive" (out of commission) or "freelancer" (freelancer is the merchant)
const models = [
  {
    id: "CF_STD", name: "Cashfree Easy Split -- standard price (PG 1.95% + split 0.20% + 18% GST)",
    rates: { UPI: 0.0195, CARD: 0.0195 }, split: 0.002, splitBase: "order", payout: 0, feeBearer: "workhive",
  },
  {
    id: "CF_STD_025", name: "Cashfree Easy Split -- standard, split at upper published 0.25% (sensitivity)",
    rates: { UPI: 0.0195, CARD: 0.0195 }, split: 0.0025, splitBase: "order", payout: 0, feeBearer: "workhive",
  },
  {
    id: "CF_OFFER", name: "Cashfree Easy Split -- 0% festive offer (PG fee 0, GST still on notional 1.95%; split 0.20% + GST ASSUMED NOT waived)",
    rates: { UPI: 0, CARD: 0 }, gstPgBase: { UPI: 0.0195, CARD: 0.0195 }, split: 0.002, splitBase: "order", payout: 0, feeBearer: "workhive",
  },
  {
    id: "PAYU", name: "PayU Split Settlements -- PG 2% cards (UPI price not published) + split fee NOT published (taken as 0, PCR) + GST",
    rates: { UPI: null, CARD: 0.02 }, split: 0, splitBase: "order", payout: 0, feeBearer: "workhive",
  },
  {
    id: "RZP_ROUTE", name: "Razorpay Route (IF eligible -- needs >Rs 40 lakh turnover) -- PG 2% (UPI too) + transfer 0.25% on transferred amount + GST",
    rates: { UPI: 0.02, CARD: 0.02 }, split: 0.0025, splitBase: "transfer", payout: 0, feeBearer: "workhive",
  },
  {
    id: "RZP_ROUTE_OFFER", name: "Razorpay Route (IF eligible) -- limited-time transfer fee 0.10% (no end date published) + PG 2% + GST",
    rates: { UPI: 0.02, CARD: 0.02 }, split: 0.001, splitBase: "transfer", payout: 0, feeBearer: "workhive",
  },
  {
    id: "ZOHO_BASE", name: "Baseline: freelancer is the merchant on own Zoho Payments account (UPI 0.5%, cards 2%, +GST; no GST on domestic cards <= Rs 2,000); freelancer then pays the 10% commission to WorkHive by UPI into WorkHive's own Zoho account (0.5% + GST borne by WorkHive)",
    rates: { UPI: 0.005, CARD: 0.02 }, split: 0, splitBase: "order", payout: 0, feeBearer: "freelancer",
    gstExemptCardUpTo: 2000, commissionCollectRate: 0.005,
  },
];

function compute(m, P, method) {
  const pgRate = m.rates[method];
  if (pgRate === null) return null;
  const pgFee = r2(P * pgRate);
  const gstPgBase = m.gstPgBase ? m.gstPgBase[method] : pgRate;
  let gstOnPg = r2(P * gstPgBase * GST);
  if (m.gstExemptCardUpTo && method === "CARD" && P <= m.gstExemptCardUpTo) gstOnPg = 0;
  const commission = r2(P * COMMISSION);
  const freelancerGross = r2(P - commission);
  const splitBaseAmt = m.splitBase === "transfer" ? freelancerGross : P;
  const splitFee = r2(splitBaseAmt * m.split);
  const gstOnSplit = r2(splitFee * GST);
  const payout = m.payout;
  const gst = r2(gstOnPg + gstOnSplit);
  const providerTotal = r2(pgFee + splitFee + gst + payout);

  let workhiveNet, freelancerNet, extraNote = "";
  if (m.feeBearer === "workhive") {
    workhiveNet = r2(commission - providerTotal);
    freelancerNet = freelancerGross;
  } else {
    // freelancer bears own gateway fees; WorkHive pays a fee to collect its commission
    freelancerNet = r2(P - providerTotal - commission);
    const cFee = r2(commission * m.commissionCollectRate);
    const cGst = r2(cFee * GST);
    workhiveNet = r2(commission - cFee - cGst);
    extraNote = `commission-collection fee ${fmt(cFee + cGst)}`;
  }
  return { P, method, client: P, pgFee, splitFee, gst, payout, providerTotal, commission, freelancerGross, workhiveNet, freelancerNet,
    effPct: r2((providerTotal / P) * 100), extraNote };
}

// Alternative allocation: provider fee + GST passed to the client as a convenience fee (cards only).
// Gross-up so that after provider fees the platform still has exactly P.
function grossUp(m, P) {
  const method = "CARD";
  const pg = m.rates[method];
  if (pg === null) return null;
  const gstBase = m.gstPgBase ? m.gstPgBase[method] : pg;
  const pgAll = pg + gstBase * GST; // fee+GST per rupee of client amount
  const commission = P * COMMISSION;
  let X;
  if (m.splitBase === "transfer") {
    X = (P + m.split * (1 + GST) * (P - commission) + m.payout) / (1 - pgAll);
  } else {
    X = (P + m.payout) / (1 - pgAll - m.split * (1 + GST));
  }
  // iterate once on rounded figures so the paise reconcile
  X = r2(X);
  const pgFee = r2(X * pg);
  let gst = r2(X * gstBase * GST);
  const splitBaseAmt = m.splitBase === "transfer" ? r2(P - commission) : X;
  const splitFee = r2(splitBaseAmt * m.split);
  gst = r2(gst + r2(splitFee * GST));
  const providerTotal = r2(pgFee + splitFee + gst + m.payout);
  return { P, client: X, convFee: r2(X - P), pgFee, splitFee, gst, providerTotal,
    commission: r2(commission), workhiveNet: r2(X - providerTotal - (P - commission)), freelancerNet: r2(P - commission) };
}

// --- Output ------------------------------------------------------------------
const out = [];
out.push(`WorkHive commission = ${COMMISSION * 100}% of P -- TEST ASSUMPTION, not an existing contractual rate.\n`);
out.push(`Allocation A (main): client pays P; provider fees + GST borne by WorkHive out of its commission (except baseline, where the freelancer is the merchant).\n`);
for (const m of models) {
  out.push(`\n#### ${m.id}: ${m.name}\n`);
  out.push(`| P (Rs) | Method | Client pays | Processing fee | Split/route fee | GST 18% on provider fees | Payout fee | Total provider cost | Eff. % of P | WorkHive commission (gross) | Freelancer amount (gross) | Net to WorkHive | Net to freelancer |`);
  out.push(`|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|`);
  for (const P of PRICES) for (const method of ["UPI", "CARD"]) {
    const c = compute(m, P, method);
    const label = method === "UPI" ? "UPI" : "Domestic debit/credit card";
    if (!c) { out.push(`| ${P} | ${label} | ${P.toFixed(2)} | PCR | PCR | PCR | PCR | PCR | PCR | ${fmt(P * COMMISSION)} | ${fmt(P - P * COMMISSION)} | PCR | PCR |`); continue; }
    out.push(`| ${P} | ${label} | ${fmt(c.client)} | ${fmt(c.pgFee)} | ${fmt(c.splitFee)} | ${fmt(c.gst)} | ${fmt(c.payout)} | ${fmt(c.providerTotal)} | ${c.effPct.toFixed(2)}% | ${fmt(c.commission)} | ${fmt(c.freelancerGross)} | ${fmt(c.workhiveNet)}${c.extraNote ? " (after " + c.extraNote + ")" : ""} | ${fmt(c.freelancerNet)} |`);
  }
}

out.push(`\n### Allocation B (alternative): provider fee + GST added to the client's bill as a convenience fee -- domestic CARDS only (see doc for UPI caveat)\n`);
out.push(`| Model | P (Rs) | Client pays | Convenience fee | Processing fee | Split/route fee | GST | Total provider cost | WorkHive commission | Net to WorkHive | Net to freelancer |`);
out.push(`|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|`);
for (const m of models.filter((x) => x.feeBearer === "workhive" && x.id !== "CF_STD_025")) {
  for (const P of PRICES) {
    const g = grossUp(m, P);
    if (!g) continue;
    out.push(`| ${m.id} | ${P} | ${fmt(g.client)} | ${fmt(g.convFee)} | ${fmt(g.pgFee)} | ${fmt(g.splitFee)} | ${fmt(g.gst)} | ${fmt(g.providerTotal)} | ${fmt(g.commission)} | ${fmt(g.workhiveNet)} | ${fmt(g.freelancerNet)} |`);
  }
}

out.push(`\n### Possible statutory deductions -- CONFIRM WITH A CA (not provider fees; shown separately)\n`);
out.push(`| P (Rs) | GST TCS s.52 CGST @0.5% of net taxable value (if applicable) | Income-tax TDS on e-commerce @0.1% (s.194-O, or its successor provision) (if applicable) | Freelancer net if both applied (Allocation A, Cashfree std) |`);
out.push(`|---:|---:|---:|---:|`);
for (const P of PRICES) {
  const tcs = r2(P * 0.005), tds = r2(P * 0.001);
  const c = compute(models[0], P, "UPI");
  out.push(`| ${P} | ${fmt(tcs)} | ${fmt(tds)} | ${fmt(c.freelancerNet - tcs - tds)} |`);
}
console.log(out.join("\n"));
