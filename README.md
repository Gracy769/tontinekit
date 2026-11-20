<p align="center">
  <img src="public/favicon.svg" alt="TontineKit logo" width="96" height="96" />
</p>

<h1 align="center">TontineKit</h1>

<p align="center">Clear records for community savings circles.</p>

<p align="center">
  <img alt="Bitcoin Signet" src="https://img.shields.io/badge/Bitcoin-Signet-orange" />
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/Hosting-Cloudflare%20Workers-f38020" />
  <img alt="Firebase Authentication" src="https://img.shields.io/badge/Auth-Firebase-ffca28" />
  <img alt="Neon Postgres" src="https://img.shields.io/badge/Database-Neon-00e599" />
</p>

---

## Live Video Walkthrough

<!-- Upload the final demo video to GitHub or Devpost, then replace this note with its link or embed. -->

<p align="center"><em>Video walkthrough will be added here.</em></p>

---

TontineKit helps a circle organizer keep contribution schedules, member records, and a shared ledger in one place. The interface is designed for a quick, low-friction workflow on a phone or laptop.

**Live app:** [tontinekit.graceperez769.workers.dev](https://tontinekit.graceperez769.workers.dev) · **Judge mode:** [Open fictional read-only sample](https://tontinekit.graceperez769.workers.dev/judge)
Bitcoin is optional. The app supports wallet-approved Bitcoin Signet sends with an independently checked test-network receipt. XOF entries remain a separate organizer ledger; Bitcoin does not verify cash/mobile contributions or an XOF payout. Signet coins have no real-world value.

## What works in this MVP

- Firebase email/password sign-up, sign-in, password reset, and Google sign-in.
- Private circles with weekly or monthly XOF contribution schedules.
- Member records and contribution entries, with totals, full-ledger CSV export, and dedicated activity and report pages.
- Expiring invitation links, member-only views, private entry receipts with correction history, and member confirmations kept distinct from organizer-entered contributions.
- Member-reported entry disputes with an organizer response and resolution state; disputes do not modify the original contribution.
- Scheduled cycles, copied reminders/calendar exports, offline contribution drafts with retry-safe sync, and a private circle audit trail.
- Dedicated analytics with monthly contribution trends, per-circle comparisons, contribution-share donut, and top member records.
- Flexible amounts and partial arrears, duplicate warnings, correction reasons, dated circle-rule versions, and payout-order fairness previews.
- Cycle close-out with payout reconciliation and a printable close-out packet containing the saved rules, entry confirmation states, corrections, payout note, and any separate Signet receipt; CSV ledger preview/import; private note/image evidence; and a history-based cycle forecast.
- Non-custodial Bitcoin Signet transfers through Sats Connect, available directly from a closed cycle’s payout panel. The wallet controls the keys and asks the user to review the recipient, amount, and network fee.
- The wallet-returned txid is attached to that cycle. Receipts move through pending, seen/unconfirmed, confirmed, or rejected states after output checks against the public Signet explorer. A delayed explorer does not erase a successful wallet broadcast, and this record stays separate from XOF accounting.
- Public Signet transaction lookup on the explainer page, so a judge can inspect a real transaction's outputs and confirmation state without installing a wallet. Arbitrary public transactions are not attributed to TontineKit or any circle.
- Current-cycle contribution progress and a payout rotation planner with estimated pool size and turn dates.
- Cloudflare Workers hosting and API; Neon Postgres stores circle records.

The XOF ledger and Bitcoin transaction path are intentionally separate. Signet demonstrates non-custodial wallet approval and public transaction verification on Bitcoin's test network; it does not establish that a tontine needs Bitcoin or that any XOF contribution or payout settled. The app does not convert XOF to USD, INR, or BTC. Signet coins have no real-world value.

## Demo and submission

Use the public [Judge mode](https://tontinekit.graceperez769.workers.dev/judge) entry point for a one-click, read-only fictional workspace. It opens Overview directly; there is no automatic walkthrough. The Worker blocks record changes for that shared account. To try creating or changing records, create a separate organizer account from the Judge Mode page; use fictional names and amounts there. Local organizer/member rehearsal passwords and invitation links remain in the ignored `DEMO_CREDENTIALS.local.txt`. See [`docs/DEMO.md`](docs/DEMO.md) for the demo guide. Close-outs and payout rotation are ledger/planning tools; neither transfers funds.

The target user and pain point remain hypotheses; no organizer interviews have been completed. See the [impact and pilot measurement plan](https://tontinekit.graceperez769.workers.dev/impact) for public context, limitations, and what to measure next.

## Architecture

```mermaid
flowchart LR
  U[Organizer in browser] -->|Firebase ID token| W[Cloudflare Worker API]
  U -->|Sign and broadcast Signet transfer after wallet confirmation| L[Bitcoin wallet via Sats Connect]
  W -->|Signet txid and output verification| X[Public Signet explorer]
  W -->|Owner-scoped SQL| N[(Neon Postgres)]
  U -->|Firebase Auth| F[Firebase Authentication]
```

The browser authenticates with Firebase. The Worker verifies each Firebase ID token, scopes organizer and member queries to the appropriate UID, and connects to Neon with a server-only database secret. The public judge account is a separate fictional Firebase identity and is read-only at the Worker. Sats Connect asks the connected wallet to approve Signet transfers. The Worker checks attached Signet receipts against a public explorer; the public explainer can also inspect arbitrary public Signet transactions without associating them with a circle. XOF contribution records stay off-chain and are never inferred from Bitcoin.

## Current constraints and next iteration

- Member access requires an organizer-created invitation link and is restricted to circles the member joined. Reminders are copied or downloaded as calendar events; the app does not message members automatically.
- Contribution records are manually entered and do not prove a cash or mobile-money payment.
- Evidence images are limited to 1 MB and stored in the dedicated TontineKit Neon database; evidence is private to the organizer and does not prove settlement.
- Forecasts use prior confirmed-entry timing and are estimates, not guarantees. Rotation dates and pool values do not execute payouts.
- Signet is optional and not required for XOF bookkeeping. A Signet transaction proves only a matching test-network output; it does not establish a savings contribution or XOF payout.
- Signet explorer responses depend on a third-party service and can be delayed or unavailable; the app reports that state instead of treating it as a successful payment.
- No organizer interviews or product pilot have been completed. The target-user and pain-point statements are hypotheses. Next, measure round-reconciliation time, missing/duplicate entries, correction frequency, and mobile/low-bandwidth usability with consenting organizers.

## Stack

- React + TypeScript + Vite
- Firebase Authentication (email/password and Google)
- Cloudflare Workers with Static Assets
- Neon Postgres using the serverless driver
- Sats Connect Bitcoin wallet connection and Signet transaction requests

## Repository layout

```text
src/             React application and UI
worker/          Cloudflare Worker API
migrations/      Neon Postgres schema migrations
public/brand/    TontineKit project artwork
docs/            Product notes and demo guide
scripts/         Database and demo utilities
```

## Run locally

1. Install Node.js 22.18 or newer.
2. Copy `.env.example` to `.env.local` and fill in the **new Firebase project's web app configuration**.
3. Create a fresh Neon project dedicated to this app. Add the pooled connection string to `.dev.vars`, then run `npm run db:migrate` to apply every numbered migration and record the applied files.
4. Create `.dev.vars` with:

   ```dotenv
   DATABASE_URL=postgresql://...pooled-connection-string...
   FIREBASE_PROJECT_ID=your-new-firebase-project-id
   ```

5. Install dependencies and start Vite:

   ```bash
   npm install
   npm run dev
   ```

Use the pooled Neon connection string for Worker requests and the HTTPS serverless driver used by the migration command. `.env.local`, `.dev.vars`, and all secret files are ignored by Git.

For the existing TontineKit database created before migration tracking existed, verify the dedicated database and run `npm run db:baseline-known` once; this command is hard-guarded to the TontineKit Neon host and records migrations 0001–0004 as already applied. Then `npm run db:migrate` applies only new migrations. Never run the baseline command against another project.

## Fresh project setup

Keep each environment in its own new project. Do not paste credentials from another app or point these commands at an existing production project.

### Firebase

1. Create a new Firebase project and register a web app.
2. In Authentication, enable Email/Password and Google providers.
3. Add `localhost` and the final Cloudflare hostname to Authentication's authorized domains.
4. Copy the web app's API key, Auth domain, Project ID, and App ID to `.env.local`.
5. Add the new Project ID to the Worker as the `FIREBASE_PROJECT_ID` variable. Firebase web config is public app configuration; do not commit the `.env.local` file.

### Neon

1. Create a new Neon project and database.
2. Apply `migrations/0001_initial.sql` once with a direct database connection.
3. Add the pooled connection string to the Cloudflare Worker as the secret `DATABASE_URL`.

### Cloudflare

1. Sign in to the Cloudflare account that will own this project.
2. Review the Worker name in `wrangler.jsonc` and change it only if that name is already taken in your account.
3. Add Worker secrets/variables for the new Firebase project and Neon database.
4. Deploy with `npm run deploy` from this directory.

The only Worker secret required by the app is `DATABASE_URL`. Firebase ID tokens are checked against Google's public signing keys and the configured Firebase Project ID. No Firebase service-account key is required or stored in the browser.

## Bitcoin Signet transfers

From **My memberships**, a linked member can connect their own Signet wallet and attach its payment address to their member record. On **Signet payments**, an organizer selects a closed round and reviews the XOF payout, member contribution status, pool shortfall, and member-linked destination. They enter a separate amount in sats; the wallet reviews the destination, amount, and fee and must approve the send. The txid is attached to that round and checked against the Signet explorer. If the explorer is delayed, the receipt stays pending and can be refreshed or saved again; do not resend the payment. The sat amount is not an XOF conversion and the transfer does not settle the XOF payout. TontineKit never receives a seed phrase or private key; Signet coins have no real-world value.

## Security model and threat boundaries

- Every API request except `/api/health` requires a Firebase ID token.
- Queries are parameterized through the Neon serverless driver.
- Circle reads and writes are scoped to the authenticated Firebase UID.
- The [security page](https://tontinekit.graceperez769.workers.dev/security) explains what each provider stores, the wallet boundary, and remaining risks.
- Static app responses receive a Content Security Policy and standard browser security headers from `public/_headers`; JSON API responses receive applicable security headers in the Worker. The API is same-origin and intentionally does not grant cross-origin access.
- Judge mode uses a separate public demo identity; a Worker-side UID guard rejects write requests from that account.
- The browser asks the wallet to approve and submit Bitcoin Signet transfers; transaction approval and network fees stay in the wallet.
- No personal data or tokens are written to application logs.
- Contribution records are organizer-entered records; they do not independently prove that a cash or mobile-money transfer occurred.
- Signet checks verify the txid, expected output address/amount, and explorer confirmation flag. They cannot verify a person's identity or any XOF settlement.

## Database migration

`migrations/0001_initial.sql` creates the circle, member, contribution, and legacy wallet tables. Wallet tables are no longer used by the app and are left in place to avoid dropping data. Apply the migration to the new Neon database before using the API.

## Before a production launch

Set the Firebase authorized domains and Google provider for the final hostname, review Firebase account policies, confirm Neon backups/branch settings, and exercise sign-up, sign-in, circle creation, contribution recording, and the Signet challenge with the new service projects. No real-fund payments are implemented.
