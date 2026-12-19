# Agent B: India regulatory research for WorkHive payment architecture

Research date: 19 December 2026. All URLs were accessed on 19 Dec 2026 unless marked "could not verify". This is research, not legal or tax advice.

**Labels used**
- **[REG]** CONFIRMED REGULATORY REQUIREMENT: read in the primary text (RBI, NPCI, Government).
- **[PROV]** PROVIDER-SPECIFIC POLICY: a provider's own rule, not law.
- **[TAX]** TAX IMPLICATION.
- **[COMM]** COMMERCIAL RECOMMENDATION.
- **[OPEN]** UNRESOLVED LEGAL QUESTION: needs a payments lawyer or a CA.
- "(secondary)" means only a law-firm, tax-portal or news source was available, and the official text could not be opened.

---

## 0. Key check: the "RBI Master Direction updated November 11, 2026"

**Finding: it exists.** RBI's own page now titles the PA Master Direction "Master Direction on Regulation of Payment Aggregator (PA) (Updated as on November 11, 2026)". [REG]
- Reference: RBI/DPSS/2025-26/141, CO.DPSS.POLC.No.S-633/02-14-008/2025-26. Original issue date: 15 Sep 2025.
- URLs: https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12896 and https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12896
- PDF: https://rbidocs.rbi.org.in/rdocs/notification/PDFs/141MD7D7F25DEBF1F48449E20D685E4B014E5.PDF
- **Version history:** RBI's "Previous versions" page lists one earlier version, "Updated as on Sep 15, 2025". So **11 Nov 2026 is the latest version.** https://www.rbi.org.in/Scripts/NotificationPreVersion.aspx?id=12896 (archive: `...&Histid=361`)

**What changed.** RBI publishes no change log or amending circular with this version. I compared selected paragraphs of the 15 Sep 2025 archive against the 11 Nov 2026 text. The only differences found were **updated cross-references**:

| Para | 15 Sep 2025 version cites | 11 Nov 2026 version cites |
|---|---|---|
| 4(k) KYC terms | KYC Master Direction 2016 (DBR.AML.BC.No.81, 25 Feb 2016) | RBI (Commercial Banks – KYC) Directions, 2025 (DOR.AML.REC.No.88/14.01.002/2025-26, 28 Nov 2025) |
| 6(c) net-worth computation | DPSS circular of 16 Jan 2015 | Master Directions on Authorisation to operate a Payment System (DPSS.CO.AUTH.No.S-239/02-27-004/2026-27, 15 Jun 2026) |
| 9(e) cyber resilience | Cyber Resilience MD of 30 Jul 2024 | Cyber Resilience MD (CO.DPSS.CSD.No.S825/01-01-078/2026-2027, **5 Nov 2026**) |
| 10(h) use of PG services | IT Services MD 2023 + bank outsourcing circular 2006 | RBI (Managing Risks in Outsourcing) Directions 2025 (DOR.ORG.REC.No.90/21-04-158/2025-26) + PSO outsourcing framework 2021 |

**Unchanged word for word** between the two versions:
- para 13(b), the alternative due diligence for merchants at or below ₹40 lakh turnover;
- Table 1, permitted debit (iv), third-party payments only for merchants above ₹40 lakh turnover.

**Caveat:** this was a comparison of selected paragraphs, not a full line-by-line diff. A lawyer should diff the full PDFs. [OPEN]

