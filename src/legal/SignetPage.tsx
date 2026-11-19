import { InfoPageLayout } from './InfoPageLayout'

export function SignetPage() {
  return <InfoPageLayout title="Bitcoin Signet, explained." intro="TontineKit can optionally link a Bitcoin address by verifying a message signature. It does not use Bitcoin for tontine payments.">
    <section className="info-section"><h2>What Signet means</h2><p>Signet is a Bitcoin test network. Its coins are for testing and have no real-world value. TontineKit uses Signet for wallet-ownership proof only.</p></section>
    <section className="info-section"><h2>How wallet linking works</h2><ol><li>Install Leather Wallet and choose a Bitcoin Signet account.</li><li>Connect the wallet from the Bitcoin identity panel in your workspace.</li><li>Review and sign the one-time message in Leather. The message proves control of the address; it is not a payment request.</li><li>TontineKit verifies the signature before linking the address to your account.</li></ol></section>
    <section className="info-section"><h2>Fees and transactions</h2><p>Message signing does not broadcast a Bitcoin transaction, so it does not require a transaction fee. Contribution amounts are entered as XOF records and are not sent to the Bitcoin network.</p></section>
    <section className="info-section"><h2>Wallet safety</h2><p>TontineKit never asks for your seed phrase or private key. Approve only the message shown in your own Leather wallet. You can disconnect a linked address from the dashboard.</p></section>
    <p className="info-callout"><strong>Keep your recovery phrase private.</strong> TontineKit cannot recover a wallet or reverse a blockchain transaction.</p>
  </InfoPageLayout>
}
