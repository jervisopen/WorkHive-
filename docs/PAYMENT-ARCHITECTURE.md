# WorkHive: payment architecture research and provider eligibility audit

**Date:** 19 December 2026. Every source below was accessed on that date.

**What this is:** research, not legal or tax advice. **Nothing was implemented.** The Razorpay integration is unchanged, and no payment, payout, refund, sign-up, email or production change was made.

**How it was done:**
- **Agent A, codebase inspector:** read every server and client file involved in payments.
- **Agent B, India regulatory researcher:** RBI, NPCI, GST, Income-tax, consumer and labour law.
- **Agent C, payment provider researcher:** 14 providers checked against their official docs.
- **Agent D, commercial analyst:** published prices, plus a reproducible cost script.
- **Agent E, payment architect:** read A to D and designed the models and the system.
- **Me (the lead):**
  - walked the local site as a test client and a test freelancer;
  - checked the agents' figures;
  - settled conflicts between agents (Section I.4);
  - wrote this report.

**Labels:**

| Label | Meaning |
|---|---|
| **VERIFIED** | Read on an official page (linked). |
| **PCR** | Provider confirmation required: not public, so get it **in writing** from the provider's compliance team. |
| **UNVERIFIED** | Inference, a secondary source, or a page that would not load. |

Regulatory points also carry one of these tags:

| Tag | Meaning |
|---|---|
| **[REG]** | A confirmed regulatory requirement. |
| **[PROV]** | A provider's own policy. |
| **[TAX]** | A tax implication. |
| **[COMM]** | A commercial recommendation. |
| **[OPEN]** | An unresolved legal question. |

**Full working notes, with every citation:** [docs/payment-research/](payment-research/)
- `A-codebase.md`
- `B-regulation.md`
- `C-providers.md`
- `D-costs.md` (with `costs.mjs`, `costs-output.md` and `f1costs.mjs`)
- `E-architecture.md`

---

## The answer in one page

1. **You can run WorkHive as an individual or sole proprietor.** No Indian rule requires a marketplace to be a company. [REG]
   - The 2020 e-commerce rule that did was replaced on 17 May 2021.
   - Only a **payment aggregator** must be a company (₹15 crore net worth, rising to ₹25 crore).
2. **You must never hold client money.** Collecting clients' money and paying freelancers from it is payment aggregation. [REG]
   - Doing that without RBI authorisation is an offence: PSS Act 2007 s.4, punishable under s.26 by up to 10 years and a ₹1 crore fine.
   - This rules out a personal or current account as a pass-through.
   - It also rules out a real-money WorkHive wallet.
3. **The RBI Payment Aggregator Master Direction was updated on 11 Nov 2026.** The ₹40 lakh rule did not change. [REG] (https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12896)
   - An aggregator may pay a **third party** (your freelancer) on a marketplace's instruction only if the marketplace's annual turnover is **above ₹40 lakh** (or exports above ₹5 lakh). This is Table 1, permitted debit (iv).
   - A new individual marketplace cannot meet that.
   - This is why Razorpay Route, and Zoho's split product, are closed to you. Both publish the rule. (VERIFIED)
4. **Two lawful routes keep payments inside WorkHive today:**
   - **Model D: freelancers become the payment company's own merchants** ("child merchants"), with a split and a hold, from WorkHive's checkout.
     - This gives you everything you asked for: one checkout, your commission taken automatically, and the freelancer's share held until approval.
     - **Whether the ₹40 lakh rule still applies to it is the one open question.** Only the provider can answer it, plus a lawyer. [OPEN] [PCR]
     - **PayU is the strongest candidate:** individual child merchants, and money held until WorkHive calls a release API.
   - **Model F1: each freelancer is the merchant** on their own account, created through a provider's **partner** programme (Cashfree Embedded Payments or Razorpay Partners).
     - The client still pays inside WorkHive's checkout, and the provider settles straight to the freelancer.
     - There is **no hold**, and WorkHive's fee is a separate charge to WorkHive's own account.
     - This is the cleanest legally. Whether an individual can be a partner is PCR.
5. **Pay per milestone (Model C) on top of D or F1.** This is the honest substitute for escrow: each payment is small, and the money risk at any moment is one milestone.
6. **Don't use Model E (WorkHive as the seller who subcontracts).** It is legal only if genuine, and it puts the following on you: GST on the full project value, consumer liability for the work, working-capital risk, and a "disguised aggregator" risk.
7. **Recommendation:**
   - Build the provider-agnostic foundation (milestones, contract acceptance, payment records, webhooks, audit, admin, reconciliation) against a **fake provider and the Cashfree sandbox**.
   - Send the Section J questions to **PayU, Cashfree, Razorpay and Pine Labs** now.
   - Then switch on **C + D + B with PayU** if PayU confirms the child-merchant route in writing; otherwise **C + F1** with whichever partner programme accepts you.
   - Nothing goes live without your approval.
   - Estimated effort to a closed live pilot: **about 48 to 68 developer-days**, plus provider approval time.
8. **Cost per ₹10,000 job** (10% commission is a test assumption; see Section F for the method):

   | Provider and model | Provider cost (fee + GST) | WorkHive keeps of its ₹1,000 | Freelancer receives |
   |---|---|---|---|
   | Cashfree Easy Split, standard | ₹253.70 (2.54%) | ₹746.30 | ₹9,000 |
   | Cashfree Easy Split, 0% offer | ₹58.70 | ₹941.30 | ₹9,000 |
   | PayU split (cards) | about ₹236 (2.36%) + unpublished split fee | about ₹764 | ₹9,000 |

   - Every shortlisted provider charges **₹0 setup and ₹0 annual fee.** (VERIFIED)

---

## Section A: How WorkHive works today, and how payments are shown

### A.1 What I saw logged in (local site, test accounts, 19 Dec 2026)

I logged in as a test freelancer and a test client on the local copy (`localhost:3000`, test database). No real accounts were used.

**Freelancer:**
- Find jobs: a filterable board.
- Dashboard:
  - stats: proposals waiting, active projects, awaiting review, completed;
  - a **Projects** tab with one card per project;
  - a **Proposals sent** tab.
- Each new project card shows:
  - the status (*In progress*, *Work delivered*, *Completed* or *Called off*);
  - the **Agreed price**;
  - the line *"No payment is taken through WorkHive for this project."*;
  - a 3-step track (Hired → Work delivered → Completed), **Submit the work** (a note only), **Message**, **Call it off** and **History**.
- Profile: portfolio, experience, education, certifications, and delete account. There is no résumé upload.
- **There is no earnings, payment-status or withdrawal screen for new projects.**

**Client:**
- Dashboard:
  - stats: open jobs, proposals to review, active projects, completed;
  - a **Projects** tab;
  - a **Your jobs** tab: each job with its proposals (price, cover letter, profile glance, **Hire**, Message, Close job).
- Hiring starts the project at once, with no payment.
- The client then waits for delivery and can **Ask for changes** or **Mark complete**.
- Older escrow contracts show *"Older project from when WorkHive used escrow."* with their old steps.

**Pricing page:** "Free to join, free to post, free to propose, and nothing charged on new projects. … WorkHive doesn't process, hold or protect those payments."

**Not inspected live in this pass:**
- the old Razorpay checkout for an unpaid older contract (I ran it with a Razorpay **test** card earlier in this session, and it worked);
- the test-money wallet screen. The test freelancer has no wallet history, so the screen is hidden.

### A.2 Architecture (from Agent A, with file references in `payment-research/A-codebase.md`)

**Stack:**
- **Front end:** Create React App with React 18, styled-components and react-router 6.
- **Back end:** Express and Mongoose, deployed on Vercel under `/api`, with MongoDB Atlas.
- **Auth:** JWT in an httpOnly cookie; email-code sign-up; lockout after failed logins.
- **Roles:** `client` or `freelancer`, fixed at sign-up and checked on the server.
- **No admin role exists.**

**Data:**

| Collection | What it holds |
|---|---|
| Users | Includes `payout` (an old Razorpay linked account) and `wallet` (test numbers). |
| Jobs | Posted jobs. |
| Proposals | Freelancers' proposals. |
| Contracts | One per hire, with embedded `razorpay`, `crypto`, `payout` and `events` fields. |
| WalletEntry | Test-money wallet entries. |
| Conversation, Message, Report | Messaging and abuse reports. |

