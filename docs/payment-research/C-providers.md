# C — Payment provider research for WorkHive (capabilities, product type, eligibility)

Agent C. Research date: **19 December 2026**. All URLs below were accessed on 19 Dec 2026 unless marked otherwise.
This is research only: nothing was signed up for, logged into, submitted or emailed.

**Labels**
- **VERIFIED**: stated on the provider's or RBI's official page (URL given, accessed 19 Dec 2026).
- **PCR** (PROVIDER CONFIRMATION REQUIRED): not public. Get written confirmation from the provider's compliance or onboarding team.
- **UNVERIFIED**: inference, a third-party source, or a search-result snippet I could not open.

**Product-type vocabulary used below** (kept separate on purpose):
- **Normal payment gateway (PG)**: collects for one merchant and settles to that merchant.
- **Payment aggregator (PA)**: RBI-authorised non-bank that pools merchants' collections in an RBI-mandated escrow account at a bank.
- **Split settlement service**: the PA settles one payment to several parties (platform plus vendors).
- **Delayed settlement service**: the PA holds a party's share until a date or an API "release" call.
- **Marketplace payment solution**: a split/delayed-settlement product sold for marketplaces, with vendor onboarding.
- **Payout service**: pays out from the merchant's *own* funded balance. Useless here, because WorkHive would first have to hold the client's money.
- **Genuine escrow service**: a bank or trustee holds funds under a multi-party escrow agreement. None of the PA products below is genuine escrow.

---

## 0. Regulatory anchor (re-checked today, because it decides eligibility)

- **The RBI Master Direction on Payment Aggregators has been updated.** The current text is titled "Updated as on November 11, 2026"; the original is dated 15 Sep 2025. VERIFIED, https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12896
- **Table 1, escrow permitted debit (iv): the ₹40 lakh rule.**
  - A PA may pay a third party "on specific direction of a merchant" only where that merchant has annual turnover above ₹40 lakh, or export turnover above ₹5 lakh.
  - The third party must be the payee that deals with the payer for the underlying transaction.
  - VERIFIED, same URL.
- **Para 10(a): contractual relationship.** A PA "shall aggregate funds only for the merchant with whom it has a contractual relationship". VERIFIED, same URL.
- **Para 13(f): onboarded sellers only.** A PA must ensure a marketplace it onboards "does not accept payments for a seller not onboarded". VERIFIED, same URL.
- **Settlement timing is set by contract.** Settlement to merchants follows the PA–merchant agreement; no fixed T+1 is set. VERIFIED, same URL. So a contractual hold is possible in principle.
- **Key open question for every provider below.** When each freelancer is onboarded as the PA's *own merchant*, does the ₹40 lakh "third party" test apply to WorkHive?
  - "Own merchant" means a PayU child merchant or a Pine Labs or Paytm sub-merchant with its own agreement. (Some products show this: PayU child merchants have their own service agreement, see §3.)
  - **UNVERIFIED / INTERPRETATION** in both directions. PCR from each provider, and a payments-lawyer opinion.
- **RBI list of authorised PAs.** The page is dated 14 Dec 2026; it says it was updated 19 Dec 2026. VERIFIED, https://www.rbi.org.in/Scripts/PublicationsView.aspx?id=12043
  - **Listed:** Razorpay, Cashfree, PayU, Zoho Payment Technologies, Easebuzz, PhonePe, Paytm Payments Services, AvenuesAI (formerly Infibeam Avenues, which runs CCAvenue), Juspay, PayGlocal (PA-CB only), Airpay, NTT Data Payment Services (Atom), IndiaIdeas (BillDesk), Stripe India (PA-O), Decfin Tech (Decentro), Open Financial Technologies, Pine Labs.
  - **Not listed:** Instamojo, Paykun, PayPal, M2P, Setu, or a separate "CCAvenue" entity.

---

## 1. Razorpay (Payment Gateway, Route, linked accounts)

**Classification**
- Razorpay is an RBI-authorised PA (PA-O, PA-P, PA-CB; authorised 19.12.2023). VERIFIED, RBI list.
- The Payment Gateway is a normal PG.
- **Route** is a split settlement plus delayed settlement service (marketplace payment solution). It is not escrow.

