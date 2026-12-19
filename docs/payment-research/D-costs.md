# Agent D: commercial analysis, payment provider costs for WorkHive

Prepared 19 December 2026. Research only: no sign-ups, logins, forms or contact with providers.

**Labels**
- **VERIFIED** means it was read on the provider's own pricing page or docs (URL listed in section 5), accessed 19 Dec 2026.
- **PCR** means provider confirmation required: the figure is not published.
- **UNVERIFIED** means the figure comes from a secondary source, or the provider's page is ambiguous.

**Caveat on method.** Pages were read with an automated fetch-and-summarise tool. Exact figures were cross-checked against a second official page wherever possible. Before signing anything, re-check every figure you plan to rely on, directly on the URL given.

## 0. Key findings (read first)

1. **Every provider charges ₹0 setup and ₹0 annual fee for the standard gateway**, with two exceptions:
   - CCAvenue has a ₹1,200 + GST yearly "software upgradation" charge, waived in the first financial year.
   - Instamojo's ₹0 plans still carry a fixed ₹3 per transaction.

   No provider publishes a minimum turnover, minimum monthly volume or minimum balance for its standard plan. The one exception is **Razorpay Route**: it needs domestic turnover above ₹40 lakh, or export turnover above ₹5 lakh, in FY26 or FY25 (VERIFIED).
2. **"UPI is free" does not hold at gateway level.**
   - Razorpay charges a **2% platform fee on UPI and RuPay debit**, even though its table says "Zero MDR" (VERIFIED).
   - Cashfree charges **1.95% on UPI** as its standard rate (VERIFIED, pricing FAQ).
   - Zoho Payments charges **0.5% on online UPI** (VERIFIED).
   - PayU says UPI pricing "varies by business type and transaction volume" (PCR).
   - New in 2026: a Ministry of Finance release dated 15 Sep 2026 sets a **0.4% MDR on P2M UPI above ₹2,000**, capped at ₹300 at ₹75,000 and above. P2M up to ₹2,000 and P2P stay free (UNVERIFIED: the PIB page returned 403, so the release was read as reproduced by TaxGuru and in press reports). It is not clear whether gateways add this on top of their platform fee or already include it (PCR).
3. **Cashfree 0% festive offer (VERIFIED, Cashfree pricing FAQ and charges page)**:
   - **Who:** new merchants who sign up on or after 21 Jul 2026, 12:00 PM IST, after KYC and activation.
   - **How much:** platform fee waived on up to **₹20,00,000 cumulative GMV** (a one-time cap, not monthly).
   - **Until:** **31 Mar 2027**, or until the cap is used up.
   - **Covers:** domestic PG methods, **including UPI**, domestic cards, net banking and wallets.
   - **Excludes:** Amex, Diners, corporate cards, all EMI, prepaid cards, Pay Later, e-mandate, international, and any method with an MDR of 3% or more.
   - **GST is not waived.** It is charged at 18% on the notional 1.95% (about 0.351% of GMV).
   - **Not stated anywhere:** whether the offer covers the **Easy Split fee** (PCR). The model below assumes it does not.
   - **Fair use:** the offer can be withdrawn if credit cards reach 60% or more of GMV. The pages disagree on when this is first checked: one says once GMV reaches ₹1 lakh, the other after 5 transactions and GMV above ₹5 lakh.
   - **One offer per PAN or bank account.**
4. **Cost per job, provider fee + GST as % of P (UPI or domestic card):**
   - Cashfree Easy Split standard: **2.54%** (2.60% if the split fee is 0.25%).
   - Cashfree under the 0% offer: **0.59%**.
   - PayU Split, cards: **2.36%**, plus an unpublished split fee.
   - Razorpay Route: **2.63%** (2.47% at the 0.10% transfer-fee offer), but WorkHive is not eligible.
   - Zoho baseline, where the freelancer is the merchant: **0.59% on UPI**, and 2.00% to 2.36% on cards.
5. **Split and Route settlements to the vendor have no published per-payout fee.**
   - Razorpay's worked example has none (VERIFIED).
   - Cashfree's Easy Split FAQ says vendor payout charges "will be communicated by your account manager", and settlements faster than T+2 cost more (PCR).
6. **On a refund, the original fee is not returned.**
   - Razorpay and PayU say this explicitly (VERIFIED).
   - Cashfree's terms say the same in substance (VERIFIED in its terms; not stated on its pricing FAQ).
   - Normal refunds have no processing fee at Razorpay and PayU. Razorpay Instant Refunds cost ₹7.99, ₹11.99 or ₹14.99 depending on amount.
7. **No provider publishes a chargeback fee schedule** for India domestic payments (PCR everywhere).

---

## 1. Summary table

