import { useState, type FormEvent } from 'react'
import { ExternalLink, SearchCheck } from 'lucide-react'
import { InfoPageLayout } from './InfoPageLayout'

type SignetTransaction = { txid: string; status: { confirmed: boolean; block_height?: number; block_time?: number }; vout: Array<{ scriptpubkey_address?: string; value: number }> }

export function SignetPage() {
  const [txid, setTxid] = useState('')
  const [transaction, setTransaction] = useState<SignetTransaction | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const explorerUrl = transaction ? `https://mempool.space/signet/tx/${transaction.txid}` : ''

  const lookup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = txid.trim().toLowerCase()
    if (!/^[0-9a-f]{64}$/.test(value)) { setError('Enter a 64-character transaction ID.'); setTransaction(null); return }
    setBusy(true); setError(''); setTransaction(null)
    try {
      const response = await fetch(`https://mempool.space/signet/api/tx/${encodeURIComponent(value)}`, { headers: { accept: 'application/json' } })
      if (response.status === 404) throw new Error('That transaction was not found on Signet. Check the transaction ID and try again.')
      if (!response.ok) throw new Error('The Signet explorer is unavailable right now. Open the explorer directly or try again shortly.')
      const result = await response.json() as SignetTransaction
      if (result.txid?.toLowerCase() !== value || !Array.isArray(result.vout) || !result.status) throw new Error('The explorer returned incomplete transaction details. Try again shortly.')
      setTransaction(result)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not look up this Signet transaction.') }
    finally { setBusy(false) }
  }

  return <InfoPageLayout title="Bitcoin Signet, explained." intro="Bitcoin is an optional, non-custodial test-network integration in this prototype. A wallet-approved Signet transaction is publicly inspectable; it does not change the XOF savings ledger.">
    <section className="info-section"><h2>Why include Bitcoin?</h2><p>This prototype demonstrates a real wallet-approved Bitcoin transaction and public transaction verification on Signet. That is the Bitcoin integration: an optional test of a non-custodial payment flow. It does not verify cash or mobile-money records, make XOF bookkeeping trustless, or prove that an XOF payout occurred. We have not established through organizer research that a Bitcoin rail is needed for this use case.</p><p>Signet coins have no real-world value and must never be treated as savings or payments.</p></section>
    <section className="info-section"><h2>Inspect a real Signet transaction without a wallet</h2><p>Open the public Signet block explorer, choose a transaction, and paste its transaction ID below. TontineKit will request the transaction details from mempool.space and show the actual output addresses, sat amounts, and confirmation state. This lookup is public-chain data; it is not linked to a TontineKit circle or XOF payout.</p><p><a href="https://mempool.space/signet/blocks" target="_blank" rel="noreferrer">Browse recent Signet blocks <ExternalLink size={13}/></a></p>
      <form className="signet-lookup-form" onSubmit={(event) => void lookup(event)}><label htmlFor="signet-txid">Signet transaction ID</label><div><input id="signet-txid" value={txid} onChange={(event) => setTxid(event.target.value)} minLength={64} maxLength={64} placeholder="Paste a 64-character txid" autoCapitalize="off" autoCorrect="off" spellCheck={false} required/><button className="primary-button compact" disabled={busy}>{busy ? 'Checking…' : 'Look up transaction'} <SearchCheck size={15}/></button></div></form>
      {error && <p className="form-message error" role="alert">{error}</p>}
      {transaction && <article className="signet-public-result" aria-live="polite"><div><b>{transaction.status.confirmed ? `Confirmed on Signet${transaction.status.block_height ? ` · block ${transaction.status.block_height}` : ''}` : 'Seen on Signet · unconfirmed'}</b><a href={explorerUrl} target="_blank" rel="noreferrer">View in explorer <ExternalLink size={13}/></a></div><code>{transaction.txid}</code><ul>{transaction.vout.map((output, index) => <li key={`${transaction.txid}-${index}`}><span>Output {index + 1}<small>{output.scriptpubkey_address ?? 'No address (unspendable output)'}</small></span><b>{new Intl.NumberFormat().format(output.value)} sats</b></li>)}</ul><small>The explorer's transaction record proves only a Bitcoin Signet transaction. It does not verify an XOF contribution, a real-world identity, or a tontine payout.</small></article>}
    </section>
    <section className="info-section"><h2>Connect and send</h2><ol><li>Install a Sats Connect compatible wallet such as Xverse or UniSat.</li><li>Switch the wallet to Bitcoin Signet and connect from Signet payments.</li><li>Enter a Signet recipient address and an amount in satoshis.</li><li>Review the recipient, amount, Signet network, and fee in your wallet before approving.</li></ol></section>
    <section className="info-section"><h2>Fees, records, and safety</h2><p>Your wallet calculates and displays the network fee before approval. TontineKit does not convert between XOF, USD, INR, and sats; recorded tontine contributions are not sent as Bitcoin. TontineKit never asks for your seed phrase or private key. A broadcast transaction may be irreversible, so confirm the network and recipient in your wallet.</p></section>
    <p className="info-callout"><strong>Signet coins are for testing only.</strong> Never send real funds to a Signet address. Explorer status can lag; this lookup does not claim a transaction was sent by TontineKit.</p>
  </InfoPageLayout>
}
