# Agent E: payment architecture for WorkHive

Design and research only. Date: 19 Dec 2026. No project file was edited, no server run, no provider called, no secret read.

**Inputs**
- A-codebase.md: code inventory, `file:line` references.
- B-regulation.md: RBI PA Master Direction (updated 11 Nov 2026), GST, TDS.
- C-providers.md: provider capabilities.
- D-costs.md and costs-output.md: fees.
- docs/ESCROW-RESEARCH.md §7: the earlier design.
- Spot checks of `Server/model/contractSchema.js`, `Server/lib/lifecycle.js`, `Server/lib/razorpay.js`, `Server/router/market.js:40-140`, `Server/server.js`, `Server/db/conn.js` and `Client/src/Components/projectStatus.js`.

**Labels**
- **PCR**: provider confirmation required, in writing.
- **OPEN**: needs a payments lawyer or a CA.
- **REG**: a confirmed rule, per Agent B.
- **EST**: my estimate.

**Effort figures** are developer-days for one developer who already knows this codebase. They include tests but not waiting time for providers, CAs or lawyers.

---

## 0. Executive summary

1. **WorkHive must never be the place where a freelancer's money lands.** It may only be one of three things:
   - a merchant that sells **its own** service (its fee);
   - a technology platform that drives an RBI-authorised PA's checkout for **someone else's** merchant account (the freelancer's);
   - a marketplace whose PA splits and holds money **inside the PA's escrow**. (REG: PSS Act s.4 and s.26; PA MD Table 1)
2. **Today, as an individual with near-zero turnover, the ₹40 lakh rule blocks WorkHive-directed payouts to freelancers who are third parties.** This is Table 1 debit (iv). It blocks:
   - Model A;
   - B on top of A;
   - C when WorkHive is the merchant.

   Model D (freelancers as the PA's own child or sub-merchants) *may* fall outside the rule. That depends on one interpretation (B §7, Q3), which only the provider, and ideally a lawyer, can settle. (PCR + OPEN)
3. **Recommended for today:** **C + F1**, provided a PA confirms in writing that it will (a) accept WorkHive as a partner/platform and (b) onboard freelancers as their own merchants under that platform. How it works:
   - Each milestone is paid through WorkHive's own checkout screen.
   - The merchant of record is **the freelancer's** provider account, and the provider settles directly to the freelancer's bank.
   - **WorkHive's fee is a separate charge to WorkHive's own merchant account.** It is either a client service fee or a freelancer commission, collected as WorkHive's own revenue. If the provider supports a partner/platform fee, that can be used instead (PCR).
   - **What it gives up:** there is no hold and no "protection". The UI must say so plainly.
   - **If no provider confirms partner onboarding,** use the fallback: **F2 or F3** (the freelancer's own payment link or invoice, launched from WorkHive). Statuses are then verified only where WorkHive has read access, and are otherwise shown as self-reported.
4. **After a provider confirms child-merchant split with hold** (PayU is the strongest candidate; Pine Labs is second):
   - Switch eligible contracts to **D + B + C**: one checkout per milestone, the commission kept as the split remainder, and the freelancer's share held by the PA until approval or a dispute decision.
   - **Do not use Cashfree Easy Split for holds** until Cashfree confirms in writing where held money goes at the 45-day limit. Its FAQ says the money goes to the merchant, which here means WorkHive, and that is the outcome WorkHive must avoid.
5. **After turnover exceeds ₹40 lakh:**
   - **A + B + C** becomes plainly permitted. Razorpay Route is then usable, and the existing Route code can be reused.
   - At that point consider incorporating and a true escrow product, if the owner wants the word "escrow".
   - **OPEN:** "turnover" may mean WorkHive's own fee revenue, not GMV. If so, ₹40 lakh of fees at 10% is about ₹4 crore of GMV, which is years away.
6. **Model E (WorkHive as principal) is legal only if it is genuine.** It is **not recommended**:
   - GST on the full contract value;
   - consumer liability;
   - sham risk;
   - working capital.
7. **What must be built before any real money,** whatever the model:
   - contract terms with acceptance by both sides;
   - milestones;
   - Payment, Refund, Settlement and Payout records;
   - a raw webhook-event store;
   - an append-only ledger;
   - an audit log;
   - an admin role;
   - a daily reconciliation job;
   - fixes to the misleading wording.

   Effort EST: about 29–39 developer-days for this foundation, plus 10–14 for the F1 integration and 2–4 for WorkHive's fee charge. Total to a closed live pilot, including Phase 0 fixes and pre-live hardening (§7): **about 48–68 developer-days, roughly 55 central**. The earlier "2–4 developer-weeks" in ESCROW-RESEARCH §6 was optimistic.

---

## 0.1 Conflicts between agents, and how I resolve them

| # | Conflict | Sources | Resolution |
|---|---|---|---|
| 1 | **UPI 0.4% P2M MDR start date.** D and news say a MoF framework of 15 Sep 2026, effective 15 Oct 2026. B says the NPCI FAQ ("Updated 15 Oct 2026") defers it to "immediately post Diwali at a date to be notified". | D §0.2, §2; B §13 | **B is right on status.** My check on 19 Dec 2026 found that NPCI's UPI Steering Committee deferred the 15 Oct start on 13 Oct 2026, with no new date announced. Press reports mention a possible 1 Jan 2027 start, which is not confirmed. Sources: [Inc42](https://inc42.com/buzz/575789/), [ThePrint](https://theprint.in/economy/npci-defers-levy-of-mdr-on-upi-transactions-no-new-date-announced-for-implementation/3070301/), [The Federal](https://thefederal.com/category/business/mdr-on-upi-deferred-no-new-date-announced-for-implementation-259422), [Deccan Chronicle](https://www.deccanchronicle.com/amp/nation/merchant-fee-on-upi-payments-may-be-deferred-till-january-1-1994195), [Moneylife on the original 15 Oct date](https://www.moneylife.in/article/upi-charges-on-transactions-over-2000-from-15th-october-what-new-mdr-framework-means-for-consumers-and-merchants/81663.html). **Design consequences:** (a) never hard-code fee rates; record the **actual** fee and tax from each provider payment entity or settlement report (`FeeLine.source = 'provider_reported'`); (b) keep the cost model with a +0.4% UPI sensitivity (cap ₹300); (c) never pass UPI MDR on to the client (NPCI FAQ Q34); (d) whether PAs add the 0.4% on top of their 1.95–2% "platform fee" or include it in it is PCR; (e) re-check before go-live. |
| 2 | **Cashfree Easy Split expiry.** The vendor-level defer page implies the vendor settles automatically after the deferral. The FAQ says held money "settles to the merchant". A separate FAQ line mentions a maximum split delay of 48 hours. | C §2 | **Assume the worst:** at expiry the money goes to WorkHive, which is not acceptable. Easy Split may be used for **holds** only after Cashfree confirms in writing that (a) vendor-level defer settles to the **vendor** at expiry and (b) the maximum is 45 days. Even then, a watchdog auto-resolves every hold by day 40 (§5). Easy Split **without** hold is Model A and is blocked by the ₹40 lakh rule anyway. |
| 3 | **GST registration "whatever turnover"** (ESCROW-RESEARCH §8) versus B's reading. B says s.24(x) applies only to ECOs required to collect TCS under s.52, which is triggered once any **GST-registered** freelancer supplies through WorkHive and WorkHive "collects" the consideration. | ESCROW §8; B §12 | **B is the more precise reading** (it cites the 1 Feb 2019 amendment and the CBIC TCS FAQ Q6–Q7). In practice: under A, B or D (WorkHive's checkout and MID collect), plan for TCS registration from the first registered freelancer. Under F1, F2 and F3 the consideration is collected on the freelancer's own MID, so TCS probably does not apply (OPEN, CA). The data model carries GSTIN and a TCS flag either way. |
| 4 | **"The 2020 rule was removed in May 2021."** | ESCROW §0.1; B §4 | B: that is true of E-Commerce Rules r.4(1)(a), the company requirement. It is **not** true of RBI's marketplace/PA separation, which lives on in PA MD para 10(b). The conclusion is unchanged: an individual may run the marketplace, but not PA activity. |
| 5 | **Model names collide.** ESCROW-RESEARCH uses A = true escrow, B = split with hold, C = ordinary gateway. B's "F2" = PA platform-fee products. C calls partner onboarding "Model C". | — | This document uses **the owner's A–F4 lettering only.** Mapping: ESCROW "Model B" = A+B or D+B here. ESCROW "Model C, freelancer is merchant" = F1. B's "F2 platform fee" = the commission option F1-a here. |
| 6 | **Cashfree ranking.** ESCROW-RESEARCH ranks Cashfree "best for an individual founder"; C and B stress the default-to-merchant problem. | ESCROW §5; C §2 | Cashfree is still the best **sandbox** to build against: it is self-serve, Easy Split can be enabled in sandbox, and Embedded Payments is a candidate for F1. It is **not** a hold provider until conflict #2 is resolved. PayU stays first for D+B. |
| 7 | **UPI "zero MDR" versus PA "platform fee".** Razorpay charges "Zero MDR, 2% platform fee"; Cashfree charges 1.95%. | D §2; B §13 | Treat the fee as charged in practice. Whether that fits the amended PSS s.10A is OPEN. The fee is recorded as reported (see #1). |
| 8 | **State of production.** ESCROW-RESEARCH §6 says no production webhook secret is set and refers to commit f22ef04b. A says HEAD is 16e283c3 and production env cannot be checked locally. | ESCROW §6; A header | Unverified. Phase 0 includes checking `/health` and the provider dashboards (owner action). The design assumes nothing is configured. |
| 9 | **Provider "Individual" eligibility versus Zoho Terms ("entity must be incorporated").** | C §4 | Irrelevant to the recommendation, because Zoho split needs ₹40 lakh. If Zoho is used as a freelancer's own F1/F3 merchant account, that is the freelancer's eligibility question (PCR). |
| 10 | **TDS.** ESCROW-RESEARCH says "you need a TAN" for 0.1% e-commerce TDS. B says it applies to an ECO under the marketplace models, but whether it applies when the PA pays the freelancer is OPEN; the section mapping (s.393 Sl. 8(v)) is secondary. | ESCROW §8; B §12; D §4 | Model TDS as a configurable `FeeLine` kind, **off by default**, switched on only on the CA's advice. The ₹5 lakh exemption for individuals with PAN means it will rarely apply early on. |

---
## 1. The models

### 1.0 Shared foundation, "F0" (needed by every model that moves money)

Every model below needs this, so per-model efforts are **in addition to F0**.

| Part | What | Reuses | EST days |
|---|---|---|---|
| Offer and acceptance | Contract terms (scope, deliverables, revisions, cancellation and refund policy, fee schedule) with a version and hash. The client sends; the freelancer accepts. This closes gaps F6 and F7. | `market.js:291-338` (accept) becomes "create offer"; acceptance is a new route | 3–4 |
| Milestones | A `Milestone` collection; per-milestone submit, changes and approve | `market.js:601-662` submit/changes/complete logic moves down to milestone level; ProjectCard step UI | 5–7 |
| Money records | Payment, Refund, Settlement, Payout, FeeLine, WebhookEvent, LedgerEntry, AuditLog, IdempotencyRecord, ProviderAccount, VendorAccount (§4.2) | none (all new) | 4–5 |
| Adapter and webhook pipeline | `lib/payments/adapter.js` interface; a `fake.js` provider for tests; one `/webhooks/:provider` route (store raw → verify → normalise → apply) | `server.js:22` rawBody capture; `razorpay.js` `safeEqual` and HMAC helpers; `logOnce`/claim patterns (`market.js:88-133`) | 3–4 |
| Admin | `staff` role, admin routes and minimal screens (§6.2) | `authenticate.js`; `verify.js` email codes for step-up | 4–6 |
| Reconciliation | Daily job framework, a `ReconciliationRun` record, alert email | `mailer.js` | 2–3 |
| Notifications | Email on offer, payment confirmed, submitted, approved, released or settled, refund and dispute | `mailer.js` | 2 |
| Wording and legal | §6.1 fixes; operator details; pricing, terms and refunds pages | legal pages, `business.js` | 2–3 |
| Tests | State-machine, webhook replay and idempotency tests against `fake.js` | — | 4–5 |
| **Total F0** | | | **29–39** |

---

### Model A: marketplace split payments (WorkHive is the merchant; the PA splits to freelancers as third parties)

- **Money flow:**
  - The client pays on **WorkHive's MID**, and WorkHive is the merchant of record.
  - The money sits in the PA's RBI escrow account at a bank.
  - At settlement the PA pays the commission to WorkHive and the vendor share to the freelancer's linked account or vendor bank account (debit (iv), a third-party payment).
- **Regulatory position (individual, under ₹40 lakh): BLOCKED.** Table 1 debit (iv) needs WorkHive's annual turnover above ₹40 lakh, or exports above ₹5 lakh (REG). Razorpay and Zoho publish this rule; Cashfree, PayU and others apply it at risk approval (PCR, very likely).
  - Also: para 13(f) (only onboarded sellers); GST TCS once any freelancer is registered (§0.1 #3); e-commerce TDS (OPEN).
- **Providers:** Razorpay Route, Cashfree Easy Split, PayU Split, Zoho Split, Paytm, PhonePe, Easebuzz Slices, CCAvenue.
- **Code fit:**
  - Reuse: Razorpay order creation with `transfers[]` (`razorpay.js` `createOrder`), order reuse and the busy lock (`market.js:394-445`), checkout signature (`razorpay.js:55-60`), fetch-and-amount check (`market.js:79, 454-455`), `markFunded` conditional update (`market.js:65-77`), stray refund (`116-128`), `createLinkedAccount` (`razorpay.js:67-80`, currently unreachable).
  - Change: per-milestone orders instead of per-contract; replace the embedded `contract.razorpay.*` with `Payment` docs; move the webhook into the generic pipeline; record fees.
- **UX honesty:** "Paid to WorkHive's payment partner {P}; {P} pays {freelancer} their share."
  - Without a hold, never say "held".
  - Commission and provider fees must be shown before payment.
- **Risks:**
  - The ₹40 lakh rule.
  - WorkHive is the merchant of record, so it bears chargebacks and consumer liability as the "seller" on statements.
  - If the product is withdrawn, money settles in full to WorkHive, which is forbidden holding (Route FAQ, C §1). WorkHive would have to refund at once.
- **Effort:** F0 + **8–10**.

### Model B: provider-managed delayed settlement (a hold on top of A or D)

- **Money flow:**
  - As in A or D, but the freelancer's share is created **on hold** inside the PA's escrow.
  - WorkHive's API call releases it (PayU Release Settlement API; Razorpay PATCH `on_hold:false`; Pine Labs `/release`; Cashfree vendor eligibility date) or reverses it on refund.
- **Regulatory position:**
  - The PA MD sets no maximum hold; the hold must be in the PA–merchant agreement (REG).
  - On top of A: blocked, as A is.
  - On top of D: possible, subject to OPEN B-Q4. Can a PA hold a freelancer-merchant's settlement on **WorkHive's** instruction, and for how long? The freelancer's own agreement with the PA (for example PayU's child service agreement) and with WorkHive must both state the release-on-approval rule.
  - It is not "escrow" and must not be called that (B §12, ESCROW §7).
- **Providers:**
  - **PayU:** held until release by default; no published maximum (PCR).
  - **Pine Labs:** `on_hold` plus release.
  - **Razorpay Route:** indefinite hold, but needs over ₹40 lakh.
  - **Cashfree:** 45-day cap; expiry destination in conflict (§0.1 #2).
  - **Paytm:** post-facto split window that defaults to the main MID, so not usable.
  - **PhonePe:** no hold.
- **Code fit:**
  - Reuse: `releaseTransfer` (`razorpay.js`), `findTransfer` (`market.js:81-87`), release under claim (`665-686`), refund with `reverse_all` (`razorpay.js` `refund`).
  - Fix: the legacy bug where `payout:'paid'` is set on PATCH success (`market.js:673-674`). Release must go to `release_requested`, then to `released` on provider confirmation, then to `settled` on settlement.
- **UX honesty:**
  - "{P} is holding {freelancer}'s share until you approve. WorkHive can't use this money."
  - Show the date by which it auto-resolves, if a cap exists.
  - Never use "Funds secured", "Escrow funded", "guaranteed" or "protected".
- **Risks:**
  - Hold caps.
  - Expiry defaults that send money to WorkHive.
  - Chargebacks after release (Cashfree withholds disputes from the merchant balance, i.e. WorkHive's; C §2).
  - WorkHive's release decisions are the only "neutral party", so it needs a dispute process.
  - Regulator or PA view of a long marketplace-directed hold (OPEN).
- **Effort:** A or D + **4–6** (hold, release, confirmation, expiry watchdog).

### Model C: milestone-based collection

- **Money flow:** an orthogonal layer. The contract is cut into milestones, and the client pays each one separately: before it starts ("fund-then-work") or after approval ("pay-on-approval").
  - The money flow is whatever the base model is (A, D or F1).
  - It shrinks exposure per payment and shortens holds.
- **Regulatory position:** it changes nothing by itself.
  - With WorkHive as merchant paying freelancers, it is A, so blocked.
  - With the freelancer as merchant (F1, F2, F3), it is a plain gateway flow and allowed.
  - With D, it inherits D's PCR.
- **Providers:** all of them, one order or payment link per milestone.
- **Code fit:**
  - Reuse: the per-contract order logic becomes per-milestone (`market.js:388-467`), keyed on `milestone._id` as the receipt.
  - New: the Milestone model and UI (in F0).
- **UX honesty:** state the rule plainly on the offer.
  - "You pay each milestone before {freelancer} starts it."
  - Or: "You pay after approving each milestone. WorkHive cannot make the client pay."
- **Risks:**
  - More checkout friction (one payment per milestone).
  - Each payment carries the fixed part of fees (Instamojo ₹3, payout fees).
  - Small milestones under ₹2,000 avoid the UPI MDR (when it starts) but multiply friction.
- **Effort:** inside F0 (5–7). No extra effort per base model.

### Model D: freelancers as the provider's own sub-merchants (child merchants or connected accounts), paid by split from WorkHive's checkout

- **Money flow:**
  - The client pays on **WorkHive's parent MID**. The merchant of record for networks is probably the parent (PCR).
  - The PA's escrow pays each freelancer as **its own onboarded merchant** (debit (i)) and pays WorkHive its remainder.
  - Example: the PayU "Aggregator" model with child merchants who accept PayU's service agreement (C §3).
- **Regulatory position:** the most promising compliant route with a hold (B §16), but it turns on OPEN B-Q3.
  - If the PA treats a marketplace-directed split as a "specific direction of a merchant", the ₹40 lakh rule comes back.
  - Razorpay reads it strictly for Route, even though linked accounts are KYC'd.
  - Every freelancer gets PA CDD; under ₹40 lakh that can be para 13(b) alternative CDD, which may include contact-point verification (B §5, a friction risk).
  - GST TCS is likely, because WorkHive's checkout "collects" (OPEN).
- **Providers:**
  - **PayU:** child merchants are documented; "Individual" is entity 14; the `refer_child_merchant` scope; a Schedule C upload; the release API.
  - **Pine Labs:** partner merchants plus hold (individual eligibility PCR).
  - **Easebuzz:** sub-merchants (unverified).
  - All PCR on the ₹40 lakh point.
- **Code fit:**
  - Reuse: the onboarding UI shell and `user.payout` → move it to `VendorAccount`; `GET /payouts/account` status refresh (`market.js:762-770`).
  - Change: `POST /payouts/account` (always 409, `market.js:771`) becomes provider-hosted onboarding.
  - Hires need a gate: the freelancer must be `active` at the provider before the client can pay.
- **UX honesty:** "{freelancer} is verified by {P} to receive payments", only once the provider status is `active`. Never "verified by WorkHive". Never show the freelancer's bank details beyond a masked last 4 digits.
- **Risks:**
  - The PA may refuse an individual parent.
  - CDD friction may lose freelancers.
  - Commission netting must happen inside the PA (split remainder), never in WorkHive's bank.
  - The parent MID bears chargebacks.
- **Effort:** F0 + **10–13** (includes A's split plumbing; add B's 4–6 for hold).

### Model E: WorkHive as principal (it sells the service itself and subcontracts the freelancer)

- **Money flow:**
  - The client buys **WorkHive's** service at WorkHive's price, pays on WorkHive's MID, and the money settles to WorkHive's bank.
  - WorkHive separately pays the freelancer **from its own funds**, on its own subcontract terms, by bank transfer, UPI from a current account or a payout product.
  - No split, no hold; WorkHive carries the credit risk.
- **Regulatory position:** legal **only if genuine** (B §12). WorkHive must:
  - contract in its own name, set the price and be liable for delivery;
  - not pay back-to-back only when the client pays;
  - invoice the full value.

  A cosmetic relabel is unauthorised aggregation risk (PSS s.4, s.26). Other consequences:
  - GST on the full value once aggregate turnover exceeds ₹20 lakh; no input tax credit from unregistered freelancers;
  - an inventory e-commerce entity under the E-Commerce Rules;
  - direct liability under the Consumer Protection Act;
  - labour misclassification risk;
  - TDS as a payer (OPEN).
- **Providers:** any PG for collection. Payouts: Cashfree Payouts needs a Business PAN; RazorpayX needs a paid plan and probably a business current account (PCR). Otherwise manual NEFT from a current account.
- **Code fit:** the legacy "tracked" mode (`market.js:8-10, 677-680`) is the closest, and it is exactly the pattern that must **not** be used unless the principal structure is genuine. Also needed: GST invoicing, a payables ledger and manual payout tooling.
- **UX honesty:** WorkHive is the seller. "You're buying from WorkHive; {freelancer} is our subcontractor." Clients must see WorkHive's GST invoice.
- **Risks:** the highest of all models: tax, liability, working capital, sham risk, and a business-profile mismatch with the PA (13(h) monitoring).
- **Effort:** F0 + **10–15** of development, plus about 5 for invoicing and accounts, plus heavy non-development work (CA, contracts). **Not recommended.**

### Model F1: freelancer is the merchant, onboarded through a provider's partner or embedded program; WorkHive drives the checkout

- **Money flow:**
  - Each freelancer has **their own** provider merchant account (a sub-merchant under WorkHive's partner account), created through the provider's onboarding API or hosted KYC. Examples: Razorpay Partners (aggregator/platform), Cashfree Embedded Payments.
  - WorkHive's server creates the order **on the freelancer's account** (partner OAuth or sub-merchant header), and the client pays in WorkHive's checkout UI.
  - **The merchant of record is the freelancer.** The money sits in the PA's escrow and settles to **the freelancer's** bank on the PA's normal cycle.
  - WorkHive never touches it and never directs any third-party payment.
- **WorkHive's commission, in order of preference:**
  - **F1-a, provider partner/platform fee** (PCR). The provider charges the sub-merchant a configured markup and pays it to WorkHive as partner commission out of the PA's own fee income, i.e. debit (v), the PA's own commission. Whether a partner can set its own markup, whether an individual can be a partner, and how it is disclosed: all PCR.
  - **F1-b, client service fee as WorkHive's own sale.** A second, small order on **WorkHive's own MID** for WorkHive's platform service to the client, shown upfront on the offer.
    - The client authorises two payments in sequence (UPI intent twice, or a card twice).
    - Lawful: it is WorkHive's own revenue.
    - Partial-failure handling: charge the milestone first, then the fee; if the fee fails, retry later (the milestone is not blocked); the fee is refunded if the milestone is refunded before work starts.
  - **F1-c, freelancer commission billed by WorkHive.** A monthly invoice to the freelancer, paid via WorkHive's own MID (payment link or UPI Autopay mandate).
    - Credit risk; enforce by blocking new offers while overdue.
  - **F1-d, subscription** (a flat monthly plan) instead of commission. This removes the credit risk; it is a business choice.
- **Regulatory position:** the cleanest available today (B §12 table).
  - It is an ordinary PA merchant flow for each freelancer, with no third-party issue and no ₹40 lakh test on WorkHive.
  - The freelancer's merchant KYC is the PA's (individual allowed: Razorpay, Cashfree, PayU), possibly with 13(b) alternative CDD.
  - WorkHive's own MID collects only WorkHive's own fee.
  - GST TCS: probably not "collected by" WorkHive (OPEN). E-Commerce Rules marketplace duties still apply.
  - Each freelancer must have a prior written contract with WorkHive (r.6(4)(a)), which the onboarding terms cover.
- **Providers:**
  - Razorpay Partners: onboarding APIs and sub-merchants (C §1). Partner eligibility for an individual, test mode and fee markup: PCR.
  - Cashfree Embedded Payments: platform adds merchants with Min KYC (C §2). Partner eligibility and commission: PCR.
  - PayU and others: partner programs, PCR.
  - **Freelancer side:** the provider may demand a website or policy pages from each sub-merchant (Razorpay checks websites; C §1). Whether WorkHive's public profile page counts: PCR.
- **Code fit:**
  - Reuse: checkout script loader (`Dashboard.jsx:30-38`), pending polling (`Dashboard.jsx:147-179`), order reuse/lock (`market.js:394-445`), signature verification, `fetchPayment` amount check, conditional funding update, stray-payment refund logic.
  - Change: orders are created with the sub-merchant's credentials or account header, so the adapter needs a `onBehalfOf` parameter. Refunds come from the **freelancer's** balance, triggered by WorkHive's API only if the partner scope allows it (PCR).
  - New: `VendorAccount` with kind `partner_submerchant`; partner webhooks (sub-merchant activation, payments, settlements).
- **UX honesty:**
  - Client: "You're paying {freelancer} directly through {P}. WorkHive doesn't hold this money and can't hold it back."
  - Refunds: "Refunds come from {freelancer}'s {P} account. WorkHive will help, but can't force a refund."
  - **No "protection" wording of any kind.**
  - Freelancer: "Paid to your {P} account; {P} settles it to your bank (usually T+{n})."
- **Risks:**
  - **No hold, so the client bears the risk on fund-then-work and the freelancer on pay-on-approval.** Small milestones mitigate this.
  - Freelancers must accept merchant KYC.
  - Provider fees fall on the freelancer's MID unless WorkHive absorbs them through pricing.
  - Two-charge UX for F1-b.
  - The partner program may be refused to an individual.
- **Effort:** F0 + **10–14** (+2–3 for F1-b's second charge, or +3–4 for F1-c's monthly billing).

### Model F2: payment links per milestone

- **Money flow, two variants:**
  - **F2-partner:** WorkHive creates a payment link **on the freelancer's account** through the partner API. This is the same as F1, with a hosted page instead of embedded checkout.
  - **F2-own:** the freelancer pastes their own provider payment link (or their merchant UPI QR); WorkHive shows it at the milestone. WorkHive cannot verify it unless the freelancer grants read access.
  - A payment link on **WorkHive's** MID for the freelancer's work would be Model A or E, so **not allowed**.
- **Regulatory position:** as F1 (allowed). Personal P2P UPI IDs used for business must not be used (B §13: P2PM limits; it looks like aggregation if WorkHive directs it).
- **Providers:** any PA's payment links (Razorpay, Cashfree, PayU, Zoho, Easebuzz, Instamojo for freelancers).
- **Code fit:** a new `Payment.kind = 'link'`. Status comes from the partner webhook (F2-partner) or self-report (F2-own).
- **UX honesty:**
  - F2-own statuses must read "Client says paid", then "{freelancer} confirmed received". Never "Payment verified".
- **Risks:**
  - Fraudulent links (phishing): show links only from allow-listed provider domains, and only links the freelancer created in their own logged-in session.
  - No verification for F2-own.
- **Effort:** F2-partner, F1 + **3–5**; F2-own, F0-lite + **3–4**.

### Model F3: invoice-based

- **Money flow:**
  - The freelancer issues an invoice through WorkHive's invoice generator (their legal name, PAN/GSTIN if registered, WorkHive as the facilitating platform).
  - The client pays the freelancer **directly**: bank transfer, the freelancer's payment link, or UPI to the freelancer's merchant VPA.
  - WorkHive records the milestone as invoiced → client marked paid → freelancer confirmed received.
  - WorkHive's commission is invoiced to the freelancer separately (F1-c) or covered by subscription (F1-d).
- **Regulatory position:** allowed. WorkHive never touches funds. Freelancer GST and invoice rules apply to the freelancer; WorkHive must show seller details (E-Com r.5(3), r.6(5)).
- **Providers:** none needed for the client payment; WorkHive's own MID for its fee.
- **Code fit:**
  - New: invoice PDF (a server-side PDF library) and a sequential invoice number per freelancer.
  - Reuse: the direct flow (`active → delivered → completed`, `market.js:601-662`).
- **UX honesty:**
  - "Paid outside WorkHive; WorkHive can't see or confirm this payment."
  - Statuses: `invoiced`, `client_marked_paid`, `freelancer_confirmed`, or a "Payment disagreement" flag.
- **Risks:** no verification; disputes are unprovable; this is the current "no payment" world with better paperwork.
- **Effort:** F0-lite (terms, milestones, audit, about 12–15) + **5–7**.

### Model F4: instalments

- **Money flow, three kinds:**
  - **(a) Client-side card EMI or Pay Later** inside the provider checkout. The PA or lender pays the merchant in full and the client repays the lender. No WorkHive code: methods are switched on in the provider dashboard. These carry higher MDR (EMI 3% on PayU; excluded from Cashfree's offer).
  - **(b) A scheduled instalment plan** for one deliverable, i.e. Model C milestones without work gates (for example 3 equal payments on dates).
  - **(c) UPI Autopay or e-mandate** for retainers and hourly contracts. The mandate is created on the payee merchant's MID: the freelancer's under F1, WorkHive's only under A or D.
- **Regulatory position:** follows the base model. An e-mandate needs AFA and pre-debit notification rules (provider handles).
- **Providers:** EMI on Razorpay, Cashfree, PayU; Autopay on Razorpay, Cashfree, PayU (subscriptions APIs).
- **Code fit:** (a) none; (b) reuses milestones with `dueDate` and a scheduler reminder; (c) a new `Mandate` object, +4–6.
- **UX honesty:** show the full total, the schedule and who the lender is. Never call an instalment plan "credit from WorkHive".
- **Risks:** EMI cost; mandate failures; hourly billing needs time records (none today; A §13 C3).
- **Effort:** (a) 0–1; (b) **3–5**; (c) **4–6**.

### 1.x Summary matrix

| Model | Merchant of record | Funds sit | Settles to freelancer | Allowed today (individual, under ₹40 lakh) | Hold possible | Best provider | EST days over F0 |
|---|---|---|---|---|---|---|---|
| A split | WorkHive | PA escrow | PA → freelancer (third party) | **No** (debit (iv)) | with B | Razorpay Route (after ₹40 lakh) | 8–10 |
| B delayed | (A's or D's) | PA escrow, held | on WorkHive's release | Only on D (PCR + OPEN) | yes | PayU, Pine Labs | +4–6 |
| C milestones | base model's | base model's | base model's | as base | as base | any | (in F0) |
| D child merchants | WorkHive parent (PCR) | PA escrow | PA → own merchant | **Maybe** (PCR + OPEN Q3) | with B | PayU | 10–13 |
| E principal | WorkHive | WorkHive's bank (its own revenue) | WorkHive pays from own funds | Yes if genuine; not recommended | n/a | any PG | 15–20 |
| F1 freelancer-merchant via partner | Freelancer | PA escrow → freelancer's bank | PA's normal cycle | **Yes** (if partner accepted, PCR) | **no** | Razorpay Partners, Cashfree Embedded (PCR) | 10–14 (+2–4 fee) |
| F2 links | Freelancer | PA → freelancer | PA cycle | Yes | no | any | 3–5 |
| F3 invoice | Freelancer (off-platform) | freelancer's bank | direct | Yes | no | none | 5–7 |
| F4 instalments | base model's | base | base | as base | as base | any | 0–6 |

---
## 2. Combinations and recommendations

### 2.1 What combines with what

| Combination | Works? | Notes |
|---|---|---|
| **C + F1** | Yes | One order on the freelancer's account per milestone; WorkHive's fee is a separate charge (F1-b or F1-c), or a partner fee (F1-a, PCR). |
| **C + F2 / C + F3** | Yes | The fallback when no partner program is available. |
| **C + D** | Yes (PCR) | One parent order per milestone, split to the child. |
| **C + D + B** | Yes (PCR + OPEN) | The target "managed" model: hold per milestone, released on approval. |
| **C + A (+ B)** | Only above ₹40 lakh | Route reuse. |
| **F4(a) EMI + anything** | Yes | A checkout method only. |
| **F4(c) mandate + F1** | Yes | For retainers; the mandate is on the freelancer's MID. |
| **B + F1** | **No** | A merchant's own settlement can't be held on a third party's instruction in the partner model. Some PAs let a merchant delay its *own* settlement, but that is the freelancer's choice, not WorkHive's. (PCR, but don't rely on it.) |
| **E + anything** | Not recommended | It changes WorkHive's legal role for every contract it touches. |
| **Mixed per contract** | Yes | `Contract.paymentMode` lets F1 and D+B contracts coexist, for example D+B for freelancers already onboarded as children and F1 or F3 otherwise. Legacy escrow contracts keep `flow` undefined and the old code path (`lifecycle.js isLegacy`). |

### 2.2 Recommended combination by stage

**(i) Today: individual owner, near-zero turnover**
- **Primary: C + F1, with F1-b (client service fee on WorkHive's own MID) or F1-c (monthly commission invoice).**
  - Use F1-a instead if a provider confirms that partner markup is possible and transparent.
  - Milestone rule default: **fund-then-work** for milestones up to a cap (for example ₹25,000). The client accepts the risk knowingly, with the wording in §3.
  - Build and test against **Cashfree sandbox**: self-serve, and Embedded Payments is a candidate. Run the Razorpay Partners and Cashfree Embedded eligibility questions in parallel (§7).
- **Fallback, if no PA accepts WorkHive as a partner: C + F2-own / F3.**
  - Clients pay the freelancer's own payment link from WorkHive's UI.
  - Statuses are labelled as self-reported.
  - WorkHive's fee comes by F1-c or a subscription.
  - This keeps the workflow, receipts and transparency, but WorkHive cannot verify money.
- **Not today:** A, A+B, E. Cashfree Easy Split with hold stays off until conflict #2 is resolved in writing.

**(ii) After a provider confirms, in writing, child-merchant split with hold**
- The written confirmation must cover:
  - (a) an individual parent is allowed;
  - (b) the ₹40 lakh rule does not apply to child merchants;
  - (c) the maximum hold, and that funds never released go back to the payer or to the child, **never to the parent**;
  - (d) refund and chargeback allocation;
  - (e) a sandbox.
- Plus a lawyer's view on B-Q3 and B-Q4.
- **Then: C + D + B (PayU first, Pine Labs second) for new contracts where the freelancer completes child onboarding.**
  - The commission is the split remainder (one charge, so the UX is simpler than F1-b).
  - The hold is released on approval, auto-approval or a dispute decision.
  - Keep C+F1 for freelancers who decline child onboarding.
  - Plan for GST TCS registration (WorkHive's checkout now collects).

**(iii) After WorkHive's turnover exceeds ₹40 lakh** (definition OPEN; proved by GST-3B or a CA certificate)
- **C + A + B via Razorpay Route** is clearly permitted. Reuse the legacy Route code behind the adapter.
- Or stay on PayU D+B if it is working.
- Consider incorporating (a private limited company or LLP) if the owner wants **true escrow** (RazorpayX Escrow+ or Cashfree One Escrow). Only then may the UI say "escrow", naming the bank and the trustee.

---

## 3. Recommended end-to-end flow (C + F1 today; differences for D + B noted)

The owner's numbered lists were given to me in summary form. Below, the client steps are numbered 1–10 and the freelancer steps 1–8, following the order in the brief.

### 3.1 Status vocabulary

A milestone has **two** independent fields, so work and money are never confused:
- `workStatus`: `not_started` → `in_progress` → `submitted` ⇄ `changes_requested` → `approved` | `cancelled`.
- `moneyStatus`: the table below.

| moneyStatus | Meaning (mode) | Set only when (provider confirmation required = **[P]**) | Client sees | Freelancer sees |
|---|---|---|---|---|
| `unpaid` | no successful payment | default | "Not paid yet" | "Not paid yet. Don't start this milestone until it shows as paid." (fund-then-work) or "The client pays after approving this milestone" (pay-on-approval) |
| `payment_pending` | checkout opened, or provider says `authorized`/`pending` | the server created the order | "{P} is confirming your payment. Don't pay again." | "The client's payment is being confirmed by {P}." |
| `payment_failed` (transient) | provider says failed or expired | **[P]** webhook or fetch | "The payment didn't go through. Nothing was charged, or it will be returned by your bank." | "The client's payment didn't go through." |
| `paid_to_freelancer` | **F1/F2**: captured on the freelancer's MID | **[P]** verified signature **and** fetched payment `captured` with matching amount, or a signed webhook | "Paid ₹X to {F} via {P} on {date}. WorkHive doesn't hold this money." | "The client paid ₹X into your {P} account. {P} settles it to your bank." |
| `held_by_provider` | **D+B**: captured, and the vendor split exists **on hold** | **[P]** captured **and** split/transfer fetched with hold status | "Paid. {P} is holding {F}'s share (₹Y) until you approve." | "The client paid. {P} is holding your share (₹Y) until the client approves or a dispute is decided." |
| `release_requested` | D+B: WorkHive asked {P} to release | release API accepted (request id stored) | "Your approval was sent to {P}." | "Release requested from {P}. Waiting for confirmation." |
| `released` | D+B: hold lifted | **[P]** fetch or webhook shows the split released or eligible | "Payment released by {P} to {F}." | "{P} has released ₹Y to you. Settlement to your bank is pending." |
| `settled` | money reached the freelancer's bank | **[P]** settlement webhook or report with a UTR | "Settled to {F}'s bank on {date}." | "Settled to your bank account ••1234 on {date} (UTR …)." |
| `refund_pending` | refund created at the provider | the provider returned a refund id | "Refund of ₹X in progress ({P} ref …). Banks usually take 5–7 working days." | "A refund of ₹X to the client is in progress." |
| `refunded` / `partially_refunded` | | **[P]** refund `processed` | "Refunded ₹X to your original payment method on {date}." | "₹X was refunded to the client." |
| `disputed` | platform dispute open, or chargeback | dispute opened, or **[P]** `dispute.*` | "Under review: dispute #… (see process)." | same |

Contract status (`Contract.status`):
- **New contracts:** `offered` → `active` → `completed`, or `cancelled` | `in_dispute`.
- **Unchanged:** existing direct contracts (`active`/`delivered`/`completed`/`cancelled`) and legacy statuses.

**Wording rules (enforced in one `projectStatus.js`-style dictionary, server and client):**
1. **Never** "escrow", "Escrow funded", "Funds secured", "protected", "guaranteed", "safe with WorkHive", or "WorkHive holds your money".
   - The only exception is a true escrow product (bank plus trustee), naming both.
2. "Held by {P}" only in `held_by_provider`, i.e. after the provider confirms the hold exists.
3. "Payment released" only in `released` or `settled`. "Paid out" or "in your bank" only in `settled`.
4. "Paid" only after **[P]** capture. "Refunded" only after **[P]** processed.
5. Always name the provider ("via Cashfree", "PayU is holding"), never "WorkHive pays you".
6. **No real-money "wallet", "balance" or "withdraw"** anywhere. "Earnings" is a list of provider-confirmed settlements.
7. Every money screen shows these, with their source:
   - the price;
   - WorkHive's fee (and GST on it, if registered);
   - provider fees (actual, or "estimated, the final figure comes from {P}");
   - statutory deductions, if any;
   - the net.

### 3.2 Client experience (1–10)

1. **Choose and accept a proposal.** "Hire" no longer creates an active contract. It creates an **offer** (`Contract.status = offered`) with milestones. The client can split the price into milestones; by default, one milestone equals the proposal amount.
2. **Review the contract.** One screen shows:
   - scope, deliverables, revisions, deadline;
   - the milestone list;
   - the **price**;
   - the **WorkHive service fee** (F1-b, with its GST if applicable) or "WorkHive's commission is charged to the freelancer: X%" (F1-c or D);
   - the **total you pay**;
   - provider and payment-method notes ("UPI and cards accepted; no extra charge on UPI");
   - the refund and cancellation policy;
   - the payment model in one sentence: F1 = "You pay {F} directly through {P}; WorkHive doesn't hold the money"; D+B = "{P} holds {F}'s share until you approve".
3. **Accept the terms.** The acceptance is recorded with time, IP and terms hash. The freelancer is then asked to accept too (freelancer step 1). Payment is possible only when both have accepted and the freelancer's `VendorAccount.status = active` (F1/D).
4. **Pay through WorkHive's interface.** "Pay milestone 1: ₹X" opens the provider's checkout inside WorkHive.
   - The order is created server-side from the DB amount, with an idempotency key of `pay:{milestoneId}:{attemptNo}`. An open order is reused (`market.js:394-445` pattern).
   - F1-b: on success of the milestone payment, the "WorkHive service fee ₹f" checkout opens immediately on WorkHive's MID.
5. **Server verification.** The browser callback is not trusted by itself.
   - The server verifies the signature against the **stored** order id.
   - It fetches the payment and requires `captured`, the amount equal to the milestone amount, INR and the correct account.
   - It then moves to `paid_to_freelancer` or `held_by_provider` in one MongoDB transaction with ledger entries.
   - Pending or authorized gives `payment_pending`, with polling (existing `Dashboard.jsx:147-179`). The webhook and the reconciliation job finish it if the browser is closed.
6. **Confirmed status** per the §3.1 table, plus an email receipt containing:
   - provider payment id;
   - amount;
   - method;
   - payee (the freelancer, as merchant of record, under F1);
   - WorkHive fee receipt or invoice.
7. **Track progress.** A milestone card shows `workStatus` and `moneyStatus` separately, with history (AuditLog-backed and readable).
8. **Review the deliverable.** The freelancer submits a note plus attachments or links. The client either **approves** or **requests changes** (the existing logic, per milestone).
   - An optional auto-approval timer (for example 7 days after submission, stated in the terms) applies to D+B only, so the hold can't sit forever.
9. **Raise an issue.** "Report a problem" opens a `Dispute`, with a ticket number and acknowledgement within 24 hours (the stricter IT Rules clock). Effect:
   - D+B: the release freezes, and an admin decides release, refund or partial (§6.2).
   - F1: WorkHive mediates. A refund needs the freelancer's account (the freelancer acts, or WorkHive triggers it via the partner API if that is permitted, PCR). The UI says WorkHive cannot force it.
10. **Transaction history and receipts.** A "Payments" page lists each payment, fee charge and refund, with provider references and downloadable receipts, all built from `Payment`/`Refund`/`FeeLine`.

### 3.3 Freelancer experience (1–8)

1. **Set up payments and accept the contract.**
   - First time only: "Set up payments with {P}". This is provider-hosted KYC; WorkHive stores only the provider account id, the status and the masked last 4 digits.
   - Then the freelancer reviews the offer (the same screen as client step 2, showing the price, the commission if charged to them, the expected provider fee and the net) and accepts.
2. **See the amount and the real payment status.** The milestone shows `moneyStatus` from the provider, never a WorkHive balance.
3. **Start per the rules.**
   - Fund-then-work: the "Start" control is enabled only at `paid_to_freelancer` or `held_by_provider`. Before that: "Don't start yet; the client hasn't paid this milestone."
   - Pay-on-approval: start allowed, with the warning "WorkHive can't make the client pay."
4. **Submit** the deliverable (note plus attachments): `workStatus = submitted`.
5. **See settlement progress:**
   - F1: `paid_to_freelancer` → `settled`, with the provider's expected settlement date where the API gives one;
   - D+B: `held_by_provider` → `release_requested` → `released` → `settled`.
6. **Receive the settlement.** "Settled to your bank ••1234 on {date}, UTR …" only when the provider settlement data says so.
7. **See the transaction record and charges.** An "Earnings" list per milestone:
   - gross;
   - WorkHive commission (if any);
   - provider fee (actual, `provider_reported`);
   - TDS/TCS (if the CA enables them);
   - net settled;
   - provider references.
8. **Disputes and refunds:**
   - the freelancer sees any dispute and can add evidence;
   - under F1 the freelancer is the one who issues refunds (or approves WorkHive triggering one);
   - under D+B the freelancer sees the admin decision and its execution status.

---
## 4. Provider-agnostic server design

### 4.1 Adapter interface (`Server/lib/payments/adapter.js`)

All amounts are integer paise and INR. Every mutating call takes an `idempotencyKey`.

- **Where the provider supports native idempotency,** send the key in the provider header (for example Cashfree's `x-idempotency-key` on supported APIs; PCR per API).
- **Otherwise,** put it in the provider's `receipt`/`notes`/reference field and do a **lookup-before-retry**: fetch by reference before creating again.
- Every method returns **normalised** objects plus `raw` (stored, never sent to the browser).

```text
interface PaymentProvider {
  id: 'cashfree' | 'payu' | 'razorpay' | 'pinelabs' | 'fake'
  mode(): 'test' | 'live'                        // derived from the key prefix or config; must match ProviderAccount.mode
  capabilities(): { split, hold, maxHoldDays|null, holdExpiry: 'payer'|'vendor'|'merchant'|null,
                    partnerSubmerchants, partnerFee, partialRefund, splitRefund, partialRelease,
                    nativeIdempotency: string[], settlementWebhook, disputeWebhook }

  // vendor (freelancer) onboarding: provider-hosted KYC whenever possible
  createVendor({ user, kind: 'partner_submerchant'|'child_merchant'|'linked_account'|'vendor', idempotencyKey })
      -> { providerAccountId, onboardingUrl?, status }
  getVendor(providerAccountId) -> { status, requirements[], settlementDestinationMasked, raw }

  // collection
  createOrder({ paymentId, amount, onBehalfOf?: providerAccountId,         // F1: freelancer's account
                splits?: [{ providerAccountId, amount, hold: boolean }],    // A/D
                customer: { name, email, phone }, expiresAt, idempotencyKey })
      -> { providerOrderId, checkout: {...public params only...} }
  verifyCheckoutReturn({ providerOrderId, params }) -> { ok, providerPaymentId }   // signature check against OUR stored order id
  fetchPayment(providerPaymentId, { onBehalfOf? }) -> { status: 'created'|'authorized'|'captured'|'failed'|'refunded'|'partially_refunded',
                                                       amount, currency, method, fee, tax, capturedAt, orderId, accountId, raw }
  listOrderPayments(providerOrderId, { onBehalfOf? }) -> Payment[]
  capture(providerPaymentId, amount, idempotencyKey)                       // only if manual capture is configured

  // hold / release (B)
  getSplits(providerPaymentId) -> [{ providerSplitId, providerAccountId, amount, state: 'held'|'released'|'settled'|'reversed'|'failed', raw }]
  releaseSplit({ providerSplitId, amount?, idempotencyKey }) -> { requestId, state }
  reverseSplit({ providerSplitId, amount, idempotencyKey }) -> { reversalId, state }

  // refunds
  refund({ providerPaymentId, amount, reverseSplits?: [...], onBehalfOf?, idempotencyKey })
      -> { providerRefundId, status: 'pending'|'processed'|'failed' }
  fetchRefund(providerRefundId) -> { status, amount, processedAt, arn?, raw }

  // settlements, for reconciliation
  listSettlements({ from, to, accountId? }) -> [{ providerSettlementId, accountId, amount, fees, tax, utr, settledAt, items: [{ type, providerRefId, amount }] }]
  listPayments({ from, to, accountId? })  /  listRefunds({ from, to })

  // disputes and chargebacks
  listDisputes({ from, to }) / fetchDispute(id) / submitDisputeEvidence(id, files, idempotencyKey)

  // webhooks
  verifyWebhook(rawBody: Buffer, headers) -> boolean                        // HMAC over RAW bytes, timing-safe, fail closed
  parseWebhook(rawBody, headers) -> [{ providerEventId, type: NormalisedType, occurredAt, livemode, refs: {orderId, paymentId, refundId, splitId, accountId, settlementId, disputeId} }]
}
NormalisedType = payment.authorized | payment.captured | payment.failed | refund.processed | refund.failed |
                 split.held | split.released | split.reversed | split.failed | settlement.processed |
                 vendor.status_changed | dispute.opened | dispute.updated | dispute.closed
```

**Rules for adapters**
- **Never mark state from webhook content alone.** Webhooks are hints: verify the signature, then **re-fetch** the object from the provider API and apply the fetched state. This also defeats replayed-but-validly-signed old events.
- If the provider event id is missing, derive the dedupe key as `sha256(provider + type + objectId + objectStatus)`.
- Files: `lib/payments/{adapter.js, registry.js, fake.js, cashfree.js, payu.js, razorpay.js (wraps the existing lib/razorpay.js), pinelabs.js}`.

### 4.2 Data model (MongoDB / Mongoose)

All money is integer paise; `currency: 'INR'`. Every collection has `createdAt`/`updatedAt`. **Never store:** PAN images, full bank account numbers, card data or secrets. Store provider ids and masked values only.

**ProviderAccount** (WorkHive's own accounts; few documents)
- Fields: `provider`, `mode: test|live`, `merchantId`.
- `products: { pg, split, hold, partner, payouts }`, each `{ status: not_requested|requested|approved|rejected, approvedAt, evidenceNote }`. Records the provider's **written** confirmations (PCR answers).
- `keyEnvNames: { id: 'CASHFREE_APP_ID', secret: 'CASHFREE_SECRET', webhook: 'CASHFREE_WEBHOOK_SECRET' }`. Env var **names** only.
- `holdPolicy: { maxDays, expiryGoesTo }`, `settlementCycle`, `active: boolean`.
- Unique: `(provider, mode)`.

**VendorAccount** (the freelancer at a provider; replaces `user.payout`, `userSchema.js:76-82`)
- `user`, `provider`, `mode`, `kind: partner_submerchant|child_merchant|linked_account|vendor`, `providerAccountId`.
- `status: not_started|submitted|under_review|needs_info|active|suspended|rejected` ([P] for every status beyond `submitted`).
- `requirements[]`, `settlementDestinationMasked` ('••1234' or 'a…@okhdfc'), `providerAgreementAccepted: Date`, `lastSyncedAt`.
- `gstin?`, `panLast4?` (only if needed for TDS or TCS reporting, on the CA's advice).
- `history[{at, from, to, source: webhookEventId|sync}]`.
- Unique: `(provider, mode, providerAccountId)`, `(user, provider, mode)`.

**Contract** (extend `contractSchema.js`; legacy fields untouched)
- `flow: 'direct' | 'managed'` (new `managed` for paid contracts), `paymentMode: 'none'|'f1_direct'|'f2_link'|'f3_invoice'|'d_split_hold'|'a_split'|'a_split_hold'`, `provider`.
- `status` adds `offered`, `in_dispute`.
- `terms: { version, text, hash, scope, deliverables, revisionsAllowed, deadline, cancellationPolicy, refundPolicy, startRule: 'fund_then_work'|'pay_on_approval', autoApproveDays? }`.
- `acceptance: { client: {at, ip, ua, termsHash}, freelancer: {at, ip, ua, termsHash} }`.
- `feeSchedule: { commissionBps, commissionPayer: 'client'|'freelancer', commissionGstBps (0 until registered), providerFeeBearer: 'workhive'|'freelancer'|'client_cards_only', tdsEnabled, tcsEnabled }`. Frozen at acceptance.
- `totals: { price, commission, commissionGst, clientTotal, freelancerGross }`. Computed by `lib/money.js`; integer maths.
- `milestones: [ObjectId]`, `version` (optimistic concurrency).

**Milestone**
- `contract`, `seq`, `title`, `description`, `amount`, `commission`, `commissionGst`, `dueDate`.
- `workStatus`, `moneyStatus` (§3.1), `submissions[{at, note, attachments[{url, name, size, sha256}]}]`, `changeRequests[{at, note}]`, `approvedAt`, `approvedBy`, `autoApproveAt?`.
- `holdExpiresAt?` (from `ProviderAccount.holdPolicy`), `activePayment: ObjectId?`, `payments[]`, `refunds[]`, `dispute?`, `version`.
- Index: `(contract, seq)` unique; `(moneyStatus, holdExpiresAt)` for the watchdog.

**Payment** (one provider payment attempt for a milestone, or a WorkHive fee charge)
- `kind: 'milestone'|'workhive_fee'|'link'|'offline_reported'`.
- `contract`, `milestone`, `payer`, `payeeType: 'freelancer'|'workhive'`, `payeeVendorAccount?`.
- `provider`, `mode`, `onBehalfOf?`, `providerOrderId`, `providerPaymentId`, `idempotencyKey`, `attempt`.
- `amount`, `currency`, `method`.
- `status: created|pending|authorized|captured|failed|expired|refunded|partially_refunded|disputed`.
- `splits[{ vendorAccount, amount, providerSplitId, state: pending|held|release_requested|released|settled|reversed|failed, releaseRequestId?, releasedAt?, settledAt?, utr? }]`.
- `fee`, `tax` (provider-reported), `capturedAt`, `failureCode`, `failureReason`, `expiresAt`, `lastFetchedAt`.
- Unique: `idempotencyKey`; `(provider, mode, providerOrderId)`; `(provider, mode, providerPaymentId)` sparse. **These fix the missing indexes A §4 notes for `razorpay.orderId`/`paymentId`.**
- Partial unique: `{milestone, kind:'milestone', status:{$in:['captured','authorized']}}`, i.e. at most one live successful payment per milestone; a second capture triggers an automatic stray refund.

**Settlement** (from provider reports or webhooks; reconciliation input)
- `provider`, `mode`, `providerSettlementId`, `recipientType: 'workhive'|'vendor'`, `vendorAccount?`.
- `amount`, `fees`, `tax`, `utr`, `settledAt`, `items[{ type: payment|refund|split|adjustment|chargeback, providerRefId, amount, matched: ObjectId? }]`, `status: reported|matched|mismatch`.
- Unique: `(provider, mode, providerSettlementId)`.

**Payout** (D+B/A: one held split's life cycle, mirrored as its own record for clean reporting)
- `payment`, `milestone`, `vendorAccount`, `amount`, `providerSplitId`.
- `status: held|release_requested|released|settled|reversed|failed`, `releaseIdempotencyKey`, `requestedBy` (user or admin, plus reason), `requestedAt`, `releasedAt` [P], `settledAt` [P], `utr`.
- Under F1, no Payout docs: settlement is tracked on `Settlement` plus `Payment`.

**Refund**
- `payment`, `milestone`, `amount`, `reason`, `initiatedBy{user, role}`, `approvedBy?` (admin for D+B; freelancer or partner for F1).
- `idempotencyKey`, `providerRefundId`, `status: requested|approved|submitted|processed|failed` (`processed` and `failed` are [P]), `splitReversals[{providerSplitId, amount, state}]`, `processedAt`, `arn?`, `failureReason`.
- Unique: `idempotencyKey`, `(provider, providerRefundId)` sparse.

**FeeLine** (PlatformCommission, GST on commission, ProviderFee, statutory items)
- `kind: platform_commission|platform_commission_gst|provider_fee|provider_tax|split_fee|payout_fee|tcs_gst|tds_income_tax|chargeback_fee`.
- `payment?`, `milestone?`, `contract`, `amount`, `rateBps?`, `basis`, `bearer: client|freelancer|workhive`.
- `source: 'computed'|'provider_reported'|'invoice'`, `invoiceNo?`, `reversedBy?` (FeeLine).
- Commission is computed at acceptance (`computed`). Provider fees are always taken from the provider payment entity or settlement report (`provider_reported`); estimates are shown in the UI only, never stored as facts.

**Dispute**
- `type: 'platform'|'chargeback'`, `contract`, `milestone`, `openedBy{user, role}`, `reason`, `amountInDispute`, `ticketNo` (sequential, shown to the user).
- `status: open|awaiting_response|under_review|decided|executing|closed`.
- `deadlines: { ackBy, responseBy, decideBy }`, `evidence[{by, at, note, attachments}]`.
- `decision: { outcome: release|refund|split, releaseAmount, refundAmount, decidedBy (admin id), at, reasoning }`, `executionRefs[]` (Payout and Refund ids).
- `providerDisputeId?`, `providerStatus?` (chargebacks, [P]).

**WebhookEvent** (raw store; written **before** processing)
- `provider`, `mode`, `providerEventId`, `type` (raw), `normalisedType`, `receivedAt`, `signatureOk`, `livemode`.
- `rawBody` (Buffer/string; PII-minimised retention, see §5), `headersSubset` (signature, timestamp, event id).
- `status: received|processed|ignored|failed|deferred`, `attempts`, `lastError`, `processedAt`, `refs{...}`, `appliedChanges[]`.
- Unique: `(provider, mode, providerEventId)`. A duplicate insert gives `200 OK` with no processing.
- Signature-failed requests are logged in a capped `WebhookReject` collection (no body), never in `WebhookEvent`.

**LedgerEntry** (append-only, double entry; mirrors **provider-confirmed** movements only; **not a wallet**)
- `journalId`, `at`, `account`, `debit`, `credit` (one of them > 0), `currency`, `contract`, `milestone`, `party?`.
- `source: { type: webhook_event|fetch|settlement_report|admin_decision, id }`, `provider`, `providerRef`, `memo`.
- Unique: `(source.type, source.id, account, leg)`, so a replay can't double-post.
- **Every journal balances (Σdebit = Σcredit).** No update or delete; corrections are reversing journals.
- **Chart of accounts:** these are memorandum accounts describing money **at the provider**, not WorkHive's bank:
  - `provider_clearing:{provider}`
  - `held_for_vendor:{vendorAccount}` (D+B only)
  - `vendor_payable_settled:{vendorAccount}`
  - `paid_to_vendor_merchant:{vendorAccount}` (F1: the freelancer's own MID)
  - `workhive_revenue_commission`
  - `workhive_revenue_fee`
  - `provider_fee_expense`
  - `gst_output_payable`
  - `client_refunds`
  - `chargebacks`
  - `tds_payable` / `tcs_payable`
- **Example, D+B capture of ₹10,000 at 10%:**
  - Dr `provider_clearing` 10,000
  - Cr `held_for_vendor:F` 9,000
  - Cr `workhive_revenue_commission` 1,000
- **Release, then settlement:**
  - Dr `held_for_vendor:F` 9,000
  - Cr `vendor_payable_settled:F` 9,000
- **Provider fee reported:**
  - Dr `provider_fee_expense` x
  - Cr `provider_clearing` x
- Only WorkHive's revenue accounts are WorkHive's money. No user-facing "balance" is ever derived from the ledger.

**AuditLog** (append-only)
- `at`, `actor{type: user|admin|system|provider, id, role}`, `action`, `target{type, id}`, `before`, `after` (diff of the relevant fields), `reason?`, `ip`, `ua`, `requestId`.
- Covers every state change, admin view of PII, and admin action.

**IdempotencyRecord**
- `key` (unique), `operation`, `requestHash`, `status: in_flight|succeeded|failed`, `providerRef?`, `responseSummary`, `lockedUntil`.
- Used both for provider calls and for client POSTs (an `Idempotency-Key` header from the browser for pay, approve and release clicks).

**ReconciliationRun**
- `date`, `provider`, `mode`, `window{from, to}`, `counts{payments, refunds, settlements, splits}`, `mismatches[{type, ref, expected, actual, severity}]`, `status: ok|mismatch|error`, `alertedAt`.

**Staff** (admin)
- `user.staff: { role: 'admin'|'support', since, twoFactor: true }`. Kept separate from the marketplace `role` enum (`userSchema.js:38-41`), so the client/freelancer logic is unaffected.

### 4.3 State machines ([P] = only on provider confirmation, i.e. a verified signature plus a re-fetched object, or a settlement report)

**Payment**

```text
created --(checkout opened)--> pending --[P authorized]--> authorized --[P captured]--> captured
pending|authorized --[P failed]--> failed          created|pending --(expiresAt passed AND [P] no capture on fetch)--> expired
captured --[P refund processed, partial]--> partially_refunded --[P rest processed]--> refunded
captured|partially_refunded --[P dispute opened]--> disputed --[P won]--> previous | --[P lost]--> refunded/partially_refunded (chargeback)
```

**Milestone.moneyStatus**
- F1:
  - `unpaid → payment_pending → paid_to_freelancer [P] → settled [P]`
  - `payment_pending → unpaid` (on `payment_failed` [P] or expiry)
- D+B:
  - `unpaid → payment_pending → held_by_provider [P: captured AND split held]`
  - `→ release_requested` (server action, allowed only from `workStatus = approved`, auto-approval, or `Dispute.decision`)
  - `→ released [P] → settled [P]`
- Refund (any mode):
  - `{paid_to_freelancer|held_by_provider|released} → refund_pending` (provider accepted the request)
  - `→ refunded | partially_refunded [P]`
  - `refund_pending → (previous)` (on `refund.failed` [P], with an admin alert)
- Disputes: `→ disputed` from any paid state. This freezes `release_requested` (enforced by a conditional update filter `{dispute: null}`).

**Milestone.workStatus**
- `not_started → in_progress` (allowed when `startRule = pay_on_approval`, or `moneyStatus ∈ {paid_to_freelancer, held_by_provider}`)
- `→ submitted ⇄ changes_requested → approved` (client), or `→ approved` (auto-approval timer, D+B only, if in the terms)
- `not_started → cancelled` (either party before payment; after payment only via refund or dispute)

**Payout (split)**
- `held [P] → release_requested → released [P] → settled [P]`
- `held|release_requested → reversed [P]` (refund)
- `* → failed [P]` (alert; never auto-retried without admin review)

**Refund**
- `requested → approved` (rules: client before work starts under D+B; admin decision; freelancer consent under F1)
- `→ submitted` (provider id)
- `→ processed [P] | failed [P]`

**VendorAccount**
- `not_started → submitted → under_review [P] → active [P] | needs_info [P] | rejected [P]`
- `active ⇄ suspended [P]`
- Paying is allowed only when `active`, checked at order creation **and** re-checked from the provider if `lastSyncedAt` is older than 24 h.

**Dispute**
- `open → awaiting_response → under_review → decided` (admin, reason mandatory)
- `→ executing` (Refund and Payout records created)
- `→ closed` (when every execution ref is [P] final)

**Contract**
- `offered → active` (both acceptances and an active vendor account)
- `→ completed` (all milestones approved and money final: `settled`, `refunded`, or `paid_to_freelancer` with settlement for F1)
- `offered → cancelled`; `active → cancelled` only if no milestone has money in a non-final state
- `active ⇄ in_dispute`

**Applying a provider fact** (webhook, fetch or report) is one function, `applyProviderFact(fact)`. Inside a MongoDB transaction it:
1. checks the current state allows the transition (a conditional update on `status` plus `version`);
2. updates the Payment/Payout/Refund and Milestone;
3. writes the balanced LedgerEntry journal (with the unique source key);
4. writes the AuditLog;
5. marks the WebhookEvent `processed`.

The same function serves the checkout-return route, webhooks, the "resync" admin button and reconciliation. **There is no other path to a money state.**

---
## 5. Controls checklist

| Control | Mechanism | Today (A §12) | Where |
|---|---|---|---|
| **Server-side payment creation** | The amount always comes from `Milestone.amount` (frozen at acceptance), never from the request. The order is created only by the server. The payee account comes from the DB `VendorAccount`, never from the browser. One open order per milestone is reused (the `market.js:394-445` pattern, keyed on `pay:{milestoneId}`). | Present (per contract) | `router/payments.js` `POST /milestones/:id/pay` |
| **Checkout signature verification** | The adapter's `verifyCheckoutReturn` with HMAC against the **stored** order id, timing-safe, failing closed without a secret (reuse `razorpay.js:55-60`, `safeEqual`). Then `fetchPayment`: status `captured`, amount, currency, order id **and the account** must all match. | Present | adapter + `applyProviderFact` |
| **Webhook verification on raw body** | A dedicated route `POST /webhooks/:provider` mounted **before** the JSON parser with `express.raw({type:'*/*'})` (today rawBody comes via `express.json({verify})`, `server.js:22`).<br>• Timing-safe HMAC; reject when the secret is missing.<br>• Check `livemode` and mode against `ProviderAccount.mode`.<br>• Reject timestamps older than a tolerance where the provider signs one.<br>• **Sandbox test:** prove on Vercel that rawBody equals the bytes sent (the Vercel wrapper `api/index.js` must not pre-parse).<br>• Fix NOWPayments' re-serialised-body HMAC (`nowpayments.js:30-35`) or retire it. | Present for Razorpay | `router/webhooks.js` |
| **Duplicate payment prevention** | • Partial unique index: one live captured payment per milestone.<br>• Order reuse.<br>• `IdempotencyRecord` on the "Pay" click.<br>• The button is disabled while `payment_pending`.<br>• A second capture gets an automatic stray refund (reuse the `refundStray` design, `market.js:116-128`, with an IdempotencyRecord instead of the `strayRefunds` array). | Present | `lib/payments/collect.js` |
| **Idempotency keys on every provider call** | Deterministic keys: `pay:{milestone}:{attempt}`, `fee:{milestone}`, `release:{payout}`, `refund:{refundDoc}`, `reverse:{split}:{n}`, `vendor:{user}:{provider}`.<br>• Use the native header where supported (PCR per provider and API); otherwise reference fields plus lookup-before-retry.<br>• `IdempotencyRecord` blocks concurrent duplicates (`in_flight` with `lockedUntil`). | Missing | adapter wrapper `callProvider(op, key, fn)` |
| **Failed and pending payments** | • `payment_pending` with browser polling (existing UI) plus the webhook plus a **sweeper**: a cron (as often as the Vercel plan allows; otherwise also on dashboard load) re-fetches every `pending/authorized` Payment older than 10 minutes.<br>• Orders get `expiresAt`; when expired, re-fetch, then `expired`.<br>• Capture mode: auto-capture must be confirmed in the provider dashboard, **or** call `capture()` explicitly (the legacy code relies silently on auto-capture, A §6.4). | Partial | `cron/sweep.js` |
| **Duplicate webhooks** | Unique `(provider, mode, providerEventId)` on `WebhookEvent`; state-conditional updates; unique ledger source keys. Return 2xx quickly for duplicates; return 5xx on processing errors so the provider retries. | Present (state-based) | webhooks pipeline |
| **Refund reconciliation** | • Refund is `submitted` until [P] `processed`. The UI never says "Refunded" before that (fixes A §14 wording #6).<br>• Handle `refund.failed` with an admin alert.<br>• Partial refunds supported.<br>• The daily job re-fetches every `submitted` refund older than 24 h and flags any over 7 days.<br>• The FeeLine notes that the provider fee is **not** returned on refund (D §0.6), so the cost is visible. | Partial | reconcile job |
| **Chargebacks** | • Subscribe to `dispute.*` (or the provider equivalent; PCR).<br>• Create `Dispute{type:'chargeback'}` and set the milestone to `disputed`.<br>• D+B: freeze release; if already released, record the provider's recovery from WorkHive (`chargebacks` ledger account) and pursue the freelancer under the terms.<br>• F1: the chargeback is on the freelancer's MID; WorkHive only mirrors status if the partner webhooks expose it (PCR).<br>• An evidence-upload tool for admins. | Missing | `router/admin.js`, webhooks |
| **Payout status verification** | • `released` only after [P] fetch or webhook shows the split released.<br>• `settled` only from a settlement webhook or report with a UTR.<br>• Never set "paid" on the API call's success (fixes `market.js:673-674`).<br>• Under F1, settlement data comes from partner settlement APIs (PCR). If unavailable, the freelancer sees "Paid into your {P} account" and no settlement claim. | Missing | reconcile job |
| **User authorisation** | • Party check per contract (keep `loadContract` 404s, `market.js:137-149`).<br>• Action matrix: only the client pays, approves and requests changes; only the freelancer submits and accepts offers; refunds per rules; **only the server/admin calls release**, and only from `approved`, auto-approval or a dispute decision.<br>• **Remove the role-less "both sides" exception** for payment actions (`market.js:59`).<br>• Rate-limit payment endpoints (none today).<br>• Admin routes need `staff.role` plus a step-up email code each session. | Present, with weaknesses | `middleware/authorize.js` |
| **DB transaction integrity** | • Atlas clusters are replica sets, so `session.withTransaction` is available. **Provider calls are never inside a transaction.**<br>• Pattern: (1) a transaction writes the intent (Refund `approved`, IdempotencyRecord `in_flight`); (2) the provider is called with the idempotency key; (3) a transaction applies the result via `applyProviderFact`.<br>• If the process dies between (2) and (3), the sweeper or reconciliation finds the in-flight record and resolves it by lookup.<br>• Fix the legacy non-atomic spots listed in A §12 (release then wallet credit, `wallet.js:24-29`).<br>• **Verify transactions on the actual Atlas tier in use** (EST: supported on shared tiers, with limits). | Partial | `lib/db/tx.js` |
| **Financial audit log** | `AuditLog` (actor id, before and after) plus the append-only `LedgerEntry` plus the raw `WebhookEvent`. Retention per the CA (GST records are generally kept 6+ years; OPEN). The existing `contract.events` stays as user-facing history, not as the audit trail. | Partial | `lib/audit.js` |
| **Secret management** | • Env vars only (Vercel encrypted env); separate test and live projects or variables.<br>• `ProviderAccount.keyEnvNames` holds names only.<br>• The webhook secret is distinct from API keys and rotated by a documented procedure.<br>• Startup refuses live keys when `TEST_MONEY` is on, and **test money defaults to OFF** (today it is ON by default, `testMoney.js:8-10`).<br>• `/health` stops revealing live/test/missing publicly; only `ok` is public, and details go behind admin (`server.js:35-59`).<br>• No secrets in logs; scrub `raw` provider payloads of PII before logging. | Present, minor issues | config |
| **Daily reconciliation job** | Vercel Cron → `api/cron/reconcile.js` (protected by `CRON_SECRET`), paginated and resumable within function time limits (check the plan: Hobby cron is daily only, EST). For D−2..D it:<br>• lists provider payments, refunds, splits and settlements;<br>• matches them 1:1 against DB records;<br>• checks ledger invariants (each journal balances; per milestone: captured = commission + vendor share + refunds ± adjustments);<br>• lists stuck states: pending over 30 min, `release_requested` over 24 h, refund `submitted` over 7 days, holds within 5 days of `holdExpiresAt`, vendor `under_review` over 7 days;<br>• writes `ReconciliationRun` and emails the admin on any mismatch.<br>**Auto-fixes only by `applyProviderFact` from fetched provider data**; never by editing amounts. | Missing | `lib/reconcile.js` |
| **Hold-expiry watchdog** (B only) | Daily: holds at day `maxDays−10` get an alert plus a reminder to the client; at `maxDays−5`, apply the terms' default (auto-approve if delivered and no dispute, otherwise refund), executed with an admin confirmation screen. **This prevents the provider's expiry default from sending money to WorkHive.** | n/a | `cron/holds.js` |
| **Admin role and tools** | §6.2. | Missing | `router/admin.js`, `Client/src/Components/Admin/*` |
| **Test/live separation** | • `mode` on every money document.<br>• Indexes include `mode`.<br>• The UI shows a "Test payment" badge in test mode.<br>• The webhook rejects events whose `livemode` doesn't match. | Missing | everywhere |
| **Grievance and dispute clocks** | `Dispute.deadlines`: acknowledge within 24 h (IT Rules, stricter than E-Com's 48 h); resolve within 15 days (IT) or one month (E-Com). Shown on the ticket. | Missing | disputes |

---

## 6. Before any real-money launch

### 6.1 Data and wording fixes (from A §14 "Wording that may mislead users today")

| # | Today | Fix |
|---|---|---|
| 1 | `released` label "Completed and paid out" (`projectStatus.js:15`) and event "Payment released" (`ProjectCard.jsx:365`) for every legacy release, including tracked, crypto and test, where nothing was paid out | Label per legacy escrow type:<br>• route: "Completed: hold lifted at Razorpay";<br>• tracked/crypto with `payout:'due'`: "Completed: payout to {F} still owed by WorkHive (manual)";<br>• test: "Completed (test money, nothing was paid)". |
| 2 | Legal pages and Bee say "Older project, paid through escrow" (`PricingPage.jsx:54`, `RefundsPage.jsx:40`, `AboutPage.jsx:96-97`, `assistantPrompt.js:53`), which doesn't match the card text, and unpaid ones aren't "paid" | Use one phrase everywhere: "Older project (from before 19 Dec 2026)". Describe the money state per contract, not generically. |
| 3 | "escrow" across status copy, Terms, Refunds, `DeleteAccount.jsx:14` | Remove the word "escrow" from all copy. Legacy: "payment held at Razorpay (Route)" only where `escrow:'route'` and a transfer exists; "payment received by WorkHive" for tracked/crypto; "test money" for test. |
| 4 | Terms: older payments "were processed by Razorpay … held until the client releases them" (`TermsPage.jsx:81-82`) | Split the sentence by legacy type, as in #3. |
| 5 | "₹X is on hold for {F}" (`ProjectCard.jsx:312`), "Paid. {F}'s share is on hold" (`Dashboard.jsx:177`); release sets `payout:'paid'` without settlement (`market.js:674`) | Show "on hold" only if `razorpay.transferId` exists and the fetched transfer is `on_hold`. After release: "Hold lifted; Razorpay settles to {F}" until a settlement is confirmed. |
| 6 | "Refund started." and status `refunded` set before Razorpay confirms (`market.js:697-700`, `Dashboard.jsx:54`) | `refund_pending` until `refund.processed`; handle `refund.failed`. |
| 7 | The test-money wallet collects **real** bank account numbers, IFSC, UPI IDs and crypto addresses for withdrawals that send nothing (`Wallet.jsx:96-109`) | **Remove the destination fields** (show "Test money: nothing is sent"), purge stored masked destinations if not needed, and set `TEST_MONEY` to default off. Fix the `walletSchema.js:11` ref `'Contract'` → `'Contracts'`. |
| 8 | Pricing and Terms say "nothing charged" for new projects | Correct today. Must be rewritten **before** a paid mode launches: commission %, who pays it, GST, provider fees, refund of fees. No drip pricing (CCPA dark-pattern guidelines). |
| 9 | Operator details blank; "WorkHive is run by WorkHive" (`business.js:3-12`, `TermsPage.jsx:23`) | Fill in the legal name of the individual or proprietor, address, contact, grievance officer (name, email, response times) and GSTIN if registered. **Providers' KYC and website checks require this** (C §1). E-Com Rules 2026 also require display from 1 Jan 2027. |
| 10 | `/health` reveals key mode and whether the webhook is set (`server.js:52-57`) | Restrict the details to admin. |
| 11 | Data | • Legacy contracts with `payout:'due'` (tracked/crypto) are money WorkHive **owes**: list them in admin, and settle and document each by hand with the CA.<br>• Make sure no real money remains in WorkHive's Razorpay or NOWPayments balance that belongs to a freelancer.<br>• Add DB indexes on `razorpay.orderId` and `razorpay.paymentId` for the legacy webhook. |

### 6.2 Minimum admin and dispute tooling (MVP, EST 4–6 days in F0)

- **Access:**
  - `user.staff.role ∈ {admin, support}`, set only by a DB script (no self-service).
  - Step-up email code per session (reuse `verify.js`).
  - Every view of PII and every action is written to `AuditLog`.
- **Read-only screens:**
  - Contracts and milestones with both statuses.
  - Payments, refunds, payouts and settlements with provider refs, and a deep link to the provider dashboard.
  - WebhookEvents: status, errors, raw (redacted).
  - Reconciliation runs and mismatches.
  - Vendor accounts and their provider status.
  - Reports (the existing `Report` collection: mark reviewed).
- **Actions** (each needs a typed reason and a two-step confirm, and goes through the same service functions users use):
  - **Resync from provider** (fetch → `applyProviderFact`). This is the only way to "fix" a money state.
  - **Dispute:** acknowledge, request evidence, decide (release / refund / split amount), execute. Execution creates Refund and Payout records and calls the provider with idempotency keys.
  - **Approve refund** (D+B), within the rules.
  - **Retry webhook** processing for `failed` events.
  - **Suspend user** (blocks new offers and payments; never touches money).
- **Deliberately absent:**
  - "Mark as paid", "Mark as released" or "Edit amount" buttons;
  - any balance adjustment;
  - any payout from WorkHive's funds.
- **Reports:** CSV export by month of payments, fees (commission, GST), refunds and chargebacks for the CA; a TDS/TCS register if enabled.
- **Dispute policy page** (public): grounds, evidence, timelines, possible outcomes, and the limits under F1 (WorkHive can't force refunds).

---

## 7. Phased plan (sandbox first; **nothing live until the owner approves in writing**)

| Phase | Build | Needs from outside | Exit criteria | EST days |
|---|---|---|---|---|
| **0. Now (no cost, no code risk)** | §6.1 wording and data fixes (#1–#7, #9–#11); keep the no-payment direct flow as the default | **Owner:** send the PCR questions (below) to Cashfree, PayU, Razorpay (Partners and Route reason code) and Pine Labs. **CA:** GST (TCS under F1 and D), TDS (s.393), turnover definition, Udyam/proprietor documents, record retention. **Lawyer:** B-Q3 and B-Q4 (child-merchant debit (i) vs (iv); marketplace-directed hold); F1 partner-model review; terms. Optional: Udyam registration and a current account in the trade name (eases KYC, B §6) | Legacy wording honest; questions sent; operator details published | 3–5 |
| **1. Foundation F0 (provider-agnostic)** | Offer and acceptance, milestones, money collections, adapter plus `fake.js`, webhook pipeline, ledger, audit, admin MVP, reconciliation framework, notifications. All behind a feature flag `PAYMENTS_MODE=off` | Nothing external | Full flow runs end to end against `fake.js`, including duplicate, failed, refund and dispute tests | 26–34 (F0 minus wording) |
| **2. Sandbox integration** | Pick by the PCR answers: (a) F1 on Cashfree Embedded or Razorpay Partners test mode; (b) D+B on PayU or Pine Labs UAT if they confirm. Implement the adapter, onboarding UI, checkout, webhooks, settlements; F1-b or F1-c fee | **Provider:** sandbox access to partner, child or split products (Cashfree Easy Split sandbox is self-serve; others PCR) | Every §5 control demonstrated in sandbox; reconciliation is clean for 7 consecutive days of scripted test traffic; raw-body webhook verified on a Vercel preview deployment | 12–18 |
| **3. Pre-live hardening** | Fee disclosure pages, terms v1, dispute policy, grievance officer, receipts and invoices for WorkHive's fee, TDS/TCS lines as the CA advises, load and replay tests, runbook (key rotation, incident, stuck money) | **Provider:** live approval of the exact product, **in writing**, covering eligibility, the ₹40 lakh point, hold maximum and expiry destination, refund and chargeback allocation, fees. **CA:** registrations done (GST if required, TAN if required). **Lawyer:** terms and dispute policy reviewed | Owner sign-off checklist complete | 5–8 |
| **4. Closed live pilot (owner approval required)** | Live keys; invited users only; per-milestone cap (for example ₹25,000) and monthly cap; daily manual review of the reconciliation run; kill switch `PAYMENTS_MODE=off` for new payments | Provider live account active; webhook secret set in production | 30 days with zero unexplained mismatches, every refund and settlement confirmed [P] | 2–3 (plus monitoring) |
| **5. General availability** | Lift caps gradually; F4 EMI methods; mandates for retainers if wanted | — | — | — |
| **6. When turnover exceeds ₹40 lakh (or on incorporation)** | Add the Razorpay Route adapter (A+B, reusing the legacy Route code) or keep PayU D+B; evaluate true escrow if incorporated | GST-3B or CA turnover proof; Route use-case declaration | Provider approval | 5–8 |

**Total to a closed live pilot: about 48–68 developer-days (EST),** excluding waiting time.

### 7.1 PCR questions to add to the ESCROW-RESEARCH §9 list

1. **Partner/embedded (F1):**
   - Can an **individual** (unregistered, or a sole proprietor) be your partner or platform?
   - Can sub-merchants be individuals with no website of their own?
   - Can we create orders, refunds and payment links on their behalf by API?
   - Do partner webhooks cover sub-merchant payments, settlements and disputes?
   - Can the partner set a platform fee or markup, and how is it disclosed and invoiced?
   - Test mode?
2. **Child merchant (D):**
   - In writing: is a split to an onboarded child merchant paid under Table 1 debit (i), so the ₹40 lakh condition doesn't apply to us?
   - Which entity is the merchant of record on the client's statement?
3. **Hold (B):**
   - Maximum hold.
   - Where money goes at expiry (payer, child or parent).
   - Partial release.
   - Release webhooks.
   - Settlement report fields (UTR per child).
4. **Fees:**
   - Is UPI MDR (when NPCI notifies it) added on top of your UPI platform fee?
   - Is the Cashfree 0% offer applicable to Easy Split and Embedded sub-merchants?
5. **Idempotency:** which APIs accept an idempotency key header?

---

## Appendix A: planned file map (nothing created; for the build phase)

**Server**
- `lib/payments/{adapter,registry,fake,cashfree,payu,razorpay,pinelabs}.js`
- `lib/{money,ledger,audit,reconcile,idempotency}.js`
- `lib/db/tx.js`
- `model/{providerAccount,vendorAccount,milestone,payment,settlement,payout,refund,feeLine,dispute,webhookEvent,ledgerEntry,auditLog,idempotencyRecord,reconciliationRun}Schema.js`
- `router/{payments,webhooks,disputes,admin}.js`
- `middleware/authorize.js`
- `api/cron/{reconcile,sweep,holds}.js`
- `vercel.json` `crons`
- **Changed:** `model/contractSchema.js` (fields in §4.2), `model/userSchema.js` (`staff`; `payout` is deprecated in favour of `VendorAccount`), `router/market.js` (accept → offer; per-milestone submit, changes and approve; legacy routes untouched), `server.js` (webhook router before the JSON parser; `/health` reduced), `lib/testMoney.js` (default off).

**Client**
- `Components/{ContractReview,MilestoneList,MilestoneCard,PayButton,PaymentStatus,PaymentsHistory,Earnings,PayoutSetup,DisputeForm}.jsx`
- `Components/Admin/*`
- `projectStatus.js` (the moneyStatus/workStatus dictionary of §3.1)
- **Changed:** `ProjectCard.jsx`, `Dashboard.jsx` (reuse the checkout loader and polling)
- **Retired for real money:** `Wallet.jsx`

**Keep untouched:** the legacy escrow path (`lifecycle.js isLegacy`, `market.js:374-757` legacy branches) until every legacy contract is closed. Then archive it.