| Provider | Setup fee | Monthly fee | Transaction fee | Vendor onboarding fee | Payout fee | Refund fee | Minimum turnover | Minimum monthly volume |
|---|---|---|---|---|---|---|---|---|
| **Razorpay PG + Route** | ₹0 (VERIFIED) | ₹0 AMC (VERIFIED) | 2% on all domestic methods, **incl. UPI and RuPay debit** ("2% platform fee applies"); corporate cards 2.15%; international up to 3%; + 18% GST (VERIFIED). Route: **+0.25%** of the transferred amount, or a limited-time **0.10%** with no end date (VERIFIED, razorpay.com/route); GST on top (VERIFIED, worked example) | Not stated; "Unlimited linked accounts" (PCR) | Route settlement to linked accounts: no separate fee in the worked example (VERIFIED). RazorpayX Payouts: IMPS/UPI ₹4 / ₹6 / ₹9 (<₹1k / ₹1k–25k / >₹25k), NEFT/RTGS ₹5, + GST (VERIFIED), **plus** a paid RazorpayX plan from ₹1,499/month billed quarterly (VERIFIED; another Razorpay page shows different plan prices, UNVERIFIED) | Normal refund ₹0 (fee not returned); Instant Refund ₹7.99 / ₹11.99 / ₹14.99 (VERIFIED) | **Route: domestic turnover >₹40 lakh or export >₹5 lakh** (VERIFIED). PG: none published | None published |
| **Cashfree PG + Easy Split** | ₹0 (VERIFIED) | ₹0 AMC; premium support has a separate unpublished AMC (VERIFIED / PCR) | 1.95% standard (UPI, domestic cards, NB, wallets); RuPay credit on UPI 2.15%; corporate cards 2.25%; Amex 2.0% or 2.95% (page ambiguous), Diners 2.95%; international 2.99%; + GST (VERIFIED). **0% offer** until 31 Mar 2027, first ₹20 lakh cumulative GMV, new merchants only (VERIFIED). Easy Split **+0.20%** (FAQ) or "0.2% – 0.25%" (product page) of order value (VERIFIED, ambiguous) | Not stated (PCR) | Easy Split vendor settlement: "communicated by your account manager" (PCR); faster or instant schedules cost more. Cashfree Payouts: NEFT ₹3 / ₹5 / ₹8, IMPS/UPI ₹6 / ₹8 / ₹15 (<₹1k / ₹1k–25k / >₹25k) + GST + bank charges (VERIFIED on the charges page; the pricing FAQ says payouts pricing is custom, so treat as PCR) | Not published (PCR); terms say the fee is not refunded on refund or chargeback | None published | None published |
| **PayU PG + Split Settlements** | ₹0 (VERIFIED) | ₹0 AMC (VERIFIED) | 2% Visa/Mastercard, NB, wallets, BNPL; 3% Diners, Amex, EMI, international; **UPI "varies"** (PCR); "GST applicable extra" (VERIFIED). Split fee **not published**; docs point to the KAM (PCR) | Not published (PCR) | PayU Payouts: "pay per payout", amounts not published (PCR) | No refund processing fee; TDR not reversed (VERIFIED, PayU refunds blog and T&C) | None published | None published |
| **Zoho Payments (India)** | ₹0 (VERIFIED) | ₹0 (VERIFIED) | **UPI 0.5%**; RuPay credit on UPI 2.15%; UPI credit line 2%; domestic cards, NB, wallets 2%; corporate 2.75%; Amex 3%; international 3%; + 18% GST "except domestic card transactions up to ₹2000" (VERIFIED) | Split Payments is in **early access**, up to 20 connected accounts by default; pricing not published (PCR) | Payroll payouts: NEFT/RTGS ₹3; IMPS ₹3 / ₹7 / ₹10 (VERIFIED, payroll context) | Not published (PCR) | None published | None published |
| **Easebuzz** | Not published; secondary sources say "no setup or AMC" (UNVERIFIED) | Not published (PCR) | "customized pricing", shared after the agreement is signed (VERIFIED that it is not public). The "from 1.5%" headline is UNVERIFIED | Slices (split) at "the same price with no extra charges" as other collection products (VERIFIED wording; the rate itself is PCR) | Wire payouts: platform fee applies, amount not published (PCR) | Not published (PCR) | None published | None published |
| **PhonePe PG** | ₹0 (VERIFIED) | ₹0 AMC (VERIFIED) | Standard plan "1.99%", with "Zero Fees" during an offer period, T&C apply (VERIFIED headline); per-method rates not published (PCR) | Split-settlement and marketplace pages exist; no price (PCR) | PCR | PCR | None published | None published |
| **Paytm PG** | ₹0 (VERIFIED) | ₹0 AMC (VERIFIED) | Pricing page table: UPI 0%, RuPay debit 0%, debit 0.40% / 0.90%, credit 1.99%, corporate 2.75%, international 3.5%. The table is labelled "EDC MDR", so it is **unclear whether it applies online** (UNVERIFIED for online PG) | Split Settlements listed; no price (PCR) | PCR | PCR | None published (the table splits merchants at ₹20 lakh previous-FY turnover) | None published |
| **CCAvenue** | ₹0 (VERIFIED) | ₹1,200 + GST per year "Annual Software Upgradation Charge", waived in the first FY (VERIFIED) | 2.00% for domestic cards, wallets, NB **and UPI**; RuPay credit on UPI 2.15%; corporate 3%; Amex/Diners 3%; international 3%; "18% GST applicable" (VERIFIED) | No marketplace pricing published (PCR) | PCR | PCR | None published | None published |
| **Instamojo** | ₹0 (VERIFIED) | Free plans exist; paid plans ₹1,499–₹2,499/month (VERIFIED) | **2% + ₹3** per transaction (UPI, cards, NB, wallets); corporate 3% + ₹3; "18% GST" on the fee (VERIFIED) | No marketplace product found | Settlement T+3; faster payouts "at a nominal extra fee" (PCR) | PCR | None published | None published |
| **Stripe India** | ₹0 (VERIFIED) | none listed | Domestic cards 2%, international 3% (VERIFIED). **New Indian accounts are invite-only since May 2024** (VERIFIED, Stripe support), so not a practical option | Connect: own pricing (PCR) | PCR | No refund fee for cards; original fee not returned (VERIFIED) | n/a | n/a |

## 2. Detail by payment method (domestic online, % of transaction, before 18% GST)

