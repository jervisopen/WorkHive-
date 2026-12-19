# WorkHive: escrow and payment-protection research

Research date: 19 December 2026. This is research, not legal or tax advice. Confirm the points marked for a professional with a chartered accountant or a payments lawyer before going live.

**How it was done:**
- Five independent agents worked in parallel: a codebase audit, Indian regulation, escrow providers, PayU and Cashfree, and Escrow.com plus Razorpay.
- Nothing was paid, refunded, signed up for or emailed.
- No production payment setting or provider account was changed.
- The live site was only read.

**Labels:**
- **VERIFIED**: supported by an official page (linked).
- **PROVIDER CONFIRMATION REQUIRED** (PCR): not public; ask the provider.
- **UNVERIFIED**: no reliable evidence, or an inference.
- Regulatory points are also tagged **LAW** (confirmed law), **PROVIDER** (provider policy) or **INTERPRETATION**.

---

## 0. The short answer

1. **You can run WorkHive as an individual.** No Indian law found requires a company to run a freelance marketplace. The 2020 rule that did was removed in May 2021. (LAW)
2. **You cannot hold client money yourself.** Collecting clients' money and paying it on to freelancers is payment aggregation. That needs RBI authorisation, which only a company with at least ₹15 crore net worth can get. Running it without authorisation is a criminal offence under the PSS Act 2007, s.4 and s.26. (LAW)
   - This rules out a personal account.
   - It also rules out a WorkHive "wallet" holding real money.
3. **The only lawful way to "hold until approved" without a bank or trustee escrow** is through an RBI-authorised payment aggregator's split settlement with a hold. Razorpay, Cashfree and PayU are all authorised.
   - The money sits in the aggregator's RBI-mandated escrow account at a bank.
   - WorkHive only sends "release" or "refund" instructions.
   - This is **Model B**, not escrow. It must not be called escrow. (LAW + INTERPRETATION)
4. **The catch is a ₹40 lakh rule from September 2025.** An aggregator may pay a third party (the freelancer) on a marketplace's instruction only if that marketplace's annual turnover is **above ₹40 lakh**, or its exports are above ₹5 lakh. (LAW, RBI PA Directions 2025, Table 1)
   - Razorpay Route enforces this with GST-3B proof. (VERIFIED)
   - **Incorporating a company does not get around it**: a new company also has no turnover.
5. **True escrow (Model A), with a bank and a trustee holding the money, exists in India.** Examples are RazorpayX Escrow+ and Cashfree One Escrow.
   - Both are built for registered businesses.
   - Neither publishes prices.
   - Treat them as unavailable to an individual until a provider says otherwise in writing.
6. **Best realistic option for you today: PayU Split Settlements.**
   - It holds the freelancer's share **by default until WorkHive calls a release API**.
   - It lists "Individual" as an account type.
   - It charges ₹0 setup and ₹0 annual fee.
   - Three things only PayU can confirm decide whether it works for you:
     - Will they switch split on for an individual's account?
     - How long can money stay held?
     - Does the ₹40 lakh rule apply when freelancers are onboarded as PayU "child merchants"?

---

## 1. Why Razorpay is refusing Route (the split-and-hold feature)

**The evidence:**
- WorkHive's Razorpay account runs on **test keys**. The account's KYC or activation was under review.
- Earlier in this project, Route calls returned HTTP 403.
- Razorpay's connector reported "The Merchant is not activated". On a later call it reported "Authentication failed", so the connector's credential may differ from the account's.
- No written rejection notice exists anywhere in the code, the logs or the docs.

**What Razorpay's official documentation says** (VERIFIED, https://razorpay.com/docs/payments/route/ and https://razorpay.com/docs/payments/route/faqs/):
- "As per RBI Payment Aggregator guidelines issued in September 2025", Route needs one of these in FY25 or FY26:
  - domestic turnover **above ₹40 lakh**, shown by GST-3B returns, or
  - export turnover **above ₹5 lakh**, shown by FIRC.
- Razorpay also reviews a written "payer–payee transparency" use-case declaration.
- Accounts that didn't comply by 31 December 2025 had Route disabled.

