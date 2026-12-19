# Freelansters: product audit and feature inventory

Audited 14 December 2026 against the code on `master` (commit `ea67a82d`) and the live site
<https://workhive-two.vercel.app>. Every row below comes from reading the implementation, not from
what the interface shows.

**Naming.** The repository folder is `WorkHive` and the Vercel project is `workhive-two`, but the
product, the code, the page titles and the logo all say **Freelansters**. This audit keeps
Freelansters. Renaming is a separate decision.

## 1. How it is built

| Part | What it is |
|---|---|
| Frontend | Create React App (React 18), react-router v6, styled-components, framer-motion. Built to `Client/build`. |
| Backend | Express 4 in `Server/`, run on Vercel as one serverless function (`api/index.js` strips `/api`). |
| Database | MongoDB Atlas through Mongoose 7. Collections: `users`, `jobs`, `proposals`, `contracts`, and two legacy ones: `freelancers` and `temps`. |
| Auth | Email and password (bcrypt), plus a 6-digit email code at sign-up (Brevo SMTP). The session is a JWT in an httpOnly cookie `jwtoken1`, also stored on the user. |
| Roles | `user.role` is `client` or `freelancer`, chosen at sign-up. Accounts made before roles existed have none and may act as either. |
| File storage | **None.** Images are external URLs. Nothing can be uploaded. |
| Payments | Razorpay over REST (orders, checkout-signature check, webhook, Route linked accounts, on-hold transfers, refunds). NOWPayments for crypto (invoice and signed IPN). |
| Deployment | `vercel.json` builds the client and rewrites `/api/*` to the Express function and everything else to `index.html`. |

## 2. Pages and routes

| Route | Page | Data source |
|---|---|---|
| `/` | Home: search, categories, job rail, arrivals board, "Choose your path" | `GET /JobsFetch`, `GET /getdata` |
| `/Login` | Two-sided log in and sign up, with email code | `/Login`, `/register`, `/verify-email`, `/resend-code` |
| `/FindJobs` | Job board with filters | `GET /JobsFetch` (needs login: `GET /Findjobs`) |
| `/FindJobs/:id` | Job details and proposal box | `GET /JobsFetch` (filtered on the client), `GET /jobs/:id/me` |
| `/FindJobs/PostJobs` | Post a job | `POST /Jobs` |
| `/FindFreelancer` | Find freelancers | **Hard-coded sample people** (`ProfileData.jsx`) |
| `/FindFreelancer/GetHired` | "This part isn't ready yet" | none |
| `/FindJobs/Profile`, `/FindFreelancer/Profile` | Your account: name, email, phone only | `GET /profile` |
| `/Dashboard` | Both sides: jobs, proposals, contracts, pay, submit, release, refund, payout account | `GET /dashboard` and the contract routes |
| `/Logout` | Log out | `GET /Logout` |
| 10 more aliases (`/Home`, `/Login1`, `/FindJobs/Home`, …) | Duplicates of the pages above | — |

## 3. Feature inventory

Status: **WORKING** works end to end · **PARTIAL** the interface exists but the work is incomplete ·
**BROKEN** exists but misbehaves · **MISSING** not there · **RISK** could expose data or allow
something unauthorised.

### Accounts and roles

| Feature | Status | Notes |
|---|---|---|
| Sign up as client or freelancer, with email code | WORKING | Code hashed, 10 minutes, 5 tries, resend every 45 seconds. |
| Log in per side | WORKING | A client can't log in on the freelancer side, and the reverse. |
| Log out | **RISK** | Only clears the cookie. The token stays valid forever in the database, and JWTs have no expiry. |
| Session cookie | **RISK** | Not marked `secure`. The token list on a user grows without limit. |
| Brute-force protection on log in | **RISK** | No limit on attempts. |
| Self-set ratings at sign-up | **RISK** | `/register` copies `stars`, `reviews`, `price`, `img` and `description` straight from the request, so anyone can sign up with a 5-star rating. |
| Unauthenticated writes | **RISK** | `POST /Freelancers` and `POST /tempSchema` save any document anyone sends. `temps` even accepts password fields. |
| Role checks on the server | WORKING | `needSide()` guards posting, proposals, paying and payout accounts. The dashboard returns only the caller's own records. Contracts check membership. |
| Role switching | MISSING | One account has one role. That is consistent today, so I left it alone. |
| Phone verification | MISSING | The phone number is stored but never checked. |

### Profiles