| Provider | UPI | RuPay debit | Other debit cards | Credit cards | Net banking | Wallets | Amex / Diners / corporate | International | GST on top? | Standard settlement | Instant settlement | Refund fee / fee returned? | Chargeback fee |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Razorpay | **2%** "platform fee" (VERIFIED) | **2%** platform fee (VERIFIED) | 2% | 2% | 2% | 2% | corporate 2.15%; Amex/Diners 2% online (a POS table lists 3%: ambiguous) | up to 3% | Yes, the worked example adds 18% on top (VERIFIED) | Not stated on the pricing page (PCR) | "Optional add-on with separate pricing" (PCR) | ₹0 normal, fee not returned; Instant ₹7.99 / ₹11.99 / ₹14.99 (VERIFIED) | Not published (PCR) |
| Cashfree | **1.95%** standard; **0%** under the offer (VERIFIED) | 1.95% (VERIFIED, "domestic cards") | 1.95% | 1.95% | 1.95% | 1.95% | corporate 2.25%; Amex 2.0% or 2.95% (ambiguous); Diners 2.95% | 2.99% (Visa/MC), Amex 2.95% | Yes, "Price excludes GST" / "+ applicable taxes" (VERIFIED) | Offer default T+1 by 8 PM; Easy Split vendors T+2 (VERIFIED) | **0.30% + GST**, within about 30 minutes (VERIFIED) | Not published; terms say the fee is not refunded (VERIFIED in terms) | Not published; disputed amount held from merchant balance (VERIFIED) |
| PayU | "varies by business type and transaction volume" (PCR) | not itemised (PCR) | not itemised (PCR) | 2% Visa/MC | 2% | 2% | 3% Amex/Diners/EMI | 3% | "GST applicable extra" (VERIFIED) | **T+2** (VERIFIED) | Same-day / priority "may have a nominal fee" (PCR) | No processing fee; TDR not reversed (VERIFIED) | Not published (PCR) |
| Zoho Payments | **0.5%** (VERIFIED) | not separately itemised online (UNVERIFIED: falls under "domestic cards 2%") | 2% | 2% | 2% | 2% | corporate 2.75%; Amex 3% | 3% | 18% "except domestic card transactions up to ₹2000" (VERIFIED) | Not published (PCR) | Not published | Not published | Not published |
| CCAvenue | **2%** (VERIFIED) | 2% (UNVERIFIED, not itemised) | 2% | 2% | 2% | 2% | 3% | 3% | Yes (VERIFIED) | Not published | Not published | Not published | Not published |
| Instamojo | 2% + ₹3 (VERIFIED) | 2% + ₹3 | 2% + ₹3 | 2% + ₹3 | 2% + ₹3 | 2% + ₹3 | corporate 3% + ₹3 | on request | Yes (VERIFIED) | T+3 (VERIFIED) | "nominal extra fee" (PCR) | PCR | PCR |
| PhonePe PG | PCR (headline 1.99%; 0% during offer) | PCR | PCR | PCR | PCR | PCR | PCR | "same pricing structure" | not stated | PCR | PCR | PCR | PCR |
| Paytm PG | 0% (UNVERIFIED online; EDC table) | 0% (same caveat) | 0.40% / 0.90% (same caveat) | 1.99% (same caveat) | not listed | not listed | 2.75%–3.99% | 3.5% | not stated | "Instant settlements" (no timeframe) | PCR | PCR | PCR |
| Easebuzz | PCR | PCR | PCR | PCR | PCR | PCR | PCR | PCR | not stated | **T+1 working day** (VERIFIED) | PCR | PCR | PCR |

**The legal position on UPI and RuPay debit.**
- **Zero MDR:** the zero-MDR regime (PSS Act s.10A, read with Income-tax s.269SU and Rule 119AA) means banks and system providers may not charge MDR to the merchant on the prescribed modes.
- **Gateways still charge.** Gateways describe what they take as a **"platform fee"** or technology fee, not MDR:
  - Razorpay 2%, Cashfree 1.95%, Zoho 0.5%, CCAvenue 2% (all VERIFIED);
  - PayU "varies".
- **The September 2026 framework** (MoF release, 15 Sep 2026, made under the PSS Act, UNVERIFIED primary) adds 0.4% MDR on P2M UPI above ₹2,000, and says banks must ensure merchants **do not pass MDR on to customers**.
- **Income-tax Act, 2025.** From 1 Apr 2026 the Income-tax Act, 2025 has replaced the 1961 Act. The successor section numbers for s.269SU and s.194-O were not verified (UNVERIFIED; confirm with a CA).

## 3. Example costs (Task 2)

**Assumptions**
- **Commission:** WorkHive commission = **10% of P. This is a TEST ASSUMPTION, not an existing contractual rate.**
- **Who pays what:** the client pays P. The freelancer's gross is P − 10%.
- **Allocation A (main):** the provider fee + GST is **borne by WorkHive out of its commission** (common marketplace model). The freelancer receives the full 90% of P.
- **Allocation B (alternative):** the provider fee + GST is added to the client's bill as a convenience fee, grossed up so WorkHive keeps the full commission.
  - It is shown for **domestic cards only**. For UPI, the 15 Sep 2026 framework says MDR must not be passed to customers.
  - Convenience fees also raise card-network surcharging, GST-on-convenience-fee and disclosure questions (PCR / ask a CA).
- **GST** of 18% is added on top of every provider fee, because each provider's wording says "+ GST", "GST applicable extra" or "excludes GST". If WorkHive is GST-registered, this GST may be claimable as input tax credit; if not, it is a real cost.
- **Cashfree under the offer:** PG fee 0. **GST is still charged on the notional 1.95%** (VERIFIED). The **Easy Split fee of 0.20% + GST is assumed not waived** (PCR).
- **Cashfree vendor settlement charge:** PCR, modelled as ₹0. If Cashfree applies its standard payout card, add about ₹6–₹8 + GST per vendor settlement (IMPS slab), or ₹3–₹5 (NEFT slab).
- **PayU:** UPI price and split fee are both PCR. UPI rows are shown as PCR, and the split fee is modelled as ₹0.
- **Razorpay Route:** the transfer fee is charged on the amount transferred (0.9P), as in Razorpay's worked example. **WorkHive is not currently eligible** (₹40 lakh turnover rule).
- **Baseline (freelancer is the merchant) on Zoho Payments:**
  - The client pays the freelancer's own Zoho account.
  - The freelancer then pays WorkHive its 10% by UPI into WorkHive's own Zoho account. WorkHive bears 0.5% + GST on collecting that.
  - Fees on the client payment fall on the freelancer.
  - WorkHive has no control over whether the commission is actually paid.
- **No payment-method price difference exists** for Cashfree, Razorpay or (for cards) PayU. Their UPI and card rows are identical, but both are shown as requested.
- **Rounding:** each fee is rounded to paise. Allocation B can differ by ±₹0.01 because of rounding.
- **Reproduce:** run `node costs.mjs` in this folder.