**Most likely reason** (INTERPRETATION, not confirmed by Razorpay): both of these at once.
- The account isn't activated yet (live settlement needs an active account).
- A new, unregistered individual can't meet the ₹40 lakh turnover test or provide GST-3B returns.

**Ask Razorpay** (questions in section 9) for:
- the exact reason code;
- whether Route is enabled in test or live mode;
- whether this business type can ever qualify.

---

## 2. Can you solve this without incorporating?

| Goal | Without a company? | Notes |
|---|---|---|
| Run a freelance marketplace | **Yes** (LAW) | You still need GST, TDS, grievance-officer and consumer-rule compliance (section 8). |
| Accept ordinary online payments as a merchant | **Yes** (PROVIDER, VERIFIED) | Razorpay, Cashfree and PayU all list Individual or Unregistered accounts. |
| Hold the client's money until approval, through an aggregator (Model B) | **Possibly** | The ₹40 lakh rule may apply. Whether freelancers onboarded as the aggregator's own merchants avoid it is the key open question (section 9). Ask a lawyer. |
| True bank and trustee escrow (Model A) | **Unlikely** (PCR) | RazorpayX Escrow+, Cashfree One Escrow, Decentro, Castler and Open all appear to expect a company and an escrow agreement. |
| Hold the money yourself | **No** (LAW) | PSS Act s.4 and s.26. |

**Incorporating would help with true escrow, but not with the ₹40 lakh rule.** So incorporation alone is not the fix.

---

## 3. The three models

- **Model A, true escrow.** A neutral bank or trustee holds the funds in a dedicated escrow account under a multi-party agreement, and releases them when the agreed conditions are met. Contract and trust law apply. WorkHive only confirms milestones. Examples: RazorpayX Escrow+, Cashfree One Escrow, bank escrow accounts, trustee companies.
- **Model B, split settlement with a hold.** An RBI-authorised aggregator collects the payment into its own regulated escrow account at a bank. It pays shares to WorkHive (commission) and to the onboarded freelancer, and WorkHive's API instruction can delay the freelancer's share.
  - This protects the money if the payment company fails.
  - It does **not** protect anyone against WorkHive's own decisions, because there is no neutral party.
  - Examples: PayU Split Settlements, Cashfree Easy Split, Razorpay Route.
- **Model C, ordinary gateway.** The payment company collects for one merchant and settles to that merchant. There is no hold and no protection.
  - This is lawful when **the freelancer is the merchant**.
  - It is not lawful when WorkHive collects for freelancers.

---

## 4. Provider comparison

V = verified on the official site (sources in section 11). PCR = provider confirmation required. U = unverified.

