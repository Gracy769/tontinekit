import { InfoPageLayout } from './InfoPageLayout'

export function SignetPage() {
  return <InfoPageLayout title="Bitcoin Signet, explained." intro="TontineKit can send test Bitcoin from a wallet you control. Savings-circle contributions remain a separate XOF ledger.">
    <section className="info-section"><h2>What Signet means</h2><p>Signet is a Bitcoin test network. Signet coins have no real-world value and must never be treated as savings or payments.</p></section>
    <section className="info-section"><h2>Connect and send</h2><ol><li>Install a Sats Connect compatible wallet such as Xverse or UniSat.</li><li>Switch the wallet to Bitcoin Signet and connect from Signet payments.</li><li>Enter a Signet recipient address and an amount in satoshis.</li><li>Review the recipient, amount, Signet network, and fee in your wallet before approving.</li></ol></section>
    <section className="info-section"><h2>Fees and transactions</h2><p>Your wallet calculates and displays the network fee before approval. TontineKit does not convert between XOF, USD, INR, and sats; recorded tontine contributions are not sent as Bitcoin.</p></section>
    <section className="info-section"><h2>Wallet safety</h2><p>TontineKit never asks for your seed phrase or private key. A transaction, once broadcast, may be irreversible. Confirm the network and recipient in your wallet before you approve.</p></section>
    <p className="info-callout"><strong>Signet coins are for testing only.</strong> Never send real funds to a Signet address.</p>
  </InfoPageLayout>
}
