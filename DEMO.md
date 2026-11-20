# TontineKit demo and video guide

## One-click judge mode

Open [Judge mode](https://tontinekit.graceperez769.workers.dev/judge) and click **Open sample workspace**. It signs this browser into a dedicated, read-only Firebase demo identity and opens the Overview directly. This identity is separate from personal accounts; the Worker rejects writes for its UID. All circle names, member names, XOF records, corrections, and close-outs are fictional. The demo login is public by design for reviewers, so it contains no personal records.

The shared sample is read-only so reviewers do not overwrite one another's data. To try the editable workflow, use **Create interactive account** on the Judge Mode page. That creates a separate, private organizer account where you can use fictional names and amounts and exercise circle creation, member setup, entries, corrections, and close-out. Do not put real people's data in a hackathon demo account.

The owner-only organizer/member credentials and expiring invite for rehearsing member workflows are in the ignored local file `DEMO_CREDENTIALS.local.txt`. Never commit or publish that file.

1. Click the Judge mode button. The banner labels the fictional records and confirms the account is read-only.
2. Start on Overview to show recorded XOF, circle/member counts, and recent entries.
3. Open **Cycles & reminders** and select **Dakar Market Savings**. Explain one partial entry, its outstanding amount, and the separate member-confirmation status. Download the HTML close-out packet; open it in a browser and print or save as PDF to show the rules, entry states, corrections, payout, and any separate Signet receipt.
4. Open **Reports** and **Circle history** to show a reasoned correction with retained before/after values. If rehearsing with the private local member account, flag an entry from **My memberships**, then show the organizer's **Member-reported issues** inbox. The issue records a response without editing the entry; corrections use the separate audited correction flow.
5. Open **Bitcoin Signet**. If you have a compatible wallet and test coins, demonstrate the wallet-approved transfer from **Signet payments**. Without a wallet, use the public block explorer link on the Signet page, choose a real transaction, paste its txid into the lookup, and show the returned outputs and confirmation state. State clearly that this arbitrary public transaction was not sent by TontineKit and is not linked to a circle or payout. A Signet confirmation proves only a test-network transaction; it does not prove an XOF contribution or payout, and we have not established that a Bitcoin rail is needed for this use case.
6. Finish on **Security model** and **Impact hypothesis**. State that there have been no interviews or pilot measurements. Use **Rules & fairness**, **Import ledger**, or the separate member login only if time remains.

For a demonstration of member invitations and confirmation, use the owner-only accounts locally: open the pending invite URL, sign in as the Guest invitee, and accept it; then sign in as the linked Member demo and confirm only that member's own entry. The public judge account stays read-only.

The circles and their member names are fictional. Organizer-entered contributions remain distinct from member confirmations and from bank/mobile settlement. A member contribution receipt requires that member's signed-in account (or the circle organizer) and shows only that entry plus its correction history. Notes and images are supporting information, not proof of settlement. Rotation, forecasts, imports, disputes, payout reconciliation, and catch-up plans organize records; none of them move funds.

## Three-minute video outline

| Time | Show and say |
| --- | --- |
| 0:00–0:20 | **Organizer and hypothesis:** “A circle organizer has to keep track of who paid, who is short, and how the round closed. We think keeping these details together could make reconciliation clearer; we have not yet interviewed organizers.” |
| 0:20–0:40 | Click **Judge mode**. Identify the fictional, read-only sample and show the overview totals. |
| 0:40–1:25 | Open **Dakar Market Savings → Cycles**. Explain a partial contribution, outstanding amount, member confirmation, and closed round. Download or preview its statement. The payout is a recorded reconciliation entry, not money sent. |
| 1:25–1:55 | Open **Reports → Circle history**. Show a correction reason and retained original value. Explain this answers “what changed and why?” |
| 1:55–2:35 | Open **Bitcoin Signet**. If a compatible wallet and test coins are available, show the review, fee, txid, explorer, and confirmation. Otherwise, look up a real public Signet txid from the block explorer and show its outputs. Explain it is not a TontineKit transaction or XOF payment, and state why this is an optional Bitcoin experiment rather than XOF settlement. |
| 2:35–3:00 | State the pilot measures: reconciliation minutes, missing/duplicate discrepancies, corrections, and mobile/slow-network task completion. Close with the security boundary and that all sample records are fictional. |

## Record and submit

On Windows, press **Win + Shift + R** to select the app area and start a Snipping Tool screen recording, or **Win + Alt + R** with Xbox Game Bar. Game Bar saves MP4 files in `Videos\Captures`. Maximize the browser, close unrelated tabs, zoom the app to a readable size, silence notifications, and rehearse once. Use a headset microphone or add a short voiceover.

Upload the finished clip to YouTube or Vimeo with judge-accessible permissions, then paste its URL into Devpost's **Video demo link** field. Include the live prototype URL and private source repository when submitting. Verify all submission fields well before the deadline.

Keep the GitHub repository private while building. Before submission, check the current Devpost instructions and set repository visibility only as they require. The public judge entry point is already available without repository access. Never make `.env.local`, `.dev.vars`, or `DEMO_CREDENTIALS.local.txt` public.

## Claims and limitations

- XOF entries are organizer-entered records, not payment confirmations; the app does not receive or hold XOF.
- Signet coins have no real-world value. Bitcoin transactions are separate from savings records.
- A Bitcoin wallet must be switched to Signet. Its own prompt shows destination, amount, and fee; the user must approve.
- Circle invitations are expiring links; the member sees only circles they joined and can confirm only their own records. Reminders are copied or downloaded as calendar events; there is no automatic messaging.
- The forecast is based on prior confirmed-entry timing and is not a guarantee. Private evidence images are limited to 1 MB and kept with the dedicated TontineKit database.
- The Signet explorer can be unavailable or lag behind a broadcast. A txid/output match and confirmation status apply only to Bitcoin Signet; neither is a real-world payout receipt.
- Impact claims are hypotheses. Global Findex 2025 includes a 2024 Senegal question about informal savings groups, but the catalog warns that raw sample counts are not population estimates. Neither this nor the historical 2015 survey validates demand or TontineKit outcomes.
- The rotation preview estimates a pool from the configured contribution and member count; there is no payout execution.
