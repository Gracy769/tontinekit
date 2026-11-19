# TontineKit demo and video guide

## Sign in to the seeded demo

The Firebase demo organizer has fictional sample records for three circles and thirteen members. A separate member login and a pending invitation link are also saved in the ignored local file `DEMO_CREDENTIALS.local.txt`. The file is excluded from Git; do not commit or publish it. Both demo accounts are independent from your personal account.

1. Open [the live app](https://tontinekit.graceperez769.workers.dev) and sign in with the local demo credentials.
2. On Overview, show the aggregate XOF total, active circle and member counts, and recent entries.
3. Open **My circles** and **Cycles & reminders** to show due dates, recorded totals, per-member shortfalls, catch-up plans, duplicate warnings, member confirmation state, a history-based forecast, and the end-of-round close-out. Close-out records a payout entry; it never sends money. Download the round statement.
4. Show the circle invite flow: open the pending invite URL from the local credentials file, sign in as the **Guest invitee demo**, and accept. To show member confirmation, sign in as the already-linked **Member demo** and confirm that member's record from **My memberships**.
5. In **Reports**, show entered vs member-confirmed records, add a private note or small receipt image, and correct a record with a reason. Open **Circle history** to see the retained correction values and other audit events.
6. Open **Rules & fairness** to show dated rule versions, each member's payout count, and the previewed order. Open **Import ledger** and load a CSV with `member,amount,note` columns to preview validation before importing.
7. Open **Analytics** for monthly totals, circle comparison, donut share, and contributor ranking. Use the EN/FR button in the top bar to show the French navigation and cycle screens.
8. For offline entry, load **Cycles & reminders** first, switch the browser DevTools Network panel to Offline, record a contribution, and show the pending-sync indicator. Switch back online; the entry syncs using an idempotency key.
9. **Signet payments** is a separate test-network flow. If demonstrating a transaction, use only Signet coins; verify network, destination, amount, and wallet fee before approving.

The circles and their member names are fictional. Organizer-entered contributions remain distinct from member confirmations and from bank/mobile settlement. Receipts, notes, and images are supporting information, not proof of settlement. Rotation, forecasts, imports, payout reconciliation, and catch-up plans organize records; none of them move funds.

## Three-minute video outline

| Time | Show and say |
| --- | --- |
| 0:00–0:20 | **Problem:** “Savings circles need clear records of contributions and a predictable view of the rotation.” Avoid claiming measured results. |
| 0:20–0:35 | Introduce TontineKit: a private organizer workspace for circle schedules, member records, and an XOF ledger. |
| 0:35–0:55 | Sign in with the seeded organizer account. Show the circles, member count, XOF totals, and recent entries. |
| 0:55–1:20 | Open Cycles, show a member shortfall and catch-up plan, then close a round and download its statement. State the payout is a ledger entry only. |
| 1:20–1:45 | Switch to the member demo, accept the pending invite, and confirm the member's own record. Show the confirmed label. |
| 1:45–2:05 | Return to organizer. Correct a contribution with a reason, view Circle history, and show private supporting evidence. |
| 2:05–2:25 | Show Analytics, Rules & fairness, and import preview. Briefly toggle French. |
| 2:25–2:45 | Demonstrate offline queued entry and automatic sync when online again. |
| 2:45–3:00 | Explain Firebase Authentication, Cloudflare Worker, Neon Postgres, and Signet. State that XOF records are not real payments and Bitcoin stays on the test network. |

## Record and submit

On Windows, press **Win + Shift + R** to select the app area and start a Snipping Tool screen recording, or **Win + Alt + R** with Xbox Game Bar. Game Bar saves MP4 files in `Videos\Captures`. Maximize the browser, close unrelated tabs, zoom the app to a readable size, silence notifications, and rehearse once. Use a headset microphone or add a short voiceover.

Upload the finished clip to YouTube or Vimeo with judge-accessible permissions, then paste its URL into Devpost's **Video demo link** field. Include the live prototype URL and private source repository when submitting. Verify all submission fields well before the deadline.

## Claims and limitations

- XOF entries are organizer-entered records, not payment confirmations; the app does not receive or hold XOF.
- Signet coins have no real-world value. Bitcoin transactions are separate from savings records.
- A Bitcoin wallet must be switched to Signet. Its own prompt shows destination, amount, and fee; the user must approve.
- Circle invitations are expiring links; the member sees only circles they joined and can confirm only their own records. Reminders are copied or downloaded as calendar events; there is no automatic messaging.
- The forecast is based on prior confirmed-entry timing and is not a guarantee. Private evidence images are limited to 1 MB and kept with the dedicated TontineKit database.
- The rotation preview estimates a pool from the configured contribution and member count; there is no payout execution.
