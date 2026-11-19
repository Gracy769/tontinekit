import { InfoPageLayout } from './InfoPageLayout'

export function PrivacyPage() {
  return <InfoPageLayout title="Your records, handled with care." intro="Here is what TontineKit stores to run your savings-circle workspace, and what the current version does with it.">
    <section className="info-section"><h2>Information in your account</h2><p>Firebase Authentication manages your email/password or Google sign-in. TontineKit stores the circles you create, member names you enter, contribution amounts and notes, and a Bitcoin address only if you choose to link one.</p></section>
    <section className="info-section"><h2>How information is used</h2><p>Circle records are used to show your schedules, member list, and contribution ledger. In this version, each organizer’s records are scoped to that signed-in account; members do not sign in to view a shared circle.</p></section>
    <section className="info-section"><h2>Service providers</h2><p>Firebase provides authentication, Cloudflare serves the application and API, and Neon stores circle records. These providers process information as needed to operate TontineKit.</p><p>TontineKit does not sell personal information or write passwords, Firebase tokens, seed phrases, or private keys to application logs.</p></section>
    <section className="info-section"><h2>Bitcoin wallet linking</h2><p>If you choose to link a Leather wallet, the app requests a short-lived message signature, verifies it, and stores the address with your account. This does not send a Bitcoin transaction. TontineKit never asks for a recovery phrase or private key.</p></section>
    <section className="info-section"><h2>Your choices and limits</h2><p>You can disconnect a linked wallet from the dashboard. Contribution records are organizer-entered and may contain personal information about other people, so only enter information you are authorized to keep.</p><p>Self-service account deletion is not available in the current version. The project owner must handle account and record removal requests.</p></section>
    <p className="info-callout"><strong>Contribution entries are not payment confirmations.</strong> TontineKit records information that an organizer enters; it does not verify cash or mobile-money transfers.</p>
  </InfoPageLayout>
}