**Other late-2026 RBI items:**
- Cyber resilience circular, 5 Nov 2026. It applies to non-bank payment system operators (PSOs), including PAs.
- RBI (Digital Payments – Card-based Transaction) Directions, 2026, dated about 27 Nov 2026. This is a separate instrument. (secondary: https://www.caclubindia.com/notice_circulars/rbi-notification-no-rbi-dpss-2026-27-477-card-payment-circulars-merged-into-one-direction-11736.asp)

**Related: the repealed 2020 PA/PG Guidelines.** Annex 3 of the 2025 Master Direction (MD) repeals the 17 Mar 2020 PA/PG Guidelines (RBI/DPSS/2019-20/174). Those guidelines:
- fixed settlement deadlines of Ts+1, Td+1 and Tr+1 (clause 8.4);
- allowed "payment to any other account on specific directions from the merchant" with **no turnover condition** (clause 8.9.1.2(b)).

The 2025 MD removed the fixed T+ deadlines and added the ₹40 lakh test. https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11822

---

## 1. What qualifies as payment aggregation (definitions)

Source for this section: PA MD para 4 and Table 1, https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12896

- **[REG] Payment Aggregator (PA):** an entity that aggregates payments made by customers to merchants through one or more payment channels, then settles the collected funds to those merchants. It has three categories:
  - **PA-P (physical):** the acceptance device and the payment instrument are in close proximity.
  - **PA-O (online):** they are not in close proximity.
  - **PA-CB (cross-border):** aggregates cross-border payments for permitted current-account transactions in e-commerce mode, inward and outward. Excluded: a non-bank AD Cat-II entity, and card transactions where the card network does the FX settlement.
- **[REG] Merchant:** an entity **or marketplace** that sells goods, provides services or offers investment products, including exporters and overseas sellers. **A marketplace is itself a "merchant"** of the PA.
- **[REG] Marketplace:** an e-commerce entity that provides a digital platform to facilitate transactions between buyers and sellers.
- **[REG] E-commerce:** buying and selling goods and services, including digital products, over digital and electronic networks.
- **[REG] Payment Gateway (PG):** provides technology infrastructure to route and process online payments **without handling funds**. PGs are outside the MD (para 10(g)). They are only "encouraged" to adopt the Annex 1 technology baseline.
- **[REG] "Settlement" and "escrow account"** are not defined in para 4. The escrow regime is in Chapter V (para 16, 17) and Table 1. In summary: a non-bank PA keeps merchant funds in a separate escrow account at a scheduled commercial bank, with closed lists of permitted credits and debits.
- **[REG] Why WorkHive collecting for freelancers is regulated:** PSS Act 2007 s.4 says no person other than RBI may commence or operate a payment system without RBI authorisation.
  - s.26(1) penalty: imprisonment of 1 month to 10 years, a fine up to ₹1 crore, or both, plus up to ₹1 lakh for each day it continues. (secondary bare-act copy: https://www.advocatekhoj.com/library/bareacts/paymentandsettlement/26.php)
- **[REG] Who can be a PA:** a non-bank PA must be a company incorporated in India (para 5(c)).
  - It needs ₹15 crore net worth at application, rising to ₹25 crore by the end of the third financial year (para 6).
  - **An individual cannot be a PA.**
  - **A PA itself may not run a marketplace business** (para 10(b)).

## 2. What qualifies as a "marketplace"

- **[REG] Under the PA MD:** "marketplace" is defined as above. **No entity type is required** of a marketplace as a merchant.
  - Para 13(f): the PA must make sure an onboarded marketplace does not accept payments for sellers **not onboarded on the marketplace's platform**.
- **[REG] Under the Consumer Protection (E-Commerce) Rules 2020**, G.S.R. 462(E), 23 Jul 2020 (rule 3; secondary text https://ibclaw.in/consumer-protection-e-commerce-rules-2020/):
  - **"e-commerce entity"** is any person who owns, operates or manages a digital or electronic facility or platform for e-commerce. It excludes sellers on a marketplace.
  - A **"marketplace e-commerce entity"** provides an IT platform to facilitate transactions between buyers and sellers.
  - An **"inventory e-commerce entity"** owns the inventory of goods or services and sells them directly to consumers.
  - **"Seller"** includes any service provider.
  - Rule 2: the rules apply to every e-commerce model, but not to a natural person acting in a personal capacity outside professional or commercial activity. **WorkHive is a commercial activity, so it is covered.**
  - **WorkHive today = marketplace e-commerce entity. Under Model E it would be an inventory e-commerce entity for services.**
- **[REG] Under FDI policy:** the "marketplace based model of e-commerce" means an IT platform run by an e-commerce entity that acts as a facilitator between buyer and seller. The "inventory based model" means the entity owns the inventory and sells directly. FDI is allowed in marketplace models only.
  - This matters only if WorkHive takes foreign investment. It does not bind a resident individual with no foreign capital.
  - PIB: https://pib.gov.in/PressReleasePage.aspx?PRID=1595850 ; Rajya Sabha answer quoting Press Note 3 (2016): https://rsdebate.nic.in/bitstream/123456789/664499/2/PQ_240_20072016_S44_p36_p39.pdf

## 3. Normal payment gateway vs PA

- **[REG] A PG only routes and processes transactions.** It never touches funds and needs no RBI authorisation (para 4, 10(g)).
- **[REG] A PA receives funds into its escrow account and settles them to merchants.** It needs RBI authorisation (company, ₹15 crore net worth).
- **[REG] A PA may use a PG's services** under the outsourcing directions (para 10(h)).
- **[COMM] Practical point:** Razorpay, Cashfree and PayU act as PAs, not pure PGs, when they settle to you. A "pure gateway" setup still needs someone (a bank or a PA) to hold the funds. **There is no regulated way for WorkHive to collect and hold money itself, even with gateway software.**

## 4. Can an individual operate a marketplace?

- **[REG] Yes. No rule requires a marketplace to be a company:**
  - **PA MD 2025:** merchants and marketplaces have no entity-type requirement. Only the PA itself must be a company.
  - **E-Commerce Rules 2020, original rule 4(1)(a):** required every e-commerce entity to "be a company incorporated under the Companies Act", or a foreign company or a specified foreign office.
    - **Removed:** the Consumer Protection (E-Commerce) (Amendment) Rules 2021, G.S.R. 328(E), 17 May 2021, replaced sub-rule (1) as a whole.
    - The new text applies only "where an e-commerce entity is a company..." and requires a **resident nodal officer**.
    - **Result: no entity-type requirement. The nodal-officer duty applies only to companies and foreign entities.**
    - Text of the 2021 amendment (secondary reproduction): https://taxguru.in/corporate-law/consumer-protection-e-commerce-amendment-rules-2021.html ; SCC note: https://www.scconline.com/blog/post/2021/05/18/consumer-protection-e-commerce-amendment-rules-2021-comes-into-force/
  - **E-Commerce Amendment Rules 2026** (G.S.R. 789(E), 9 Sep 2026, **in force 1 Jan 2027**): no company requirement found. (secondary reproduction: https://taxguru.in/?p=1078866)
  - **Since-removed 2020 RBI guidance:** clause 3.6 of the 2020 PA/PG Guidelines said e-commerce marketplaces providing PA services must stop doing so, or separate that activity and apply for PA authorisation by 30 Jun 2021.
    - This was never a ban on individuals running marketplaces. It was a ban on marketplaces doing PA activity.
    - Its successor is para 10(b) of the 2025 MD (a PA may not do marketplace business). https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11822
- **[OPEN] Prior-doc wording:** the earlier doc said the 2020 rule "was removed in May 2021". That is accurate for the E-Commerce Rules rule 4(1)(a), **not** for the RBI 2020 Guidelines. The RBI Guidelines were repealed by the 2025 MD, and their marketplace and PA separation principle lives on.

## 5. Can an individual merchant onboard to a PA? Merchant due diligence (KYC/CDD)

- **[REG] Para 13(a):** the PA performs customer due diligence (CDD) on every merchant under the KYC Directions. Where possible it retrieves the merchant's record from the Central KYC Records Registry (CKYCR) with consent.
- **[REG] Para 13(b), "alternative" (simplified) CDD. Conditions:**
  - It applies where the merchant's record is not in CKYCR, or the PA's own authorisation is pending and it cannot access CKYCR.
  - It is available only if "annual turnover does not exceed ₹40 lakh", or annual export turnover does not exceed ₹5 lakh.
  - Steps: (1) get the PAN or Form 60 and verify the PAN with the issuer; (2) do a Contact Point Verification (CPV), meaning physical verification of the address or place of business; (3) get a certified copy of one officially valid document (OVD) of the proprietor or power-of-attorney holder, and verify one of the documents prescribed for sole proprietary firms or legal entities.
  - **The text says this process "could also be adopted as an alternative". It is permissive.** It does not oblige any PA to onboard any particular merchant or marketplace. Each PA's risk policy still decides.
- **[REG] Other merchant duties on the PA:**
  - background and antecedent checks, merchant category codes, and merchant/terminal IDs (13(c), (e));
  - ongoing monitoring of merchant transactions against the merchant's business profile (13(h));
  - agents may be used only for digital KYC and assisted V-CIP (video-based customer identification), and the PA stays responsible (para 15);
  - merchants onboarded up to 31 Dec 2025 had to comply within one year; from 1 Jan 2026 all onboarding follows the MD (13(j)).
- **[PROV] Providers accept "Individual" or "Unregistered" accounts** (prior doc, section 2). That is provider policy, not a right.
- **[COMM] Note the mirror image:** the same ₹40 lakh line that **allows** easy onboarding (≤ ₹40 lakh) **blocks** third-party settlement (needs > ₹40 lakh). A new individual marketplace can be onboarded easily but cannot direct payouts to freelancers as third parties.

## 6. Individual vs sole proprietor

- **[REG] Under the KYC Directions, a sole proprietorship is not a separate legal person.** RBI (Commercial Banks – KYC) Directions, 2025 (RBI/DOR/2025-26/169, 28 Nov 2025; page shows "Updated as on November 27, 2026"; https://www.rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=13141):
  - para 30: CDD is done on the individual proprietor;
  - para 31: **plus two proof-of-business documents**, from a list that includes a Udyam Registration Certificate, a Shop and Establishment licence, sales or income tax returns, a GST certificate and utility bills;
  - para 32: if two cannot be provided, the RE may accept **one**, at its discretion, with contact point verification and confirmation of business activity.
- **[REG] Individuals:** para 23 covers Aadhaar or OVD, the KYC Identifier and PAN/Form 60.
  - A "small account" route exists (para 28: credits ≤ ₹1 lakh per year, balance ≤ ₹50,000). It is for bank accounts, not merchants.
- **[REG] PA MD 13(b)(3)** itself speaks of the OVD "of the proprietor". This means a sub-₹40 lakh individual trader is treated as a proprietor whose CDD is the person's own.
- **[COMM] In practice:**
  - "Individual" means the same person and the same PAN as a "sole proprietor". The difference is evidence of a business (Udyam, GST, shop licence, current account in the trade name).
  - Udyam registration is free and self-declared. Getting it, and a current account, makes PA onboarding easier.
  - It **does not** create a separate entity or limit liability.

## 7. Marketplace collects for freelancers: third-party settlement

- **[REG] Table 1, permitted debit (iv) from the domestic escrow account:**
  - payment to any other account (a third party) "on specific direction of a merchant", having physical or online presence, "with an annual turnover above ₹40 lakh" or annual export turnover above ₹5 lakh;
  - provided the third party "is the payee that interfaces with the payer" for the underlying transaction.
  - This debit is **not** permitted from the InCA/OCA (cross-border) accounts.
- **[REG] The turnover test applies to the merchant giving the direction**, here WorkHive as the marketplace. It does not apply to the freelancer.
- **[OPEN] Which financial year?** The MD does not say.
  - [PROV] Razorpay uses the current or preceding FY (FY26 or FY25), proved by GST-3B "cumulative taxable outward supplies" or a FIRC. https://razorpay.com/docs/payments/route/
- **[OPEN] What counts as "annual turnover" for a marketplace?** The MD does not define it. It could be:
  - (a) WorkHive's own revenue (commission), which is what GST-3B shows; or
  - (b) gross merchandise value (GMV) flowing through the platform.
  - It is also unclear whether an unregistered individual can prove it by ITR or a CA certificate instead of GST-3B.
- **[OPEN] Freelancers as the PA's own onboarded merchants** (sub-merchant, child merchant or linked account, with full PA CDD):
  - On a plain reading the PA then pays its **own merchant** under permitted debit (i), "payment to merchants". That is not a third-party payment under (iv), so the ₹40 lakh test arguably does not apply.
  - But RBI has issued no clarification. A PA (or RBI) may see a split where the marketplace directs who gets what as a "specific direction of a merchant", which would bring (iv) back.
  - Razorpay applies the ₹40 lakh test to Route, its linked-account product, even though linked accounts are KYC'd. That suggests at least one large PA reads it the strict way. [PROV]
- **[REG] Para 13(f):** whatever the structure, every freelancer paid must be onboarded on WorkHive's platform.

## 8. Vendor / sub-merchant onboarding: who does the freelancer's KYC?

- **[REG] The PA must do CDD on every merchant it onboards** (13(a)–(c)), and agents may be used only for digital KYC and V-CIP (para 15). **The PA remains responsible.**
- **[OPEN] Can WorkHive collect the freelancer's KYC?** The MD has no "marketplace KYC" route.
  - WorkHive collecting documents and passing them to the PA through the API is a data-collection role, not CDD.
  - Whether a PA may rely on it is the PA's call under its outsourcing policy (para 10(h)).
- **[REG] If freelancers are paid as third parties under (iv), the MD imposes no CDD duty on the PA for the freelancer.** But the PA must still check the payee "interfaces with the payer". In practice providers KYC linked accounts anyway. [PROV]
- **[REG] Data protection:** WorkHive handling PAN or Aadhaar images makes it a Data Fiduciary under the DPDP Act 2023. Not researched in depth here. [OPEN]

## 9. Permitted settlement structures and timelines

All from Table 1 and paras 16–18 of the PA MD.

- **[REG] Escrow at a scheduled commercial bank** for non-bank PAs (para 16).
  - The day-end balance must not be less than the realised amounts payable to merchants but not yet settled.
  - Interest is allowed only on the "core portion" (para 17).
- **[REG] Permitted credits:**
  - receipts from payers;
  - receipts from other PAs;
  - merchant-initiated refunds for failed, disputed, returned or cancelled transactions;
  - pre-funding from the PA's own funds or a merchant's funds;
  - promotional, incentive or cashback receipts.
- **[REG] Permitted debits:**
  - (i) payment to onboarded merchants;
  - (ii) refunds to payers;
  - (iii) payment to another PA in the flow;
  - (iv) third-party payment (the ₹40 lakh / ₹5 lakh test);
  - (v) the PA's commission.
- **[REG] Settlement timing:** credit to the merchant follows the PA–merchant agreement, which must be "fair, equitable" and must transparently state the settlement timelines.
  - **The 2025 MD contains no "T+" deadline.** I searched the current text for "T+" and found none.
  - The 2020 Guidelines' Ts+1 / Td+1 / Tr+1 rules ("Tr+1" meant holding until the refund period ended) were repealed.
- **[OPEN] Maximum hold period:** none found in the MD.
  - So a PA-managed delayed or "on hold" settlement is not prohibited, but must be set out in the agreement.
  - Open: whether a hold decided by a marketplace (WorkHive), rather than by the merchant being paid (the freelancer), is "as per the agreement" with that merchant, and how long a PA will tolerate it.
- **[REG] Refunds:**
  - go to the original payment method unless the payer chooses another mode in the payer's own name (10(f));
  - refunds and reversals route through the escrow account unless the merchant refunds directly and the payer was told in the contract; chargeback rights are unaffected (18(h)).
- **[REG] Cash-on-delivery money may not enter the escrow account** (18(b)).

## 10. Contracts that must exist

- **[REG] PA ↔ merchant (WorkHive, and each freelancer if onboarded):** para 10(a) bars a PA from aggregating funds for merchants it has no contract with.
  - Para 8(b): agreements must set out roles on refunds, failed transactions, return policy, grievance redressal and reconciliation.
  - Table 1: the agreement must state settlement timelines.
- **[REG] Marketplace ↔ seller:** E-Commerce Rules rule 6(4)(a) requires a seller to have a **prior written contract** with the e-commerce entity.
- **[REG] Seller disclosures:**
  - Rule 5(2): marketplace must get a seller undertaking that descriptions are accurate.
  - Rule 6(4)(d): seller must give legal name, address, contact details, and GSTIN and PAN where applicable.
  - Rule 6(5): seller must give total price, return/refund terms and grievance officer details.
  - From 1 Jan 2027, sellers must also disclose payment and delivery information and any GSTIN or MSME number (rule 6(5)(d), (j) as amended).
- **[COMM] Client ↔ freelancer terms:** add milestone, acceptance, refund and dispute clauses, plus WorkHive's role as facilitator only (or as principal under Model E).
- **[REG] Rule 4(8):** no cancellation charges unless the entity bears similar charges when it cancels.

## 11. Refund and dispute obligations

- **[REG] RBI TAT harmonisation** (failed-transaction Turn Around Time), DPSS.CO.PD No.629/02.01.014/2019-20, 20 Sep 2019 (https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11693):
  - compensation is paid suo moto at **₹100 per day** beyond the TAT;
  - UPI P2M where the account is debited but the merchant gets no confirmation: auto-reversal by **T+5**;
  - the card-not-present row's cells were blank in the HTML I could read, so it could not be verified.
  - PA MD para 8(a) requires PAs to follow this circular, use proper reason codes and handle chargebacks.
- **[REG] PA grievance duties (para 8(c)–(d)):** publish merchant policies and terms; appoint an officer for merchants' issues, with an escalation matrix shown on the PA's website.
- **[REG] E-Commerce Rules (marketplace duties):**
  - rule 4(4)–(5): a grievance officer whose details are displayed; **acknowledge within 48 hours, redress within one month**;
  - rule 4(10): refunds on accepted refund requests within a reasonable time or as RBI requires;
  - rule 5(3): show seller details before purchase (business name, whether registered, address, customer care, ratings), give a ticket number for each complaint, and display return, refund and payment information.
- **[REG] From 1 Jan 2027 (E-Commerce Amendment Rules 2026)** (secondary text: https://taxguru.in/?p=1078866):
  - display legal name, addresses and grievance officer contacts;
  - give the complainant a copy of the recorded complaint;
  - join the National Consumer Helpline convergence;
  - label sponsored listings;
  - follow the prior-price rule for discounts;
  - show the seller's name on the invoice in the same font size as the platform's;
  - explain the main ranking parameters;
  - no bundled fees for services unrelated to the platform;
  - **annual dark-pattern self-audit, with a displayed certificate** (rule 4(15)).
  - Also reported by PIB/AIR: https://newsonair.gov.in/centre-amends-e-commerce-rules-to-protect-consumers-and-enhance-transparency/
- **[REG] CCPA Guidelines for Prevention and Regulation of Dark Patterns, 2023** (30 Nov 2023, s.18 of the Consumer Protection Act 2019), 13 specified patterns:
  - examples: drip pricing, false urgency, basket sneaking, subscription trap, interface interference;
  - **relevance:** WorkHive's commission or any "platform fee" must be shown upfront, not added at checkout.
  - PIB: https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=1983994 ; CCPA: https://ccpa.doca.gov.in/guidelines.php
- **[REG] IT (Intermediary Guidelines) Rules 2021, rule 3(2):** grievance officer must acknowledge within **24 hours** and resolve within **15 days**.
  - 72 hours applies for certain content-removal complaints (2022 amendment); appeal lies to the Grievance Appellate Committee.
  - (secondary: https://www.azbpartners.com/bank/amendments-to-the-information-technology-intermediary-guidelines-and-digital-media-ethics-code-rules-2021/ ; I could not open the MeitY consolidated text, and post-2022 changes were not checked.)
  - **[COMM] Use the stricter clock:** 24-hour acknowledgement.

## 12. Does any model need a separate legal entity? Model-by-model

**Common baseline:**
- **[REG]** None of the RBI, E-Commerce Rules or FDI rules found requires WorkHive (as merchant or marketplace) to be a company.
- **[REG]** Only running a PA requires a company.
- **[PROV]** Providers may still refuse individuals for marketplace or split products.

| Model | Regulatory position | Entity needed? | Main blockers |
|---|---|---|---|
| **A. Split payments via a PA marketplace product** (Route, Easy Split, PayU Split) | Lawful if done by an authorised PA. If freelancers are third parties, Table 1(iv) applies: **WorkHive must have > ₹40 lakh turnover** (or > ₹5 lakh exports). [REG] | No by law. [PROV] Razorpay requires GST-3B or FIRC proof. | ₹40 lakh test; the provider's "individual" policy. |
| **B. PA-managed delayed settlement (hold until approval)** | No maximum hold in the MD; must be in the agreement; funds stay in the PA's escrow. [REG] Must not be called "escrow". [COMM] | No. | Same as A; hold length is provider policy [PROV]; [OPEN] whether a marketplace-directed hold is allowed. |
| **C. Milestone-based collection** (client pays each milestone on approval or just before work) | Reduces or removes holding. If WorkHive is the merchant and pays freelancers, it is still a third-party payment, so the same as A. If the freelancer is the merchant, it is a plain gateway flow. | No. | Same as A if WorkHive collects. |
| **D. Freelancers as the PA's sub-merchants or connected accounts** | Each freelancer gets PA CDD (13(b) alternative CDD if ≤ ₹40 lakh). The PA pays its own merchant under debit (i). [OPEN] whether this avoids (iv). | No. | The PA's interpretation; PA CDD friction for each freelancer. |
| **E. WorkHive as principal** | Not PA activity if genuine: WorkHive collects **its own** consideration as an ordinary merchant. [OPEN] substance over form. | No. | GST on full value; consumer liability; TDS; labour; working capital (below). |
| **F1. Freelancer is the merchant** (invoice or payment link from the freelancer's own PA account) | Ordinary PA merchant flow; no third-party issue. [REG] | No. | No hold or protection; WorkHive must bill its commission separately. |
| **F2. PA "platform fee" products** (the PA deducts the platform's fee from a sub-merchant's settlement) | Debit (v) covers the PA's commission, not a marketplace's. A platform fee must be paid to WorkHive as a merchant or under (iv). [OPEN] | No. | Product availability and terms. [PROV] |

### Model E in detail: WorkHive as principal

- **Is a principal reselling services a PA?** [REG]/[OPEN]
  - A PA aggregates payments **for merchants** and settles to them.
  - A principal that sells its own service, receives its own revenue into its own account, and separately pays subcontractors from its own funds is **not** settling funds "to merchants". It is an ordinary merchant.
  - **Sham risk [OPEN]:** if in substance the freelancer still contracts with the client, sets the price, and invoices the client, and WorkHive merely forwards exactly what it collects (less commission) only when the client pays, then a PA, bank or RBI could treat it as unauthorised aggregation. That would be a PSS Act s.4 risk, plus a breach of the PA's terms, since PAs monitor merchant activity against the business profile (13(h)).
  - **Indicators of a genuine principal:**
    - WorkHive contracts with the client in its own name, sets the price, and is liable for delivery and refunds;
    - WorkHive engages the freelancer on its own subcontract, with its own payment terms (not back-to-back with client payment);
    - WorkHive bears credit risk;
    - WorkHive invoices the client for the full value.
- **GST [TAX]** (CA to confirm):
  - WorkHive's supply = the full contract value.
  - Registration is due once **aggregate turnover** exceeds ₹20 lakh for services (₹10 lakh in specified special-category States).
  - Under Model E the turnover is the **full GMV**, not just commission, so WorkHive reaches the threshold much sooner.
  - The usual rate for IT and consulting-type services is 18%, depending on classification. [TAX/OPEN]
  - Place of supply for B2B is generally the recipient's location (IGST Act s.12/13). Inter-State supplies are relevant. [OPEN]
  - Buying from unregistered freelancers: no reverse-charge mechanism (RCM) on general services found. s.9(4) RCM is limited to notified classes, so WorkHive gets no input tax credit and bears GST on the full value. [OPEN]
  - Section 52 TCS and s.24(x) do not apply to WorkHive's own supplies, because it is the supplier, not an e-commerce operator facilitating others' supplies.
- **GST under the marketplace models (A–D) [TAX]:**
  - CBIC/GST Council TCS FAQ (updated 30 Nov 2018; https://cbic-gst.gov.in/pdf/FAQs-TCS-30-11-2018.pdf):
    - Q6: service suppliers through an e-commerce operator (ECO) are exempt from compulsory registration under Notification 65/2017-CT while aggregate turnover is ≤ ₹20 lakh (₹10 lakh special-category).
    - Q7: **ECOs need not collect TCS on services by such unregistered suppliers.**
  - Section 24(x) was amended from 1 Feb 2019 to cover only ECOs **required to collect TCS under s.52**. (secondary: https://taxguru.in/goods-and-service-tax/compulsory-gst-registration-section-24-cgst-act-2017.html)
  - **So:**
    - if all freelancers are unregistered and below threshold, WorkHive has no TCS duty and registers only when its own commission turnover exceeds ₹20 lakh;
    - once **any registered** freelancer supplies through WorkHive and the consideration "is to be collected by" WorkHive, TCS at **0.5%** (0.25% CGST + 0.25% SGST, or 0.5% IGST) applies, from 10 Jul 2024 under Notif. 15/2024-CT (https://gstcouncil.gov.in/sites/default/files/2024-09/central-tax-15-2024-11072024.pdf). WorkHive then needs compulsory TCS registration whatever its turnover.
  - **[OPEN]** Whether consideration routed through a PA split (WorkHive never receives it) counts as "collected by the operator".
- **Income tax [TAX]:**
  - The Income-tax Act 2025 came into force on 1 Apr 2026 and replaced the 1961 Act; it uses a "tax year". PIB: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2248005
  - TDS is now in **s.393** (tables for residents, non-residents and any person). The official s.393 PDF and the TDS-rates page on incometaxindia.gov.in returned **HTTP 403**, so the mapping below is **secondary** (https://filingbase.in/section-393-tds-old-new-sections/), and the Department FAQ snippets say rates and thresholds were "retained":

| Old section | New location | Rate | Threshold |
|---|---|---|---|
| 194C (contractors) | s.393(1) Table Sl. 6(i) | 1% for individual/HUF payees, 2% for others | ₹30,000 per payment or ₹1 lakh per year |
| 194J (professional / technical fees) | Sl. 6(iii) | 10% professional, 2% technical | ₹50,000 |
| 194M (individual/HUF payers not otherwise required to deduct) | Sl. 6(ii) | 2% | above ₹50 lakh |
| 194-O (e-commerce) | Sl. 8(v) | **0.1% of gross amount** | none, but exempt for an individual/HUF participant with ≤ ₹5 lakh gross through that operator who has given PAN/Aadhaar (s.393(4) per secondary) |

  - Under the **marketplace models**, WorkHive is an "e-commerce operator" and the 194-O-type TDS applies to it. I found no turnover exemption for the operator. [OPEN] (whether TDS applies when the PA, not WorkHive, settles the freelancer)
  - Under **Model E**, WorkHive is a payer of contract or professional fees.
    - Per the Department FAQ snippet (secondary), an individual is a "specified person" bound by 6(i)/6(iii) only if prior-year business turnover exceeded ₹1 crore or professional receipts exceeded ₹50 lakh.
    - Otherwise only the 6(ii) item applies, above ₹50 lakh per payee per year.
    - So in Model E, **TDS may not bite in year one**. CA to confirm. [OPEN]
- **Consumer protection [REG]:**
  - Under Model E, WorkHive is the **service provider** and directly liable for "deficiency in service" (Consumer Protection Act 2019).
  - Under the E-Commerce Rules it becomes an **inventory** e-commerce entity, with rule 7 duties. It loses the marketplace's limited facilitator position.
- **Labour [REG]/[OPEN]:**
  - The **Code on Social Security 2020** came into force with the other labour codes on **21 Nov 2025** (PIB: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2192463).
  - "Aggregator" (s.2(2)): a digital intermediary or marketplace connecting a buyer or user of a service with the service provider. **A freelance marketplace fits this text in all models.**
  - Contribution (s.114(4)): 1–2% of annual turnover, capped at 5% of amounts paid or payable to gig/platform workers. It applies to aggregators in the **Seventh Schedule**, which reportedly includes "professional services provider" and a residual "any other goods and services provider platform" (secondary: https://www.taxmann.com/post/blog/analysis-aggregator-obligations-code-on-social-security/).
  - **Contribution rate and start date: I could not find a notification.** Secondary sources (Nov 2026) say it is not yet notified.
  - Registration and reporting duties for aggregators may already apply. The Social Security (Central) Rules 2026 were reportedly notified 8 May 2026 (secondary, could not verify).
  - [OPEN] Whether an individual-run freelance marketplace is a Seventh-Schedule aggregator, and what registration and data duties apply now.
  - Under Model E, there is added misclassification risk: freelancers working on WorkHive's own contracts could look like WorkHive's contract labour or workers. Use independent-contractor terms, with no control over hours or methods.
- **Working capital and credit risk [COMM]:**
  - In Model E, WorkHive owns receivables and refund/chargeback exposure.
  - It pays freelancers from its own funds and carries GST cash-flow (output GST on full value, possibly no input credit).
  - Income tax is on gross receipts, with freelancer costs as expenses.
  - It needs a current account, bookkeeping and probably an audit once over thresholds.

## 13. NPCI / UPI

- **[REG] Zero-MDR law (history):**
  - Income-tax Act 1961 s.269SU plus PSS Act s.10A barred banks and system providers from charging payer or beneficiary for prescribed modes (UPI, RuPay debit) from 1 Jan 2020.
  - **2026 change:** the Taxation and Other Laws (Amendment) Bill/Act 2026 (Lok Sabha passed 6 Aug 2026) amended s.10A to cover modes "the Central Government may, by notification, specify" (secondary: https://www.livelawbiz.com/amp/top-stories/taxation-and-other-laws-amendment-bill-2026-lok-sabha-clears-amendments-to-digital-payment-charges-544673). Assent and gazette: **could not verify**.
- **[REG] NPCI MDR FAQ** ("Updated: 15 October 2026", https://www.npci.org.in/uploads/FA_Qs_Merchant_Discount_Rate_MDR_on_Select_UPI_P2_M_Transactions_Updated_15_October_2026_a1f433513f.pdf):
  - **0.4% MDR on P2M UPI above ₹2,000**, capped at ₹300 for payments of ₹75,000 and above;
  - flat ₹5 for railways, telecom, insurance, fuel and utilities; 0.02% for capital markets;
  - P2P stays free; P2PM small merchants (≤ ₹1 lakh per month) stay at zero MDR;
  - merchants may not pass MDR on to customers (Q34);
  - UPI apps may not charge platform fees to payers (Q17);
  - **implementation deferred to "immediately post Diwali at a date to be notified separately"** (Q5).
  - As of 19 Dec 2026, **I found no notified start date.** Latest reports from Oct–Nov 2026 say it is still on hold (https://indianstartupnews.com/news/mdr-on-upi-is-still-on-hold-but-npci-has-already-decided-how-part-of-it-will-be-spent-12806682).
- **[PROV] PAs already charge on UPI.** Razorpay's pricing page lists UPI and RuPay debit as "Zero MDR — 2% platform fee applies" (https://razorpay.com/pricing/).
  - [OPEN] Whether a PA "platform fee" on UPI fits s.10A as amended.
- **[REG] P2M vs P2P vs P2PM:**
  - P2PM is NPCI's micro-merchant category for small vendors receiving into **personal** accounts.
  - Limits (NPCI OC 192/2023-24, 28 Mar 2024, secondary): ₹10,000 per transaction, ₹25,000 per day, ₹1 lakh per month.
  - Merchants above ₹1 lakh per month for 3 consecutive months move to P2M (FAQ Q29).
  - [COMM] A marketplace collecting clients' payments for freelancers into a personal UPI ID is P2P or P2PM use for third parties. It would be unauthorised aggregation (PSS s.4), whatever the UPI category. **Never do it.**
  - I could not verify a specific NPCI circular banning personal VPAs for business, or the Oct 2025 P2P "collect" discontinuation. Both are unverified.

## 14. Being a merchant on a PA vs running a PA (plain language)

- **[REG] Merchant (allowed for an individual):**
  - You sell something (WorkHive's matching service).
  - An RBI-authorised PA collects the client's money into **its** escrow account at a bank and pays **you** (or, under strict rules, someone you direct).
  - You never hold other people's money. Your obligations are contractual (the PA agreement), plus consumer, tax and IT law.
  - Cites: PA MD para 4 (merchant), 10(a), 13, Table 1.
- **[REG] Running a PA (not allowed for you):**
  - You receive clients' money for **other** sellers (freelancers) and pay it on.
  - That is a "payment system" needing RBI authorisation (PSS Act s.4), which needs a company with ₹15 crore → ₹25 crore net worth, bank escrow, audits and reporting (PA MD paras 5–6, 16, Annex 2).
  - Doing it without authorisation is an offence: up to 10 years' imprisonment and a fine up to ₹1 crore (s.26(1)).
- **[COMM] The test:**
  - Whose money is it when it lands? If it is a freelancer's money sitting in WorkHive's account (or WorkHive's "wallet"), WorkHive is acting as a PA.
  - If it lands in a PA's escrow and is paid to each freelancer under the PA's own rules, WorkHive is a merchant or marketplace.
  - If it is genuinely WorkHive's own sale price (Model E), WorkHive is a merchant, with the burdens of section 12.

---

## 15. Questions for a payments lawyer / CA

1. Does the 11 Nov 2026 version of the PA MD change anything beyond the cross-references in 4(k), 6(c), 9(e) and 10(h)? (Do a full PDF diff.)
2. Table 1(iv): for a marketplace, is "annual turnover" its own revenue (commission) or the GMV it facilitates? Which FY applies (current, preceding, either)? Can an unregistered individual prove it by ITR or a CA certificate instead of GST-3B?
3. If each freelancer is onboarded by the PA as its own merchant (sub-merchant, child merchant or linked account) with full PA CDD, are payouts debit (i) "payment to merchants", outside the ₹40 lakh condition? Or is a marketplace-directed split still a "specific direction of a merchant" under (iv)?
4. Can a PA hold a freelancer-merchant's settlement on the marketplace's instruction (not the freelancer's), and for how long, given that settlement must follow the PA–merchant agreement? Does a long hold make WorkHive's instructions amount to "operating a payment system"?
5. Model E: what contract terms, invoicing, price-setting and risk allocation make WorkHive a genuine principal, not a disguised aggregator under PSS Act s.4? Will the chosen PA accept that business profile?
6. GST, marketplace model: does consideration settled by a PA split count as "collected by" WorkHive (s.52), triggering TCS and s.24(x) registration once any registered freelancer transacts? Is Notification 65/2017-CT still in force unamended?
7. GST, Model E: classification and rate of WorkHive's service; place of supply for inter-State and export clients; input tax credit when freelancers are unregistered; LUT for exports.
8. Income tax: confirm the s.393 Table serials, rates and thresholds against the official text (the site returned 403). Does the 194-O-type e-commerce TDS apply where the PA, not WorkHive, pays the freelancer? What are WorkHive's duties as an individual non-"specified person" under Model E?
9. Code on Social Security: is WorkHive a Seventh-Schedule "aggregator"? Which registration and reporting duties already apply? Has the s.114 contribution rate or start date been notified?
10. E-Commerce Rules from 1 Jan 2027: confirm the full list of duties for a small individual-run marketplace (dark-pattern self-audit and certificate, NCH convergence, ranking disclosures, invoice font rule).
11. UPI: does the amended PSS s.10A (assent and gazette date?) permit PA "platform fees" on UPI? When does the 0.4% P2M MDR start?
12. DPDP Act 2023 and Rules: WorkHive's duties when collecting freelancer KYC documents to pass to a PA.

## 16. Bottom line for the architecture team

- [REG] WorkHive may stay an individual (or sole proprietor) as a **merchant or marketplace**. It may never hold client money itself.
- [REG] The ₹40 lakh merchant-turnover condition on third-party payouts is unchanged in the 11 Nov 2026 version. It blocks Models A/B/C (WorkHive-directed payouts) for a new individual marketplace.
- [OPEN] Model D (freelancers as the PA's own merchants) is the most promising compliant route. It turns on one interpretation question (Q3) that only the PA, and ideally a lawyer, can settle.
- [COMM] Model F1 (freelancer is the merchant, WorkHive bills its commission separately) is the cleanest legally today, but gives no hold or protection.
- [COMM] Model E is legal if genuine, but moves GST on full value, consumer liability, TDS and working-capital risk onto WorkHive. It must not be a cosmetic relabel.
