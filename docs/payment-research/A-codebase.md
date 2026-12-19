# Agent A: WorkHive codebase inspection (payments architecture)

Project root: `C:\WorkHive\Freelansters`. HEAD = `16e283c3` "Remove escrow from new projects; keep older escrow contracts working" (19 Dec 2026). Read-only inspection: no files in the project were changed, no DB touched, no env values read. There is **no `Server/config.env` locally**, so local presence of keys can't be checked; production env can only be seen through `GET /api/health` (not called).

All paths below are relative to the project root. `file:line` refers to the current working tree (identical to HEAD for every file cited; untracked files are only `.impeccable/`, `design-options/`, `design-options$n.png`).

---

## 1. Folder structure and dependencies

```
/                       Vercel deployment root
  package.json          name "workhive", engines node 22.x, no deps (package.json:1-8)
  vercel.json           installs Client+Server, builds Client with REACT_APP_BACKEND_URL=/api, rewrites /api/(.*) -> /api, everything else -> /index.html (vercel.json:1-11)
  api/index.js          Vercel serverless entry: strips /api and hands the request to the Express app (api/index.js:1-10)
  Client/               CRA React 18 SPA (src/, public/, build/)
    src/Routing.jsx     all routes + UserContext (role) provider
    src/App.js          home page
    src/Login.js        login / sign-up / email-code screens
    src/FindJobs.js, FindFreelancer.js   list pages
    src/Components/     every page & widget (Dashboard, ProjectCard, Wallet, PostJobs, SingleJob, ProposalBox, Profile, PublicProfile, People, FFlancer, Messages, Navbar, DeleteAccount, Assistant, ...)
    src/Components/legal/  About, Pricing, Contact, Terms, Privacy, Refunds (+ LegalPage shell that reads /public/config)
    src/Helpers/        api.js (fetch wrapper + rupees()), business.js (operator details, all blank), categories, FormatPrice
    src/context, reducer   job list context/reducers, user reducer
    src/motion, pixel, Styles, theme.js   animation, pixel-art "town", global styles
  Server/               Express + Mongoose API
    server.js           app, CORS, JSON body w/ rawBody, routers, /health, /JobsFetch
    middleware/authenticate.js   JWT cookie check
    db/conn.js          Mongo connection with retry + /health diagnostics
    model/              userSchema, FJSchema (jobs), proposalSchema, contractSchema, walletSchema, messagingSchema
    router/             auth.js, market.js (jobs/proposals/contracts/payments), people.js, messages.js, account.js (wallet, delete, assistant)
    lib/                lifecycle.js, razorpay.js, nowpayments.js, testMoney.js, wallet.js, mailer.js, verify.js, password.js, assistant.js, assistantPrompt.js
    config.env.example  env NAMES template
  docs/                 AUDIT.md, ESCROW-RESEARCH.md, MOTION.md
  art/                  separate "anidoodle" illustration engine (esbuild, three, optional remotion) for site art; not part of the app runtime (art/package.json:1-29)
  design-options/, .impeccable/, DESIGN.md, PRODUCT.md   design artefacts
```

### Server dependencies (Server/package.json:20-45)
- Used at runtime: `express` ^4.18.2, `mongoose` ^7.3.0, `jsonwebtoken` ^9, `bcryptjs`, `cookie-parser`, `cors`, `nodemailer` ^6.10 (email codes), `axios` ^1.4 (**all payment-provider calls: Razorpay REST and NOWPayments**, lib/razorpay.js:13, lib/nowpayments.js:6), `@google/genai` and `@anthropic-ai/sdk` (help assistant), `dotenv` (dev).
- **Payment libs: none.** There is no `razorpay` SDK on the server; Razorpay is called over REST with axios + Basic auth (lib/razorpay.js:24-34). HMAC via Node `crypto`.
- Junk/unused in server deps: `react`, `react-dom`, `react-router-dom`, `react-scripts`, `web-vitals`, `npm`, `node-latest`, `update`, `nodemon`, `http-proxy-middleware`.

### Client dependencies (Client/package.json:5-45)
- UI: react 18.2, react-router-dom 6.22, styled-components 6, framer-motion 11, MUI v4 **and** v5, emotion, react-icons, swiper, react-toastify, react-modal, formik + yup, sass, react-helmet.
- **Payment-related: `razorpay` ^2.9.2** (the *Node server* SDK) is listed but **never imported** (grep: no import of `razorpay` or `twilio` anywhere in Client/src or Server). Browser checkout uses Razorpay's hosted `https://checkout.razorpay.com/v1/checkout.js`, injected at runtime (Dashboard.jsx:30-38, 220).
- Also unused server-side packages in the client: `twilio`, `express`, `cors`, `cookie-parser`, `jsonwebtoken`, `bcryptjs`, `dotenv`, `http-proxy-middleware`.
- `"proxy": "http://localhost:5000"` for local dev (Client/package.json:4).

---

## 2. Frontend architecture

### Routes (Client/src/Routing.jsx:40-76)
| Path | Component | Notes |
|---|---|---|
| `/`, `/Home`, `/FindJobs/Home`, `/FindFreelancer/Home`, `/FindJobs/Profile/Home`, `/FindFreelancer/Profile/Home` | App (home) | |
| `/Login`, `/Login1`, `/Home/Login1`, `/FindFreelancer/Login` | Login | login + sign-up + email code |
| `/Logout`, `/Home/Logout`, `/FindJobs/Logout`, `/FindFreelancer/Logout` | Logout | |
| `/Dashboard` | Dashboard | the only place with project/payment actions |
| `/profile`, `/FindJobs/Profile`, `/FindFreelancer/Profile` | Profile | own profile edit + DeleteAccount |
| `/people/:id` | PublicProfile | public, portfolio |
| `/messages`, `/messages/:id` | Messages | |
| `/FindJobs` | FindJobs | requires login (FindJobs.js:23-37 redirects to /Login on 401 from `/Findjobs`) |
| `/FindJobs/:id` | SingleJob (+ ProposalBox) | public job page |
| `/FindJobs/PostJobs` | PostJobs | |
| `/FindFreelancer` | FindFreelancer -> FFlancer | public (FindFreelancer.js:9) |
| `/FindFreelancer/GetHired` | GetHired | |
| `/about`, `/pricing`, `/contact`, `/terms`, `/privacy`, `/refunds` | legal pages | |
| `*` | Error | |

On load, Routing calls `GET /getdata` once and stores the role (`'client'|'freelancer'|true|false`) in `UserContext` (Routing.jsx:86-99). `Assistant` (Bee help bot) is mounted on every page (Routing.jsx:107). `TestMoneyBanner` is **not mounted** (TestMoneyBanner.jsx:1-4).

### Navbar by role (Navbar.jsx:109-166)
Everyone: Find jobs, Find freelancers. Signed in: Dashboard (with "Client"/"Freelancer" side tag), Messages (unread count from `GET /conversations/unread`, Navbar.jsx:46), Profile, Log out. CTA: freelancer -> "Find jobs", otherwise -> "Post a job" (Navbar.jsx:159-166).