| Provider | Model | Funds held by | Individual allowed | Sole proprietor | Company required | INR | UPI | Milestone releases | API | Sandbox | Setup fee | Monthly fee | Transaction fee |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **PayU Split Settlements** | B | PayU, in its RBI escrow account at a bank | Account type listed (V); split for individuals PCR | Yes, with 2 business proofs (V); split PCR | Not stated (PCR) | V | V (price "varies") | Separate payment per milestone; partial release PCR | V | Free test keys (V; needs a website) | ₹0 (V) | ₹0 annual fee (V) | 2% cards, netbanking, wallets; 3% Amex/Diners/international; UPI "varies"; + GST (V). Split fee not published |
| **Cashfree Easy Split** | B | Cashfree, in its RBI escrow account | "Individuals (unregistered)" listed (V); Easy Split for them PCR | Yes (V) | Not stated (PCR) | V | V | Separate payment per milestone; **hold of 45 days at most** (V) | V | Free, can be switched on yourself (V) | ₹0 (V) | ₹0 annual fee (V) | 1.95% UPI, cards, netbanking + 0.2–0.25% split + GST (V). Offer: 0% platform fee up to ₹20 lakh GMV until 31 March 2027 for new merchants (V); whether it covers the split fee is PCR |
| **Razorpay Route** | B | Razorpay, in its RBI escrow account | Account yes (V); **Route needs turnover above ₹40 lakh** (V) | Same turnover rule (V) | No, but turnover required (V) | V | V | Hold per transfer, release by API (V) | V | Test mode; Route test access PCR | ₹0 (V) | ₹0 (V) | 2% (UPI too) + Route 0.25% (offer 0.1%) + GST (V) |
| **RazorpayX Escrow+** | **A** | Partner bank (YES, RBL, Axis, IDFC First) + trustee (Axis Trustee, MITCON Credentia) (V) | PCR (unlikely) | PCR | Likely (U) | V | PCR | Use-case driven (PCR) | Payout APIs (V) | PCR | PCR | PCR | PCR |
| **Cashfree One Escrow** | **A** | Bank escrow + SEBI-registered trustee (V) | PCR (unlikely) | PCR | Asks for "company details" (V) | U | n/a | Conditions-based (V) | V | PCR | PCR | PCR | PCR |
| **Decentro InstaEscrow** | Unclear | Partner banks and trustees listed, not mapped to the product (V) | PCR ("company details" in its FAQ) | PCR | Likely (U) | V | Payouts V | Claimed (V) | Public docs (V) | Set up by their team, not self-serve (V) | PCR | PCR | PCR |
| **Castler** | A (claimed) | Partner banks named as "custodians of record" (V claim) | PCR (aimed at enterprises) | PCR | Likely (U) | V | Not mentioned | Shown for real estate only | Claimed, no docs | Not mentioned | PCR | PCR | PCR |
| **Open (open.money)** | A (claimed) | "Trust accounts at HDFC / Axis" (V claim) | PCR | PCR | Likely (U) | V | UPI Collect (V) | Claimed (V) | No docs | Not mentioned | Custom pricing | Custom | Custom |
| **Escrow.com** | A | Internet Escrow Services Inc (US-licensed, U) | Account yes (V); API partner PCR | PCR | Not stated | **No INR** (V) | **No** (V) | Yes (V) | V | Exists (V); cost PCR | None published | None published | 2.6%, **minimum US$50**; card +3.05%; international wire +$25; payout wire $20 (V) |
| **Excro** | Unclear | **Not disclosed** | Marketing claim only (U) | PCR | PCR | Implied | Not mentioned | Claimed (U) | Claimed, no docs (U) | Claimed; dashboard returns 403 (U) | PCR | Subscription terms exist (V) | PCR |
| **ICICI / Federal Bank escrow** | A | The bank (V) | No in practice (corporate documents, e.g. a board resolution) | PCR | Effectively yes | V | No | Per escrow agreement | No platform API | No | Federal Bank: **minimum ₹25,000** (V) | PCR | Federal Bank: 0.10% of amount routed (V) |

**Free things are not all the same.** Each provider's sandbox and API are free to use for testing. Account creation is free. **Live transactions are never free**: the percentage fee plus 18% GST on the fee applies, except during Cashfree's 0% platform-fee offer.

**What the fees mean in practice** (estimates, U). A ₹25,000 job paid by UPI with a 10% WorkHive commission:
- **Razorpay Route** (if eligible): about ₹656 (2.6%).
- **Cashfree Easy Split**: about ₹575 to ₹650 (2.3–2.6%), and about ₹90 during the 0% offer.
- **PayU**: card or netbanking about ₹590 (2.36%); UPI price not published.
- **Escrow.com**: about ₹7,000 to ₹8,500 (28–34%).

---

## 5. Rankings

- **BEST OVERALL: PayU Split Settlements** (once PayU confirms the points below).
  - It is the only aggregator product documented to hold the freelancer's share **until WorkHive releases it**, with no published time limit. (V: https://docs.payu.in/reference/release_settlement_api)
  - Individual account type: V. ₹0 setup and annual fee: V.
  - It is Model B, not escrow.
  - **Needs PayU's confirmation:**
    - split activation for an individual;
    - the maximum hold, and what happens to money that is never released;
    - chargebacks on split payments;
    - whether the ₹40 lakh rule applies.
- **BEST FOR AN INDIVIDUAL FOUNDER: Cashfree Easy Split.**
  - It has the clearest documentation for individuals: individual accounts, individual freelancer KYC (PAN plus one address proof), a free sandbox you can switch on yourself, the lowest fees, and the 0% offer.
  - **Limit:** it holds money for **45 days at most**, and that can't be extended. WorkHive would need a firm rule to approve, auto-approve or refund before about day 40. (V)
  - Chargebacks are taken from WorkHive's balance. (V)
