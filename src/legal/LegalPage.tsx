import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Brand } from '../components/Brand'

export function LegalPage() {
  const isPrivacy = useLocation().pathname === '/privacy'
  return <main className="legal-shell"><header><Brand /><Link className="quiet-link" to="/signin"><ArrowLeft size={15} /> Back to sign in</Link></header><article className="legal-card"><div className="eyebrow">TONTINEKIT</div><h1>{isPrivacy ? 'Privacy overview' : 'Terms of use'}</h1><p className="legal-updated">Updated November 19, 2026</p>{isPrivacy ? <>
    <h2>What the app stores</h2><p>Your account is managed by Firebase Authentication. TontineKit stores the circles you create, member names you enter, contribution amounts and notes, and a Bitcoin address only if you choose to link one.</p>
    <h2>Where information is processed</h2><p>Account sign-in is handled by Google Firebase. Circle records are stored in the Neon database connected to this deployment. Requests are served by Cloudflare Workers. TontineKit does not request seed phrases or private keys.</p>
    <h2>Bitcoin wallet link</h2><p>If you link Leather Wallet, TontineKit asks the wallet to sign a short-lived verification message. The server checks that signature and saves the address to your account. Linking does not send Bitcoin or create a transaction.</p>
    <h2>Your choices</h2><p>You can disconnect a linked address from the dashboard. Your circle records are visible to the account that created them in this MVP. To request removal of an account and its records, contact the project maintainer through the repository.</p>
    <h2>Service providers</h2><p>Firebase, Cloudflare, and Neon process information as needed to operate authentication, hosting, and data storage. The project does not sell personal information or put passwords, ID tokens, or private keys in application logs.</p>
  </> : <>
    <h2>Use of TontineKit</h2><p>TontineKit is a recordkeeping tool for community savings circles. You are responsible for the accuracy of names, contribution amounts, and notes that you enter, and for inviting only people whose information you are allowed to record.</p>
    <h2>Records are not proof of payment</h2><p>A contribution entry is an organizer-entered record. It does not independently verify that cash, mobile money, or any other transfer occurred. Confirm transactions using the relevant payment provider.</p>
    <h2>Bitcoin Signet</h2><p>Wallet linking uses the Bitcoin Signet test network to verify address control. Signet funds have no real-world value. TontineKit does not hold, transfer, or exchange Bitcoin.</p>
    <h2>Availability</h2><p>The service is provided as-is while it is being developed. Keep your own copies of important group records and do not rely on the app as the only record of a financial agreement.</p>
    <h2>Account security</h2><p>Keep access to your email and Firebase account secure. Never share a recovery phrase or private key with TontineKit or another person.</p>
  </>}</article></main>
}
