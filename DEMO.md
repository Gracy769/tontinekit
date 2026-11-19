# TontineKit demo and video guide

## Sign in to the seeded demo

The separate Firebase demo user has fictional sample records for three circles and thirteen members. Its email and generated password are saved in the ignored local file `DEMO_CREDENTIALS.local.txt`. Do not commit or publish that file. The demo account is intentionally independent from your personal account.

1. Open [the live app](https://tontinekit.graceperez769.workers.dev) and sign in with the local demo credentials.
2. On Overview, show the aggregate XOF total, active circle and member counts, and recent entries.
3. Open **My circles** to show schedules, cycle progress, member records, and the rotation preview.
4. Open **Activity** for the latest entries, **Analytics** for the monthly trend, circle comparison, donut share, and contributor ranking, then **Reports** to export the complete ledger as CSV.
5. Open **Signet payments** to show the separate wallet connection and transaction request. You can demonstrate the UI without sending. If you send, use only test coins; verify Signet, destination, amount, and wallet fee before approving.
6. Show the profile menu and the Privacy, Signet, and Terms pages.

The circles and their member names are fictional. Contribution entries are organizer-entered records, not payment confirmations. Rotation is a planning preview and does not move funds.

## Three-minute video outline

| Time | Show and say |
| --- | --- |
| 0:00–0:20 | **Problem:** “Savings circles need clear records of contributions and a predictable view of the rotation.” Avoid claiming measured results. |
| 0:20–0:35 | Introduce TontineKit: a private organizer workspace for circle schedules, member records, and an XOF ledger. |
| 0:35–1:00 | Sign in with the seeded demo account. Show the three circles, member count, XOF totals, and recent entries. |
| 1:00–1:25 | Open My circles and show one schedule, cycle progress, and the rotation preview. State that the rotation is a planning aid. |
| 1:25–1:55 | Show Analytics: monthly trend, comparisons, circle-share donut, and contributor ranking. Explain all charts derive from sample organizer-entered records. |
| 1:55–2:15 | Show Reports and download the CSV. Mention that records are private to the signed-in organizer. |
| 2:15–2:35 | Show Signet payments and explain the wallet controls keys, reviews fees, and only sends test coins. Do not send anything during the video unless the receiving address is yours and you have confirmed Signet. |
| 2:35–3:00 | Explain Firebase Authentication, Cloudflare Worker, Neon Postgres, and Sats Connect. State limits: no real-money collection, shared member accounts, or automated payouts. |

## Record and submit

On Windows, press **Win + Shift + R** to select the app area and start a Snipping Tool screen recording, or **Win + Alt + R** with Xbox Game Bar. Game Bar saves MP4 files in `Videos\Captures`. Maximize the browser, close unrelated tabs, zoom the app to a readable size, silence notifications, and rehearse once. Use a headset microphone or add a short voiceover.

Upload the finished clip to YouTube or Vimeo with judge-accessible permissions, then paste its URL into Devpost's **Video demo link** field. Include the live prototype URL and private source repository when submitting. Verify all submission fields well before the deadline.

## Claims and limitations

- XOF entries are organizer-entered records, not payment confirmations; the app does not receive or hold XOF.
- Signet coins have no real-world value. Bitcoin transactions are separate from savings records.
- A Bitcoin wallet must be switched to Signet. Its own prompt shows destination, amount, and fee; the user must approve.
- Circle records are scoped to the signed-in organizer. Shared member accounts and reminders are not implemented.
- The rotation preview estimates a pool from the configured contribution and member count; there is no payout execution.