| Feature | Status | Notes |
|---|---|---|
| Your account page | PARTIAL | Shows name, email and phone only. No editing. |
| Freelancer public profile (headline, about, skills, rate, portfolio, experience, education, languages, availability) | MISSING | |
| Client public profile (company, industry, size, website, jobs posted, hiring history) | MISSING | |
| Edit profile | MISSING | |
| Profile photo or company logo upload | MISSING | Needs file storage. |
| Portfolio entries, resume/CV, certificates, documents with visibility settings | MISSING | Needs file storage. |
| Verification badges | MISSING | Nothing claims verification today, which is correct. Only email verification really exists. |
| Find freelancers | **BROKEN** | Shows 8 made-up people with made-up star ratings ("sample profiles"). Real freelancer accounts never appear. |
| Get hired | PARTIAL | An honest "not ready yet" placeholder. |

### Jobs

| Feature | Status | Notes |
|---|---|---|
| Post a job | PARTIAL | Title, category, duration, budget (free text) and description. No validation of budget or length. Missing: responsibilities, skills, experience level, fixed or hourly, location type, deadline, attachments, instructions. |
| Job board, search and filters | WORKING | Client-side over every job. |
| Job details | PARTIAL | Description, budget, duration and category only. No client information, deadline, save or report. Fetches **every** job to show one. |
| Close a job | WORKING | Owner only. Pending proposals are declined. |
| Save job, report job | MISSING | |
| Shortlist or invite freelancers | MISSING | |

### Proposals and contracts

| Feature | Status | Notes |
|---|---|---|
| Send, withdraw, accept and decline a proposal | WORKING | Validated: ₹100–₹10,00,000, a cover letter of at least 30 characters, one live proposal per job. |
| Contract created on accept | WORKING | The other proposals are declined and the job is marked hired. |
| Agreed scope shown to both sides | PARTIAL | Title and price only. There is no scope text, due date or milestones, and no record that the terms were accepted. |
| Submit work | PARTIAL | A text note only. No files, no "request revision", no rounds. |
| Release, refund, cancel | WORKING | Each is checked against the right side and state. |
| Project states (revision, disputed, due dates) | MISSING | States today: awaiting payment → in escrow → submitted → released / refunded / cancelled. |

### Payments (Razorpay and crypto)

| Check | Result |
|---|---|
| Gateway | Razorpay (`RAZORPAY_KEY_ID` and `_SECRET`) and NOWPayments. Whether the production keys are set **can't be seen from outside**, so `/api/health` will now say. |
| Orders created on the server | Yes. The amount comes from the contract in the database, never from the browser. |
| Checked on the server | Yes. HMAC of `order_id\|payment_id` with the key secret, compared in constant time. |
| Webhook | Yes: signature over the raw body; handles `payment.captured`, `order.paid`, `transfer.processed` and `product.route.*`. |
| Amounts | Integer paise. ✔ |
| Card data | Never touches the server (Razorpay Checkout). ✔ |
| Either side marking a payment as paid | Impossible: only a verified checkout, webhook or IPN can. ✔ |
| **Duplicate checkout** | **RISK.** Each "Pay" click creates a new order and overwrites the stored order id. If an earlier order is then paid, the webhook can't match it, so the money is captured but the contract stays unpaid, and the client may pay twice. |
| **Funding race** | **RISK.** Checkout and webhook can arrive together. `markFunded` reads then writes, so both can log "funded". |
| Webhook amount check | Missing. The captured amount isn't compared to the contract amount. |
| Failed or refunded events | Not handled from webhooks. A refund started in the Razorpay dashboard is never reflected. |
| Receipts and invoices | MISSING. |
| Transaction history | PARTIAL. Each contract keeps an event log; there is no ledger view. |
| Fees | `PLATFORM_FEE_PERCENT` is taken from the contract amount and shown to the freelancer as their share. ✔ |

**About "escrow".** In `route` mode (the default), the freelancer's share is a Razorpay Route
transfer created `on_hold`. Razorpay keeps it until the client releases it. That is a real
provider feature, and Razorpay documents it. In `tracked` mode, and for crypto, the money lands in
the platform's own account and the app only records who is owed. Holding money for others
that way generally needs regulatory permission in India (RBI payment-aggregator rules). So
`tracked` should not be called escrow to users. Recommendation: in production, run `route` mode
only. The site's wording should say "held by Razorpay until you release it", not a bare "escrow"
that suggests a legal escrow agreement.

### Communication and the rest

