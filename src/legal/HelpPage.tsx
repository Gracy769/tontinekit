import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { InfoPageLayout } from './InfoPageLayout'

export function HelpPage() {
  return <InfoPageLayout title="Help for your workspace." intro="Quick answers for setting up circles, keeping records, and linking a Signet wallet.">
    <section className="info-section"><h2>Create a circle</h2><p>Open My circles and select Create a circle. Add its name, contribution amount in XOF, and weekly or monthly schedule. Then add member records and record contributions as they happen.</p></section>
    <section className="info-section"><h2>Track the cycle and plan a rotation</h2><p>Each circle shows how many members have a contribution record in the current calendar week or month. Select Plan rotation to preview the member order, estimated pool, and next round dates. These are planning estimates; the app does not collect money or confirm that a cash or mobile-money payment happened.</p></section>
    <section className="info-section"><h2>Search and activity</h2><p>Use the search icon to find circles, member records, and contribution entries. The bell opens recent contribution activity recorded in your workspace.</p></section>
    <section className="info-section"><h2>Change your profile</h2><p>Open the profile menu in the top bar or at the bottom of the sidebar to change your display name, send a password reset email, or sign out.</p></section>
    <section className="info-section"><h2>Send a Signet test payment</h2><p>Connect a compatible Bitcoin wallet from Signet payments, enter a Signet recipient and satoshi amount, then approve the transaction and fee inside your wallet. Test coins have no real-world value.</p><p><Link className="help-page-link" to="/signet">Read the Bitcoin Signet guide <ArrowRight size={14} /></Link></p></section>
    <section className="info-section"><h2>Keep records in context</h2><p>Contribution records are entered by the organizer and do not verify that a cash or mobile-money transfer happened.</p><p><Link className="help-page-link" to="/privacy">Read the privacy overview <ArrowRight size={14} /></Link></p></section>
  </InfoPageLayout>
}
