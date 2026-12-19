# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
A global audience on both sides of a freelance job: people with a skill looking for paid work, and people or small teams who need work done and post it as a job. (Confirmed: global audience, not India-specific.)

## Product Purpose
Freelansters is a freelance marketplace: clients post jobs with a title, category, duration, budget and description, and freelancers browse, search and filter those jobs and get in touch. Success is a visitor finding a relevant job, or posting one, within a minute of arriving.

## Positioning
Undecided. The product today is a straightforward two-sided job board; no differentiating mechanism is confirmed. Do not invent one in copy.

## Operating Context
Visitors arrive on the Home page, search or pick a category, and land on Find Jobs. Hirers go to Post a job. Accounts are created on a combined Log in / Sign up page; Profile shows the signed-in user's name, email and phone.

## Capabilities and Constraints
- Routes: Home, Find Jobs (search, category, duration, sort), single job, Post a job, Find Freelancers, Get hired (work in progress), Profile, Log in / Sign up, Log out, 404.
- Job fields: category, title, date, duration, description, price, image, created date.
- Seven job categories: Writing & Translation, Programming & Development, Administrative & Secretarial, Design & Art, Business & Finance, Sales & Marketing, Others.
- Freelancer listings are currently static sample profiles in the client, not live data.
- Prices are stored as plain numbers and currently shown in INR; currency handling for a global audience is undecided.
- Projects (since 19 December 2026): accepting a proposal starts a project as In progress; the freelancer uses Submit the work (Work delivered); the client uses Mark complete (Completed) or Ask for changes; either side can Call it off while it is in progress (Called off).
- Payment: WorkHive takes no payment and charges no fee on new projects; the agreed price is shown for reference only. Older projects paid through escrow keep their release and refund handling and are labelled "Older project, paid through escrow". Who would receive money from any future checkout is undecided: copy must not promise payment protection, payouts, a payee, a payment date or a fee.
- Stack: React (CRA) + styled-components client, Express + MongoDB server, deployed on Vercel.

## Brand Commitments
The name "Freelansters" stays. Everything else visual may be replaced (confirmed: "Nothing, start fresh"). The existing logo image is not a commitment.

## Evidence on Hand
- Real: job data from the API, category list, the three-person team who built it (About section).
- Absent: user counts, testimonials, reviews, press, partner logos, success metrics. Never fabricate these.

## Product Principles
1. Must not look like every other job site; generic white cards and blue buttons are the failure mode.
2. Getting to a relevant job is the main job; search and category are always one step away.
3. Only real data and real claims; illustrative content is labelled.
4. Works fully on a phone.