| Feature | Status |
|---|---|
| Messaging between client and freelancer | MISSING |
| Notifications | MISSING |
| Reviews and ratings | MISSING. Star values in the old data are made up. |
| Saved jobs, shortlists, invitations | MISSING |
| Documents (briefs, deliverables, CVs, agreements, invoices) | MISSING. No storage. |
| Account and privacy settings | MISSING |
| Reporting and blocking | MISSING |

### Interface sweep

| Finding | Status |
|---|---|
| Footer contact: "Republic of Dombivli", a personal phone number and "Random@gmail.com" | PARTIAL: placeholders. Needs your real details. |
| Footer "Get hired" | Goes to the placeholder page. |
| 10 duplicate route aliases (`/FindJobs/Home`, `/Login1`, …) | Harmless. Kept so old links work. |
| Job page loads every job to show one | Slow as jobs grow. Needs `GET /jobs/:id`. |
| Find freelancers falls back to `/Login` on any error | Wrong redirect. |

## 4. Order of work

1. **Security fixes** (this pass): sessions, log-out, attempt limits, open write routes,
   self-set ratings, duplicate checkout, funding race, webhook amount check, payment readiness
   on `/health`.
2. **Profiles and trust**: real freelancer and client profiles, edit profile, honest
   verification, real Find freelancers, a richer job post with validation, and a job page with a
   client card.
3. **Messaging**: conversations tied to a job or contract, stored, polled for new messages,
   unread counts, membership checks, blocking and reporting.
4. **Project workspace**: agreed scope and due date accepted by both sides (versioned), revision
   requests, a deliverables history, receipts.
5. **Documents**: uploads stored in MongoDB GridFS behind permission checks (no new account
   needed). The limit is about 4 MB a file, because of Vercel's request size. Then portfolios,
   CVs and certificates with visibility settings, and attachments on jobs and messages.
6. **Reviews, notifications, saved jobs, shortlists and invitations, settings.**

## 5. Done in the first pass (14 December 2026)

**Security**
- Sessions now expire after 30 days, only the 10 newest are kept, and the cookie is `secure` in
  production.
- Logging out ends the session on the server, so a copied cookie stops working.
- Eight wrong passwords in a row pause log-in for that account for 15 minutes.
- The open write routes `POST /Freelancers` and `POST /tempSchema` are removed, along with the
  legacy `freelancers` and `temps` code.
- Sign-up no longer accepts ratings, reviews, price or picture fields.
- Payments:
  - one Razorpay order per contract, reused when checkout is opened again;
  - funding is a single atomic update that only matches an unpaid contract, so a payment is
    counted once;
  - checkout and the webhook both confirm the payment covers the full amount;
  - `payment.failed` is logged, and `refund.processed` from the Razorpay dashboard marks the
    contract refunded;
  - the crypto IPN saves its details before counting the payment.
- `/api/health` reports whether Razorpay is set to test or live mode, whether the webhook is
  set, the hold mode and crypto, as yes/no answers only.

**Profiles and trust**
- Freelancer profile: headline, about, location, time zone, languages, skills, rate (hourly or
  per project), availability, hours, portfolio (title, role, year, skills, link, description),
  experience, education and certifications (marked "added by them; not checked").
- Client profile: individual or company, plus name, industry, size, website, about, location and
  languages.
- Public profile at `/people/:id` with no email or phone. Its record (jobs posted, hires,
  finished projects) is counted from contracts. Verification lists what was checked and what
  wasn't. No rating is shown until real reviews exist.
- Find freelancers lists real freelancer accounts with search. The made-up sample people are
  gone.
- Get hired is a real three-step page.

**Jobs**
- Posting supports responsibilities, deliverables, skills, nice-to-haves, experience level,
  fixed or hourly pay, budget, number of freelancers, duration, deadline, remote, hybrid or
  on-site with location, and instructions.
- The server refuses short or empty descriptions, budgets out of range and impossible deadlines.
- The job page loads one job (`GET /jobs/:id`) and shows the full brief and a client card:
  record, verification and a link to their profile. Proposals close after the deadline, on the
  server too.

## 6. Messaging (second pass)

- Conversations are between one client and one freelancer, optionally about a job, and linked to
  the contract when there is one. They are stored in MongoDB (`conversations`, `messages`).
- Who can start one:
  - a client can message any freelancer, from their profile or a proposal;
  - a freelancer can only message a client about a job they proposed on, or one they have a
    contract with. No cold messages to clients.
- Only the two members can open, read or write a conversation. Anyone else gets "not found".
- Loading:
  - new messages arrive by polling, every 4 s for the open conversation and every 15 s for the
    list, paused while the tab is hidden;
  - a client-made key per message means a retried send never duplicates.
