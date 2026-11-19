# TontineKit demo and video guide

## Prepare a clean walkthrough

Use a separate Firebase sign-in for the demo if you do not want sample records mixed with your everyday account. The records are stored under that signed-in account in the TontineKit Neon database. Use invented names and amounts; never record real member details or passwords.

1. Open [the live app](https://tontinekit.graceperez769.workers.dev) and create or sign in to the demo account.
2. Create a circle called **Dakar Market Savings**. Set it to **5,000 XOF monthly**.
3. Add four fictional members: Awa, Mariama, Fatou, and Ibrahima.
4. Record two contributions for the current month: Awa, 5,000 XOF, note `November round`; then Mariama, 5,000 XOF, note `November round`.
5. Show the circle’s cycle progress. It should read **2 of 4 contributions recorded**.
6. Open **Plan rotation**. Show the estimated 20,000 XOF pool and the ordered turns. Explain that the dates are a planning preview and the app does not transfer money.
7. Record one more contribution, then show the activity table and download its CSV.
8. Show search, profile options, and the separate Privacy, Signet, and Terms pages.
9. If Leather linking is working on your Signet account, connect it and approve the message in Leather. Show that it asks for a message signature, not a transaction. Do not claim a wallet is linked unless the dashboard confirms it.

The dashboard stores organizer-entered records. The “recorded this cycle” count is based on entries in the current calendar week/month; it does not prove that anyone paid. The rotation is a planning estimate, not a payout instruction.

## Three-minute video outline

The hackathon page asks for a 3-minute demo and evaluates a real end-to-end MVP, local impact, security, UX, and clear documentation. Keep the recording focused on the running product:

| Time | Show and say |
| --- | --- |
| 0:00–0:20 | **Problem:** “Small savings circles need a clear way to track who contributed and what the agreed rotation looks like.” Keep the claim scoped; do not say you have measured impact unless you have. |
| 0:20–0:35 | Introduce TontineKit and the intended user: a circle organizer keeping a private, readable ledger. |
| 0:35–1:05 | Create or open Dakar Market Savings. Show the XOF amount and monthly rhythm, then the four fictional member records. |
| 1:05–1:30 | Record Awa and Mariama’s contributions. Show the progress count change. |
| 1:30–1:55 | Open Plan rotation. Explain the estimated pool and ordered turns; state clearly that this is not a transfer. |
| 1:55–2:15 | Show the activity table, search, and CSV export. |
| 2:15–2:35 | Show the Leather Signet message-signing flow only if it succeeds. Say that the proof links an address; it does not move BTC and Signet coins have no real-world value. |
| 2:35–3:00 | Explain the stack (Firebase Authentication, Cloudflare Worker, Neon Postgres, Bitcoin Signet message proof), current limits, and next measurement: organizer reconciliation time and missing/duplicate record corrections. |

## Record and submit

On Windows 11, press **Win + Shift + R** to select the app area and start a Snipping Tool screen recording, or use **Win + Alt + R** with Xbox Game Bar. Game Bar saves an MP4 in `Videos\Captures`. Record at 1080p if available, maximize the browser, close unrelated tabs, zoom the app to a readable size, silence notifications, and do one rehearsal first. Use a headset mic or add a short voiceover; no background music is needed.

Upload the finished clip to YouTube or Vimeo, make sure judges can view it, then paste the video URL into the Devpost **Video demo link** field. Fill in the solution description, working prototype URL, source-code repository, and any additional required fields shown in the submission form. Do not wait until the final minutes to submit.

## Claims and limitations to disclose

- XOF entries are records only; TontineKit does not receive, hold, or send those contributions.
- Signet is a test network. Signet BTC has no real-world value.
- A Bitcoin message signature shows control of an address at signing time; it is not proof of a current balance or payment history.
- Circle records are private to the signed-in organizer in this version; shared member accounts and reminders are future work.