- **LOWEST FIXED COST: tie between Cashfree, PayU and Razorpay**, all ₹0 setup and ₹0 annual fee. (V) Lowest per-transaction cost: Cashfree.
- **BEST TRUE ESCROW: RazorpayX Escrow+.**
  - Its banks and trustees are named, and it has a marketplace escrow module. (V)
  - The runner-up is Cashfree One Escrow (bank plus SEBI-registered trustee, APIs).
  - Both very likely need a registered business, an escrow agreement and custom pricing. (PCR)
- **BEST DEFERRED SETTLEMENT ALTERNATIVE: Cashfree Easy Split** for now; **Razorpay Route** later, once turnover is above ₹40 lakh.
- **NOT RECOMMENDED:**
  - **Escrow.com**: no INR or UPI, and a US$50 minimum fee is bigger than a ₹5,000 job.
  - **Excro**: two different companies named on its own site, no bank or trustee disclosed, subscription terms, no public docs.
  - **escrowpay.in**: an unrelated pre-launch site.
  - **Bank escrow accounts per job**: corporate documents and minimum fees.
  - **Any setup where WorkHive or you hold the money**, including a real-money wallet.

---

## 6. WorkHive today (codebase audit)

**What's live (commit f22ef04b):**
- Escrow-style contracts built on Razorpay Standard Checkout, plus Route code: linked accounts, transfers held with `on_hold`, release through PATCH.
- **Test keys only**, and the **test-money mode is on**.
- **No webhook secret is set in production**, so every Razorpay notification is rejected.
- The freelancer "wallet" is **only numbers in the database**: no real money sits behind it. Real withdrawals were never implemented.
- **Nothing anywhere is real money.**
- Local database: 3 genuine Razorpay *test* payments, 294 simulated, 19 simulated crypto, 83 test-money contracts.

**Locally (not yet committed):**
- Escrow is removed from new projects: In progress → Work delivered → Completed, with no payment through WorkHive. This is lawful Model "none".
- Older escrow contracts keep their old controls.

**Already solid and reusable:**
- The server works out amounts.
- Signatures are checked against the stored order.
- Only captured payments count.
- Atomic state changes.
- Duplicate-safe webhook handling.
- No secrets in the browser bundle.

**Must be built before any real payment protection:**
- **Agreement terms** both sides accept: deliverables, deadline, revisions, cancellation and refund terms.
- **Milestones.**
- **Disputes:** states, evidence, and a decision recorded by a person.
- A **payment ledger** that isn't tied to one provider: payments, transfers, refunds, idempotency keys.
- **Reconciliation** against provider settlements.
- **Freelancer onboarding** through the provider (KYC, bank or UPI).
- **Notifications.**
- **Receipts, GST and TDS** handling.
- An **admin audit trail.**
- The **production webhook secret.**

**Estimated effort:** about 2–4 developer-weeks, plus the provider's approval time.

---

## 7. Recommended architecture (sandbox first; nothing live without your approval)

**The idea:** keep the current no-payment workflow as the default. Add **"Protected payment"** as an option per project, run by one provider behind a common interface. Start with PayU; build in a fallback to Cashfree.

**Server:**
1. `lib/payments/provider.js`: one interface with `onboardFreelancer`, `createCharge(milestone)`, `verifyPayment`, `verifyWebhook`, `release(milestone)`, `refund(milestone, amount)` and `status`. Then `lib/payments/payu.js`, and `cashfree.js` later.
2. **Models:**
   - `Agreement`: scope, deliverables, deadline, revisions, cancellation terms, and both acceptances with time and IP.
   - `Milestone`: amount, due date, state.
   - `Payment`: provider, provider IDs, amount, commission, status, idempotency key, history.
   - `Dispute`: opened by, reason, evidence, decision, decided by.
   - `PayoutAccount`: the freelancer's provider child or vendor ID and KYC status only. No raw bank data beyond what the provider needs.