- Sending:
  - a message shows "Sending…" until the server stores it, then the time and "Sent", or "Seen"
    once the other person opens it;
  - if it fails, it shows "Not sent" with a Retry;
  - there is a limit of 30 messages a minute per person.
- Unread counts show per conversation and on the Messages link in the menu.
- You can search conversations by name, job or text.
- You can delete your own messages (the text is removed for both). You can't touch anyone
  else's.
- Block and unblock work per conversation. Reports on a person, message or job are saved in
  `reports`.
- **Not yet:**
  - attachments, which wait for document storage;
  - an "online" indicator, left out because it can't be shown accurately with polling;
  - an admin screen to review reports, which are stored but nobody can see them in the app yet.

**Still to build** (order from section 4): the project workspace with agreed scope,
revisions and receipts; document uploads; reviews, notifications, saved jobs, shortlists and
invitations, settings, and reporting and blocking.

## 7. Payment and device audit (15 December 2026)

**Tests run:**

| Suite | Result |
|---|---|
| Money flow against a fake Razorpay | 45 of 45 |
| Edge cases (new) | 21 of 21, three runs in a row |
| Tracked mode | 5 of 5 |
| Security | all passed |
| Profiles | all passed |
| Messaging | all passed |
| Account sides (browser) | all passed |
| Real Razorpay test mode (orders, reuse, forged confirmation, calling off) | 7 of 7 |

**Found and fixed:**
- Two quick Refund clicks made two Razorpay refunds for one payment.
- Release and Refund at the same moment both went through.
- Two quick Pay clicks made two orders.
- A payment that arrived after a hire was called off was captured but never matched to anything.

How they were fixed:
- Pay, release, refund and call-off now claim the contract in one database step (`busy`, with a two-minute stale timeout) before talking to Razorpay.
- Calling off first asks Razorpay whether the order was paid.
- A stray payment (after a call-off, or a second payment) is refunded automatically, from both the checkout return and the webhook.

**Not tested end to end:** a refund of a real captured test payment, because it needs a person to complete the Razorpay checkout.

**Phones and tablets:**
- notch-safe viewport, with safe-area insets on the fixed buttons, toasts, the Profile save bar and Messages;
- `dvh` heights for full-screen pages;
- text boxes at least 16px, so iPhones don't zoom in;
- 44px tap targets on touch screens for footer links, the "On this page" lists, category chips and back links;
- the menu button up to 1100px, so iPads held sideways don't wrap the menu;
- a home-screen icon and a web app manifest for iOS and Android.

Every page was checked for sideways overflow and for small text boxes at these sizes: 360×740, 375×812, 844×390, 768×1024, 820×1180, 1024×768 and 1366×1024.

## 8. Wallet, account deletion, passwords, numbers and the help assistant (15 December 2026)

**Numbers.** Pixelify Sans draws 2, 3, 6 and 8 almost alike at small sizes; at 1.5rem, "₹200" rendered as "₹800". The display font now starts with Tiny5, loaded with only the ten digits (`&text=0123456789`). Every number switches to it and every letter stays Pixelify.