### Dashboard (Client/src/Components/Dashboard.jsx)
- One request `GET /dashboard` (Dashboard.jsx:90) returns `me`, `config` (razorpay on/off, keyId, crypto on/off, escrow mode, feePercent, testMoney), `jobs`, `proposalsReceived`, `proposalsSent`, `contracts` (market.js:347-365).
- **Client account** sees only the "Hiring" side (Dashboard.jsx:78-81): stats (Open jobs, Proposals to review, Active projects, Completed; :279-284); view switch "Projects" (ProjectCard side=client) / "Your jobs" (each job with its proposals, freelancer "Glance" profile summary, Hire / Decline / Profile and portfolio / Message, Close job; :418-505).
- **Freelancer account** sees only "Working" (:285-290): stats (Proposals waiting, Active projects, Awaiting review, Completed); "Projects" (ProjectCard side=freelancer) / "Proposals sent" (Withdraw, Message client; :546-598); and the **test-money Wallet** below (:601), which renders nothing unless the user has a test balance, held test money or wallet history (Wallet.jsx:41-42).
- Role-less (pre-split) accounts see both tabs (:349-361).
- ProjectCard (ProjectCard.jsx) renders either the **direct** flow (agreed price + "No payment is taken through WorkHive for this project.", :441-455; Submit the work / Mark complete / Ask for changes / Call it off, :464-599) or the **legacy** flow (`LegacyNext`, :632-719: Pay / Pay with crypto / Pay with test money / Release / Refund / Call it off).

### Other pages
PostJobs (POST /Jobs; freelancer accounts blocked, PostJobs.jsx:97-100), SingleJob (GET /jobs/:id with client stats + verification, SingleJob.jsx:33,162) + ProposalBox (GET /jobs/:id/me, POST /jobs/:id/proposals; ProposalBox.jsx:25,39), FFlancer (GET /freelancers), PublicProfile (GET /people/:id), Profile (GET /profile, PUT /me/profile), Messages (conversations/messages/block/report), DeleteAccount (GET/POST /account/delete).

---

## 3. Backend API (all routers mounted at server root; on Vercel prefixed with /api) — [P] = payment-related

`authenticate` = valid `jwtoken1` cookie whose token is still in `user.tokens` (middleware/authenticate.js:4-23). `needSide(x)` = account role is x **or role is unset** (market.js:59-60). "party" = caller is the contract's client or freelancer, otherwise 404 (market.js:137-149).

### server.js
| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | /health | none | yes/no config report incl. **[P] razorpay live/test/missing, webhook set/missing, hold mode, crypto set/missing** (server.js:35-59) |
| GET | / | none | text |
| GET | /JobsFetch | none | all jobs (server.js:68-73) |

### router/auth.js
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | /register | none | role required (client/freelancer), sends 6-digit email code (auth.js:55-122) |
| POST | /Login | none | role-side check, lockout after 8 fails/15 min (auth.js:126-183) |
| POST | /verify-email | none | confirms code, signs in (auth.js:187-210) |
| POST | /resend-code | none | 45 s throttle (auth.js:213-232) |
| GET | /profile, /Findjobs, /FindFreelancer, /getdata | authenticate | return `toPublic()` (auth.js:235-264) |
| GET/POST | /Logout | cookie | removes token server-side (auth.js:251-259) |

### router/market.js
| Method | Path | Auth / role | Notes |
|---|---|---|---|
| POST | /Jobs | optional cookie, must be logged in, client side | validation (market.js:225-233) |
| GET | /jobs/:id/me | authenticate | what caller can do on job (236-243) |
| POST | /jobs/:id/close | authenticate, job owner | declines pending proposals (245-252) |
| POST | /jobs/:id/proposals | authenticate, needSide freelancer | ₹100–₹10,00,000, one active per job (255-269) |
| POST | /proposals/:id/withdraw | authenticate, proposal freelancer, pending | (279-282) |
| POST | /proposals/:id/decline | authenticate, proposal client, pending | (283-286) |
| POST | /proposals/:id/accept | authenticate, needSide client, proposal client | creates **direct** contract (291-338) |
| GET | /public/config | none | [P] feePercent, hold mode, testMoney, payments on/off (342-344) |
| GET | /dashboard | authenticate | [P] config incl. razorpayKeyId; switches untouched legacy contracts (347-365) |
| GET | /contracts/:id | authenticate, party | (367-370) — not used by the client |
| POST | /contracts/:id/pay/test | authenticate, needSide client, party=client, legacy | [P] test money (374-385) |
| POST | /contracts/:id/pay/razorpay | authenticate, needSide client, party=client, payable legacy | [P] create/reuse order (388-445) |
| POST | /contracts/:id/pay/razorpay/verify | authenticate, party=client (no needSide) | [P] signature + fetch payment (447-467) |
| POST | /payments/razorpay/webhook | HMAC signature only | [P] (470-529) |
| POST | /contracts/:id/pay/crypto | authenticate, needSide client, party=client | [P] NOWPayments invoice (532-555) |
| POST | /payments/crypto/ipn | HMAC-SHA512 signature only | [P] (559-588) |
| POST | /contracts/:id/submit | authenticate, party=freelancer | direct: active->delivered; legacy: in_escrow->submitted (601-624) |
| POST | /contracts/:id/changes | authenticate, party=client, direct only | delivered->active (627-645) |
| POST | /contracts/:id/complete | authenticate, party=client, direct only | delivered->completed, "No money moves" (649-662) |
| POST | /contracts/:id/release | authenticate, party=client, legacy | [P] (665-686) |
| POST | /contracts/:id/refund | authenticate, party (client only from in_escrow) | [P] (690-706) |
| POST | /contracts/:id/cancel | authenticate, party | direct: active->cancelled; legacy: awaiting_payment->cancelled after asking Razorpay [P] (711-757) |
| GET | /payouts/account | authenticate | [P] shows existing Route linked account, refreshes status (762-770) |
| POST | /payouts/account | authenticate | [P] always 409 `not_escrow` (771) |

### router/people.js
| PUT | /me/profile | authenticate | role-specific fields (people.js:98-103) |
| GET | /people/:id | none | public profile + computed stats + verification (106-111) |
| GET | /freelancers | none | search, completed count, `payoutReady` flag (113-133) |
| GET | /jobs/:id | none | job + client summary (136-149) |

### router/messages.js (authenticate on /conversations, /messages, /reports — messages.js:16)
POST /conversations (client->any freelancer; freelancer only to a client they proposed to or worked with, :56-88); GET /conversations (:91); GET /conversations/unread (:99); GET /conversations/:id (:107); GET /conversations/:id/messages (polling `after`/`before`, marks read, :114-130); POST /conversations/:id/messages (clientKey dedupe, 30/min limit, :132-156); DELETE /messages/:id (own only, :159-169); POST /conversations/:id/block (:171-176); POST /reports (user/message/job, :179-191).

