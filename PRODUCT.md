# TontineKit product brief

## Platform and primary user

TontineKit is a web app for organizers of informal savings circles (tontines) who need to track schedules, member records, partial contributions, corrections, and round close-outs in one place. Members can join through an organizer invitation, view their circle, and confirm their own contribution records.

The current primary user and problem statement remain hypotheses. No organizer interviews or pilot measurements have been completed.

## Product purpose

Help an organizer answer: “Did the round add up, what remains outstanding, and how was the payout recorded?” The app provides a private ledger and review trail; it does not move or verify cash or mobile-money funds.

## Bitcoin’s role and boundary

Bitcoin is an optional, non-custodial test-network integration in this MVP. A member can link their own Signet wallet address to their membership. From **Signet payments**, the organizer selects a closed round, sees its recorded XOF payout, contribution status, and shortfall, then may send a separately chosen sat amount to that member-linked address. The wallet approves and broadcasts; TontineKit attaches the resulting txid to the round and checks the expected output against a public Signet explorer. Delayed lookup remains pending. This is a real wallet-approved, on-chain test workflow in the prototype. It does not settle an XOF contribution, establish local demand, or prove that an XOF payout happened. Signet coins have no real-world value. The project does not convert XOF to BTC or process real-fund payments.

## Current capabilities

- Firebase email/password and Google authentication for organizers and invited members.
- Owner-scoped circle, member, cycle, contribution, correction, evidence, dispute, and audit records in Neon Postgres.
- Weekly/monthly schedules, flexible XOF contributions, arrears plans, duplicate warnings, member confirmations, and dated rules.
- Cycle reconciliation and printable close-out packet with rules, entry states, corrections, payout, and separate Signet receipts; CSV import/export, analytics, reports, and timing forecast.
- Members can report an issue against their own contribution; an organizer can respond and resolve or dismiss it without changing the original entry. Authenticated member receipts include their entry's correction history.
- Optional Sats Connect wallet flow for Bitcoin Signet sends and receipt verification.
- A public Signet transaction lookup for judges without a wallet; arbitrary transactions are not attributed to a circle or TontineKit.
- A public, fictional, read-only judge account. Users who want to create or edit records can use their own separate organizer account.

## Product principles

- Distinguish “entered,” “member-confirmed,” and “on-chain Signet-confirmed.” These describe different facts.
- Keep personal workspaces private to their authenticated account; keep sample data fictional and read-only.
- Never imply an organizer-entered record proves cash or mobile-money settlement.
- Explain the Bitcoin integration without suggesting it is necessary for XOF accounting.
- State pilot hypotheses and limits honestly; do not invent adoption or savings claims.

## Measures for a future pilot

With informed consent, a small initial pilot could invite 5–8 volunteer circle organizers in Dakar. Each could reconcile one completed round using their usual method and TontineKit. Compare median and range of reconciliation minutes; count missing/duplicate records against a reference ledger agreed with the organizer; record corrections by reason; and measure completion, errors, and load time for core tasks on a mid-range phone under a throttled connection. This proposed, purposive sample would test workflow fit, not represent all Senegalese circles. No pilot has been run.