**Passwords.** Sign-up passwords need:
- 8 to 64 characters, and at most 72 bytes (bcrypt's limit);
- an upper-case letter, a lower-case letter, a number and a symbol;
- not to be a common password.

The rules live in `Server/lib/password.js` (enforced) and `Client/src/Helpers/password.js` (the live checklist). Existing accounts still log in with their old passwords.

**Wallet.** With test money on:
- Releasing a contract credits the freelancer's share to `User.wallet.test`.
- A unique index allows only one credit per contract.
- Withdrawals go to UPI, a bank account (IFSC) or crypto (USDT TRC-20/ERC-20, BTC, ETH). Each format is checked.
- A withdrawal takes the money in one conditional update, so withdrawals made at the same moment can't overdraw.
- Only masked destinations are stored.
- Real money is unchanged: Razorpay Route pays the freelancer's bank on release. Holding real money in a wallet needs an RBI licence or a provider that holds it, and real withdrawals need RazorpayX Payouts and NOWPayments payouts.

**Deleting an account** (`POST /account/delete`, with the password):
- It is refused while a contract has money in it or an open checkout.
- Unpaid hires are called off, open jobs closed and waiting proposals withdrawn.
- The record is kept but anonymised: "Deleted user", an `.invalid` email, a negative phone number, no profile and no sessions.
- The email is free to sign up again.
- Messages to a deleted account are refused.

**Bee, the help assistant** (`POST /assistant`, `Server/lib/assistant.js`):
- Claude Opus 5.5 at low effort, with refusal fallbacks on.
- The fixed instructions are a cached block; the live fee and test-mode notice follow it.
- Answers come only from the facts in `assistantPrompt.js`.
- Limits: 12 questions an hour for visitors (by `x-real-ip`), 30 for members, and a site-wide daily cap (`ASSISTANT_DAILY_LIMIT`, default 500).
- It is switched on by `ANTHROPIC_API_KEY`; `ASSISTANT_MODEL` overrides the model.

**Checks:**
- `features-test.mjs`: all passed. It covers 7 password cases, the wallet (double release, every validation, masking, six withdrawals at once), deletion (blocked, wrong password, anonymised, re-sign-up, messaging) and the assistant against a fake Claude endpoint (request shape, history cleaning, refusal, outage, visitor limit).
- All earlier suites still pass.
- The browser checks were done on a phone and on desktop, in both themes.

## 9. Bee on Gemini, and show-password buttons (15 December 2026)

**Which AI Bee uses:**
- **Gemini** when `GEMINI_API_KEY` is set. It uses `@google/genai`, model `gemini-3.8-flash` (the SDK's own example model), changeable with `GEMINI_MODEL`, and low thinking.
- **Claude** only if no Gemini key is set and `ANTHROPIC_API_KEY` is.

**What happens when a Gemini call goes wrong:**
- **The model name is gone (404):** it asks again once with Google's alias `gemini-flash-latest`.
- **The thinking setting is refused (400):** it asks again once without it.
- **A blocked question or answer:** the person gets a polite reply.
- **Too many requests (429), Google's side failing (5xx), or a bad key:** the person sees a plain message, and the cause is logged.

The Privacy page now names Google as the service that receives Bee's questions.

**Show-password buttons.** Every password box (log in, sign up, confirm, delete account) has an eye button. It's a real button with "Show password"/"Hide password" labels and `aria-pressed`, and 44px on touch screens.

**Checks:**
- The feature test has 15 Gemini checks against a stand-in Gemini endpoint: request path, `x-goog-api-key` header, system instruction, user/model turns, output cap and thinking, the model fallback, the no-thinking retry, blocked prompt and answer, outage, bad key, and the visitor limit.
- The Claude-only setup still answers.
- All the other suites pass.

## 10. Escrow removed from new projects (19 December 2026)

**What changed for people.** A project no longer needs any money to start or finish.

- **New projects:** the client accepts a proposal and the project starts at once as **In progress**.
  There is no deposit, no pay button, no platform fee, no payout account and no wallet credit. The
  card shows the agreed price for reference, with the note that no payment is taken through WorkHive.
- **Delivering:** the freelancer writes a note and presses **Submit the work**. The project shows
  **Work delivered**.
- **Finishing:** the client reads the note and presses **Mark complete** (it shows **Completed**), or
  **Ask for changes** with a note, which sends it back to In progress.
- **Calling off:** while the project is In progress, it can be called off (**Called off**), and the
  job opens again.
- **Who pays whom, and how,** is for the client and freelancer to agree. WorkHive doesn't take,
  hold or pass on that money. Who would receive money from any future checkout is not decided yet,
  so the site and Bee don't name a payee, a date or a route.

**Older projects (legacy compatibility).**

- Projects that were already paid into escrow, or have a checkout started, keep working exactly as
  before until they close: release, refund, call off and the payment providers' notifications.
  Their history and payment references are never changed, and a paid one never turns into an
  ordinary unpaid project.
- They are labelled **Older project, paid through escrow** on the dashboard, with statuses such as
  "Awaiting payment (older project)", "Paid, in progress", "Work sent", "Completed and paid out" and
  "Refunded". New projects show In progress, Work delivered, Completed or Called off.
- Older hires that were never paid and never had a checkout started are moved to the new flow when
  either person opens the dashboard.
- Wallets stay visible only for people with a balance or history from older test-money projects.

**Words on the site.** Bee's instructions, its starter questions (accepted proposal, submitting,
completing, paying before work starts), the About page (new "Common questions"), Pricing, Terms,
Refunds and cancellations, Privacy, Contact, README and the motion brief now describe this. The
Terms, Pricing, Refunds, Privacy and Contact clauses that depended on escrow were rewritten to
promise nothing new and are waiting for the owner's business and legal decision: payment between
the two sides, who owns the work on new projects, and whether paying outside the site is allowed.
