# WorkHive

WorkHive is a freelance marketplace for India. Clients post jobs, freelancers send proposals, and the two
sides message each other and run each project on the dashboard.

## How a project works

1. A client posts a job; freelancers send proposals with a price and timeline.
2. The client accepts one proposal. The project starts at once as **In progress**. WorkHive takes no
   payment and charges no fee for new projects; the agreed price is shown for reference only.
3. The freelancer uses **Submit the work** with a note. The project shows **Work delivered**.
4. The client presses **Mark complete** (**Completed**) or **Ask for changes** (back to In progress).
   While a project is in progress, either side can **Call it off**.

Projects that were paid into escrow before this change keep their old release and refund handling
until they close, and are labelled "Older project, paid through escrow" on the dashboard.

## Stack

- `Client/`: React 18 (Create React App), react-router, styled-components, framer-motion.
- `Server/`: Express and Mongoose (MongoDB). On Vercel it runs as one function under `/api`
  (see `vercel.json` and `api/`).
- Optional: SMTP for account emails, Gemini or Claude for Bee (the help assistant), and Razorpay and
  NOWPayments, which are used only by older escrow projects.

## Run it locally

You need Node.js 22 and a MongoDB database (local or Atlas).

1. Server settings: copy `Server/config.env.example` to `Server/config.env` and fill it in. Only
   `DATABASE` (a MongoDB connection string) and `SECRET_KEY` (any long random string) are required.
   Never commit `config.env`.
   - Without SMTP settings, emails (such as the sign-up code) are printed in the server log.
   - Ask Bee runs on NVIDIA NIM when `NVIDIA_API_KEY` is set (model `NVIDIA_MODEL`, default
     `nvidia/nemotron-3.5-super-vl-120b-a12b`, backup `nvidia/nemotron-3.5-lightning-30b-a3b`), trying `NVIDIA_BUSY_MODEL` when that one is busy. Gemini (`GEMINI_API_KEY`) is used only
     without an NVIDIA key.
     Without `NVIDIA_API_KEY`, `GEMINI_API_KEY` or `ANTHROPIC_API_KEY`, the Ask Bee button is hidden.
2. Start the API (port 5000 by default, or `PORT`):

   ```bash
   cd Server
   npm install
   npm start
   ```

3. In a second terminal, start the website. It proxies API calls to `http://localhost:5000`:

   ```bash
   cd Client
   npm install
   npm start
   ```

   Then open <http://localhost:3000>.

## More

- `docs/AUDIT.md`: feature inventory and the history of changes.
- `DESIGN.md`, `PRODUCT.md`: design and product notes.

## Licence

MIT, see [LICENSE](LICENSE). Based on the original Freelansters project by Bhanu Sunka and contributors.
