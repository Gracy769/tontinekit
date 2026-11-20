import { InfoPageLayout } from './InfoPageLayout'

export function PrivacyPage() {
  return <InfoPageLayout title="Your records, handled with care." intro="Here is what TontineKit stores to run your savings-circle workspace, and what the current version does with it.">
    <section className="info-section"><h2>Information in your account</h2><p>Firebase Authentication manages your email/password or Google sign-in. TontineKit stores the circles you create, member names you enter, and contribution amounts and notes. When you use Signet payments, your wallet provides a public address and a transaction request.</p></section>
    <section className="info-section"><h2>How information is used</h2><p>Circle records are used to show schedules, member lists, and the contribution ledger. Organizer queries are scoped to the signed-in account. Members who accept an organizer's invitation can see the circles they joined and confirm only their own contribution records.</p></section>
    <section className="info-section"><h2>Service providers</h2><p>Firebase provides authentication, Cloudflare serves the application and API, and Neon stores circle records. These providers process information as needed to operate TontineKit.</p><p>TontineKit does not sell personal information or write passwords, Firebase tokens, seed phrases, or private keys to application logs.</p></section>
    <section className="info-section"><h2>Bitcoin Signet payments</h2><p>Wallet connection and payment approval happen in your compatible wallet. TontineKit does not receive private keys, seed phrases, or custody Bitcoin. Public blockchain transaction details are visible to anyone.</p></section>
    <section className="info-section"><h2>Your choices and limits</h2><p>Contribution records are organizer-entered and may contain personal information about other people, so only enter information you are authorized to keep.</p><p>Self-service account deletion is not available in the current version. The project owner must handle account and record removal requests.</p></section>
    <p className="info-callout"><strong>Contribution entries are not payment confirmations.</strong> TontineKit records information that an organizer enters; it does not verify cash or mobile-money transfers.</p>
  </InfoPageLayout>
}