**New projects (since commit `16e283c3`):**
- Status flow:
  - `active → delivered → completed`;
  - `delivered → active` when the client asks for changes;
  - `active → cancelled`.
- `flow:'direct'` and `fee:0`.
- **No payment code runs**, and every pay endpoint answers 409 `not_escrow`.

**Older escrow contracts** still work until they close:
- Razorpay Standard Checkout, called over REST with no SDK:
  - the server sets the amount;
  - the signature is checked against the stored order;
  - only captured payments count;
  - funding is one atomic update.
- Optional Route transfers with `on_hold`.
- A "tracked" mode, where the money sat in WorkHive's own Razorpay balance.
- A crypto (NOWPayments) option.
- A **test-money mode that is on by default.**

### A.3 Payment entities: what exists and what is missing (Agent A §4)

| Entity | Status |
|---|---|
| Contract | Exists |
| Payment | Embedded in the contract only (order and payment ids); no collection, fees or attempt history |
| Contract milestone | **Missing** (one amount per contract) |
| Provider account (WorkHive's) | Environment variables only |
| Connected vendor account | Embedded `user.payout`; creation disabled (always 409) |
| Settlement | **Missing** |
| Payout | Partial: a `contract.payout` flag plus a fake test-wallet ledger |
| Refund | Embedded refund id; status set **before** Razorpay confirms |
| Platform commission | `contract.fee`, always 0 now |
| Transaction (provider) fee | **Missing**: never recorded |
| Dispute | **Missing** (only abuse reports) |
| Payment webhook event | **Missing** as a store; events are processed inline and deduplicated by state |

### A.4 Feature inventory (status, and how it affects payments)

| Feature | Status | Effect on payment architecture |
|---|---|---|
| **Client** | | |
| Registration and login | Fully implemented | No payer billing details (GSTIN, address) for invoices |
| Client profile | Fully implemented | Could feed billing details |
| Post jobs | Fully implemented | Fixed price or hourly; no time tracking for hourly billing |
| Browse freelancers; view portfolios | Fully implemented (portfolio is text and links) | None |
| Receive and review proposals | Fully implemented | Proposal price becomes the contract price |
| Hire freelancers | Fully implemented | The natural point to create an **offer** and, later, a payment |
| Create contracts | **Partial**: created automatically; no terms, milestones or freelancer acceptance | Terms and milestones are needed before any payment |
| Agree on pricing | **Partial**: proposal price only, no negotiation | Needs an amendment model |
| Message freelancers | Fully implemented (no attachments) | Weak dispute evidence |
| Track active projects | Fully implemented | Needs a payment status shown next to the work status |
| Review deliverables | **Partial**: a text note, no files | Weak approval evidence |
| Request revisions | Fully implemented (unlimited) | No revision limit or auto-approve timer |
| Approve completion | Fully implemented | The natural release trigger; moves no money today |
| Make payments | **Missing** for new projects; Partial (legacy) | Whole pay-in path to build, per milestone |
| View receipts | **Missing** | Receipts and invoices needed |
| Request refunds | **Missing** for new projects; legacy full refund only | Refund requests, partial refunds, confirmed status |
| Transaction history | **Missing** | Needs payment records |
| **Freelancer** | | |
| Registration, profile, browse jobs, proposals, messages, progress, revisions | Fully implemented | None |
| Portfolio and résumé | **Partial**: no résumé or file upload | None |
| Accept offers; review contracts | **Missing / Partial**: hiring is client-only, and there is no contract document | The freelancer must accept terms before money moves |
| Submit deliverables | **Partial**: a note only | File evidence needed |
| View earnings; payment status; history | **Missing** for new projects; **Mock/demo** test wallet | Must come from provider-confirmed settlements |
| Request withdrawals | **Mock/demo**: test money only; real withdrawals disabled | **Must not exist for real money**: the provider settles to the bank instead |
| **Platform** | | |
| Platform commission | **Missing** (fee is 0) | Must be computed per milestone and collected through the provider |
| Payment processing | **Partial** (legacy only) | Good patterns to reuse |
| Freelancer payouts | **Requires external provider support** | Provider split or settlement only |
| Vendor onboarding | **Requires external provider support** (code unreachable) | Provider-hosted KYC; store provider ids only |
| Reconciliation | **Partial**: webhooks and stray refunds; no settlement matching | Daily job needed |
| Transaction management | **Partial**: embedded fields | Payment, Refund and Settlement records needed |
| Refund management | **Partial**: full refunds only; failures ignored | Confirmed refund states needed |
| Disputes | **Missing** | Dispute states, evidence, admin decision, chargebacks |
| Financial reporting | **Missing** | Ledger, CSV for the CA |
| Notifications | **Partial**: sign-up codes and in-app badges only | Emails for payment events |

### A.5 Payment security today (Agent A §12)

**Present:**
- the server creates the payment;
- signature verification;
- raw-body webhook verification for Razorpay;
- duplicate-payment prevention;
- party-only authorisation.

**Partial:**
- idempotency (state checks, with no keys on provider calls);
- pending and failed handling;
- refund reconciliation;
- database atomicity (no MongoDB transactions);
- the audit log (contract events only).

**Missing:**
- chargeback handling;
- payout and settlement verification ("paid" is set when the hold is lifted, not when the money arrives);
- a webhook event store;
- reconciliation;
- an admin role.

**Minor:**
- `/health` publicly shows whether the keys are live or test;
- no database index on the Razorpay ids the webhook looks up;
- the crypto webhook signs re-serialised JSON instead of the raw body.

### A.6 Wording that could mislead users today (fix before any real-money launch)

1. **"Completed and paid out"** appears on every released older contract, including test-money and hand-settled ones (`projectStatus.js:15`).
2. **"Escrow" is used for contracts where WorkHive itself held the money** (tracked and crypto modes), not a regulated escrow.
3. **The Terms say older payments were "held until the client releases them"**, which is false for test-money and crypto contracts.
4. **"Refunded" is shown before Razorpay confirms the refund.**
5. **The test-money wallet asks for real bank account numbers, IFSC codes and UPI IDs** for withdrawals that send nothing.
6. **The operator's legal name is blank.** The Terms say "WorkHive is run by WorkHive", and payment providers require a named merchant.

---

## Section B: Payment requirements for WorkHive

### B.1 Essential (needed for the first paid project)

1. **Contract offer and acceptance by both sides:** scope, price, milestones, revisions, cancellation and refund terms, and fees.
2. **Milestones**, each with its own price and payment.
3. **A WorkHive-branded checkout, created server-side:** UPI, cards and net banking through a provider.
4. **Server verification:** a signature plus a re-fetched provider status, never the browser alone.
5. **Statuses that come only from the provider:** paid, pending, failed, held (only if truly held), released, settled, refunded.
6. **Freelancer onboarding through the provider** (the provider's KYC). WorkHive stores provider ids and the last 4 digits only.
7. **Commission collected through a lawful channel:** a split remainder (D) or WorkHive's own charge (F1). It is shown before payment.
8. **Refunds** with confirmed status, including partial refunds.
9. **Webhooks:** raw-body signature check, an event store, deduplication, and a re-fetch before acting.
10. **Payment records and an append-only ledger** that mirror provider facts. **Not a wallet.**
11. **Receipts** for clients, and an **earnings list** for freelancers built from provider settlements.
12. **A dispute procedure** with a grievance officer, acknowledgement within 24 hours (IT Rules) and resolution within 15 days or one month.
13. **An admin role** with read-only money screens, "resync from provider", and dispute decisions. **No "mark as paid" button.**
14. **A daily reconciliation job.**
15. **Published operator details, fees, refund policy and dispute policy.** These are required by providers' website checks and by the E-Commerce Rules (stricter from 1 Jan 2027).

### B.2 Optional (later)

- A hold until approval (Model B). This is valuable but depends on the provider.
- An auto-approval timer.
- File attachments on deliveries; this is strongly advised before disputes go live.
- Card EMI and Pay Later.
- UPI Autopay for retainers.
- Instalment schedules.
- GST invoices for WorkHive's fee, once you are registered.
- TDS and TCS lines, switched on only when a CA says so.
- CSV and monthly reports.
- Email notifications beyond the payment events.
- Hourly-contract time tracking.

### B.3 What WorkHive must **not** build

- A real-money wallet, balance or withdraw button.
- Any flow where client money lands in WorkHive's bank and is then paid out to freelancers.
- "Escrow", "Funds secured" or "Protected" wording without a true bank-and-trustee escrow.
- Manual "mark paid" or "mark released" controls.

---

## Section C: Provider comparison

Product types, kept separate:

| Type | What it does |
|---|---|
| **Payment gateway (PG)** | Collects for one merchant and settles to that merchant. |
| **Payment aggregator (PA)** | RBI-authorised; holds collections in an RBI-mandated escrow account at a bank. |
| **Split settlement** | The PA pays several parties from one payment. |
| **Delayed settlement** | The PA holds a share until a date or a release call. |
| **Marketplace solution** | Split plus vendor onboarding. |
| **Payout service** | Pays from **your own funded balance**, so it is useless here without holding client money. |
| **Genuine escrow** | A bank and trustee under an escrow agreement. |

**None of the PA split products is genuine escrow.**

### C.1 Capabilities and eligibility (Agent C; full detail and URLs in `payment-research/C-providers.md`)

| Provider | Product (type) | RBI-authorised PA | Individual | Sole proprietor | Company required | Marketplace support | UPI | Cards | Net banking | Split | Delayed settlement | API | Sandbox |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Razorpay** | PG; Route (split + delay) | Yes (V) | PG yes (V); **Route needs over ₹40L turnover (V)** | PG yes, 2 business proofs (V); Route same rule | No (V) | Linked accounts, individual allowed (V) | V (2% fee) | V | V | V | Per transfer, indefinite until released (V) | V | Test mode free (V) |
| **Cashfree** | PG; Easy Split (split + defer); Embedded Payments (partner); Payouts (payout) | Yes (V) | PG: "Individual (unregistered)" (V); Easy Split: risk approval (PCR) | Yes (V) | No (V) | Individual vendors: PAN + 1 address proof, no GSTIN (V) | V | V | V | V | **Max 45 days; on no action the money goes to the merchant (WorkHive)** (V; PCR on vendor-level mode) | V | **Self-serve, including Easy Split** (V) |
| **PayU** | PG; Split Settlements (parent/child merchants, release API) | Yes (V) | PG "Individual" (V); split PCR | Yes, 2 govt proofs (V); split PCR | No (V) | **Child merchants can be "Individual"**, each with its own service agreement (V) | U ("varies") | V | V | V | **Held until the release API is called; no published maximum** (V) | V | Integration Lab (U) |
| **Zoho Payments** | PG; Split Payments (early access) | Yes (V) | Listed in help pages (V), but Terms say "incorporated" (PCR); **split needs ≥ ₹40L turnover (V)** | Listed (V); same split rule | Conflicting (PCR) | Connected accounts, Business PAN, max 20 (V) | V (0.5%) | V | V | V | Payout delay in days (V) | V | V |
| **Easebuzz** | PG; Slices (split), sub-merchants | Yes (V) | PCR | PCR | PCR | Sub-merchants (U) | U | U | U | V | Scheduled payouts (V); hold by API PCR | U | PCR |
| **Pine Labs Online** | PG; Split with `on_hold` + release API | Yes (V) | PCR | PCR | PCR | Partner merchants (V) | U | U | U | V | **Hold + release API (V)**; max PCR | V | PCR |
| **Paytm PG** | PG; Split Settlement | Yes (V) | Unregistered: PAN + bank, ₹50k/month (U) | PCR | PCR | Vendor accounts (V) | U | U | U | V | Split window; **defaults to the main account** (V) | V | PCR |
| **PhonePe PG** | PG; Split Settlements | Yes (V) | PCR | PCR | PCR | V | U | U | U | V | **No hold** ("eliminate holding periods") (V) | V | PCR |
| **CCAvenue** (AvenuesAI) | PG; Marketplace Settlements | Yes (V) | PCR | Heavy paperwork, stamp-paper agreement (V, old page) | PCR | V | U | U | U | V | None documented | PCR | PCR |
| **Juspay** | Orchestration (also a PA) | Yes (V) | Via the underlying PA | Via the underlying PA | — | Via Razorpay, PayU, Cashfree and others (V) | via PA | via PA | via PA | via PA | Not described | V | PCR |
| **Stripe India** | Connect (PA, online only) | Yes (V) | **Invite-only** (V) | Invite-only | — | No separate charges and transfers (V) | — | — | — | Destination only | No (V) | V | U |
| Instamojo, PayPal, PayGlocal, M2P, Setu, Paykun | — | Not authorised or not domestic (V) | **Out** | | | | | | | | | | |
| Bank escrow (ICICI, Federal and others); RazorpayX Escrow+; Cashfree One Escrow | Genuine escrow | Banks or trustees | Effectively no (corporate documents) | PCR | Effectively yes | Agreement-driven | | | | | Yes | Limited | No |

V = VERIFIED, U = UNVERIFIED, PCR = provider confirmation required.

**Source for authorisation:** RBI list of authorised PAs, https://www.rbi.org.in/Scripts/PublicationsView.aspx?id=12043 (VERIFIED).

### C.2 Fees (Agent D; full tables in `payment-research/D-costs.md`)

| Provider | Setup fee | Monthly fee | Transaction fee | Vendor onboarding fee | Payout fee | Refund fee | Minimum turnover | Minimum monthly volume |
|---|---|---|---|---|---|---|---|---|
| Razorpay PG + Route | ₹0 (V) | ₹0 (V) | 2% on all domestic methods, **including UPI** ("2% platform fee"); + 18% GST. Route adds 0.25% of the transferred amount, or 0.10% as an offer (V) | PCR ("unlimited linked accounts") | Route settlement: none in the worked example (V) | ₹0; the original fee is **not** returned (V) | **Route: over ₹40L (V)** | None published |
| Cashfree PG + Easy Split | ₹0 (V) | ₹0 (V) | 1.95% (UPI, cards, NB, wallets) + GST. **0% offer:** new merchants from 21 Jul 2026, first ₹20L of payments, until 31 Mar 2027; GST still charged (V). Easy Split adds 0.20–0.25% (V) | PCR | Vendor settlement "communicated by your account manager" (PCR) | Not published; fee not returned (V, terms) | None published | None published |
| PayU PG + Split | ₹0 (V) | ₹0 (V) | 2% cards, NB and wallets; 3% Amex, Diners and EMI; **UPI "varies"** (PCR); GST extra. **Split fee not published** (PCR) | PCR | PCR | ₹0; fee not returned (V) | None published | None published |
| Zoho Payments | ₹0 (V) | ₹0 (V) | **UPI 0.5%**; cards and NB 2%; + GST except domestic cards up to ₹2,000 (V) | Split pricing PCR | PCR | PCR | **Split: ≥ ₹40L (V)** | None published |
| Easebuzz | U | PCR | Custom pricing, given after an agreement (V that it isn't public) | PCR | PCR | PCR | None published | None published |
| PhonePe PG | ₹0 (V) | ₹0 (V) | 1.99% headline, 0% during an offer (V); per-method rates PCR | PCR | PCR | PCR | None published | None published |
| Paytm PG | ₹0 (V) | ₹0 (V) | Table shows UPI 0% and credit cards 1.99%, but it is labelled for in-store card machines (U for online) | PCR | PCR | PCR | None published | None published |
| CCAvenue | ₹0 (V) | ₹1,200 + GST a year after the first financial year (V) | 2% including UPI (V) | PCR | PCR | PCR | None published | None published |
| Instamojo | ₹0 (V) | Free or ₹1,499–₹2,499 (V) | 2% + ₹3 (V) | n/a | PCR | PCR | — | — |

**UPI charges:**
- Gateways charge on UPI even though UPI's bank-level MDR is zero by law. They call it a "platform fee". (VERIFIED)
- **A new 0.4% charge on merchant UPI payments above ₹2,000** (capped at ₹300) was announced for 15 Oct 2026.
  - **NPCI deferred it on 13 Oct 2026; no new date has been notified** (NPCI FAQ "Updated 15 Oct 2026", plus press). See I.4.
  - When it starts, it **cannot be passed on to the customer.**
  - Whether providers add it on top of their own fee is PCR.

---

## Section D: Individual and sole-proprietor eligibility

### D.1 Merchant vs aggregator (the distinction that matters)

**Merchant on a regulated aggregator (allowed for you):**
- WorkHive sells something: its matching service, or its fee.
- Razorpay, Cashfree or PayU collects into **its own** RBI-supervised escrow account at a bank, and settles to the merchants it has onboarded under its rules.
- You never hold anyone else's money.
- [REG] PA Master Direction para 4 (a "merchant" includes a "marketplace"), para 10(a) and Table 1.

**Running a payment aggregator (not allowed for you):**
- You take clients' money for **other people** (freelancers) into your account and pay it on.
- That needs RBI authorisation, which only a company with ₹15 crore or more net worth can get. [REG] PSS Act s.4 and s.26.

**The test:** whose money is it when it lands?
- **A freelancer's money in WorkHive's account** means aggregation.
- **Money in the PA's escrow, paid to each freelancer under the PA's rules**, means you are a marketplace merchant.

### D.2 Individual vs sole proprietor

- Legally they are the **same person**: a sole proprietorship is not a separate legal entity, and liability is unlimited. [REG] (RBI KYC Directions 2025, paras 30–32)
- The difference is **proof of a business**. A proprietor shows two of: Udyam (free and self-declared), GST, Shop & Establishment, utility bill, ITR. Some lenders accept one, with contact-point verification.
- **Practical advice [COMM]:** Udyam registration plus a current account in the trade name costs little and makes provider onboarding smoother. It does **not** get around the ₹40 lakh rule.

### D.3 Simplified onboarding is permitted, not promised

- RBI para 13(b) lets an aggregator use **simplified due diligence** for merchants with turnover at or below ₹40 lakh (PAN check, contact-point verification, one officially valid document). [REG]
- It says this "could also be adopted". **No aggregator is obliged to onboard any particular marketplace.** Each provider's risk team decides. [REG] [PROV]
- **The irony:** the same ₹40 lakh line that **eases** onboarding **blocks** paying third parties.

### D.4 Who genuinely permits an individual for this marketplace use

| Status | Providers |
|---|---|
| **Publicly documented for a new individual marketplace with split** | **None.** No provider publicly says it will switch on split or hold for a new individual platform. (VERIFIED absence) |
| **Documented pieces** (individual merchant account plus individual vendors) | Razorpay, Cashfree, PayU, Zoho (merchant accounts); Razorpay linked accounts, Cashfree vendors, PayU child merchants (individual vendors) |
| **Might work: needs written confirmation** | 1. **PayU Split** (individual parent and children; release API; no published turnover rule). 2. **Cashfree** (Easy Split for a split without hold, but that is Model A and hits the ₹40L rule; Embedded Payments for F1). 3. **Pine Labs** (hold + release). 4. **Easebuzz**. 5. **Paytm**. |
| **Publicly ruled out today** | Razorpay Route and Zoho Split (over ₹40L, VERIFIED); PhonePe (no hold); Stripe India (invite-only); CCAvenue (paperwork, no hold); Instamojo, PayPal, PayGlocal, M2P, Setu (not authorised, cross-border only, or payout-only) |

### D.5 Why Razorpay is likely refusing you (not assumed; ask them)

Evidence:
- Your account runs on test keys.
- Earlier Route calls returned 403.
- The Razorpay connector reported "Merchant is not activated".

Possible causes, **in no confirmed order**:
1. **The account isn't activated** (KYC under review).
2. **Turnover is not above ₹40 lakh**, or there are no GST-3B returns. Route has required this since the Sep 2025 RBI rules and was switched off for non-compliant accounts on 1 Jan 2026. (VERIFIED, https://razorpay.com/docs/payments/route/faqs/) Without GST, Razorpay accepts a turnover **self-declaration**, but nothing says the threshold is waived.
3. **The use-case declaration** was not submitted or approved.
4. A category or risk review.

Only Razorpay can tell you which. The question is in Section J.

---

## Section E: Payment architectures

| Model | How money moves | Allowed for you today? | Hold? | Best provider | Effort beyond the foundation |
|---|---|---|---|---|---|
| **A. Marketplace split** | Client pays WorkHive's merchant account; the PA splits commission to WorkHive and the share to the freelancer as a **third party** | **No**: needs over ₹40L turnover (Table 1(iv)) [REG] | With B | Razorpay Route (later) | 8–10 days |
| **B. Provider-managed delayed settlement** | As A or D, with the freelancer's share **held by the PA** until WorkHive's release call | On A: no. **On D: maybe** (PCR + OPEN) | Yes | PayU, Pine Labs | +4–6 days |
| **C. Milestone collection** | The client pays each milestone separately, before or after the work | Inherits the base model | Inherits | Any | Inside the foundation |
| **D. Freelancers as the PA's own sub-merchants** | Client pays WorkHive's parent account; the PA pays each freelancer as **its own merchant** (debit (i)), and WorkHive keeps the remainder | **Maybe**: depends on how the PA reads the ₹40L rule [OPEN] [PCR] | With B | **PayU** | 10–13 days |
| **E. WorkHive as principal** | The client buys **WorkHive's** service; WorkHive pays the freelancer from its own funds under a subcontract | Legal only if **genuine**; **not recommended** | No | Any PG | 15–20 days + CA and legal |
| **F1. Freelancer is the merchant, via a partner programme** | Each freelancer has their own provider account, created by WorkHive's partner API; WorkHive's checkout charges **on the freelancer's account**; the provider settles to the freelancer | **Yes** (if a partner programme accepts you, PCR) | **No** | Cashfree Embedded, Razorpay Partners (PCR) | 10–14 days + 2–4 for the fee |
| **F2. Payment links per milestone** | A link on the **freelancer's** account (partner API, or pasted by the freelancer) | Yes | No | Any | 3–5 days |
| **F3. Invoice-based** | The freelancer invoices from WorkHive; the client pays the freelancer directly | Yes | No | None | 5–7 days |
| **F4. Instalments** | Card EMI, Pay Later or UPI Autopay on the base model | Inherits | Inherits | Any | 0–6 days |

### E.1 Model A, marketplace split

**Fit:** this is exactly what you described: one checkout, the commission split off, the freelancer settled by the provider. The existing Razorpay Route code (order with transfers, hold, release) is reusable.

**Blocker:** RBI Table 1 debit (iv).
- Razorpay and Zoho enforce it publicly.
- Others very likely apply it at risk approval (PCR).

**Open on the ₹40 lakh test [OPEN]:**
- It is **WorkHive's** turnover that counts.
- RBI does not say whether that means your **commission** or the **total value** flowing through.
- If it means commission, ₹40 lakh of fees at 10% is about ₹4 crore of projects, which is years away.

**Other duties:** GST TCS of 0.5% once any **GST-registered** freelancer is paid through WorkHive's checkout; the e-commerce TDS question; and WorkHive becomes the merchant of record for chargebacks.

### E.2 Model B, provider-managed delayed settlement

- **The RBI direction sets no maximum hold and no fixed "T+" deadline.** Settlement follows the PA–merchant agreement, which must state the timelines. [REG] So a contractual hold is possible in principle.
- **But:**
  - the hold is the provider's product rule [PROV];
  - whether a PA may hold a **freelancer-merchant's** money on **WorkHive's** instruction is open [OPEN];
  - expiry defaults matter. Cashfree's FAQ says held money "settles to the merchant" when nobody acts, which here would mean **WorkHive receives client money**. That is exactly what must not happen, so Cashfree holds are unusable until Cashfree confirms in writing that the money goes to the vendor or back to the payer.
- **You must not ask for "settle everything to me, and I'll decide later".** Normal settlement scheduling is not permission to hold funds indefinitely.

### E.3 Model C, milestone collection

- **This is the practical escrow substitute.** The client pays one milestone at a time, so at any moment the risk is one milestone.
- **Two rules to offer:**
  - **fund-then-work**, which protects the freelancer;
  - **pay-on-approval**, which protects the client.
- On its own it changes nothing legally: with WorkHive as merchant it is still Model A. It combines with D (and B) or F1.

### E.4 Model D, freelancers as the PA's own sub-merchants (child merchants or connected accounts)

**On your specific questions:**
- **Can WorkHive onboard individual freelancers?** Yes: PayU's child-merchant API has entity type 14 "Individual". (VERIFIED)
- **Is the freelancer's KYC required?** Yes. The PA does it: PAN, bank account in the same name, and PayU's Schedule C upload. A freelancer who won't do KYC can't be paid this way.
- **Does the provider settle to the freelancer's verified bank account?** Yes. (VERIFIED)
- **Can WorkHive deduct its commission?** Yes, as the split remainder, settled to the parent after the provider's fee. (VERIFIED)
- **Is there one central checkout?** Yes, on WorkHive's parent account.
- **Can settlement rules be configured?** Yes: held until the Release Settlement API is called (VERIFIED). The maximum hold is PCR.

**Legally:**
- **The most promising route** (B §16): paying the PA's **own** onboarded merchant arguably falls under debit (i), not (iv).
- **RBI has not clarified this.** Razorpay reads the rule strictly even for KYC'd linked accounts.
- **Needed before building live:** PayU's written answer, plus a lawyer's view on B-Q3 and B-Q4.

### E.5 Model E, WorkHive as principal

**When it is genuine** (not payment aggregation):
- WorkHive contracts with the client in its own name, sets the price and is liable for delivery;
- it engages freelancers on its own subcontract terms, not back-to-back with client payment;
- it bears credit risk and invoices the full value.

**What you take on:**
- **GST:** on the full project value once turnover passes ₹20 lakh (₹10 lakh in special-category states), probably with no input credit from unregistered freelancers. [TAX]
- **Consumer law:** direct liability for deficient service, as an inventory e-commerce entity. [REG]
- **TDS:** as a payer, subject to thresholds; CA to confirm. [TAX]
- **Labour law:** misclassification risk, and Code on Social Security aggregator duties (in force since 21 Nov 2025; the contribution rate is not notified). [REG] [OPEN]
- **Working capital:** you pay freelancers before or regardless of client payment.

**Sham risk:** if in substance you only forward what you collect minus commission, a PA or RBI could treat it as unauthorised aggregation. [OPEN]

**Verdict:** do not use it as a workaround. Consider it only if you deliberately want to become a services agency.

### E.6 Model F1 and other options (F2–F4)

**F1, freelancer is the merchant (partner or embedded onboarding):**
- The cleanest lawful flow today: no third-party payment and no ₹40 lakh test on you.
- The client still pays inside **WorkHive's** checkout; WorkHive's server creates the order **on the freelancer's account**.
- **Your commission has to be one of these:**
  - **(a) A provider "partner fee" or markup.** PCR whether that exists for an individual partner.
  - **(b) A separate WorkHive service fee to the client** on your own merchant account: two charges at checkout.
  - **(c) A monthly commission invoice to the freelancer**, paid to your account. Credit risk; block new offers while overdue.
  - **(d) A subscription** instead of commission.
- **No hold is possible:** a merchant's own settlement can't be held on your instruction.
- Refunds come from the freelancer's account.

**F2, payment links:** fine **only** if the link is on the freelancer's account.
- **Not a complete marketplace solution:** WorkHive can't verify a pasted link's payment.
- A link on **WorkHive's** account for the freelancer's work would be Model A or E.

**F3, invoice-based:** better paperwork for today's "no payment" world. Payments are self-reported, never shown as "verified".

**F4, instalments:** card EMI and Pay Later are just checkout methods (higher fees). UPI Autopay suits retainers. Both follow the base model.

**Excluded as unlawful or unsafe:**
- WorkHive's personal or current account as a pass-through;
- a real-money wallet;
- collecting on a personal UPI ID;
- netting commission out of pooled money;
- calling any hold "escrow".

---

## Section F: Cost comparison

**Assumptions:**
- **WorkHive commission = 10% of the project price. TEST ASSUMPTION, not an existing contractual rate.**
- The client pays the price P.
- Allocation A: WorkHive pays the provider fee + GST out of its commission, so the freelancer gets the full 90%.
- GST of 18% is added on every provider fee, because every provider's wording says "+ GST" or "excludes GST". If WorkHive registers for GST, this GST may be claimable back.
- Payout charge: none is published for split settlements (Razorpay's example shows none; Cashfree's is PCR, modelled as ₹0).
- Reproduce with `node docs/payment-research/costs.mjs` and `node docs/payment-research/f1costs.mjs`.

### F.1 Cashfree Easy Split, standard (1.95% + 0.20% split + GST): same for UPI and cards

| Price | Client pays | Processing fee | Split fee | GST on fees | Payout fee | WorkHive commission | **WorkHive net** | **Freelancer net** |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| ₹500 | 500.00 | 9.75 | 1.00 | 1.94 | 0 (PCR) | 50.00 | **37.31** | **450.00** |
| ₹1,000 | 1,000.00 | 19.50 | 2.00 | 3.87 | 0 (PCR) | 100.00 | **74.63** | **900.00** |
| ₹2,500 | 2,500.00 | 48.75 | 5.00 | 9.68 | 0 (PCR) | 250.00 | **186.57** | **2,250.00** |
| ₹5,000 | 5,000.00 | 97.50 | 10.00 | 19.35 | 0 (PCR) | 500.00 | **373.15** | **4,500.00** |
| ₹10,000 | 10,000.00 | 195.00 | 20.00 | 38.70 | 0 (PCR) | 1,000.00 | **746.30** | **9,000.00** |

### F.2 Cashfree Easy Split under the 0% offer

The processing fee is 0, but GST is still charged on the notional 1.95%. The split fee is assumed **not** waived (PCR).

| Price | Provider cost | **WorkHive net** | **Freelancer net** |
|---:|---:|---:|---:|
| ₹500 | 2.94 | **47.06** | 450.00 |
| ₹1,000 | 5.87 | **94.13** | 900.00 |
| ₹2,500 | 14.68 | **235.32** | 2,250.00 |
| ₹5,000 | 29.35 | **470.65** | 4,500.00 |
| ₹10,000 | 58.70 | **941.30** | 9,000.00 |

### F.3 PayU Split (cards 2% + GST)

The split fee is unpublished and modelled as 0. **The UPI price is PCR.**

| Price | Processing fee | GST | **WorkHive net (cards)** | **Freelancer net** |
|---:|---:|---:|---:|---:|
| ₹500 | 10.00 | 1.80 | **38.20** | 450.00 |
| ₹1,000 | 20.00 | 3.60 | **76.40** | 900.00 |
| ₹2,500 | 50.00 | 9.00 | **191.00** | 2,250.00 |
| ₹5,000 | 100.00 | 18.00 | **382.00** | 4,500.00 |
| ₹10,000 | 200.00 | 36.00 | **764.00** | 9,000.00 |

### F.4 Razorpay Route, for reference only (you are not eligible)

Fees: 2% + 0.25% of the transferred amount + GST.

| Price | ₹500 | ₹1,000 | ₹2,500 | ₹5,000 | ₹10,000 |
|---|---:|---:|---:|---:|---:|
| Provider cost | 13.13 | 26.26 | 65.64 | 131.28 | 262.55 |
| WorkHive net | 36.87 | 73.74 | 184.36 | 368.72 | 737.45 |

### F.5 Model F1: freelancer is the merchant on Cashfree (1.95% + GST)

The freelancer pays their own provider fee. WorkHive bills its 10% commission and collects it on its own Cashfree account (1.95% + GST on the commission).

| Price | Client pays | Fee on the freelancer's account | GST | WorkHive commission | Fee to collect the commission | **WorkHive net** | **Freelancer net** |
|---:|---:|---:|---:|---:|---:|---:|---:|
| ₹500 | 500.00 | 9.75 | 1.76 | 50.00 | 1.16 | **48.84** | **438.49** |
| ₹1,000 | 1,000.00 | 19.50 | 3.51 | 100.00 | 2.30 | **97.70** | **876.99** |
| ₹2,500 | 2,500.00 | 48.75 | 8.78 | 250.00 | 5.76 | **244.24** | **2,192.47** |
| ₹5,000 | 5,000.00 | 97.50 | 17.55 | 500.00 | 11.51 | **488.49** | **4,384.95** |
| ₹10,000 | 10,000.00 | 195.00 | 35.10 | 1,000.00 | 23.01 | **976.99** | **8,769.90** |

**Reading F.5:**
- If WorkHive wants freelancers to net the full 90% under F1, it has to price the commission lower or charge the client a service fee instead.
- If each freelancer's own new Cashfree account qualifies for the 0% offer (one per PAN, PCR for partner sub-merchants), their cost drops to the GST only (about 0.35%).

### F.6 Passing the fee to the client instead (cards only)

The provider fee is grossed up and added as a convenience fee. **Not for UPI:** once the UPI merchant charge starts, it may not be passed on to customers.

| Provider | Client pays on a ₹10,000 job |
|---|---:|
| Cashfree, standard | ₹10,260.30 |
| Cashfree, offer | ₹10,059.05 |
| PayU | ₹10,241.70 |

Full table in `payment-research/costs-output.md`.

### F.7 Possible statutory deductions (confirm with a CA, not included above) [TAX]

| Price | GST TCS 0.5% (s.52 CGST, only once a GST-registered freelancer is paid through WorkHive's collection) | Income-tax TDS 0.1% (e-commerce; Income-tax Act 2025 s.393, formerly 194-O; individuals under ₹5 lakh a year with PAN are exempt) |
|---:|---:|---:|
| ₹500 | 2.50 | 0.50 |
| ₹1,000 | 5.00 | 1.00 |
| ₹2,500 | 12.50 | 2.50 |
| ₹5,000 | 25.00 | 5.00 |
| ₹10,000 | 50.00 | 10.00 |

**Main takeaways:**
- Fixed costs are ₹0 everywhere.
- Per-transaction cost is about **2.4–2.6%** of the project value at standard rates.
- **Cashfree's offer cuts that to about 0.6% until 31 Mar 2027** (first ₹20 lakh only).
- On small jobs, provider fees take about a quarter of a 10% commission.

---

## Section G: Final ranking

| Rank | Choice | Why | Condition |
|---|---|---|---|
| **1. Best overall for WorkHive** | **PayU Split Settlements: C + D + B** (milestones, individual child merchants, held until release) | The only documented product that does everything you asked: one WorkHive checkout, commission as the remainder, the freelancer onboarded and settled by the provider, held until approval with no published cap, individual entity types for both sides, ₹0 setup and annual fee | **PayU must confirm in writing:** split for an individual parent; the ₹40L rule doesn't apply to child merchants; the maximum hold and where unreleased money goes (never to WorkHive); UPI and split prices. **Plus a lawyer's view.** |
| **2. Best for an individual developer** | **Cashfree: C + F1 via Embedded Payments**; Easy Split sandbox for development | Clearest individual documentation (unregistered individual merchants; individual vendors with PAN + 1 address proof); **self-serve sandbox including split**; F1 is lawful today without turnover; cheapest rates and the 0% offer | Partner and embedded eligibility for an individual is PCR. **Don't use Easy Split holds** until Cashfree confirms that expiry never settles to you. |
| **3. Lowest fixed cost** | **Tie: Cashfree, PayU, Razorpay, Zoho, PhonePe** (₹0 setup, ₹0 annual) | **Lowest per-transaction:** Cashfree under the 0% offer (about 0.6% all-in); then Zoho UPI 0.5% + GST (freelancer-as-merchant only); then Cashfree standard (2.54%) | Avoid CCAvenue (annual charge) and Instamojo (₹3 per transaction). |
| **4. Easiest integration** | **Cashfree** | Self-serve sandbox including Easy Split; clear APIs; idempotency headers on some APIs | Razorpay would be easiest to **code** (the Route integration already exists), but it is blocked by eligibility. |
| **5. Best marketplace support** | **Razorpay Route** (as a product); **PayU** (as one you might actually get) | Route is the most mature split product: linked-account APIs, per-transfer hold, reversal, VPA settlement | Route needs over ₹40L turnover. |
| **6. Best settlement control** | **PayU** (held until the release API, no published cap), then **Pine Labs** (`on_hold` + release API) | Release is an explicit API call; no automatic settlement to the platform | Maximum hold is PCR for both. Razorpay Route is equal (indefinite hold) but blocked. Cashfree (45 days, expiry to merchant) is worst. |
| **7. Best fallback if the preferred provider says no** | **Cashfree (F1), then Pine Labs (D + B), then Easebuzz and Paytm**; if all refuse, **C + F2/F3** (freelancer's own links or invoices, recorded in WorkHive) | Keeps the workflow, receipts and honest status even without verified money | Under F2 and F3, money status is self-reported. Keep "No payment is taken through WorkHive" wording until a provider is live. |

**Not recommended:**
- **Model E** (sham and tax risk).
- **Escrow.com** (no INR or UPI; US$50 minimum fee).
- **Bank escrow per job** (corporate documents, minimum charges).
- **Excro** (custody undisclosed; see ESCROW-RESEARCH.md).
- Any self-held or "tracked" money.

---

## Section H: Recommended architecture

### H.1 The decision, by stage

1. **Now (no cost):**
   - Keep the current no-payment flow live.
   - Fix the misleading legacy wording (A.6).
   - Publish operator details.
   - Send the Section J questions.
   - Build the provider-agnostic foundation behind a switch that is **off**.
2. **If PayU (or Pine Labs) confirms child-merchant split with hold in writing:**
   - **C + D + B.**
   - Each milestone is paid in WorkHive's checkout, the commission is taken as the split remainder, and the freelancer's share is held by PayU until the client approves (or a dispute is decided).
3. **If no provider confirms D, but a partner programme accepts you:**
   - **C + F1.**
   - Each milestone is charged on the freelancer's own provider account. WorkHive's fee is a client service fee or a monthly freelancer commission. No hold.
4. **If nobody accepts you:** **C + F2/F3.** Honest self-reported payment tracking.
5. **After turnover passes ₹40 lakh:**
   - Razorpay Route (A + B) becomes plainly allowed, and the old Route code can be reused.
   - True escrow (and the word "escrow") only if you incorporate and use a bank-and-trustee product.

### H.2 Client experience (your 10 steps, for C + D + B; F1 differences in brackets)

1. **Choose a freelancer or accept a proposal.** "Hire" creates an **offer** (not an active project), with one or more milestones.
2. **Review the contract.** One screen shows:
   - scope and deliverables;
   - the revision limit;
   - the deadline;
   - the milestones;
   - the cancellation and refund policy.
3. **See the agreed total cost.** The price per milestone and in total.
4. **See WorkHive's charges clearly**, before paying, with no extras at checkout (CCPA dark-pattern rules):
   - D: "WorkHive's commission: X%, taken from the freelancer's share".
   - F1: "WorkHive service fee: ₹f".
5. **Proceed to WorkHive's payment screen:** "Pay milestone 1: ₹X". Payment opens only when both sides have accepted and the freelancer's provider account is active.
6. **Pay** with UPI, a card or net banking in the provider's checkout inside WorkHive. The order is created on the server from the stored amount.
7. **WorkHive verifies the transaction:**
   - the signature against the stored order;
   - then a re-fetch from the provider: captured, right amount, right account.
   - If the browser closes, the webhook and a sweeper finish the job.
8. **Confirmed payment status:**
   - D + B: "Paid. PayU is holding {freelancer}'s share (₹Y) until you approve."
   - F1: "Paid ₹X to {freelancer} via Cashfree. WorkHive doesn't hold this money."
   - An email receipt with provider references.
9. **Track progress.** Each milestone shows **work status** and **money status** separately.
10. **Review the deliverable:**
    - **Approve** (triggers the release request);
    - **Ask for changes**;
    - **Report a problem**, which opens a dispute ticket: acknowledged within 24 hours, release frozen, an admin decides release, refund or split under the published procedure.
    - F1: WorkHive mediates but cannot force a refund, and the UI says so.

### H.3 Freelancer experience (your 8 steps)

1. **Accept the contract.**
   - First time only: "Set up payments with PayU" (or Cashfree). This is the provider's own KYC. WorkHive keeps only the provider account id, its status and the last 4 digits.
   - Then accept the offer terms.
2. **See the agreed amount,** with WorkHive's commission, the expected provider fee and the expected net.
3. **See the actual payment status,** from the provider only: *Not paid yet* / *Being confirmed* / *Paid; held by PayU* / *Paid to your Cashfree account*.
4. **Start work under the agreed rule.**
   - **Fund-then-work:** "Start" unlocks only when the milestone is paid. Before that: "Don't start yet; the client hasn't paid."
   - **Pay-on-approval:** a warning that WorkHive can't make the client pay.
5. **Submit the deliverables:** a note plus files or links.
6. **See settlement progress:**
   - D + B: held → release requested → **released** (only after PayU confirms) → **settled** (only with a bank reference).
   - F1: paid → settled.
7. **Receive the settlement:** "Settled to your bank ••1234 on {date}, UTR …", shown only when the provider's settlement data says so.
8. **See the transaction record and charges:** an earnings list per milestone with:
   - gross;
   - WorkHive commission;
   - the provider fee as reported;
   - TDS or TCS if a CA switches them on;
   - net;
   - provider references.

### H.4 WorkHive side

- **One payment management interface:** an admin role (new) with read-only money screens, "resync from provider", the dispute desk, and refund approval. Every action needs a reason and is audit-logged. **No mark-paid or edit-amount buttons.**
- **Accurate commission:** computed once at acceptance in integer paise, frozen on the contract, and collected through the provider (D) or on WorkHive's own account (F1).
- **Accurate settlement information:** taken from provider settlement reports with bank references, never inferred.
- **Reconciliation:** a daily job matches provider payments, refunds, splits and settlements against WorkHive's records, checks that every ledger journal balances, lists stuck states, and emails you on any mismatch.
- **Payment history, refund handling, dispute records, webhooks and reporting:** described in H.5, plus a monthly CSV for the CA.

### H.5 Server design (detail in `payment-research/E-architecture.md` §4–§5)

**Provider adapter** (`lib/payments/`):
- One interface with:
  - `createVendor` / `getVendor`;
  - `createOrder` (with `onBehalfOf` for F1 and `splits` for D);
  - `verifyCheckoutReturn`, `fetchPayment`;
  - `releaseSplit`, `reverseSplit`;
  - `refund`, `fetchRefund`;
  - `listSettlements`, `listDisputes`;
  - `verifyWebhook`, `parseWebhook`.
- Implementations: a `fake` provider for tests, then `payu`, `cashfree`, `pinelabs`, and `razorpay` (wrapping today's code).

**New records:**

| Record | Purpose |
|---|---|
| `Milestone` | Separate work status and money status |
| `Payment` | Provider ids, fee and tax as reported, splits |
| `Refund` | Confirmed refund states |
| `Settlement` | From provider reports |
| `Payout` | One held split's life |
| `FeeLine` | Commission, GST, provider fee, TDS/TCS |
| `Dispute` | Ticket number, deadlines, evidence, decision |
| `WebhookEvent` | Raw, unique by the provider's event id, stored before processing |
| `LedgerEntry` | Append-only, double-entry, mirroring **provider-confirmed** movements only; never a user-facing balance |
| `AuditLog` | Every state change and admin action |
| `IdempotencyRecord` | One per provider call |
| `VendorAccount` | Replaces `user.payout` |
| `ProviderAccount` | WorkHive's accounts; env var **names** only |
| `ReconciliationRun` | Each daily reconciliation |

**One way in for money states:** every money state change goes through one function, `applyProviderFact`.
- It runs in a MongoDB transaction: a conditional update, then the ledger, the audit log, and the event marked processed.
- Provider calls are never made inside a transaction.

**Controls:**

| Control | How |
|---|---|
| Server-side payment creation | Amount from the stored milestone; payee from the database |
| Duplicate-payment prevention | Unique "one captured payment per milestone" |
| Idempotency | A deterministic key on every provider call |
| Webhooks | Raw-body HMAC on its own route before the JSON parser; re-fetch before acting |
| Pending and failed payments | A sweeper for pending payments; order expiry |
| Refunds | "Refunded" only after the provider says processed; `refund.failed` alerts |
| Chargebacks | Become disputes and freeze release |
| Payout status | "Released" or "settled" only from the provider |
| Payment actions | No role-less "both sides" accounts on payment actions; rate limits |
| Test and live | Separated on every record |
| Test money | Default **off** |
| `/health` | Reduced to a plain "ok" |

**Wording rules:**
- Never "escrow", "Funds secured", "Escrow funded", "protected" or "guaranteed".
- "Held by {provider}" only after the provider confirms a hold.
- "Payment released" only after the provider confirms release.
- "Paid out" or "in your bank" only with a settlement reference.

### H.6 Phases (nothing live without your written approval)

| Phase | What | Needs from outside | Effort |
|---|---|---|---|
| 0 | Legacy wording and data fixes; operator details; send questions | You: emails to providers; CA and lawyer consultations | 3–5 days |
| 1 | Foundation against the fake provider, switched off | Nothing | 26–34 days |
| 2 | Sandbox integration (PayU D + B, or Cashfree F1), all controls shown working, 7 clean days of reconciliation | Provider sandbox access | 12–18 days |
| 3 | Pre-live hardening: fees and terms pages, dispute policy, receipts, runbook | **Written** provider approval; CA registrations; lawyer review | 5–8 days |
| 4 | Closed live pilot with caps (for example ₹25,000 a milestone) and a kill switch | **Your approval**; production webhook secret | 2–3 days + 30 days of monitoring |

**Total: about 48–68 developer-days to the pilot.** The earlier "2–4 weeks" estimate in ESCROW-RESEARCH.md was optimistic.

### H.7 Can the current database support this?

Not yet. Today it has only the contract, embedded payment ids, a fee field and an event list.

**Missing:** milestones, payment, refund, settlement, payout, fee, dispute, webhook-event, ledger, audit and admin records (A.3).

**Reusable:**
- server-side order creation and order reuse;
- signature and amount checks;
- the atomic funding update;
- the stray-payment refund;
- raw-body webhook capture;
- the Route release and reverse calls;
- the checkout loader and pending polling in the dashboard.

---

## Section I: Remaining blockers

### I.1 Provider approvals and confirmations (written)

1. **PayU:**
   - split activation for an **individual** parent;
   - child merchants under debit (i) (no ₹40L test);
   - maximum hold and where unreleased money goes;
   - UPI rate and split fee;
   - refunds and chargebacks on held splits;
   - sandbox for split.
2. **Cashfree:**
   - Embedded Payments for an individual partner: commission or markup, refunds on behalf;
   - Easy Split expiry destination (vendor-level versus order-level);
   - whether the 0% offer covers split and sub-merchants;
   - production risk approval.
3. **Razorpay:**
   - the exact reason the account isn't activated and Route returns 403;
   - Partners for an individual;
   - whether a turnover self-declaration can ever qualify.
4. **Pine Labs / Easebuzz / Paytm:** individual eligibility, hold and release, maximum hold.
5. **Live account activation** with the provider you choose.
   - Expect the website check: About, Contact, Pricing, Terms, Privacy and Refund pages, plus the legal name matching your PAN.
   - **Your Terms currently show no operator name.**

### I.2 Your documents and KYC

**Individual:**
- PAN;
- Aadhaar or another ID;
- a bank account in your name, matching your PAN;
- a live website with the policy pages;
- your business address.

**Sole proprietor (optional):** two business proofs, for example Udyam (free) plus a current account or GST.

**GST registration:**
- only when needed: your own turnover above ₹20 lakh, or tax collection once GST-registered freelancers are paid through your collection (CA to confirm);
- a TAN if TDS applies.

**Each freelancer:** PAN, an address proof and a bank account in their name, through the provider's KYC.

### I.3 Legal and tax questions (from `B-regulation.md` §15)

1. **The ₹40 lakh rule.** For a marketplace, is "annual turnover" its commission or the total transaction value? Which financial year applies? Can an unregistered individual prove it by ITR or a CA certificate?
2. **Child merchants.** If each freelancer is the provider's own onboarded merchant, is a split to them debit (i), or still "on specific direction of a merchant" under (iv)?
3. **Marketplace-directed holds.** Can a provider hold a freelancer-merchant's settlement on WorkHive's instruction, and for how long?
4. **The Nov 2026 update.** Does it change anything beyond cross-references? (Only selected paragraphs were compared.)
5. **GST.** Does a provider split count as WorkHive "collecting" (TCS, s.52 and s.24(x))? Is Notification 65/2017-CT unchanged? What is the GST position under F1?
6. **Income tax.** The s.393 serial numbers, rates and thresholds (the official site returned an error). Does e-commerce TDS apply when the provider, not WorkHive, pays the freelancer?
7. **Code on Social Security.** Is WorkHive a Seventh-Schedule aggregator? Which registration duties already apply?
8. **E-Commerce Amendment Rules 2026** (from 1 Jan 2027). The full duty list for a small individual-run marketplace: dark-pattern self-audit certificate, National Consumer Helpline (NCH) convergence, invoice font rule.
9. **UPI.** Is the amended PSS s.10A in force (assent and gazette)? When does the 0.4% merchant charge start?
10. **DPDP Act.** WorkHive's duties if it handles freelancer KYC data.
11. **Model E.** Only if you ever consider it: what makes a principal structure genuine?

### I.4 Conflicts between sources, and how I resolved them

| Topic | Conflict | Resolution |
|---|---|---|
| **UPI 0.4% charge start date** | Agent D and September press: 15 Oct 2026. Agent B: NPCI's FAQ (updated 15 Oct 2026) defers it "post-Diwali, date to be notified". | **Deferred, no date.** Agent E confirmed the 13 Oct deferral in several reports. Design rule: record the fees the provider actually reports; never hard-code rates. |
| **Cashfree hold expiry** | Vendor-level page: settles to the vendor. FAQ: settles to the merchant. | **Assume the worst** until Cashfree confirms in writing. |
| **GST registration "whatever turnover"** (old report) | Corrected by Agent B | Compulsory only when you must collect TCS, i.e. once a **GST-registered** freelancer is paid through your collection. |
| **"The 2020 rule was removed in 2021"** | — | True for the e-commerce company requirement. RBI's separation of marketplace and aggregator still stands (para 10(b)). |

### I.5 Engineering blockers

- **Production still has test money on, `hold: route`, and no webhook secret** (as of the last deploy check). These only affect older contracts, but they must be fixed before any live payments.
- **No admin role, milestones, ledger or reconciliation yet** (Phase 1).
- **The Vercel raw-body webhook must be proven on a preview deployment.** Cron frequency depends on the Vercel plan (the Hobby plan runs cron daily only, UNVERIFIED).

---

## Section J: Questions to send providers (before spending money or building)

Send these by email to each provider's sales or onboarding team, asking for the compliance team's **written** answer. **Don't paste API keys or passwords into any email.**

### To every shortlisted provider (PayU, Cashfree, Razorpay, Pine Labs, Easebuzz)

1. I am an **individual** (not incorporated; I can register as a sole proprietor with Udyam if that helps) running a freelance marketplace from India.
   - Will you onboard me as a merchant for **this marketplace use case**, not only for a normal account?
   - Which documents exactly?
2. Can my freelancers be onboarded as **your own merchants** (child, sub- or linked accounts) as **individuals**? What KYC does each need, who performs it, and is there any per-freelancer fee?
3. **RBI PA Directions (updated 11 Nov 2026), Table 1 debit (iv):**
   - Does the ₹40 lakh merchant-turnover condition apply to my account if freelancers are onboarded as your merchants?
   - If it applies, how do you measure my turnover (commission or total value; which financial year; GST-3B, ITR or a CA certificate)?
4. **Hold:**
   - Can each freelancer's share be held until I call a release API?
   - What is the maximum hold?
   - **Where does held money go if it is never released: to the payer, the freelancer, or me?** (It must never come to me.)
   - Can I release part of it?
   - Is there a release or settlement webhook with a bank reference (UTR)?
5. **Refunds and chargebacks** on held and released splits: who is debited? Can a released share be reversed? Does a dispute block release?
6. **All fees:**
   - setup, monthly or annual;
   - per method (**UPI**, RuPay debit, other cards, net banking);
   - split or transfer fee;
   - vendor onboarding;
   - payout or settlement;
   - refund (is the original fee returned?);
   - chargeback;
   - GST.
   - Will the NPCI 0.4% UPI merchant charge, when notified, be added on top of your UPI fee?
7. Minimum turnover, monthly volume, balance, lock-in or subscription?
8. A free **sandbox for split and hold** (or partner onboarding) before live approval?
9. Which APIs accept an **idempotency key**?
10. Which entity is the **merchant of record** on the client's bank statement: me or the freelancer?

### Extra for PayU

- Can my account get the `refer_child_merchant` scope as an individual?
- Is the Schedule C upload needed for every child?
- Does the commission (`aggregatorCharges`) settle to me on the normal cycle?
- Is there a maximum time a sub-payment can stay unreleased?

### Extra for Cashfree

- **Embedded Payments:** can an individual be a partner? Can I set a platform fee or markup on sub-merchants? Can I create orders and refunds on their behalf?
- **Easy Split:**
  - At the 45-day limit, does vendor-level defer settle to the **vendor**, and order-level to the **merchant**?
  - Can held money be refunded to the payer instead?
  - Does the 0% offer (sign-ups from 21 Jul 2026) cover Easy Split and sub-merchants?

### Extra for Razorpay

- What is my account's activation status, and the exact reason for "Merchant is not activated" and the Route 403?
- Can an Individual/Unregistered merchant with a turnover self-declaration ever qualify for Route?
- Is Razorpay Partners (sub-merchant onboarding with a partner commission) open to an individual?

### Extra for Pine Labs

- Is split with `on_hold` and release available to an individual parent merchant?
- What is the maximum hold?
- What do partner merchants need for KYC?
- Is there a UAT sandbox for split?

### To a CA and a payments lawyer

The 11 questions in Section I.3, plus a review of the Terms, the refund policy and the dispute policy before anything goes live.

---

## Main sources (all accessed 19 Dec 2026)

**Regulation:**
- RBI PA Master Direction (updated 11 Nov 2026): https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12896
- Its previous versions: https://www.rbi.org.in/Scripts/NotificationPreVersion.aspx?id=12896
- RBI list of authorised PAs: https://www.rbi.org.in/Scripts/PublicationsView.aspx?id=12043
- RBI KYC Directions 2025: https://www.rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=13141
- RBI turnaround-time (TAT) circular: https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11693
- NPCI MDR FAQ (15 Oct 2026): https://www.npci.org.in/uploads/FA_Qs_Merchant_Discount_Rate_MDR_on_Select_UPI_P2_M_Transactions_Updated_15_October_2026_a1f433513f.pdf
- GST TCS FAQ: https://cbic-gst.gov.in/pdf/FAQs-TCS-30-11-2018.pdf
- CCPA dark patterns: https://ccpa.doca.gov.in/guidelines.php

**Providers:**
- **Razorpay:**
  - Route: https://razorpay.com/docs/payments/route/
  - Route FAQ: https://razorpay.com/docs/payments/route/faqs/
  - KYC by business type: https://razorpay.com/docs/payments/business-types-kyc-documents
  - Pricing: https://razorpay.com/pricing/
- **Cashfree:**
  - Easy Split: https://www.cashfree.com/docs/api-reference/payments/latest/split/easy-split-overview
  - Easy Split FAQ: https://cashfree.com/docs/help/easy-split/faqs/faqs
  - Vendor KYC: https://www.cashfree.com/docs/payments/split/vendor/kyc
  - Account activation: https://www.cashfree.com/docs/help/account/account-activation
  - Embedded Payments: https://www.cashfree.com/docs/partners/embedded/add-merchants
  - Charges: https://www.cashfree.com/payment-gateway-charges/
- **PayU:**
  - Marketplace settlement: https://docs.payu.in/docs/aggregator-or-marketplace-settlement-solution
  - Release Settlement API: https://docs.payu.in/reference/release_settlement_api
  - Create Child Merchant API: https://docs.payu.in/reference/create-child-merchant-api
  - Documents checklist: https://docs.payu.in/docs/documents-checklist-for-account-activation
  - Pricing: https://payu.in/pricing/
- **Zoho Payments:**
  - Terms: https://www.zoho.com/in/payments/terms.html
  - Split payments: https://www.zoho.com/in/payments/split-payments-marketplaces/
- **Pine Labs:** release settlement: https://www.pinelabs.com/docs/online-payments/api/split-settlements/release-settlement.md
- **Easebuzz:** Slices: https://easebuzz.in/slices/
- **Paytm:** split settlement: https://paytmpayments.com/docs/split-settlement
- **PhonePe:** split settlements: https://business.phonepe.com/split-settlements
- **Stripe:** India marketplaces: https://support.stripe.com/questions/stripe-india-support-for-marketplaces

**Every other citation:** in `docs/payment-research/`.