3. **Milestone states:**
   - `draft → agreed → awaiting_funding → funded (only after a server-verified, captured payment or signed webhook) → delivered → approved → release_requested → released (only after the provider confirms)`.
   - Or `→ refund_requested → refunded`.
   - `disputed` freezes WorkHive's own release action. Only claim the money is "held" if the provider actually holds it.
4. **Rules:**
   - Only the client can approve.
   - Only the server calls release, and only from `approved` or a recorded dispute decision.
   - Every provider call carries an idempotency key, and the state change is atomic.
   - Repeated webhooks change nothing.
   - The freelancer can never mark money as released.
   - Nobody can mark a payment as verified by hand.
5. **Commission:** the provider takes it at collection (PayU `aggregatorCharges`, or Cashfree's split remainder). It is shown to both parties before funding.
6. **Cashfree only:** a daily job flags held money approaching day 35. At day 40, it auto-resolves under the published terms (approve or refund) so the 45-day limit can't release money to the wrong party.
7. **Reconciliation:** a daily job compares the ledger with the provider's settlement and release status, and alerts on any mismatch.

**Client screens:**
- "Protected payment (held by PayU until you approve)" at hiring.
- The agreement checklist.
- "Fund milestone".
- Clear status: "Payment held by PayU" or "Released to <freelancer> on <date>".
- Approve, request revision, or open a dispute (with the procedure shown).
- Refund status.

**Freelancer screens:**
- Onboarding for payments (provider KYC, shown as the provider's process).
- "Funded, you can start" (only after verification).
- Deliver.
- "Waiting for approval".
- "Released, on its way to your bank (PayU settles in about 2 days)".
- Earnings history from the provider's confirmations, not a WorkHive balance.

**Wording rule:** say "held by our RBI-authorised payment partner PayU until approval". **Never say "escrow"** unless a Model A provider is used.

---

## 8. Compliance still to sort out (with a CA or lawyer)

- **GST:** if WorkHive "collects the payment" as an e-commerce operator, GST registration is required **whatever your turnover** (CGST s.24(x)), and so is TCS of 0.5% under s.52 on payments to GST-registered freelancers. (LAW) Whether a split payment counts as WorkHive "collecting" needs a professional view.
- **TDS:** 0.1% under the Income-tax Act 2025, s.393 (formerly 194-O). You need a TAN. There's an exemption for individual freelancers paid up to ₹5 lakh a year who give their PAN. (LAW, from a secondary source; verify)
- **Consumer and e-commerce rules:**
  - a grievance officer who acknowledges complaints within 48 hours and resolves them within a month;
  - freelancer details and the refund policy displayed;
  - no dark patterns;
  - a reasonable refund time.
  (LAW)
- **IT Act intermediary rules:** a grievance officer (24 hours to acknowledge, 15 days to resolve), and published terms and privacy policy. (LAW)
- **DPDP Act 2023 and Rules 2025:** most duties start around May 2027. Breach reports are due within 72 hours. (LAW, check the Gazette)
- **The ₹40 lakh question:** whether freelancers onboarded as the aggregator's merchants avoid the third-party rule.
- **Never:**
  - hold client money in a personal or current account;
  - net your commission out of pooled money;
  - call a hold "escrow";
  - pay freelancers who aren't onboarded with the provider.

---

## 9. Questions to email

**To every shortlisted provider:**
1. Can an individual who isn't incorporated (or a sole proprietor) use this product, not just open an account? Which documents exactly?
2. Who holds the money during a hold: which bank and which entity? What is your RBI or trustee status? Please give licence or authorisation numbers.
3. What is the longest a payment can stay held? What happens when that ends: release, refund, or settlement to us?
4. Can we hold separately per milestone, release part of a payment, and trigger release by API after the client approves?
5. Disputes and chargebacks: who is charged, can a released share be clawed back, and does a dispute block release?
6. Freelancer onboarding: what KYC (PAN, Aadhaar, bank or UPI), who verifies it, and what does it cost?
7. Is the API free? Is there a free sandbox? Is production access gated by an agreement or minimum volume?
8. All fees: setup, monthly, per transaction (UPI, cards, netbanking), split or hold fee, payout, refund, chargeback, FX, GST, minimum balance.
9. Minimum turnover or volume, and any lock-in period.
10. **Does the RBI ₹40 lakh third-party condition apply to our use, or are our freelancers your onboarded merchants?**

**Extra for Razorpay:**
- What is my account's activation status, and the exact reason for "Merchant is not activated" and the Route 403?
- Is Route enabled in test or live mode?
- Can an Individual/Unregistered merchant ever qualify for Route?
- Is Escrow+ available to individuals, and on what terms?
- Is a platform that collects and pays freelancers outside Route treated as prohibited item 49 (unlicensed money transfer)?

**Extra for PayU:**
- Can my account get the `refer_child_merchant` scope?
- Does `aggregatorCharges` (our commission) settle immediately?
- Is there a settlement or release webhook?

**Extra for Cashfree:**
- Can the 45-day limit be extended during a dispute?
- At expiry, does the money go to the vendor or the merchant?
- Does the 0% offer cover the split fee?
- One Escrow: is it available to individuals? What is the pricing?

**Extra for Excro:** the site names both Larrefer Innovations Pvt Ltd and ESAAS Technologies Pvt Ltd. Which one signs and is liable? Please name the bank and trustee in writing.

**Extra for Escrow.com:**
- Are India-to-India transactions allowed?
- Is there a lower minimum fee for marketplaces?
- Is there any INR option?

---

## 10. What I recommend you do next

1. **Now (no cost):** keep the no-payment workflow. It is lawful and finished locally.
2. **This week:** send the section 9 questions to **PayU and Cashfree** (and Razorpay, for its reason code). Book a CA consultation on GST and TDS and the ₹40 lakh question.
3. **After their answers, with your approval:** build the provider interface and PayU (or Cashfree) in **sandbox only**, using the design in section 7, then test end to end with test payments.
4. **Live:** only after the provider approves your account for split or hold and the CA confirms registrations. **Never before your explicit approval.**
5. **Later (turnover above ₹40 lakh or a registered company):** reconsider Razorpay Route or a true escrow (Escrow+ or One Escrow).

---

## 11. Main sources

**Regulation:**
- RBI Payment Aggregator Directions 2025: https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12896
- RBI list of authorised payment aggregators: https://www.rbi.org.in/Scripts/PublicationsView.aspx?id=12043
- GST TCS FAQ: https://www.gstcouncil.gov.in/sites/default/files/2024-02/faqs_tcs.pdf

**Razorpay:**
- Route: https://razorpay.com/docs/payments/route/
- Route FAQ: https://razorpay.com/docs/payments/route/faqs/
- Pricing: https://razorpay.com/pricing/
- Escrow+: https://razorpay.com/x/escrow-accounts/
- Business types and KYC: https://razorpay.com/docs/payments/business-types-kyc-documents

**PayU:**
- Split Settlements: https://docs.payu.in/docs/introduction-split-settlements
- Release API: https://docs.payu.in/reference/release_settlement_api
- Documents checklist: https://docs.payu.in/docs/documents-checklist-for-account-activation
- Pricing: https://payu.in/pricing/

**Cashfree:**
- Easy Split: https://www.cashfree.com/docs/api-reference/payments/latest/split/easy-split-overview
- Easy Split FAQ: https://cashfree.com/docs/help/easy-split/faqs/faqs
- Vendor KYC: https://www.cashfree.com/docs/payments/split/vendor/kyc
- Account activation: https://www.cashfree.com/docs/help/account/account-activation
- Charges: https://www.cashfree.com/payment-gateway-charges/
- One Escrow: https://www.cashfree.com/docs/payouts/oneescrow/overview

**Escrow.com:**
- Integrations FAQ: https://www.escrow.com/integrations/portal/faqs
- Create transaction: https://www.escrow.com/api/docs/create-transaction
- Fee calculator: https://www.escrow.com/fee-calculator

**Other escrow providers:**
- Excro terms: https://www.excro.in/terms-and-conditions
- Decentro: https://decentro.tech/products/escrow-accounts
- Castler: https://castler.com/escrow-banking
- Open: https://open.money/product/escrow
- Federal Bank: https://www.federal.bank.in/escrow-current-account
- ICICI Bank: https://www.icici.bank.in/business-banking/accounts/current-account/escrow-account/faqs
