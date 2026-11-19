# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People organizing a tontine or community savings circle who need one place to keep schedules, member details, and contribution records. Current workflows are organizer-managed; members do not sign in to view the circle in this version.

## Product Purpose

TontineKit helps organizers keep contribution schedules and XOF records for community savings circles clear and up to date.

## Positioning

Private, account-scoped circle records with optional Bitcoin Signet wallet ownership proof. Wallet linking is a message signature only; it does not move Bitcoin or verify an XOF contribution.

## Operating Context

Organizers create a circle, add member records, and record contributions against weekly or monthly schedules. The product is a web app used on a phone or laptop.

## Capabilities and Constraints

- Firebase email/password and Google account sign-in.
- Circle, member, and contribution records are stored in Neon Postgres and scoped to the signed-in Firebase account.
- Contribution amounts are recorded in XOF; TontineKit does not verify cash or mobile-money transfers.
- Optional Leather wallet linking uses Bitcoin Signet and BIP-322 message signature verification. No Bitcoin transaction or network fee is part of wallet linking.
- Signet coins have no real-world value. The app does not currently process real-fund payments.

## Brand Commitments

The product name is TontineKit. The user references Coinbase's public landing page for the product homepage and Coinbase's sign-in page as a reference for authentication. Keep product claims factual and the sign-in flow separate from the public homepage.

## Evidence on Hand

- User-provided screenshots of a Coinbase sign-in page, a Coinbase marketing page, and the TontineKit dashboard/auth interface.
- No user testimonials, impact measurements, customer logos, or independently verified contribution data have been supplied. Do not invent them.

## Product Principles

- Make contribution schedules and records easy for an organizer to understand.
- Keep records private to the signed-in account in the current version.
- Distinguish organizer-entered records from verified transfers.
- Explain the Signet wallet signature accurately and never imply it is a payment.