WorkHive commission = 10% of P -- TEST ASSUMPTION, not an existing contractual rate.

Allocation A (main): client pays P; provider fees + GST borne by WorkHive out of its commission (except baseline, where the freelancer is the merchant).


#### CF_STD: Cashfree Easy Split -- standard price (PG 1.95% + split 0.20% + 18% GST)

| P (Rs) | Method | Client pays | Processing fee | Split/route fee | GST 18% on provider fees | Payout fee | Total provider cost | Eff. % of P | WorkHive commission (gross) | Freelancer amount (gross) | Net to WorkHive | Net to freelancer |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 500 | UPI | 500.00 | 9.75 | 1.00 | 1.94 | 0.00 | 12.69 | 2.54% | 50.00 | 450.00 | 37.31 | 450.00 |
| 500 | Domestic debit/credit card | 500.00 | 9.75 | 1.00 | 1.94 | 0.00 | 12.69 | 2.54% | 50.00 | 450.00 | 37.31 | 450.00 |
| 1000 | UPI | 1000.00 | 19.50 | 2.00 | 3.87 | 0.00 | 25.37 | 2.54% | 100.00 | 900.00 | 74.63 | 900.00 |
| 1000 | Domestic debit/credit card | 1000.00 | 19.50 | 2.00 | 3.87 | 0.00 | 25.37 | 2.54% | 100.00 | 900.00 | 74.63 | 900.00 |
| 2500 | UPI | 2500.00 | 48.75 | 5.00 | 9.68 | 0.00 | 63.43 | 2.54% | 250.00 | 2250.00 | 186.57 | 2250.00 |
| 2500 | Domestic debit/credit card | 2500.00 | 48.75 | 5.00 | 9.68 | 0.00 | 63.43 | 2.54% | 250.00 | 2250.00 | 186.57 | 2250.00 |
| 5000 | UPI | 5000.00 | 97.50 | 10.00 | 19.35 | 0.00 | 126.85 | 2.54% | 500.00 | 4500.00 | 373.15 | 4500.00 |
| 5000 | Domestic debit/credit card | 5000.00 | 97.50 | 10.00 | 19.35 | 0.00 | 126.85 | 2.54% | 500.00 | 4500.00 | 373.15 | 4500.00 |
| 10000 | UPI | 10000.00 | 195.00 | 20.00 | 38.70 | 0.00 | 253.70 | 2.54% | 1000.00 | 9000.00 | 746.30 | 9000.00 |
| 10000 | Domestic debit/credit card | 10000.00 | 195.00 | 20.00 | 38.70 | 0.00 | 253.70 | 2.54% | 1000.00 | 9000.00 | 746.30 | 9000.00 |

#### CF_STD_025: Cashfree Easy Split -- standard, split at upper published 0.25% (sensitivity)

| P (Rs) | Method | Client pays | Processing fee | Split/route fee | GST 18% on provider fees | Payout fee | Total provider cost | Eff. % of P | WorkHive commission (gross) | Freelancer amount (gross) | Net to WorkHive | Net to freelancer |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 500 | UPI | 500.00 | 9.75 | 1.25 | 1.99 | 0.00 | 12.99 | 2.60% | 50.00 | 450.00 | 37.01 | 450.00 |
| 500 | Domestic debit/credit card | 500.00 | 9.75 | 1.25 | 1.99 | 0.00 | 12.99 | 2.60% | 50.00 | 450.00 | 37.01 | 450.00 |
| 1000 | UPI | 1000.00 | 19.50 | 2.50 | 3.96 | 0.00 | 25.96 | 2.60% | 100.00 | 900.00 | 74.04 | 900.00 |
| 1000 | Domestic debit/credit card | 1000.00 | 19.50 | 2.50 | 3.96 | 0.00 | 25.96 | 2.60% | 100.00 | 900.00 | 74.04 | 900.00 |
| 2500 | UPI | 2500.00 | 48.75 | 6.25 | 9.91 | 0.00 | 64.91 | 2.60% | 250.00 | 2250.00 | 185.09 | 2250.00 |
| 2500 | Domestic debit/credit card | 2500.00 | 48.75 | 6.25 | 9.91 | 0.00 | 64.91 | 2.60% | 250.00 | 2250.00 | 185.09 | 2250.00 |
| 5000 | UPI | 5000.00 | 97.50 | 12.50 | 19.80 | 0.00 | 129.80 | 2.60% | 500.00 | 4500.00 | 370.20 | 4500.00 |
| 5000 | Domestic debit/credit card | 5000.00 | 97.50 | 12.50 | 19.80 | 0.00 | 129.80 | 2.60% | 500.00 | 4500.00 | 370.20 | 4500.00 |
| 10000 | UPI | 10000.00 | 195.00 | 25.00 | 39.60 | 0.00 | 259.60 | 2.60% | 1000.00 | 9000.00 | 740.40 | 9000.00 |
| 10000 | Domestic debit/credit card | 10000.00 | 195.00 | 25.00 | 39.60 | 0.00 | 259.60 | 2.60% | 1000.00 | 9000.00 | 740.40 | 9000.00 |

#### CF_OFFER: Cashfree Easy Split -- 0% festive offer (PG fee 0, GST still on notional 1.95%; split 0.20% + GST ASSUMED NOT waived)