### router/account.js
| GET | /wallet | authenticate | [P] test-money wallet only (account.js:26-44) |
| POST | /wallet/withdraw | authenticate | [P] test money only; 503 when test money is off (46-57) |
| GET | /account/delete | authenticate | blockers incl. legacy contracts with money (61-77) |
| POST | /account/delete | authenticate + password | [P-adjacent] refuses if legacy money contracts or real wallet balance (79-119) |
| POST | /assistant | none (per-user/IP limit) | Bee help bot (136-157) |

**No admin routes exist** (grep for "admin" in Server finds only a common-password list, lib/password.js:5).

---

## 4. Database schemas

### Users (model/userSchema.js)
name, firstName, lastName (7-16); email unique (17-21); phone Number unique (22-26); password, cpassword (both bcrypt-hashed, 27-34, 133-138); **role enum ['client','freelancer'], optional** (38-41); emailVerified (44-46); verify {codeHash, expiresAt, tries, sentAt} (47-52); legacy fields special/time/price/description/img/reviews/stars (53-73); **payout {accountId, productId, status, bankLast4, updatedAt}** = Razorpay Route linked account (76-82); profile {headline, about, location, timezone, languages, skills, rate (paise), rateType, availability, hoursPerWeek, experience[], education[], certifications[], portfolio[{title, description, role, skills, link, year}], kind, company{name, industry, size, website}, updatedAt} (84-104); **wallet {test: Number, real: Number}** paise (106-109); deleted, deletedAt (112-113); loginFails, lockedUntil (115-116); tokens [{token}] (117-124). Methods: generateAuthToken (141-154), toPublic (157-162).

### Jobs (model/FJSchema.js)
category, title, date, duration, description, price (String), image, responsibilities, skills[], qualifications, experienceLevel, payType fixed/hourly, **budget (paise)**, workplace, location, deadline, openings, deliverables (text), instructions, postedBy -> Users, status open/hired/closed (4-52).

### Proposals (model/proposalSchema.js)
job, freelancer, client, **amount (paise)**, duration, coverLetter (<=4000), status pending/accepted/declined/withdrawn (4-12).

### Contracts (model/contractSchema.js)
job, proposal (**unique**, line 25), client, freelancer, title, **amount (paise)**, **fee (paise, default 0)**, currency 'INR' (24-31); **status** enum (32-37); **flow** enum ['direct'] (38); deliveredAt, completedAt (39-40); method razorpay/crypto/test (42); escrow route/tracked/test (43); **razorpay {orderId, paymentId, transferId, refundId}** (44-49); **crypto {invoiceId, invoiceUrl, paymentId, status, payCurrency}** (50-56); **payout enum none/held/due/paid/refund_due/wallet** (57); strayRefunds [String] (58); submission (59); busy, busyAt (claim lock, 62-63); **events [ {at, by: client|freelancer|system, type, note, ref} ]** (15-21, 64). No indexes on razorpay.orderId / razorpay.paymentId even though the webhook looks contracts up by them (market.js:476, 511).

**Statuses and transitions**
- Direct (new, `flow:'direct'`, lib/lifecycle.js:3-6):
  - `active -> delivered` (freelancer submit, market.js:606)
  - `delivered -> active` (client changes, market.js:635)
  - `delivered -> completed` (client complete, market.js:653)
  - `active -> cancelled` (either party, market.js:714; also account deletion cancels `active` **and `delivered`**, account.js:90-95)
- Legacy escrow (no `flow`, lifecycle.js:8-9):
  - `awaiting_payment -> in_escrow` (markFunded via verify / webhook / IPN / test pay / cancel-time order check; market.js:65-77)
  - `in_escrow -> submitted` (freelancer submit, 613)
  - `in_escrow|submitted -> released` (client release, 665-686)
  - `in_escrow -> refunded` (client or freelancer), `submitted -> refunded` (freelancer only) (690-706); also `in_escrow|submitted -> refunded` from Razorpay `refund.processed` webhook (508-519)
  - `awaiting_payment -> cancelled` (either, 726-745; account deletion 93)
  - `awaiting_payment -> active` + `flow:'direct'` "switched_to_direct" for untouched contracts (no order/invoice/method/money events; lifecycle.js:46-78), run on GET /dashboard (market.js:350), on any loadContract (144-147) and in the webhook (486-489).

**Wallet entries (model/walletSchema.js)**: user, kind credit/withdrawal, amount (paise, min 1), money test/real, contract (ref **'Contract'** — wrong model name, the model is registered as 'Contracts', contractSchema.js:67; populate would fail, currently unused), title, method bank/upi/crypto, coin, destination (masked), status done/pending/failed, note (6-18). Unique partial index `{contract, kind}` for credits (21).

**Messaging (model/messagingSchema.js)**: Conversation {client, freelancer, job, contract, last, unread{client,freelancer}, blockedBy[]} unique (client, freelancer, job) (6-16); Message {conversation, sender, body<=4000, clientKey, readAt, deletedAt} (18-28); Report {reporter, targetType user/message/job, target, reason spam/scam/abuse/fake/other, note, status open/reviewed} (31-39).

### Payment entities: exist vs missing
| Entity | Status | Where |
|---|---|---|
| Payment | **Embedded only**: `contract.razorpay.paymentId/orderId`, `contract.crypto.*`, `contract.method`; no Payment collection, no amount/status/fees per payment | contractSchema.js:42-56 |
| Contract | **Exists** | contractSchema.js |
| Contract milestone | **Missing** (one amount per contract) | — |
| Provider account (platform merchant) | **Env only** (RAZORPAY_KEY_ID/SECRET, NOWPAYMENTS_API_KEY) — no model | lib/razorpay.js:16-21 |
| Connected vendor account | **Embedded** `user.payout` (Route linked account id/product/status/bankLast4); creation disabled | userSchema.js:76-82; market.js:771; razorpay.js:67-80 |
| Settlement | **Missing** (no settlement events/records) | — |
| Payout | **Partial/embedded**: `contract.payout` enum + `contract.razorpay.transferId`; test-money `WalletEntry` withdrawals (fake) | contractSchema.js:47,57; walletSchema.js |
| Refund | **Embedded**: `contract.razorpay.refundId`, `strayRefunds[]`, `payout:'refund_due'`, events `refunded`/`stray_refund` | contractSchema.js:48,57-58 |
| Platform commission | **Embedded** `contract.fee` (always 0 now) | contractSchema.js:30; market.js:327 |
| Transaction fee (gateway) | **Missing** (Razorpay/NOWPayments fees never recorded) | — |
| Dispute | **Missing** (only abuse `Report`) | messagingSchema.js:31-39 |
| Payment webhook event | **Missing as a store**: webhooks are processed inline; only derived `events[]` entries with `ref` are written | market.js:129-133, 470-529 |

