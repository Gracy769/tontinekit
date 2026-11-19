# TontineKit

Clear, private records for community savings circles.

TontineKit helps a circle organizer keep contribution schedules, member records, and a shared ledger in one place. The interface is designed for a quick, low-friction workflow on a phone or laptop.

**Current build:** [tontinekit.graceperez769.workers.dev](https://tontinekit.graceperez769.workers.dev)  
Bitcoin payments are optional and use the user's wallet on Bitcoin Signet. Contribution entries remain in XOF and are separate from on-chain transfers.

## What works in this MVP

- Firebase email/password sign-up, sign-in, password reset, and Google sign-in.
- Private circles with weekly or monthly XOF contribution schedules.
- Member records and contribution entries, with totals, full-ledger CSV export, and dedicated activity and report pages.
- Expiring invitation links, member-only views, and member confirmations kept distinct from organizer-entered contributions.
- Scheduled cycles, copied reminders/calendar exports, offline contribution drafts with retry-safe sync, and a private circle audit trail.
- Dedicated analytics with monthly contribution trends, per-circle comparisons, contribution-share donut, and top member records.
- Flexible amounts and partial arrears, duplicate warnings, correction reasons, dated circle-rule versions, and payout-order fairness previews.
- Cycle close-out with payout reconciliation and downloadable round statements; CSV ledger preview/import; private note/image evidence; and a history-based cycle forecast.
- Non-custodial Bitcoin Signet transfers through Sats Connect. The connected wallet controls the keys and asks the user to review the amount and network fee.
- Current-cycle contribution progress and a payout rotation planner with estimated pool size and turn dates.
- Cloudflare Workers hosting and API; Neon Postgres stores circle records.

The contribution ledger records amounts in XOF. The optional Signet transfer page sends satoshis only after wallet approval; the app does not convert XOF to USD, INR, or BTC. Signet coins have no real-world value.

## Demo and submission

Follow [`DEMO.md`](DEMO.md) for separate organizer/member demo logins, sample records, a click-by-click walkthrough, and a timed three-minute video outline. Generated passwords and the invite link are stored in the ignored local file `DEMO_CREDENTIALS.local.txt`. Close-outs and payout rotation are ledger/planning tools; neither transfers funds.

## Architecture

```mermaid
flowchart LR
  U[Organizer in browser] -->|Firebase ID token| W[Cloudflare Worker API]
  U -->|Sign and broadcast Signet transfer after wallet confirmation| L[Bitcoin wallet via Sats Connect]
  W -->|Owner-scoped SQL| N[(Neon Postgres)]
  U -->|Firebase Auth| F[Firebase Authentication]
```

The browser authenticates with Firebase. The Worker verifies each Firebase ID token, scopes organizer and member queries to the appropriate UID, and connects to Neon with a server-only database secret. Sats Connect asks the connected wallet to approve Signet transfers. XOF contribution records stay off-chain.

## Current constraints and next iteration

- Member access requires an organizer-created invitation link and is restricted to circles the member joined. Reminders are copied or downloaded as calendar events; the app does not message members automatically.
- Contribution records are manually entered and do not prove a cash or mobile-money payment.
- Evidence images are limited to 1 MB and stored in the dedicated TontineKit Neon database; evidence is private to the organizer and does not prove settlement.
- Forecasts use prior confirmed-entry timing and are estimates, not guarantees. Rotation dates and pool values do not execute payouts.
- Signet transfers are optional and do not establish a savings contribution or payout.
- Next, measure reconciliation time and missing or duplicate entries with consenting organizers.

## Stack

- React + TypeScript + Vite
- Firebase Authentication (email/password and Google)
- Cloudflare Workers with Static Assets
- Neon Postgres using the serverless driver
- Sats Connect Bitcoin wallet connection and Signet transaction requests

## Run locally

1. Install Node.js 22.18 or newer.
2. Copy `.env.example` to `.env.local` and fill in the **new Firebase project's web app configuration**.
3. A fresh Neon project named `tontinekit` is provisioned in `aws-ap-southeast-1`. Apply [`migrations/0001_initial.sql`](migrations/0001_initial.sql) to its database with `npm run db:migrate`.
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

Connect a compatible wallet such as Xverse or UniSat through Sats Connect. Switch that wallet to Signet, enter a Signet recipient and satoshi amount, then review and approve in the wallet. The wallet constructs, signs, and broadcasts the transaction; TontineKit never receives a seed phrase or private key. The wallet displays its network fee before approval. These transfers are test-only and unrelated to the XOF savings ledger.

## Data and security notes

- Every API request except `/api/health` requires a Firebase ID token.
- Queries are parameterized through the Neon serverless driver.
- Circle reads and writes are scoped to the authenticated Firebase UID.
- The browser asks the wallet to approve and submit Bitcoin Signet transfers; transaction approval and network fees stay in the wallet.
- No personal data or tokens are written to application logs.
- Contribution records are organizer-entered records; they do not independently prove that a cash or mobile-money transfer occurred.

## Database migration

`migrations/0001_initial.sql` creates the circle, member, contribution, and legacy wallet tables. Wallet tables are no longer used by the app and are left in place to avoid dropping data. Apply the migration to the new Neon database before using the API.

## Before a production launch

Set the Firebase authorized domains and Google provider for the final hostname, review Firebase account policies, confirm Neon backups/branch settings, and exercise sign-up, sign-in, circle creation, contribution recording, and the Signet challenge with the new service projects. No real-fund payments are implemented.