| P (Rs) | Method | Client pays | Processing fee | Split/route fee | GST 18% on provider fees | Payout fee | Total provider cost | Eff. % of P | WorkHive commission (gross) | Freelancer amount (gross) | Net to WorkHive | Net to freelancer |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 500 | UPI | 500.00 | 0.00 | 1.00 | 1.94 | 0.00 | 2.94 | 0.59% | 50.00 | 450.00 | 47.06 | 450.00 |
| 500 | Domestic debit/credit card | 500.00 | 0.00 | 1.00 | 1.94 | 0.00 | 2.94 | 0.59% | 50.00 | 450.00 | 47.06 | 450.00 |
| 1000 | UPI | 1000.00 | 0.00 | 2.00 | 3.87 | 0.00 | 5.87 | 0.59% | 100.00 | 900.00 | 94.13 | 900.00 |
| 1000 | Domestic debit/credit card | 1000.00 | 0.00 | 2.00 | 3.87 | 0.00 | 5.87 | 0.59% | 100.00 | 900.00 | 94.13 | 900.00 |
| 2500 | UPI | 2500.00 | 0.00 | 5.00 | 9.68 | 0.00 | 14.68 | 0.59% | 250.00 | 2250.00 | 235.32 | 2250.00 |
| 2500 | Domestic debit/credit card | 2500.00 | 0.00 | 5.00 | 9.68 | 0.00 | 14.68 | 0.59% | 250.00 | 2250.00 | 235.32 | 2250.00 |
| 5000 | UPI | 5000.00 | 0.00 | 10.00 | 19.35 | 0.00 | 29.35 | 0.59% | 500.00 | 4500.00 | 470.65 | 4500.00 |
| 5000 | Domestic debit/credit card | 5000.00 | 0.00 | 10.00 | 19.35 | 0.00 | 29.35 | 0.59% | 500.00 | 4500.00 | 470.65 | 4500.00 |
| 10000 | UPI | 10000.00 | 0.00 | 20.00 | 38.70 | 0.00 | 58.70 | 0.59% | 1000.00 | 9000.00 | 941.30 | 9000.00 |
| 10000 | Domestic debit/credit card | 10000.00 | 0.00 | 20.00 | 38.70 | 0.00 | 58.70 | 0.59% | 1000.00 | 9000.00 | 941.30 | 9000.00 |

#### PAYU: PayU Split Settlements -- PG 2% cards (UPI price not published) + split fee NOT published (taken as 0, PCR) + GST

| P (Rs) | Method | Client pays | Processing fee | Split/route fee | GST 18% on provider fees | Payout fee | Total provider cost | Eff. % of P | WorkHive commission (gross) | Freelancer amount (gross) | Net to WorkHive | Net to freelancer |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 500 | UPI | 500.00 | PCR | PCR | PCR | PCR | PCR | PCR | 50.00 | 450.00 | PCR | PCR |
| 500 | Domestic debit/credit card | 500.00 | 10.00 | 0.00 | 1.80 | 0.00 | 11.80 | 2.36% | 50.00 | 450.00 | 38.20 | 450.00 |
| 1000 | UPI | 1000.00 | PCR | PCR | PCR | PCR | PCR | PCR | 100.00 | 900.00 | PCR | PCR |
| 1000 | Domestic debit/credit card | 1000.00 | 20.00 | 0.00 | 3.60 | 0.00 | 23.60 | 2.36% | 100.00 | 900.00 | 76.40 | 900.00 |
| 2500 | UPI | 2500.00 | PCR | PCR | PCR | PCR | PCR | PCR | 250.00 | 2250.00 | PCR | PCR |
| 2500 | Domestic debit/credit card | 2500.00 | 50.00 | 0.00 | 9.00 | 0.00 | 59.00 | 2.36% | 250.00 | 2250.00 | 191.00 | 2250.00 |
| 5000 | UPI | 5000.00 | PCR | PCR | PCR | PCR | PCR | PCR | 500.00 | 4500.00 | PCR | PCR |
| 5000 | Domestic debit/credit card | 5000.00 | 100.00 | 0.00 | 18.00 | 0.00 | 118.00 | 2.36% | 500.00 | 4500.00 | 382.00 | 4500.00 |
| 10000 | UPI | 10000.00 | PCR | PCR | PCR | PCR | PCR | PCR | 1000.00 | 9000.00 | PCR | PCR |
| 10000 | Domestic debit/credit card | 10000.00 | 200.00 | 0.00 | 36.00 | 0.00 | 236.00 | 2.36% | 1000.00 | 9000.00 | 764.00 | 9000.00 |

#### RZP_ROUTE: Razorpay Route (IF eligible -- needs >Rs 40 lakh turnover) -- PG 2% (UPI too) + transfer 0.25% on transferred amount + GST

| P (Rs) | Method | Client pays | Processing fee | Split/route fee | GST 18% on provider fees | Payout fee | Total provider cost | Eff. % of P | WorkHive commission (gross) | Freelancer amount (gross) | Net to WorkHive | Net to freelancer |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 500 | UPI | 500.00 | 10.00 | 1.13 | 2.00 | 0.00 | 13.13 | 2.63% | 50.00 | 450.00 | 36.87 | 450.00 |
| 500 | Domestic debit/credit card | 500.00 | 10.00 | 1.13 | 2.00 | 0.00 | 13.13 | 2.63% | 50.00 | 450.00 | 36.87 | 450.00 |
| 1000 | UPI | 1000.00 | 20.00 | 2.25 | 4.01 | 0.00 | 26.26 | 2.63% | 100.00 | 900.00 | 73.74 | 900.00 |
| 1000 | Domestic debit/credit card | 1000.00 | 20.00 | 2.25 | 4.01 | 0.00 | 26.26 | 2.63% | 100.00 | 900.00 | 73.74 | 900.00 |
| 2500 | UPI | 2500.00 | 50.00 | 5.63 | 10.01 | 0.00 | 65.64 | 2.63% | 250.00 | 2250.00 | 184.36 | 2250.00 |
| 2500 | Domestic debit/credit card | 2500.00 | 50.00 | 5.63 | 10.01 | 0.00 | 65.64 | 2.63% | 250.00 | 2250.00 | 184.36 | 2250.00 |
| 5000 | UPI | 5000.00 | 100.00 | 11.25 | 20.03 | 0.00 | 131.28 | 2.63% | 500.00 | 4500.00 | 368.72 | 4500.00 |
| 5000 | Domestic debit/credit card | 5000.00 | 100.00 | 11.25 | 20.03 | 0.00 | 131.28 | 2.63% | 500.00 | 4500.00 | 368.72 | 4500.00 |
| 10000 | UPI | 10000.00 | 200.00 | 22.50 | 40.05 | 0.00 | 262.55 | 2.63% | 1000.00 | 9000.00 | 737.45 | 9000.00 |
| 10000 | Domestic debit/credit card | 10000.00 | 200.00 | 22.50 | 40.05 | 0.00 | 262.55 | 2.63% | 1000.00 | 9000.00 | 737.45 | 9000.00 |