---

## 5. Auth and roles
- Password: bcrypt cost 12; `cpassword` is also stored hashed (userSchema.js:133-138). Rules in lib/password.js. Lockout 8 fails -> 15 min (auth.js:27-28, 139-151).
- Sign-up requires `role` and email confirmation by 6-digit code (hash only stored, 10 min, 5 tries, 45 s resend; lib/verify.js:1-57; auth.js:95-107). Log-in of unconfirmed account re-sends code and refuses (auth.js:154-165).
- Session: `jwt.sign({_id}, SECRET_KEY, {expiresIn:'30d'})`, appended to `user.tokens` (keeps newest 10) (userSchema.js:141-149); cookie `jwtoken1` httpOnly, SameSite=Lax, Secure on Vercel/production, 30 days (auth.js:14-25). `authenticate` verifies JWT and that the token is still in `tokens` (authenticate.js:6-11); logout pulls it (auth.js:251-257). Deleted accounts get `tokens: []` (account.js:111).
- Role decision: chosen at sign-up, no endpoint changes it. Login with a `role` that differs from the account's is refused (auth.js:166-171). Accounts created before the split (no role) adopt the side they first log in on (auth.js:173); until then `onSide()` lets them act as **both** client and freelancer (market.js:54-60; messages.js:63-64; Dashboard both tabs).
- Enforcement: role checks via `needSide` only on post job (market.js:228), propose (255), accept (291), pay test/razorpay/crypto (374, 388, 532). Contract actions use **party role in that contract** (`roleIn`, market.js:49-52) — submit=freelancer, changes/complete/release=client, refund/cancel=either. Non-parties get 404 (market.js:141-142).
- **No admin role** (enum is client/freelancer only, userSchema.js:38-41); no admin endpoints, no back-office UI. Reports have `status: open|reviewed` but nothing reads or updates them.

---

## 6. Payment integration in detail (legacy escrow contracts only)

### Which contracts can still take money
- New hires are created `status:'active', flow:'direct', fee:0` (market.js:325-329). Every pay endpoint returns 409 `not_escrow` for non-legacy contracts (market.js:175-181, 378, 391, 450, 535). Payout-account creation always 409 (771).
- `isLegacy` = not direct and (legacy status or any money marker) (lifecycle.js:25-38). `payableLegacy` = `awaiting_payment` that already has a money marker (order, invoice, method, checkout event) (lifecycle.js:54-57; market.js:183). Untouched ones are switched to direct (lifecycle.js:46-78).

### Razorpay Standard Checkout
1. **Order creation** `POST /contracts/:id/pay/razorpay` (market.js:388-445): requires keys (393, else 503 "Card and UPI payments aren't switched on yet."). Claims a `busy` lock; concurrent click waits and reuses order (397-409). If an order exists it is fetched: if `paid`, finds captured payment and marks funded (418-422); if amount changed, a new order is made and old id is logged in events (423, 436). Never makes a second order if Razorpay can't be reached (415-417). **Amount is from the server contract** (`c.amount`), currency INR, `receipt = contract id`, `notes.contract` (434). In route mode a transfer `{account: freelancer linked acc, amount: amount - fee, on_hold: true}` is attached to the order (lib/razorpay.js:44-47; market.js:429-433); if the freelancer has no activated linked account -> 409 `payout_not_ready` (431). Response gives keyId, orderId, amount, prefill (441).
2. **Checkout** in browser: Razorpay hosted `checkout.js`, `handler` -> verify (Dashboard.jsx:209-246). `payment.failed` client event just shows a toast (244).
3. **Signature verification** `POST .../verify` (market.js:447-467): HMAC-SHA256(`storedOrderId|payment_id`, key_secret), timing-safe; false if any part or secret missing (lib/razorpay.js:55-60). Then `fetchPayment` and require amount === contract amount and currency INR (market.js:79, 454-455).
4. **Capture rules**: only `captured` counts. `authorized` -> 202 `{pending:true}`; client polls every 5 s for 2 min (market.js:456-458; Dashboard.jsx:147-179). **The app never calls the capture API** and orders are created without `payment_capture`, so it relies on the Razorpay account's auto-capture setting; with manual capture, authorized payments would never be captured and would auto-refund.
5. `markFunded` = single conditional update `{status:'awaiting_payment'} -> in_escrow, payout:'held'` + `funded` event (market.js:65-77). If another payment already funded it, the new one is refunded (`refundStray`, 459-463).

### Webhook `POST /payments/razorpay/webhook` (market.js:470-529)
- **Signature**: HMAC-SHA256(raw body, RAZORPAY_WEBHOOK_SECRET) on `x-razorpay-signature`, timing-safe; raw bytes captured by `express.json({verify})` (server.js:21-22; lib/razorpay.js:61-65). Missing secret -> every webhook 400 (fail closed).
- Events handled:
  - `payment.captured`, `order.paid`: find contract by `razorpay.orderId`, else `notes.contract` (475-480). Untouched legacy switched to direct first (486-489). If payable and amount matches -> markFunded (490-494); amount mismatch -> `logOnce('mismatch')` (495-497); contract can't take it -> `refundStray` (498-502); same payment again -> no-op (503).
  - `payment.failed`: `logOnce('payment_failed', pay.id)` (505-507).
  - `refund.processed`: only if refund amount >= contract amount and status in_escrow/submitted -> `refunded`, job reopened (508-519). **Partial refunds ignored silently.**
  - `transfer.processed`: fills `razorpay.transferId` if empty (520-523).
  - `product.route.*`: sets `user.payout.status` to last segment of event name, account found by regex `acc_...` over the whole payload (524-527).
- **Not handled**: `refund.failed`, `refund.created`, `payment.authorized`, `payment.dispute.*` (chargebacks), `transfer.failed`, `transfer.reversed`, `settlement.*`, `payout.*`.
- **Idempotency/dedupe**: no event-id store and no replay window; dedupe is by state: conditional updates (`markFunded`), `logOnce` matches `{type, ref}` (129-133), stray refunds guarded by `$addToSet strayRefunds` before calling the refund API and rolled back on failure (116-128). Errors bubble to `wrap` -> 500/502, so Razorpay retries (37-41). Success always `{ok:true}`.

### Route: linked accounts, transfers, hold, release
- Linked account onboarding `createLinkedAccount` (v2 accounts, stakeholder, product, settlements) exists but is **unreachable** (lib/razorpay.js:67-80; market.js:771). `GET /payouts/account` refreshes an existing account's product status (762-770).
- Transfer created by Razorpay on capture from order `transfers[]` with `on_hold:true` (razorpay.js:44-47). Transfer id found via `GET /payments/:id/transfers` matching `notes.contract`, falling back to `items[0]` (market.js:81-87) or via `transfer.processed` webhook.
- **Release** (market.js:665-686): claim lock; route -> `PATCH /transfers/:id {on_hold:false}` then `payout:'paid'`, `released` (670-674). Test -> `payout:'wallet'` + wallet credit (675-676, 682). Tracked/crypto -> `payout:'due'` "WorkHive settles it by hand" — **nothing is sent** (677-680). `payout:'paid'` is set when the hold is lifted, not when Razorpay settles to the freelancer's bank (no settlement verification).

