# TontineKit

Clear, private records for community savings circles.

TontineKit helps a circle organizer keep contribution schedules, member records, and a shared ledger in one place. The interface is designed for a quick, low-friction workflow on a phone or laptop.

**Current build:** [tontinekit.graceperez769.workers.dev](https://tontinekit.graceperez769.workers.dev)  
The wallet integration is configured for Bitcoin Signet. Contribution entries are XOF records and are not Bitcoin transfers.

## What works in this MVP

- Firebase email/password sign-up, sign-in, password reset, and Google sign-in.
- Private circles with weekly or monthly XOF contribution schedules.
- Member records and contribution entries, with totals and CSV export.
- Bitcoin Signet wallet linking through Leather Wallet. A short-lived, one-time challenge is signed and verified with BIP-322 before the address is linked to the signed-in account.
- Current-cycle contribution progress and a payout rotation planner with estimated pool size and turn dates.
- Cloudflare Workers hosting and API; Neon Postgres stores circle records.

The contribution ledger records amounts in XOF. TontineKit does not send those contributions as Bitcoin. Wallet linking is a signature check only and does not create a transaction or incur a network fee. Any Signet coins have no real-world value.

## Demo and submission

Follow [`DEMO.md`](DEMO.md) for sample records, a click-by-click walkthrough, and a timed three-minute video outline. It also lists the product limits to disclose in a pitch. The cycle count and payout rotation are planning tools; neither confirms a payment nor moves funds.

## Architecture

```mermaid
flowchart LR
  U[Organizer in browser] -->|Firebase ID token| W[Cloudflare Worker API]
  U -->|Sign BIP-322 message| L[Leather Wallet]
  L -->|Signature response| U
  U -->|Challenge and signature| W
  W -->|Owner-scoped SQL| N[(Neon Postgres)]
  U -->|Firebase Auth| F[Firebase Authentication]
```

The browser authenticates with Firebase. The Worker verifies each Firebase ID token, scopes circle queries to that UID, and connects to Neon with a server-only database secret. Leather signs a one-time Bitcoin Signet message; the app does not request a transaction signature. XOF contribution records stay off-chain.

## Current constraints and next iteration

- Only the organizer has an account and can see that organizer's circle records. Shared member access and automated reminders are not implemented.
- Contribution records are manually entered and do not prove a cash or mobile-money payment.
- Rotation dates and pool values are estimates based on the member order and circle schedule; there is no payout execution.
- Signet wallet proof links a Bitcoin address but does not establish a balance or transaction history.
- Next, measure time spent reconciling a circle's records and the rate of missing or duplicate entries with consenting organizers, then prioritize shared confirmation and reminder flows.

## Stack

- React + TypeScript + Vite
- Firebase Authentication (email/password and Google)
- Cloudflare Workers with Static Assets
- Neon Postgres using the serverless driver
- Leather Wallet Signet message signing; BIP-322 verification in the Worker (`@arkade-os/sdk`)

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

## Wallet linking

Install Leather Wallet and use a Bitcoin Signet account. TontineKit asks Leather to sign a message containing the account UID, origin, wallet address, timestamp, and one-time nonce. The Cloudflare Worker checks the signature, expiration, account, and unused nonce before saving the address. The nonce expires after five minutes and is consumed after a successful verification.

No private key or seed phrase is requested or stored. TontineKit does not use MetaMask or WalletConnect because this flow is for Bitcoin Signet addresses. Wallet linking is separate from Firebase account sign-in.

## Data and security notes

- Every API request except `/api/health` requires a Firebase ID token.
- Queries are parameterized through the Neon serverless driver.
- Circle reads and writes are scoped to the authenticated Firebase UID.
- Wallet challenges are short-lived and single-use; a Bitcoin signature is verified server-side before linking.
- No personal data or tokens are written to application logs.
- Contribution records are organizer-entered records; they do not independently prove that a cash or mobile-money transfer occurred.

## Database migration

`migrations/0001_initial.sql` creates the circle, member, contribution, wallet challenge, and linked wallet tables. Apply it to the new Neon database before using the API.

## Before a production launch

Set the Firebase authorized domains and Google provider for the final hostname, review Firebase account policies, confirm Neon backups/branch settings, and exercise sign-up, sign-in, circle creation, contribution recording, and the Signet challenge with the new service projects. No real-fund payments are implemented.