#### RZP_ROUTE_OFFER: Razorpay Route (IF eligible) -- limited-time transfer fee 0.10% (no end date published) + PG 2% + GST

| P (Rs) | Method | Client pays | Processing fee | Split/route fee | GST 18% on provider fees | Payout fee | Total provider cost | Eff. % of P | WorkHive commission (gross) | Freelancer amount (gross) | Net to WorkHive | Net to freelancer |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 500 | UPI | 500.00 | 10.00 | 0.45 | 1.88 | 0.00 | 12.33 | 2.47% | 50.00 | 450.00 | 37.67 | 450.00 |
| 500 | Domestic debit/credit card | 500.00 | 10.00 | 0.45 | 1.88 | 0.00 | 12.33 | 2.47% | 50.00 | 450.00 | 37.67 | 450.00 |
| 1000 | UPI | 1000.00 | 20.00 | 0.90 | 3.76 | 0.00 | 24.66 | 2.47% | 100.00 | 900.00 | 75.34 | 900.00 |
| 1000 | Domestic debit/credit card | 1000.00 | 20.00 | 0.90 | 3.76 | 0.00 | 24.66 | 2.47% | 100.00 | 900.00 | 75.34 | 900.00 |
| 2500 | UPI | 2500.00 | 50.00 | 2.25 | 9.41 | 0.00 | 61.66 | 2.47% | 250.00 | 2250.00 | 188.34 | 2250.00 |
| 2500 | Domestic debit/credit card | 2500.00 | 50.00 | 2.25 | 9.41 | 0.00 | 61.66 | 2.47% | 250.00 | 2250.00 | 188.34 | 2250.00 |
| 5000 | UPI | 5000.00 | 100.00 | 4.50 | 18.81 | 0.00 | 123.31 | 2.47% | 500.00 | 4500.00 | 376.69 | 4500.00 |
| 5000 | Domestic debit/credit card | 5000.00 | 100.00 | 4.50 | 18.81 | 0.00 | 123.31 | 2.47% | 500.00 | 4500.00 | 376.69 | 4500.00 |
| 10000 | UPI | 10000.00 | 200.00 | 9.00 | 37.62 | 0.00 | 246.62 | 2.47% | 1000.00 | 9000.00 | 753.38 | 9000.00 |
| 10000 | Domestic debit/credit card | 10000.00 | 200.00 | 9.00 | 37.62 | 0.00 | 246.62 | 2.47% | 1000.00 | 9000.00 | 753.38 | 9000.00 |

#### ZOHO_BASE: Baseline: freelancer is the merchant on own Zoho Payments account (UPI 0.5%, cards 2%, +GST; no GST on domestic cards <= Rs 2,000); freelancer then pays the 10% commission to WorkHive by UPI into WorkHive's own Zoho account (0.5% + GST borne by WorkHive)

| P (Rs) | Method | Client pays | Processing fee | Split/route fee | GST 18% on provider fees | Payout fee | Total provider cost | Eff. % of P | WorkHive commission (gross) | Freelancer amount (gross) | Net to WorkHive | Net to freelancer |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 500 | UPI | 500.00 | 2.50 | 0.00 | 0.45 | 0.00 | 2.95 | 0.59% | 50.00 | 450.00 | 49.70 (after commission-collection fee 0.30) | 447.05 |
| 500 | Domestic debit/credit card | 500.00 | 10.00 | 0.00 | 0.00 | 0.00 | 10.00 | 2.00% | 50.00 | 450.00 | 49.70 (after commission-collection fee 0.30) | 440.00 |
| 1000 | UPI | 1000.00 | 5.00 | 0.00 | 0.90 | 0.00 | 5.90 | 0.59% | 100.00 | 900.00 | 99.41 (after commission-collection fee 0.59) | 894.10 |
| 1000 | Domestic debit/credit card | 1000.00 | 20.00 | 0.00 | 0.00 | 0.00 | 20.00 | 2.00% | 100.00 | 900.00 | 99.41 (after commission-collection fee 0.59) | 880.00 |
| 2500 | UPI | 2500.00 | 12.50 | 0.00 | 2.25 | 0.00 | 14.75 | 0.59% | 250.00 | 2250.00 | 248.52 (after commission-collection fee 1.48) | 2235.25 |
| 2500 | Domestic debit/credit card | 2500.00 | 50.00 | 0.00 | 9.00 | 0.00 | 59.00 | 2.36% | 250.00 | 2250.00 | 248.52 (after commission-collection fee 1.48) | 2191.00 |
| 5000 | UPI | 5000.00 | 25.00 | 0.00 | 4.50 | 0.00 | 29.50 | 0.59% | 500.00 | 4500.00 | 497.05 (after commission-collection fee 2.95) | 4470.50 |
| 5000 | Domestic debit/credit card | 5000.00 | 100.00 | 0.00 | 18.00 | 0.00 | 118.00 | 2.36% | 500.00 | 4500.00 | 497.05 (after commission-collection fee 2.95) | 4382.00 |
| 10000 | UPI | 10000.00 | 50.00 | 0.00 | 9.00 | 0.00 | 59.00 | 0.59% | 1000.00 | 9000.00 | 994.10 (after commission-collection fee 5.90) | 8941.00 |
| 10000 | Domestic debit/credit card | 10000.00 | 200.00 | 0.00 | 36.00 | 0.00 | 236.00 | 2.36% | 1000.00 | 9000.00 | 994.10 (after commission-collection fee 5.90) | 8764.00 |

### Allocation B (alternative): provider fee + GST added to the client's bill as a convenience fee -- domestic CARDS only (see doc for UPI caveat)

