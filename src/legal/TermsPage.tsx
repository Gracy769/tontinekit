import { InfoPageLayout } from './InfoPageLayout'

export function TermsPage() {
  return <InfoPageLayout title="Terms of use." intro="These terms describe the current purpose and limits of TontineKit. The service is still being developed.">
    <section className="info-section"><h2>Use of TontineKit</h2><p>TontineKit is a recordkeeping tool for community savings circles. You are responsible for the accuracy of names, contribution amounts, and notes that you enter, and for having permission to record other people’s information.</p></section>
    <section className="info-section"><h2>Records are not proof of payment</h2><p>A contribution entry is an organizer-entered record. It does not independently verify that cash, mobile money, or any other transfer occurred. Confirm transfers with the relevant payment provider.</p></section>
    <section className="info-section"><h2>Bitcoin Signet</h2><p>Wallet linking uses a Bitcoin Signet message signature to verify address control. Signet funds have no real-world value. TontineKit does not hold, transfer, or exchange Bitcoin, and signing a wallet-link message does not create a transaction or incur a network fee.</p></section>
    <section className="info-section"><h2>Account security</h2><p>Keep access to your email and Firebase account secure. Never share a recovery phrase or private key with TontineKit or another person.</p></section>
    <section className="info-section"><h2>Availability and records</h2><p>The service is provided as-is while it is being developed. Keep your own copies of important circle records and do not rely on the app as the only record of a financial agreement.</p></section>
  </InfoPageLayout>
}