### Refunds
- `POST /contracts/:id/refund` (690-706): razorpay -> `POST /payments/:id/refund {amount: c.amount, reverse_all: route}` (razorpay.js:50), stores `refundId`, sets `refunded` **immediately**, without waiting for `refund.processed` or checking the refund's status. Crypto -> `payout:'refund_due'` (manual). Test -> `none`. Job reopened.
- Stray payments auto-refunded (116-128). Crypto stray payments only logged as owed (`stray_payment`, `refund_due` if cancelled; 581-586).
- No partial refunds, no refund-failed handling, no refund-status polling.

### Test-money mode
- `on()` = `TEST_MONEY !== '0'` and key id not `rzp_live_` -> **on by default** (lib/testMoney.js:8-10).
- `POST /contracts/:id/pay/test` marks a legacy contract funded with method/escrow `test` (market.js:374-385). Release credits `wallet.test` once per contract (wallet.js:20-31). Withdraw deducts atomically and writes a `done` entry "Test money: nothing was sent" (wallet.js:63-73; account.js:46-57).
- When on, the UI shows **only** the test-money pay button and hides Razorpay/crypto (ProjectCard.jsx:655-674).

### Crypto (NOWPayments)
- `POST /contracts/:id/pay/crypto` (market.js:532-555): reuses invoice if present; else `POST {base}/invoice` with `price_amount = amount/100 INR`, `order_id = contract id`, IPN/success/cancel URLs (lib/nowpayments.js:20-29); `escrow:'tracked'`.
- IPN `POST /payments/crypto/ipn` (market.js:559-588): HMAC-SHA512 over `JSON.stringify(sortDeep(req.body))` with IPN secret on `x-nowpayments-sig` (nowpayments.js:30-35) — **computed from the re-serialised parsed body, not the raw bytes**, and the file itself says it was not checked against the sandbox (nowpayments.js:3-5). Must match stored invoice id (current or previous checkout refs) and exact INR price (567-569); only `finished` counts as paid (nowpayments.js:37); `partially_paid` logged (576).
- Crypto money lands in WorkHive's NOWPayments account; payouts and refunds are manual (market.js:10, 68, 677-680, 699).

### Behaviour when env keys are missing
| Missing | Effect |
|---|---|
| RAZORPAY_KEY_ID/SECRET | pay/razorpay 503 (393); cancel skips Razorpay check (728); release/refund on razorpay contracts call Razorpay with empty creds -> provider error -> 502 "The payment provider said: ..." (37-41); checkout signature always false (razorpay.js:58); /health `razorpay:'missing'` |
| RAZORPAY_WEBHOOK_SECRET | all webhooks rejected 400 (razorpay.js:63) |
| NOWPAYMENTS_API_KEY/IPN_SECRET | pay/crypto 503 (537); IPN 400 |
| TEST_MONEY unset | test money ON (unless live key) |
| ESCROW_MODE unset | `route` (market.js:27) |
| PLATFORM_FEE_PERCENT unset | 0; no longer used in any amount (see §10) |
| SECRET_KEY | auth endpoints 503 (auth.js:37-42); authenticate 401 |
| SMTP_* on Vercel | sign-up 503 (auth.js:80-83) |

### Payment-related env var NAMES (values never read)
RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, RAZORPAY_API_BASE (razorpay.js:16-21); ESCROW_MODE, PLATFORM_FEE_PERCENT, PUBLIC_URL, API_PUBLIC_URL, VERCEL (market.js:27-30); NOWPAYMENTS_API_KEY, NOWPAYMENTS_IPN_SECRET, NOWPAYMENTS_SANDBOX, NOWPAYMENTS_API_BASE (nowpayments.js:9-13); TEST_MONEY (testMoney.js:10). Template: Server/config.env.example:9-33 (lists the webhook events to subscribe at line 17). Other: DATABASE, SECRET_KEY, BASE_URL, PORT, SMTP_HOST/PORT/USER/PASS, MAIL_FROM, MAIL_DEV_ECHO, NODE_ENV, GEMINI_*/ANTHROPIC_API_KEY, ASSISTANT_*. Client: REACT_APP_BACKEND_URL only. `config.env` is gitignored (Server/.gitignore:1) and not tracked.

---

## 7. Freelancer wallet, earnings, withdrawals
- **Wallet = numbers in MongoDB only.** `User.wallet.test/real` + `WalletEntry` lines (userSchema.js:106-109; walletSchema.js). Only test money is ever credited (release of a `method:'test'` legacy contract, market.js:682). `GET /wallet` hard-codes `money='test'` (account.js:28). `wallet.real` is never credited anywhere; it is only read by account deletion (account.js:70, 85).
- Withdrawals: test-money only; form collects UPI ID, **full bank account number + IFSC**, or crypto address (Wallet.jsx:96-109), validated and stored masked (wallet.js:33-59); entry `status:'done'` "Test money: nothing was sent" (wallet.js:67-68). Real withdrawals: 503 when test money is off (account.js:47); code comment says holding real money needs an RBI licence (wallet.js:6-8).
- "Held" = sum of test-money legacy contracts in escrow (account.js:31, 38).
- **Earnings for new projects: none tracked.** No earnings view; ProjectCard shows "Agreed price" only (ProjectCard.jsx:441-455). Freelancer stats count contracts, not money (people.js:65-69).
- Real money on legacy route contracts was paid by Razorpay Route on release; tracked/crypto payouts are `payout:'due'` with no tool to mark them `paid`.

---

## 8. Payment UI and exact wording

### Client (Dashboard / ProjectCard)
- New project card: "Agreed price", "Time agreed", hint **"No payment is taken through WorkHive for this project."** (ProjectCard.jsx:444-454). Buttons: "Mark complete", "Ask for changes", "Call it off", "Message …" (:562-598). Steps: Hired / Work delivered / Completed (:265).
- Legacy card note: "Older project from when WorkHive used escrow. It keeps its escrow steps until it closes." (:436-438). Steps: "Agreed", "Paid in", "Work sent", "Released" (:267).
- Legacy pay buttons (:653-677): "Pay ₹X with test money"; "Pay ₹X (held for {name} until you release it)" (route) or "Pay ₹X to WorkHive (older project)" (tracked); "Pay with crypto"; hints "Test mode: this is pretend money. Nothing is charged.", "Payments aren't switched on right now.", "Card and UPI aren't available for this older project. You can call it off."
- Release/refund (:679-697): "Release ₹share" / "Approve and release ₹share" (route/test) or "Mark ₹share as released" (tracked/crypto); confirm "Release ₹X to {fl}? This can't be undone."; "Get a refund" -> "Refund ₹X to you and end the contract?".
- Journey text (:310-327): route "₹X is on hold for {fl} until released."; test "₹X of test money is held by WorkHive until it is released."; tracked "₹X was paid to WorkHive for this older project."
- Toasts (Dashboard.jsx:41-55, 156-178, 204): "Paid. {fl}'s share is on hold until you release it." / "Paid. WorkHive has received ₹X for this older project."; "Released. The hold on {fl}'s share has been lifted."; "Marked as released. The payout isn't sent automatically; WorkHive settles it by hand."; "Paid with test money. It's held until you release it."; Razorpay pending: "Razorpay is still confirming your payment…"; "Don't pay twice: refresh this page in a few minutes…".
- Razorpay modal: name "WorkHive", description "{title} (older project)" (Dashboard.jsx:231-232).