| Model | P (Rs) | Client pays | Convenience fee | Processing fee | Split/route fee | GST | Total provider cost | WorkHive commission | Net to WorkHive | Net to freelancer |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| CF_STD | 500 | 513.02 | 13.02 | 10.00 | 1.03 | 1.99 | 13.02 | 50.00 | 50.00 | 450.00 |
| CF_STD | 1000 | 1026.03 | 26.03 | 20.01 | 2.05 | 3.97 | 26.03 | 100.00 | 100.00 | 900.00 |
| CF_STD | 2500 | 2565.08 | 65.08 | 50.02 | 5.13 | 9.92 | 65.07 | 250.00 | 250.01 | 2250.00 |
| CF_STD | 5000 | 5130.15 | 130.15 | 100.04 | 10.26 | 19.86 | 130.16 | 500.00 | 499.99 | 4500.00 |
| CF_STD | 10000 | 10260.30 | 260.30 | 200.08 | 20.52 | 39.70 | 260.30 | 1000.00 | 1000.00 | 9000.00 |
| CF_OFFER | 500 | 502.95 | 2.95 | 0.00 | 1.01 | 1.95 | 2.96 | 50.00 | 49.99 | 450.00 |
| CF_OFFER | 1000 | 1005.90 | 5.90 | 0.00 | 2.01 | 3.89 | 5.90 | 100.00 | 100.00 | 900.00 |
| CF_OFFER | 2500 | 2514.76 | 14.76 | 0.00 | 5.03 | 9.74 | 14.77 | 250.00 | 249.99 | 2250.00 |
| CF_OFFER | 5000 | 5029.52 | 29.52 | 0.00 | 10.06 | 19.46 | 29.52 | 500.00 | 500.00 | 4500.00 |
| CF_OFFER | 10000 | 10059.05 | 59.05 | 0.00 | 20.12 | 38.93 | 59.05 | 1000.00 | 1000.00 | 9000.00 |
| PAYU | 500 | 512.09 | 12.09 | 10.24 | 0.00 | 1.84 | 12.08 | 50.00 | 50.01 | 450.00 |
| PAYU | 1000 | 1024.17 | 24.17 | 20.48 | 0.00 | 3.69 | 24.17 | 100.00 | 100.00 | 900.00 |
| PAYU | 2500 | 2560.43 | 60.43 | 51.21 | 0.00 | 9.22 | 60.43 | 250.00 | 250.00 | 2250.00 |
| PAYU | 5000 | 5120.85 | 120.85 | 102.42 | 0.00 | 18.44 | 120.86 | 500.00 | 499.99 | 4500.00 |
| PAYU | 10000 | 10241.70 | 241.70 | 204.83 | 0.00 | 36.87 | 241.70 | 1000.00 | 1000.00 | 9000.00 |
| RZP_ROUTE | 500 | 513.44 | 13.44 | 10.27 | 1.13 | 2.05 | 13.45 | 50.00 | 49.99 | 450.00 |
| RZP_ROUTE | 1000 | 1026.89 | 26.89 | 20.54 | 2.25 | 4.11 | 26.90 | 100.00 | 99.99 | 900.00 |
| RZP_ROUTE | 2500 | 2567.22 | 67.22 | 51.34 | 5.63 | 10.25 | 67.22 | 250.00 | 250.00 | 2250.00 |
| RZP_ROUTE | 5000 | 5134.45 | 134.45 | 102.69 | 11.25 | 20.51 | 134.45 | 500.00 | 500.00 | 4500.00 |
| RZP_ROUTE | 10000 | 10268.90 | 268.90 | 205.38 | 22.50 | 41.02 | 268.90 | 1000.00 | 1000.00 | 9000.00 |
| RZP_ROUTE_OFFER | 500 | 512.63 | 12.63 | 10.25 | 0.45 | 1.93 | 12.63 | 50.00 | 50.00 | 450.00 |
| RZP_ROUTE_OFFER | 1000 | 1025.26 | 25.26 | 20.51 | 0.90 | 3.85 | 25.26 | 100.00 | 100.00 | 900.00 |
| RZP_ROUTE_OFFER | 2500 | 2563.15 | 63.15 | 51.26 | 2.25 | 9.64 | 63.15 | 250.00 | 250.00 | 2250.00 |
| RZP_ROUTE_OFFER | 5000 | 5126.29 | 126.29 | 102.53 | 4.50 | 19.26 | 126.29 | 500.00 | 500.00 | 4500.00 |
| RZP_ROUTE_OFFER | 10000 | 10252.58 | 252.58 | 205.05 | 9.00 | 38.53 | 252.58 | 1000.00 | 1000.00 | 9000.00 |

### Possible statutory deductions -- CONFIRM WITH A CA (not provider fees; shown separately)

| P (Rs) | GST TCS s.52 CGST @0.5% of net taxable value (if applicable) | Income-tax TDS on e-commerce @0.1% (s.194-O, or its successor provision) (if applicable) | Freelancer net if both applied (Allocation A, Cashfree std) |
|---:|---:|---:|---:|
| 500 | 2.50 | 0.50 | 447.00 |
| 1000 | 5.00 | 1.00 | 894.00 |
| 2500 | 12.50 | 2.50 | 2235.00 |
| 5000 | 25.00 | 5.00 | 4470.00 |
| 10000 | 50.00 | 10.00 | 8940.00 |


### Reading the numbers

- **Allocation A, per ₹10,000 job, WorkHive's net commission:**
  - Cashfree 0% offer: about **₹941**.
  - Cashfree standard: **₹746**.
  - PayU card: **₹764**, plus an unknown split fee.
  - Razorpay Route: **₹737**, or ₹753 at the offer rate.
  - Zoho baseline: **₹994** to WorkHive. But there the freelancer pays ₹59 (UPI) or ₹236 (card) in fees, and WorkHive has to trust the freelancer to remit the commission.
- **The Cashfree offer cuts provider cost by about 77%** (2.54% → 0.59% of P). Once the ₹20 lakh cap is used, or on 31 Mar 2027, it reverts to 2.54% or more.
  - The remaining 0.59% is GST on the waived notional fee (0.351%) plus the split fee and its GST (0.236%).
  - If Cashfree confirms the split fee is also waived, the cost falls to **0.351% of P**.