**Route capabilities** (VERIFIED)
- **What Route does.** It splits payments among third parties, sellers or bank accounts. It is meant for "one-to-many" marketplaces. https://razorpay.com/docs/payments/route/
- **Hold and release, per transfer** (https://razorpay.com/docs/api/payments/route/modify-settlement-hold.md):
  - Set `on_hold` and `on_hold_until` on each transfer.
  - Modify a transfer with PATCH `/v1/transfers/:id`.
  - `on_hold: false` releases the transfer, which then settles to the linked account by the next working day.
  - "If no value is passed, the settlement is put on hold indefinitely."
  - **No maximum hold is stated** (PCR).
- **Transfers can be created** from an order (at checkout) or from a captured payment. Route is INR only. https://razorpay.com/docs/api/payments/route/create-transfers-orders.md
- **Reversals and refunds** (https://razorpay.com/docs/payments/route/faqs/):
  - Transfers can be reversed from the Dashboard or the API.
  - One API call can refund a payment and reverse its transfers together.
  - Reversal is INR only.
- **Linked accounts** (https://razorpay.com/docs/api/payments/route/create-linked-account-composite.md):
  - `business_type: individual` is allowed.
  - For individuals, `legal_info` and `stakeholder` are optional, and PAN is optional. If a stakeholder is added, a PAN is required.
  - GST is needed only for vendor businesses with turnover above ₹20 lakh.
  - The linked account settles to **one** bank account or **one** UPI VPA. VPA settlement needs live keys and must be enabled on the account.
  - Bank accounts are verified by penny drop, which takes about 10–15 minutes.
- **Linked account statuses.** Transfers are blocked while a linked account is `verification_pending`. https://razorpay.com/docs/payments/route/faqs/
- **VPA payouts** reach the freelancer within minutes for transfers up to ₹1 lakh. Same FAQ.
- **If Route is discontinued**, payments settle in full to the platform's own account. Same FAQ.
  - **Note:** this would put client money in WorkHive's account, which WorkHive must not hold.

**Route eligibility — current wording** (VERIFIED, https://razorpay.com/docs/payments/route/ and https://razorpay.com/docs/payments/route/faqs/)
- **Basis.** It is "As per RBI Payment Aggregator guidelines issued in September 2025".
- **Turnover test.** At least one of these, in FY26 (current year) or FY25:
  - domestic turnover **above ₹40 lakh**, shown by GST-3B returns (cumulative outward taxable supplies); or
  - export turnover **above ₹5 lakh**, shown by a bank-issued FIRC.
- **Payer–payee transparency.** A written use-case declaration is required. The linked account must deal directly with your customers. Razorpay reviews the declaration, which takes about 5–7 business days.
- **No exemptions.** The rules apply with no business category exempted.
- **No GST registration?** "Yes" you can still apply, by submitting a turnover **self-declaration** if GST-exempt or in the first year.
  - The FAQ does not say the ₹40 lakh threshold is waived for a self-declaration.
  - It says the declaration is used "to assess your financial eligibility".
  - So a new individual with near-zero turnover still appears **not** to qualify. That is an INTERPRETATION; PCR.
- **Enforcement.** Existing users who had not complied by 31 Dec 2025 had Route disabled, effective 1 Jan 2026. You may reapply once you meet the criteria in a later financial year.
- **Why a new individual's account might not get Route (do not assume the reason; ask Razorpay):**
  1. The account is not yet activated. Settlements happen only after KYC is verified (https://razorpay.com/docs/payments/set-up, VERIFIED).
  2. Turnover is at or below ₹40 lakh, or there are no GST-3B returns (VERIFIED rule).
  3. The use-case declaration was not submitted or not approved (VERIFIED rule).
  4. Business category or risk review (PCR).
  5. Route is enabled only on request (PCR).
- **Test mode.** Linked accounts created in test mode work in live mode and vice versa (FAQ, VERIFIED). Whether Route itself can be used in test mode without meeting eligibility: PCR.

**Merchant eligibility and KYC** (VERIFIED)
- **Freelancers and individuals are supported.** The FAQ says "Yes, we do support freelancers/individual business entities". https://razorpay.com/docs/payments/faqs
- **GST and current account are optional.** "Submitting GST and current account details is not mandatory"; you can proceed with a savings account. Same URL.
- **Individual/Unregistered KYC** (https://razorpay.com/docs/payments/business-types-kyc-documents):
  - Personal PAN, with details fetched via CKYC.
  - Address via CKYC, DigiLocker or Aadhaar, or a passport or ID upload.
  - Bank account number and IFSC, plus a cancelled-cheque video if verification fails.
  - No business proof is listed.
- **Proprietorship KYC** (same URL):
  - Two business proofs from: MSME/Udyam, GST, Shop & Establishment, IEC, or a postpaid mobile bill.
  - Proprietor PAN and address proof.
- **Website.** The account needs links to About us, Contact us, Pricing, Terms, Privacy and Refund policy. Instant automated checks run on the website and these pages. https://razorpay.com/docs/payments/dashboard/account-settings/business-website-details
- **Live API keys need a whitelisted domain.** https://razorpay.com/docs/payments/set-up
- **Minimum turnover for the PG:** none stated (VERIFIED absence on the FAQ and KYC pages).
- **Minimum balance or subscription:** none found (UNVERIFIED; Agent D covers pricing).

**Prohibited and restricted businesses**
- Razorpay terms prohibit "unregulated or unlicensed money service business", money and value transfer services, crypto, chit funds, auctions and similar. https://razorpay.com/terms/ (VERIFIED via search snippet only, so treat as UNVERIFIED until read in full).
- Marketplaces are not listed as prohibited (UNVERIFIED).

**Payment methods, API and sandbox**
- UPI, cards, netbanking, wallets and EMI are on by default. https://razorpay.com/docs/payments/payment-methods/ (VERIFIED)
- Route API: https://razorpay.com/docs/api/payments/route/ (VERIFIED).
- Test mode is free and self-serve (VERIFIED, set-up page).

**Partner alternative (Model C, no hold)**
- Razorpay Partners can onboard **sub-merchants** through onboarding APIs or SDK and earn a partner commission. https://razorpay.com/partners/onboarding-apis/ (VERIFIED, but that page is old), https://razorpay.com/s/terms/partners/aggregator-and-platform/
- In this setup each freelancer would be the merchant. Whether WorkHive can take its commission this way, and whether an individual can be a partner: PCR.

---

## 2. Cashfree (Payment Gateway, Easy Split, Payouts, Embedded Payments)

**Classification**
- Cashfree is an RBI-authorised PA (PA-O, PA-P, PA-CB; authorised 19.12.2023). VERIFIED, RBI list.
- The product page cites "RBI Authorised Payment Aggregator License" Certificate No. 266/2025. https://www.cashfree.com/easy-split/split-payment-gateway/
- The PG is a normal PG.
- **Easy Split** is a split settlement plus delayed settlement service (marketplace payment solution). It is not escrow.
- **Payouts** is a payout service. It is not usable for holding client funds.
- **One Escrow** is genuine escrow; see prior research.

**Easy Split capabilities** (VERIFIED)
- **Two ways to split** (https://www.cashfree.com/docs/api-reference/payments/latest/split/easy-split-overview):
  - static split at order creation; or
  - "Split After Payment".
- **Vendor APIs and on-demand transfers.** Same URL.
- **Commission.** The platform keeps the remainder; each vendor share is a fixed amount or a percentage. https://www.cashfree.com/easy-split/split-payment-gateway/
- **Up to 5 vendors per transaction.** https://www.cashfree.com/docs/payments/split/faq.md
- **Order-level delay.** Toggle it in Settings; the default is 1 day; extending it needs a Support Form or your account manager.
  - The "release" step is calling the Split API within the window.
  - If no split is made in time, the **full order amount settles to the merchant**.
  - https://www.cashfree.com/docs/payments/split/settlements/delay/order-level.md and https://www.cashfree.com/docs/payments/split/settlements/delay/overview.md
- **Vendor-level defer.** Set "Defer by Days".
  - Release early with the Set Vendor Settlement Eligibility Date API.
  - The date cannot go beyond `max_eligibity_date`.
  - Otherwise the vendor settles after the deferral period.
  - https://www.cashfree.com/docs/payments/split/settlements/delay/vendor-level.md
- **Maximum hold is 45 days, and it cannot be extended.** https://cashfree.com/docs/help/easy-split/faqs/faqs
  - The FAQ says that if you do nothing, "the held amount settles to the merchant".
  - It also says that if no split details are given, "the entire order amount settles to the merchant".
  - **For WorkHive this matters.** The default on expiry or non-action is that the client's money reaches WorkHive's own account.
  - **Partial conflict.** The vendor-level page implies the vendor settles automatically after the deferral; the FAQ says the merchant gets the money. PCR: which rule applies to which hold mode.
- **Split delay setting.** The maximum allowable split delay can be configured "up to 48 hours after payment" (FAQ, in the context of an error message). This may conflict with the 45-day hold. PCR.
- **Refunds and disputes** (FAQ):
  - Refunds are adjusted from vendor shares in the next settlement cycle.
  - Refunds can specify the split, and the vendor balance is debited.
  - Disputes are withheld "from the merchant balance rather than the vendor balance".
- **Vendor payout** goes to a bank account (name, number, IFSC) or a UPI VPA (FAQ).
- **Enabling Easy Split.** Production needs a Support Form or your account manager. https://www.cashfree.com/docs/payments/split/recipes/split-a-payment
  - **Sandbox can be enabled yourself**: "You can enable Easy Split on your own merchant ID in sandbox without raising a request". https://www.cashfree.com/docs/payments/split/data-to-test
  - Status values include `RISK_APPROVAL_PENDING` and `RISK_REJECTED`, which shows a risk review step.
- **Fees seen** (for Agent D): Easy Split costs 0.2%–0.25% of order value, plus standard collection charges. https://www.cashfree.com/easy-split/split-payment-gateway/

**Vendor (freelancer) KYC** (VERIFIED, https://www.cashfree.com/docs/payments/split/vendor/kyc)
- An individual vendor needs a PAN plus one address proof (Aadhaar, driving licence, passport or Voter ID).
- "Individual vendors do not need a GSTIN."
- Business vendors need a GSTIN when settlements to one PAN exceed ₹20 lakh in 12 months.
- A vendor becomes ACTIVE after KYC is verified.

**Easy Split eligibility and the ₹40 lakh rule**
- **No public statement.** The Easy Split overview, both FAQs and the product page state **no** turnover, GST-3B or RBI condition. That is VERIFIED absence on:
  - https://www.cashfree.com/docs/payments/split/faq.md
  - https://cashfree.com/docs/help/easy-split/faqs/faqs
  - https://www.cashfree.com/easy-split/split-payment-gateway/
- **Whether Cashfree applies the RBI ₹40 lakh rule anyway: PCR.**
  - It is very likely to, because RBI Table 1 binds every PA (INTERPRETATION).
  - The `RISK_APPROVAL_PENDING` / `RISK_REJECTED` statuses show there is an approval gate.

**Merchant eligibility and KYC** (VERIFIED, https://www.cashfree.com/docs/help/account/account-activation)
- **"Individual (unregistered) or proprietorship"** is a listed type.
  - PAN or Form 60.
  - Aadhaar or CKYC.
  - Bank account "in the name of the business owner". Personal versus current account is not specified.
  - Two business proofs if automated checks can't confirm the business.
  - A proprietorship without two proofs is reclassified as "Unregistered".
- **GST is not mandatory.**
- **Website or app URL is required.** The legal name on the site must match; the business category is checked.
- **No minimum turnover**; you pick a turnover range from a dropdown.
- **"Make Payouts" and "Verify My Customers" require a Business PAN.** An unregistered individual therefore appears unable to use Cashfree Payouts (INTERPRETATION of the VERIFIED text).

**Embedded Payments (alternative, Model C)**
- A platform adds businesses as Cashfree merchants, each with its own account and Min KYC. https://www.cashfree.com/docs/partners/embedded/add-merchants (VERIFIED)
- Partner commission and partner eligibility for an individual: PCR.

**Payment methods, API and sandbox**
- "Any digital payment method" (UPI, cards, netbanking). Product page, VERIFIED.
- API: https://www.cashfree.com/docs/api-reference/payments/latest/split/easy-split-overview
- Sandbox is free and self-serve (VERIFIED, data-to-test page).

---

## 3. PayU (Split Settlements / Aggregator model, child merchants, Release Settlement API)

**Classification**
- PayU is an RBI-authorised PA (PA-O, PA-P, PA-CB; authorised 13.05.2025). VERIFIED, RBI list.
- **Split Settlements (the "Aggregator" model)** is a split settlement plus delayed settlement service (marketplace payment solution). It is not escrow.

**Capabilities** (VERIFIED)
- **Parent and child merchants.** The marketplace is the parent "aggregator merchant"; sellers are **child merchants**. One payment can be split across many sellers; the commission settles to the parent after TDR. https://docs.payu.in/docs/aggregator-or-marketplace-settlement-solution
- **Held by default until released.** Money is not settled to child merchants "unless you call a release event" for each sub-payment.
  - **No maximum hold or auto-release is documented** (PCR).
  - https://docs.payu.in/reference/release_settlement_api
- **Child merchant onboarding by API** (https://docs.payu.in/reference/create-child-merchant-api):
  - Uses the `refer_child_merchant` scope and the `client_credentials` grant.
  - Required fields: PAN number and name, business category, `monthly_expected_volume`, and bank details whose holder name must match the business or PAN name.
  - A **Schedule C** upload is needed to complete onboarding.
  - **Business entity ID 14 = "Individual"**, so freelancers can be child merchants as individuals.
  - GST is optional.
  - Sample responses show an agreement status ("Not Generated") and `is_service_agreement_accepted`. Each child appears to accept its **own PayU service agreement**, which matters for RBI Para 10(a) (INTERPRETATION; PCR).
- **Refunds.** Only the parent can start refunds. A refund is capped at that party's own share after the split. TDR applies only to the parent. https://docs.payu.in/docs/faqs-for-split-settlements
- **Activation.** Dashboard → "Split & Transfer Payments" → "Activate Now" raises a support ticket, with documents "if required". https://docs.payu.in/docs/activate-split-settlements
- **Product page.** It says the product is "Optimized for marketplaces and aggregators" and that there is no limit on child merchants. You must enable the PayU PG first. https://payu.in/split-settlements/
- **Eligibility and turnover for split.** No turnover or RBI condition appears on the split docs or the product page (VERIFIED absence). Whether PayU applies the ₹40 lakh test, or treats child merchants as its own merchants (outside Table 1 debit (iv)): **PCR**.

**Merchant eligibility and KYC** (VERIFIED, https://docs.payu.in/docs/documents-checklist-for-account-activation)
- **Individual:** PAN, address proof (Aadhaar with the number masked), and bank proof. The name on the bank account must match the PAN.
- **Sole proprietorship:** add any **two** government proofs: GSTIN, MSME, IEC, FSSAI, ITR, Shop & Establishment, trade licence, or utility bills.
- Personal versus current account is not specified. Website requirements and minimum turnover are not stated.
- Test accounts need no KYC (UNVERIFIED: search snippet of https://docs.payu.in/docs/faqs-for-dashboard).

**Payment methods, API and sandbox**
- "150+ payment methods" (product page, VERIFIED); UPI, cards and netbanking are part of the general PG (UNVERIFIED per product).
- APIs: https://docs.payu.in/docs/api-integration-for-split-settlements
- Sandbox via PayU Integration Lab (UNVERIFIED snippet; https://payu.in/integrationlab/).

---

## 4. Zoho Payments (India)

**Classification**
- Zoho is an RBI-authorised PA (PA-O, PA-P; authorised 02.02.2024). VERIFIED, RBI list.
- The product page cites Certificate of Authorisation No. 275/2025. https://www.zoho.com/in/payments/
- Products: a normal PG, plus **Split Payments** (marketplace split settlement with a payout delay) and Payouts.

**Capabilities** (VERIFIED)
- **Marketplace split.** "Split Payments" routes one payment to several accounts, aimed at marketplaces. https://www.zoho.com/in/payments/ and https://www.zoho.com/in/payments/split-payments-marketplaces/
- **Connected accounts** (https://www.zoho.com/in/payments/help/split/accounts/index.md):
  - Each needs a Business PAN, business type, bank account number and IFSC.
  - Status goes from Pending to Active after verification.
  - **Up to 20 accounts**; more only via support.
  - Automatic payout to the bank at T+1 or T+2.
  - **Payouts can be delayed by a set number of days** (maximum not stated; PCR).
  - UPI settlement is not mentioned.
- **Transfers and reversals** (https://www.zoho.com/in/payments/developerdocs/split/setup-split/index.md):
  - Transfers can be created at payment (`transfer_details`) or afterwards (Create Transfer API).
  - Reversals can be partial or full, or done together with a refund.
  - **Sandbox:** paymentssandbox.zoho.in.
- **Split eligibility is published** (https://www.zoho.com/in/payments/terms.html):
  - Annual turnover of **at least ₹40,00,000**, or export turnover of at least ₹5,00,000.
  - Zoho may ask for documents to prove turnover.
  - Beneficiaries must have a "valid commercial relationship" with you and directly serve the customers.
  - A fee is charged per transfer instruction.
  - **This rules out a new individual for split** (VERIFIED rule).
- **Merchant eligibility:**
  - The help pages list **Individual** and **Sole Proprietorship** business types. Personal PAN is allowed.
  - **Individual** business proof: GST certificate, GST exemption certificate, or Udyam with annexure.
  - **Sole proprietorship** proof: GST, Udyam, Shop Act, IEC, COP or ITR.
  - Address proof: driving licence, Voter ID or passport.
  - https://www.zoho.com/in/payments/help/getting-started/acceptable-documents/index.md
  - **Conflict:** the Terms say "your entity must be incorporated in India" (https://www.zoho.com/in/payments/terms.html). PCR.
  - Video KYC; an INR bank account checked by penny drop (UNVERIFIED snippet of https://www.zoho.com/in/payments/faq/account/documents/).
- **Methods:** UPI, cards, netbanking and wallets (VERIFIED, home page).

---

## 5. Easebuzz

**Classification**
- Easebuzz is an RBI-authorised PA (PA-O, PA-P, PA-CB; authorised 10.02.2025). VERIFIED, RBI list.
- The Slices page cites Certificate No. 252/2025. https://easebuzz.in/slices/
- Products: a normal PG; **Slices** (split payments) and an aggregator/sub-merchant setup (marketplace split settlement); payouts.

**Capabilities**
- **Slices.** Automatic splits; the platform keeps its commission; vendors are added from the dashboard; payouts are "instant or scheduled"; refunds from the dashboard, with vendor adjustments handled by support. https://easebuzz.in/slices/ (VERIFIED)
  - **No hold/release-by-API is described** (PCR).
- **Initiate Payment API parameters.** `split_payments` is mandatory when split is enabled; `sub_merchant_id` is used for an aggregator/sub-merchant setup. The payout webhook reports `split_payouts` and `submerchant_payouts`.
  - Seen only in search snippets of https://docs.easebuzz.in/docs/payment-gateway/8ec545c331e6f-initiate-payment-api and the payout-webhook page; the full page would not load. UNVERIFIED.
- **Hold/release, maximum hold, and sub-merchant KYC:** not public (PCR).

**Eligibility**
- No official individual/proprietor checklist was found.
- Easebuzz marketing pages target freelancers with Payment Links. Its own explainer pages list "PAN, GST, Bank Account statement, and business registration" as basic documents, and say GST is needed only above the threshold or for some categories.
- Labelled UNVERIFIED (marketing explainers; https://easebuzz.in/explainers/payments/payment-gateway-for-startups/).
- A ₹40 lakh condition for split is not published: PCR.
- Sandbox: not confirmed (PCR).

---

## 6. Other providers (at least five), and why the rest are out

### 6.1 PhonePe Payment Gateway — Split Settlements
- **Status.** RBI-authorised PA (PA-O, PA-P; authorised 19.09.2025). VERIFIED, RBI list.
- **Split Settlements** for marketplaces and aggregators: fixed or percentage commission, multiple vendors per transaction. https://business.phonepe.com/split-settlements (VERIFIED)
- **No hold.** The page markets settlement *without* holding periods ("Eliminate holding periods"). So there is no documented delayed settlement for a hold-until-approval flow (PCR).
- **Fees seen:** a "Super Savings Offer" showing 1.99% alongside "FREE*" (T&C apply). Same page.
- **Merchant entity types and KYC:** depend on entity type, but the PDF table would not render (https://www.phonepe.com/apollo/pdf/Merchant_Profiling_Guidelines.pdf). PCR.

### 6.2 Paytm Payment Gateway — Split Settlement
- **Status.** Paytm Payments Services Ltd is an RBI-authorised PA (PA-O, PA-P, PA-CB; authorised 26.11.2025). VERIFIED, RBI list.
- **Split settlement** (VERIFIED, https://paytmpayments.com/docs/split-settlement):
  - Enable it by contacting MHD/KAM.
  - Vendors are added with name, bank details, PAN, business type and category, and get an Account ID.
  - Split by amount or percentage, at order creation or post-facto.
  - Vendors follow the parent's T+1 cycle.
  - Refunds can be split.
- **Post-facto split window.** `postTxnSplitTimeout` sets how many calendar days the order stays "open". If no split arrives, the order is "100 % processed on the main MID", i.e. paid to WorkHive. That is a delayed split, not a vendor-level hold.
- **Unregistered businesses.** Paytm help pages reportedly allow PAN plus a bank account, with a ₹50,000 monthly limit, and settlement held until business documents are provided. UNVERIFIED: search snippet of https://business.paytm.com/support/i-dont-have-a-registered-business-can-i-still-get-the-payment-gateway, which returned HTTP 503.

### 6.3 Pine Labs Online (Plural) — Split Settlements
- **Status.** RBI-authorised PA (PA-O, PA-P, PA-CB; authorised 09.05.2025). VERIFIED, RBI list.
- **Split settlements with per-split `on_hold`.**
  - Release with PATCH `/api/pay/v1/orders/{orderId}/settlementId/{settlementId}/release`; status values are `HOLD` and `RELEASED`.
  - Cancel is also available.
  - VERIFIED, https://www.pinelabs.com/docs/online-payments/api/split-settlements/release-settlement.md
- **Enabling.** The feature needs a request to support. https://www.pinelabs.com/docs/online-payments/split-settlements (VERIFIED)
- **Partner merchants.** Sellers are identified by `split_merchant_id` ("partner merchant").
- **Unknowns (all PCR):** maximum hold, seller onboarding and KYC, individual merchant eligibility, and sandbox (UAT) for split.
- **Technically the closest to PayU's release model.**

### 6.4 CCAvenue (AvenuesAI Ltd, formerly Infibeam Avenues)
- **Status.** RBI-authorised PA (PA-O, PA-P; authorised 04.03.2024). VERIFIED, RBI list.
- **Marketplace Settlements** (VERIFIED, older article https://www.ccavenue.com/article/Manage-Payments-to-Multiple-Sellers-&-Distributors-Efficiently-with-CCAvenue-Marketplace-Settlements):
  - Three options: Split Payments, Sub-ID and B2Biz.
  - Vendors settle on normal T+1 or T+2 cycles.
  - No hold/release is described.
- **Sole proprietor documents:** PAN, ID, office address proof, six months of bank statements, two registration proofs, letters on letterhead, and a Sub-Merchant Agreement on ₹300 stamp paper. https://www.ccavenue.com/documentlist_soleproprietor.htm (VERIFIED, but the page looks old: it mentions VAT/CST). Heavy for an individual.

### 6.5 Juspay (HyperCheckout / orchestration)
- **Status.** Juspay Technologies is itself an RBI-authorised PA (PA-O, PA-P, PA-CB; authorised 06.02.2024). VERIFIED, RBI list.
- **Split settlement is executed through underlying processors**: Razorpay, PayU, PAYTM_V2, EASEBUZZ, GOCASHFREE, SIMPL and CCAVENUE_V2. https://docs.juspay.io/payment-method-integrations/hypercheckout/split-settlment/split-settlement (VERIFIED)
- **So Juspay adds no new eligibility.** You still need the underlying PA's split approval.
- **Hold:** not described. **Target market:** enterprise (UNVERIFIED).

### 6.6 Stripe India — Connect
- **Status.** Stripe India is an RBI-authorised PA, **PA-O only** (authorised 15.01.2024). VERIFIED, RBI list.
- **Invite-only.** Stripe in India is "invite only", including adding new connected accounts. https://support.stripe.com/questions/stripe-accounts-are-invite-only-in-india and https://support.stripe.com/questions/stripe-india-support-for-marketplaces (VERIFIED)
- **Charge types.** Domestic direct and destination charges are allowed. "Separate charges and transfers" and standalone transfers are **not supported**, so there is no hold-then-transfer pattern (VERIFIED).
- **Verdict:** **Out** for a new individual.

### Out, and why
- **Instamojo.** Not on the RBI PA list (VERIFIED absence). Press reports say the RBI returned its PA application in 2023 and it now routes through licensed partners (UNVERIFIED, inc42).
- **PayPal.** Shut down domestic India payments from 1 Apr 2021 (UNVERIFIED press: TechCrunch, Feb 2021). Not on the PA list. No INR domestic collection.
- **PayGlocal.** PA-CB only (cross-border), so it can't collect domestic INR (VERIFIED, RBI list).
- **Airpay, NTT Data (Atom), BillDesk (IndiaIdeas).** All authorised PAs (VERIFIED). No public, individual-friendly marketplace split or hold documentation was found (UNVERIFIED). They are enterprise or sales-led.
- **Decentro and Open.** Authorised PAs (Decentro PA-O and PA-P; Open PA-O; VERIFIED). Their marketplace offers are escrow or payouts aimed at companies; see prior research. PCR.
- **M2P, Setu, and payout-only APIs (including Cashfree and RazorpayX Payouts).**
  - These are payout services. They pay from the platform's own funded balance, so WorkHive would hold client money first. That is not allowed.
  - Not on the PA list (VERIFIED absence, for M2P and Setu).
  - Cashfree Payouts also requires a Business PAN (VERIFIED).
- **Bank escrow or nodal products (ICICI, Axis, YES, Federal).**
  - Genuine escrow or nodal accounts require corporate documents and an escrow agreement.
  - Federal Bank has a ₹25,000 minimum (from prior research, not re-checked today; https://www.federal.bank.in/escrow-current-account).
  - Not for an individual.
- **Paykun.** Not on the RBI PA list (VERIFIED absence).

---

## (b) Summary table

Y = yes, N = no, ? = PCR or not public. Each cell's label is in the sections above.

| Provider | Product | Individual eligibility | Sole proprietor eligibility | Company required | Marketplace support | UPI | Cards | Net banking | Split settlements | Delayed settlements | API | Sandbox |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Razorpay | PG + Route (PA; split + hold) | PG: Y (V). **Route: only if turnover >₹40L / exports >₹5L (V)** | PG: Y, 2 business proofs (V); Route: same turnover rule (V) | N (V) | Y, linked accounts can be `individual` (V) | Y (V) | Y (V) | Y (V) | Y (V) | Y, per transfer, indefinite until released (V) | Y (V) | Y, test mode (V); Route in test without eligibility ? |
| Cashfree | PG + Easy Split (PA; split + defer) | PG: Y, "Individual (unregistered)" (V); Easy Split: ? (risk approval) | Y (V); Easy Split ? | N (V) | Y, individual vendors with PAN + address proof, no GSTIN (V) | Y (V) | Y (V) | Y (V) | Y (V) | Y, **max 45 days; on non-action the money goes to the merchant** (V) | Y (V) | Y, self-serve incl. Easy Split (V) |
| PayU | PG + Split Settlements, Aggregator model (PA) | PG: Y, "Individual" (V); split: ? | Y, 2 govt proofs (V); split ? | N (V) | Y, child merchants can be "Individual" (V) | Y (U) | Y (U) | Y (U) | Y (V) | Y, **held until Release API; no max published** (V) | Y (V) | Y (U) |
| Zoho Payments | PG + Split Payments (PA) | PG: Individual type listed (V), but Terms say "incorporated" ?; **split: turnover ≥₹40L (V)** | Listed (V); split: same ₹40L rule (V) | Conflicting (V terms vs V help) ? | Y, connected accounts, Business PAN, max 20 (V) | Y (V) | Y (V) | Y (V) | Y (V) | Payout delay in days (V); max ? | Y (V) | Y (V) |
| Easebuzz | PG + Slices / sub-merchant (PA) | ? (U) | ? (U) | ? | Y, sub-merchants / split accounts (U) | Y (U) | Y (U) | Y (U) | Y (V) | Scheduled payouts (V); API hold ? | Y (U) | ? |
| PhonePe PG | PG + Split Settlements (PA) | ? | ? | ? | Y (V) | Y (U) | Y (U) | Y (U) | Y (V) | **N, "eliminate holding periods"** (V) | Y (V, claimed) | ? |
| Paytm PG | PG + Split Settlement (PA) | Unregistered: PAN + bank, ₹50k/month cap (U) | ? (U) | ? | Y, vendor Account IDs (V) | Y (U) | Y (U) | Y (U) | Y (V) | Post-facto split window in days; **default goes to main MID** (V) | Y (V) | ? |
| Pine Labs Online | PG + Split Settlements (PA) | ? | ? | ? | Y, partner merchants (V) | Y (U) | Y (U) | Y (U) | Y (V) | Y, `on_hold` + Release API (V); max ? | Y (V) | ? |
| CCAvenue (AvenuesAI) | PG + Marketplace Settlements (PA) | ? | Y, heavy paperwork + sub-merchant agreement (V, old page) | ? | Y (V, old page) | Y (U) | Y (U) | Y (U) | Y (V) | N documented (V absence) | ? | ? |
| Juspay | Orchestration (also a PA) | Via underlying PA | Via underlying PA | ? | Via Razorpay, PayU, Cashfree, Paytm, Easebuzz, CCAvenue (V) | via PA | via PA | via PA | Y, via PA (V) | Not described | Y (V) | ? |
| Stripe India | Connect (PA-O) | **Invite-only** (V) | Invite-only (V) | ? | Limited; no separate charges and transfers (V) | ? | ? | ? | Destination charges only (V) | N (V) | Y | Y (U) |
| Instamojo / PayPal / PayGlocal / M2P / Setu | — | Out (see §6) | Out | — | — | — | — | — | — | — | — | — |

---

## (c) Who permits an individual or sole proprietor for a marketplace split or settlement use case?

### Publicly documented as allowed
- **None, fully.**
- No provider publicly states that a new individual or sole-proprietor *platform* (WorkHive) can get split or hold enabled with no turnover condition.
- What is publicly documented is narrower:
  - the individual *merchant account* (Razorpay, Cashfree, PayU, Zoho);
  - individual *vendors/children* (Razorpay linked accounts, Cashfree vendors, PayU child merchants).

### Might, needs written PCR
1. **PayU Split Settlements.**
   - **Strongest candidate.** Individual parent and individual child merchants are both documented; money is held until the release API is called; no published turnover condition.
   - Each child accepts its own PayU service agreement, which may take it outside RBI Table 1 debit (iv). That is an interpretation, to confirm with PayU compliance.
2. **Cashfree Easy Split.**
   - Individual merchant and individual vendor are documented; free self-serve sandbox.
   - But production needs a risk approval, there is a 45-day cap, and on expiry the money defaults to the merchant. The ₹40 lakh rule is not mentioned publicly.
3. **Pine Labs Online.** It has hold and release by API. Individual eligibility is not public.
4. **Easebuzz.** It has split and sub-merchants. Individual eligibility and hold are not public.
5. **Paytm.** Split exists; there is a post-facto window, with the default going to the main MID. A limited unregistered onboarding was reported in an UNVERIFIED snippet.

### Publicly do NOT fit a new individual today
- **Razorpay Route** and **Zoho Split**: both explicitly require turnover above ₹40 lakh (or exports above ₹5 lakh). VERIFIED.
- **PhonePe split**: no hold is offered. VERIFIED.
- **Stripe India**: invite-only, and no separate charges and transfers. VERIFIED.
- **CCAvenue**: no hold, and heavy paperwork. VERIFIED, old page.
- **Instamojo, PayPal, PayGlocal, M2P, Setu, payout-only products, bank escrow**: see §6.

### Questions to send each PCR provider (in writing)
1. Will you enable split (and hold) for an Individual or Unregistered account with no turnover yet?
2. Does RBI PA Directions Table 1 debit (iv) (the ₹40 lakh test) apply when sellers are onboarded as your own child or sub-merchants?
3. What is the maximum hold, and what happens to never-released funds? Does any default send them to the platform?
4. Who bears refunds and chargebacks on a held split?
5. Can split be tested in sandbox before live approval?