### Freelancer
- New: "Submit the work" with a note; hint "{client} reads this, then marks the project complete or asks for changes." (ProjectCard.jsx:246-257); "Waiting for {client} to review." (:485).
- Legacy: "This older project starts once {client} has paid for it." (:700), "Refund the client" (:706), "your share ₹X" when fee>0 (:644), "₹X went to your test-money wallet … This was test money, so no real money moved." (:708-712).
- Wallet: heading "Test-money wallet from older projects" (Wallet.jsx:54); "In your wallet", "Still held on older projects", "Withdrawn"; "It's test money, so nothing is really sent when you withdraw." (:70); toast "Withdrew ₹X to {dest}. This was test money, so nothing was sent." (:35).
- Proposal form hint: "…No payment is taken through WorkHive…" (ProposalBox.jsx:142).

### Status labels (projectStatus.js:5-17)
active "In progress", delivered "Work delivered", completed "Completed", cancelled "Called off"; awaiting_payment "Awaiting payment (older project)", in_escrow "Paid, in progress", submitted "Work sent", **released "Completed and paid out"**, refunded "Refunded". History event labels incl. "Paid (older project)", **"Payment released"** (ProjectCard.jsx:357-367).

### Legal/marketing
Pricing: "nothing charged on new projects", "WorkHive doesn't process, hold or protect those payments." (PricingPage.jsx:11, 32-38). Terms: same, plus legacy "Their payments were processed by Razorpay … and are held until the client releases them. Releasing can't be undone." (TermsPage.jsx:72-82). Refunds page: Razorpay refunds "5 to 7 working days"; crypto refunded "by hand" (RefundsPage.jsx:94-104). About/Contact warn not to pay WorkHive for new projects (AboutPage.jsx:84-91; ContactPage.jsx:49-50). Bee prompt mirrors this (assistantPrompt.js:40-57). Operator details are all blank (Helpers/business.js:3-12).

---

## 9. Step-by-step flows

### NEW direct flow
1. Client posts job (POST /Jobs; client side only; budget in paise) — market.js:225-233.
2. Freelancer views job (public) and sends proposal: amount ₹100–₹10L, duration text, cover letter ≥30 chars; one active proposal per job — market.js:255-269; ProposalBox.jsx.
3. Client reviews on Dashboard "Your jobs" (cover letter + Glance profile + profile link), can message, decline, or **Hire** (confirm "Hire X at ₹Y? Other proposals on this job will be declined.") — Dashboard.jsx:456-463.
4. Accept (market.js:291-338): proposal pending->accepted (atomic), job ->hired (atomic), contract created `active/direct/fee 0`, event `hired`; other pending proposals declined; compensating rollback if contract save fails. **No freelancer acceptance step; no contract terms document.**
5. Freelancer submits work: a text note only (no files) -> `delivered`, `deliveredAt` — market.js:601-611.
6. Client either **Ask for changes** (note required, ≤2000) -> `active` (627-645; unlimited rounds), freelancer resubmits; or **Mark complete** -> `completed`, `completedAt` (649-662). Completion touches no payment code (647-648).
7. Cancel: either side only while `active` -> `cancelled`, job reopens (711-725). After delivery neither can cancel via API (721-724) — but account deletion cancels `delivered` projects (account.js:90).
8. Payment: entirely off-platform; nothing recorded.

### LEGACY escrow flow (existing contracts only; none can be created now)
1. Contract in `awaiting_payment` (created by older code, `fee = round(amount*PLATFORM_FEE_PERCENT/100)` at accept — see git `f22ef04b:Server/router/market.js:239`).
2. If it never had a payment attempt it becomes direct automatically (lifecycle.js:46-78).
3. Otherwise client pays: test money / Razorpay (order reuse, signature, capture) / crypto invoice — §6. Funded -> `in_escrow`, `payout:'held'`.
4. Freelancer submits note -> `submitted` (613).
5. Client releases -> `released` (route: hold lifted; test: wallet credit; tracked/crypto: `payout:'due'`, manual). No "changes" step for legacy (630).
6. Refund: client while `in_escrow`; freelancer while `in_escrow` or `submitted` -> `refunded`, job reopens (690-706).
7. Cancel only while `awaiting_payment`, after asking Razorpay whether the order was paid/attempted (726-745).

---

## 10. Commission
- Source: env `PLATFORM_FEE_PERCENT`, clamped 0–50 (market.js:28; account.js:143). Exposed in `/public/config` and dashboard config (343, 362).
- **Computation today: none.** New contracts have `fee: 0` (market.js:327); `feePercent()` is never used in any amount. Old code computed `fee = Math.round(p.amount * feePercent() / 100)` at hire (git f22ef04b market.js:239), so legacy contracts carry whatever fee was stored then.
- Where used: Route transfer amount `amount - fee` (market.js:432) => platform keeps `fee` in its Razorpay balance; test wallet credit `amount - fee` (682); held sum (account.js:38); UI "your share" and release labels use `amount - fee` (ProjectCard.jsx:634, 644, 684-687). On refund the full amount goes back (fee not kept; RefundsPage.jsx:87).
- Gateway fees (Razorpay MDR, NOWPayments fee) are never modelled; a full refund means the platform absorbs gateway fees.
- Shown: Pricing page no longer quotes a percentage (PricingPage.jsx:5-6); Bee prompt deliberately doesn't quote it (assistant.js:80).

---

## 11. History, receipts, notifications, admin, disputes
- **Transaction history**: none as a feature. Per-contract "History" (events list) in a `<details>` on each ProjectCard (ProjectCard.jsx:609-623); test wallet history (Wallet.jsx:122-144). No client payment list, no statement, no export.
- **Receipts/invoices**: none (no PDF/GST invoice/receipt). Razorpay order `receipt` = contract id only (market.js:434).
- **Notifications**: email only for sign-up/login confirmation codes (lib/verify.js:17-40; lib/mailer.js). No email on proposal, hire, delivery, changes, completion, payment, refund. In-app: unread message count (Navbar.jsx:46; messages.js:99-105), "Your turn" badge on cards (ProjectCard.jsx:341-344, 425), dashboard toasts. No push/websocket (messages poll).
- **Admin/reporting**: none. No admin role, routes or UI; `Report` docs are written but never reviewed in-app; no financial reports; `/health` is the only ops endpoint.
- **Disputes**: none. Refunds page says message first, then email (RefundsPage.jsx:108-116); legacy client cannot refund after `submitted` ("only the freelancer can refund you now. Talk to them, or contact us.", market.js:693).