- **Volume:** ₹20 lakh of GMV at P = ₹2,500 is about 800 jobs.

### 4. Possible statutory deductions: confirm with a CA

These are **not provider fees**. They are shown separately and are not included in the tables above.

- **GST TCS, s.52 CGST Act.**
  - An e-commerce operator that collects consideration for supplies made through it must collect TCS. The rate is **0.5% in total** (0.25% CGST + 0.25% SGST, or 0.5% IGST) since 10 Jul 2024, under Notification 15/2024-CT (UNVERIFIED secondary sources; check the gazette).
  - Whether it applies to WorkHive depends on:
    - whether WorkHive is an "e-commerce operator" collecting consideration (likely yes in the Easy Split and Route models; probably not in the baseline, where the freelancer collects directly);
    - whether the freelancers are GST-registered. Unregistered service suppliers below the threshold may sell through an e-commerce operator without registering, and TCS is then not collected.
- **Income-tax TDS on e-commerce participants.**
  - The rate is **0.1%** of the gross amount, under former s.194-O (cut from 1% with effect from 1 Oct 2024), or its successor provision under the Income-tax Act, 2025. The section mapping is UNVERIFIED.
  - Former s.194-O exempted resident individual or HUF participants with gross amounts up to ₹5 lakh in the year who give their PAN or Aadhaar. Confirm whether this exemption continues.
- **GST on WorkHive's own commission** (18% if WorkHive is GST-registered) is a separate output-tax question. It is not modelled here.

---

## 5. Sources (all accessed 19 Dec 2026)

**Razorpay**
- Pricing: https://razorpay.com/pricing/
- Route product page (0.25% standard, 0.1% limited-time): https://razorpay.com/route/
- Route docs (eligibility): https://razorpay.com/docs/payments/route/
- Route FAQ (₹40 lakh / ₹5 lakh rule; fees "subject to GST"): https://razorpay.com/docs/payments/route/faqs/
- Worked transfer-fee example: https://razorpay.com/docs/payments/route/transfer-fees-example
- Refunds (fee not reversed): https://razorpay.com/docs/payments/refunds/normal
- Instant refunds: https://razorpay.com/docs/payments/refunds/instant
- RazorpayX payout fees: https://razorpay.com/x/payouts_x/
- RazorpayX plans: https://razorpay.com/x/pricing/

**Cashfree**
- Charges: https://www.cashfree.com/payment-gateway-charges/
- Pricing FAQ (offer terms, rate table): https://www.cashfree.com/docs/help/account/pricing
- Offer blog (secondary, Cashfree-owned): https://www.cashfree.com/blog/payment-gateway-offers/
- Easy Split FAQ (0.2% split fee; T+2; 45-day hold; vendor payout charges via the account manager): https://cashfree.com/docs/help/easy-split/faqs/faqs
- Easy Split billing: https://www.cashfree.com/docs/payments/split/billing/configuration
- Easy Split product page: https://www.cashfree.com/easy-split/split-payment-gateway/
- Terms: https://www.cashfree.com/tnc/

**PayU**
- Pricing: https://payu.in/pricing/
- Split Settlements: https://payu.in/split-settlements/
- Split Settlements FAQ: https://docs.payu.in/docs/faqs-for-split-settlements
- Refunds blog (TDR not reversed): https://payu.in/blog/payu-refunds-methods-channels-more/
- Payouts: https://payu.in/payouts

**Zoho Payments**
- Pricing: https://zoho.com/in/payments/pricing/
- Split Payments (early access): https://www.zoho.com/in/payments/help/split/

**Easebuzz**
- Pricing: https://easebuzz.in/pricing/

**PhonePe PG**
- Pricing: https://business.phonepe.com/payment-gateway/pricing

**Paytm**
- Pricing: https://business.paytm.com/pricing

**CCAvenue**
- Pricing: https://dashboard.ccavenue.com/web/genregistration.do?command=navigateSchemeForm (the target of the ccavenue.com/pricing redirect)

**Instamojo**
- Pricing: https://www.instamojo.com/pricing/

**Stripe**
- Pricing: https://stripe.com/en-in/pricing
- Invite-only in India: https://support.stripe.com/questions/stripe-accounts-are-invite-only-in-india

**UPI MDR framework (15 Sep 2026)**
- PIB release (returned 403): https://pib.gov.in/PressReleasePage.aspx?PRID=2310586
- Release as reproduced on TaxGuru: https://taxguru.in/corporate-law/upi-remains-free-p2p-96-percent-merchant-transactions-framework.html

**GST TCS and income-tax TDS**
- Taxmann: https://www.taxmann.com/post/blog/ecos-to-collect-0-5-tcs-on-net-value-of-taxable-supplies-made-through-it-by-other-suppliers-notification/
- Income Tax Department, s.194-O: https://www.incometaxindia.gov.in/w/section-194-o-5

## 6. Changes from ESCROW-RESEARCH.md section 4

- **Confirmed:**
  - Razorpay: 2% including UPI, Route 0.25% with an offer of 0.1%, ₹40 lakh rule.
  - Cashfree: 1.95%, split 0.2–0.25%, 0% offer of ₹20 lakh until 31 Mar 2027.
  - PayU: 2% / 3%, UPI "varies", ₹0 setup and AMC.
- **New or corrected:**
  - The Cashfree offer **does cover UPI** (it is in the 0% rate table). The earlier doc said the "UPI price is PCR".
  - The offer is for sign-ups from **21 Jul 2026** only.
  - **GST is still charged on the notional 1.95%.** The earlier estimate of "about ₹90 on ₹25,000 during the offer" was close: GST on 1.95% is ₹87.75, and with the split fee + GST the total is about ₹146.75.
  - The Easy Split vendor-settlement charge is **PCR** (account manager), not ₹0.
  - The UPI MDR framework of 15 Sep 2026 is new.
  - Zoho Payments has an early-access Split product.
  - Stripe India is invite-only.