---

## 12. Security review of payment code
| Control | Status | Evidence |
|---|---|---|
| Server-side payment creation | **Present** | amount from DB contract, not request (market.js:434, 544); orders only via server |
| Checkout signature verification | **Present** | HMAC with stored order id, timing-safe, fail-closed (razorpay.js:55-60; market.js:452) + fetchPayment amount/currency check (454-455) |
| Webhook verification | **Present (Razorpay) / Partial (crypto)** | raw-body HMAC (server.js:22; razorpay.js:62-65; market.js:471). NOWPayments HMAC over re-serialised parsed JSON, unverified against provider (nowpayments.js:3-5, 30-35) |
| Duplicate payment prevention | **Present** | one order per contract, reuse/wait (market.js:394-409, 412-424); atomic `markFunded` (65-77); second payment auto-refunded (459-463, 498-502) |
| Idempotency | **Partial** | state-conditional updates + `busy` claim lock (88-111) + `logOnce` (129-133) + `strayRefunds` guard (116-128) + `unchanged:true` on repeats (596). No idempotency keys on provider calls (refund/release), no request-id store |
| Failed payments | **Partial** | `payment.failed` logged as event (505-507); client toast (Dashboard.jsx:244); no retry/expiry policy on orders |
| Pending payments | **Partial** | authorized -> 202 + 2-min polling (market.js:456-458; Dashboard.jsx:147-179); depends on account auto-capture; no capture call; no scheduled reconciliation job |
| Duplicate webhooks | **Present** | state guards; same paymentId no-op (503); `logOnce`; refund.processed status-guarded (513-517). No event-id ledger |
| Refund reconciliation | **Partial** | stores refundId and sets `refunded` immediately (697-700); `refund.processed` handled only for full refunds (512); `refund.failed` and partial refunds ignored; crypto refunds manual with no completion tracking (`refund_due`) |
| Chargebacks | **Missing** | no `payment.dispute.*` handling, no dispute state |
| Payout status verification | **Missing/Partial** | route release sets `payout:'paid'` right after PATCH on_hold=false (673-674), no `transfer.settled`/settlement check; tracked/crypto `due` forever (679); `transfer.processed` only stores id (520-523) |
| User authorization | **Present** | party-only contract access with 404 (137-149); role per action (377, 449, 603, 629, 651, 667); needSide on pay (374, 388, 532). Weakness: role-less legacy accounts may act on both sides (59) |
| DB transaction integrity / atomicity | **Partial** | single-document conditional updates everywhere; **no MongoDB transactions** (no startSession/withTransaction in Server). Multi-step writes with compensations: hire (307-335), wallet withdraw (wallet.js:63-73). Gaps: release saves `released` then credits wallet (market.js:681-682) — if credit fails, status is final and credit is lost; `wallet.credit` writes entry then `$inc` balance non-atomically (wallet.js:24-29); provider refund/release then `save()` — if save fails the provider action happened but DB doesn't show it (673-681, 697-701) |
| Financial audit logs | **Partial** | embedded `contract.events` (type, by role string, note, ref) — no amounts, no actor user id, mutable, not a ledger; `WalletEntry` ledger for test wallet only; console logs only (38) |
| Secret management | **Present / minor issues** | env vars only; config.env gitignored (Server/.gitignore:1); only key_id reaches browser (market.js:362, 403, 441); `/health` publicly reveals whether keys are live/test/missing and webhook set (server.js:52-57) |
| Other | — | No rate limiting on payment endpoints (none in Server); webhook doesn't check test vs live mode or event timestamps; no DB index on `razorpay.orderId`/`razorpay.paymentId` used by webhook lookups (contractSchema.js:44-49; market.js:476, 511); `product.route.*` account match by regex over payload (525-526); WalletEntry `ref:'Contract'` wrong model name (walletSchema.js:11) |

---

## 13. Feature inventory

| # | Feature | Status | Effect on payment architecture |
|---|---|---|---|
| **CLIENT** |||
| C1 | Registration & login | Fully implemented (email code, role, lockout; auth.js) | Identity exists, but no KYC/PAN/GST for payers; needed for invoices/TDS |
| C2 | Client profile | Fully implemented (individual/company, people.js:38-43) | Company fields could feed invoice billing details; no GSTIN/billing address |
| C3 | Post jobs | Fully implemented (market.js:225-233) | Budget stored in paise; fixed vs hourly — hourly has no time tracking for billing |
| C4 | Browse freelancers | Fully implemented (people.js:113-133) | None |
| C5 | View freelancer portfolios | Fully implemented (text + links only, people.js:35) | None |
| C6 | Receive proposals | Fully implemented (dashboard) | Proposal amount becomes contract price |
| C7 | Review proposals | Fully implemented (Glance, cover letter, Dashboard.jsx:440-483) | None |
| C8 | Hire freelancers | Fully implemented (market.js:291-338) | Hire is the natural point to create a payment order/escrow; today creates no payment |
| C9 | Create contracts | Partially implemented (auto from proposal; no terms, scope, milestones, acceptance) | Need agreement terms + milestones before any held funds |
| C10 | Agree on project pricing | Partially implemented (proposal price only, no negotiation/edits) | Price changes would need re-quoting orders; no amendment model |
| C11 | Message freelancers | Fully implemented (polling, no attachments) | Off-platform payment risk; no attachment evidence for disputes |
| C12 | Track active projects | Fully implemented | Needs payment-state overlay if payments return |
| C13 | Review deliverables | Partially implemented (text note, no files) | Release/approval evidence weak for disputes |
| C14 | Request revisions | Fully implemented (unlimited, market.js:627-645) | No revision limit/auto-approve timer for release |
| C15 | Approve completion | Fully implemented (market.js:649-662) | Natural release trigger; currently moves no money |
| C16 | Make payments | Missing for new projects; legacy only (Razorpay/crypto/test) — Partially implemented (legacy) | Whole pay-in path must be rebuilt per milestone with a licensed provider |
| C17 | View receipts | Missing | Need receipt/invoice generation (GST) |
| C18 | Request refunds | Missing for new; legacy self-serve full refund (market.js:690-706) | Need refund requests, partial refunds, provider refund status |
| C19 | View transaction history | Missing (per-contract events only) | Needs payment ledger |
| **FREELANCER** |||
| F1 | Registration & login | Fully implemented | No KYC/bank onboarding |
| F2 | Freelancer profile | Fully implemented (people.js:24-37) | None |
| F3 | Portfolio & resume | Partially implemented (portfolio/experience/education/certs; no resume/file upload) | None |
| F4 | Browse jobs | Fully implemented (login required, FindJobs.js:23-37) | None |
| F5 | Submit proposals | Fully implemented (market.js:255-269) | Amount bounds ₹100–₹10L |
| F6 | Accept offers | Missing (hire is client-only; no offer/acceptance step) | Freelancer must accept terms before funds are taken |
| F7 | Review contracts | Partially implemented (card shows price/time; no contract document) | — |
| F8 | Message clients | Fully implemented (after proposal/contract only) | — |
| F9 | Track project progress | Fully implemented | — |
| F10 | Submit deliverables | Partially implemented (note only) | — |
| F11 | Respond to revisions | Fully implemented (resubmit) | — |
| F12 | View earnings | Missing for new; legacy test wallet only (Mock-demo) | Needs earnings ledger from provider settlements |
| F13 | View payment status | Missing for new; legacy statuses shown (Partially implemented) | Needs per-milestone payout status from provider |
| F14 | View transaction history | Mock-demo (test-wallet history only) | Needs ledger |
| F15 | Request withdrawals | Mock-demo (test money; real disabled, account.js:47) | Real payouts need provider (Route/marketplace payouts); WorkHive must not hold funds |
| **PLATFORM** |||
| P1 | Platform commission | Missing (fee always 0; legacy remnant only) | Must be computed per milestone and taken via provider split |
| P2 | Payment processing | Partially implemented (legacy only: Razorpay Standard + NOWPayments) | Reusable patterns: server-side orders, signature checks, atomic funding |
| P3 | Freelancer payouts | Requires external provider support (Route release code exists, legacy only; tracked/crypto manual) | Needs approved Route/marketplace product |
| P4 | Vendor onboarding | Requires external provider support (code unreachable, razorpay.js:67-80; market.js:771) | KYC + bank via provider; store only provider ids |
| P5 | Payment reconciliation | Partially implemented (webhook/verify/stray refunds; no settlement reconciliation) | Needs settlement fetch + ledger matching |
| P6 | Transaction management | Partially implemented (embedded fields on contract; no ledger) | Needs Payment/Transfer/Refund collections |
| P7 | Refund management | Partially implemented (legacy full refunds; no partial/failed handling) | — |
| P8 | Disputes | Missing | Needs dispute states, evidence, admin decision, chargeback handling |
| P9 | Financial reporting | Missing | Needs ledger + admin reports, GST/TDS |
| P10 | Notifications | Partially implemented (email codes only; in-app unread + badges) | Payment/payout events need email/in-app notices |

---

## 14. Gaps

### (a) Split-settlement marketplace payments
- Provider product with split (Razorpay Route or another marketplace provider) approved for the account; ESCROW-RESEARCH.md §1 says Route is being refused.
- Freelancer onboarding flow (provider-hosted KYC preferred), re-enable/replace `createLinkedAccount` (razorpay.js:67-80), webhook handling for account/product status, gating hires on payout-ready.
- Collections: Payment, Transfer/Split, Refund, Payout/Settlement, WebhookEvent (raw, by event id, for dedupe/replay), Ledger entries with amounts, currency, provider ids, status, idempotency key.
- Commission computed server-side per payment (re-introduce from `PLATFORM_FEE_PERCENT` or a config table), gateway fee captured from provider payment entity, GST on commission.
- Handling `transfer.failed/reversed`, `settlement.processed`, `refund.failed`, `payment.dispute.*`.
- Explicit capture (or verified auto-capture setting) and order expiry.

### (b) Per-milestone payments
- Milestone model (title, amount, due date, status: pending/funded/submitted/changes/approved/released/refunded/disputed) embedded or separate; contract total = sum of milestones; amendments.
- Freelancer acceptance of the contract/milestone terms.
- One order per milestone with the same reuse/lock patterns as today (market.js:394-445); submit/changes/complete per milestone (today per contract).
- Deliverable attachments (file storage) as evidence; revision limits / auto-approval timer.
- UI: milestone list on ProjectCard, per-milestone pay/release/refund, receipts.

### (c) Provider-held delayed settlement
- Funds must sit with the provider (Route `on_hold` transfers or a provider escrow/nodal product), never in WorkHive's own balance — "tracked" mode (market.js:8-10, 677-680) and the wallet (wallet.js:6-8) are exactly what must not be used for real money.
- Release = provider API call (as `releaseTransfer`) with verification via webhook/fetch before showing "paid out"; hold-until timestamp / auto-release policy; refunds with `reverse_all` before release.
- Reconciliation job comparing DB to provider transfers/settlements; admin tool for stuck states, disputes, manual payouts; financial audit trail with actor ids.

### Wording that may mislead users today
1. **"Completed and paid out"** label for every `released` contract (projectStatus.js:15) and **"Payment released"** event label (ProjectCard.jsx:365) — for tracked/crypto contracts nothing was paid out (`payout:'due'`, settled "by hand", market.js:677-680), and for test money only a database number moved.
2. Legal pages and Bee say legacy projects are labelled **"Older project, paid through escrow"** (PricingPage.jsx:54; RefundsPage.jsx:40; AboutPage.jsx:96-97; assistantPrompt.js:53) but the card actually says "Older project from when WorkHive used escrow." (ProjectCard.jsx:437-438); and an `awaiting_payment` legacy project is not "paid".
3. **"escrow"** wording throughout (status copy, Terms, Refunds, DeleteAccount.jsx:14 "paid into escrow", "payment still in escrow") — in tracked/crypto mode money sat in WorkHive's own merchant/NOWPayments account, not a regulated escrow; only Route held it at the provider.
4. Terms say older payments "were processed by Razorpay … and are held until the client releases them" (TermsPage.jsx:81-82) — false for test-money and crypto contracts, and for tracked mode the "hold" is a DB flag.
5. Route copy "₹X is on hold for {freelancer} until released" (ProjectCard.jsx:312) and "Paid. {fl}'s share is on hold" (Dashboard.jsx:177) are provider-backed only if the transfer was actually created; release sets `payout:'paid'` (market.js:674) without confirming settlement.
6. Refund toast "Refund started." and status `refunded` are set before Razorpay confirms the refund (market.js:697-700; Dashboard.jsx:54).
7. Test-money wallet asks for **real** bank account numbers, IFSC, UPI IDs and crypto addresses for withdrawals that send nothing (Wallet.jsx:96-109), and the deposit "Pay … with test money" sits on contracts whose label is "Paid, in progress".
8. Pricing/Terms say "nothing charged"/"no fee" for new projects — accurate; Pricing does not quote `PLATFORM_FEE_PERCENT` (correct, since it is unused).
9. Footer/legal operator details are blank (business.js:3-12), so Terms say "WorkHive is run by WorkHive" (TermsPage.jsx:23; business.js:14) — payment providers require a named merchant.
