import { useState } from 'react'
import { ArrowUpRight, Bitcoin, CircleAlert, ExternalLink, WalletCards } from 'lucide-react'
import { AddressPurpose, request } from 'sats-connect'

type Connected = { address: string; publicKey?: string }
export function BitcoinPage() {
  const [account, setAccount] = useState<Connected | null>(null); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [to, setTo] = useState(''); const [sats, setSats] = useState('1000'); const [txid, setTxid] = useState('')
  const connect = async () => {
    setBusy(true); setError(''); setMessage('')
    try {
      const res = await request('getAccounts', { purposes: [AddressPurpose.Payment], message: 'Connect to TontineKit. Please select a Bitcoin Signet account.' }) as { status?: string; result?: Array<{ address?: string; publicKey?: string }> }
      const candidate = res.result?.find((x) => x.address)
      if (!candidate?.address) throw new Error('The wallet did not return a Bitcoin address.')
      setAccount({ address: candidate.address, publicKey: candidate.publicKey }); setMessage('Connected. Confirm that your wallet is set to Signet before sending.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not connect to a compatible Bitcoin wallet.') }
    finally { setBusy(false) }
  }
  const send = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage(''); setTxid('')
    try {
      if (!account) throw new Error('Connect a Bitcoin wallet first.')
      const network = await request('wallet_getNetwork', null) as { status?: string; result?: { bitcoin?: { name?: string } } }
      if (network.result?.bitcoin?.name !== 'Signet') throw new Error('Switch your wallet to Bitcoin Signet before sending. No transaction was submitted.')
      const value = Number(sats)
      if (!Number.isSafeInteger(value) || value < 1) throw new Error('Enter a positive whole number of satoshis.')
      if (!/^(tb1|bcrt1|[mn2])[a-zA-HJ-NP-Z0-9]{20,90}$/i.test(to.trim())) throw new Error('Enter a valid test-network Bitcoin address.')
      const result = await request('sendTransfer', { recipients: [{ address: to.trim(), amount: value }] }) as { status?: string; result?: { txid?: string } }
      const id = result.result?.txid
      if (!id) throw new Error('Wallet did not return a transaction ID. Check wallet activity before retrying.')
      setTxid(id); setMessage('The wallet accepted the Signet transaction.');
    } catch (e) { setError(e instanceof Error ? e.message : 'The Signet payment was not completed.') }
    finally { setBusy(false) }
  }
  return <div className="content-wrap dashboard-page"><div className="page-title-row"><div><div className="eyebrow">BITCOIN · SIGNET</div><h1>Signet payments</h1><p>Send test-network Bitcoin from a wallet you control.</p></div><span className="network-badge"><i/>SIGNET</span></div>
    <div className="bitcoin-grid"><section className="section-card bitcoin-connect"><div className="bitcoin-mark"><Bitcoin size={25}/></div><h2>{account ? 'Wallet connected' : 'Connect a Bitcoin wallet'}</h2><p>{account ? account.address : 'Connect with Sats Connect using a compatible wallet such as Xverse or UniSat.'}</p>{!account ? <button className="dark-button" disabled={busy} onClick={() => void connect()}><WalletCards size={17}/>{busy ? 'Waiting for wallet…' : 'Connect wallet'}</button> : <button className="outline-button" onClick={() => setAccount(null)}>Disconnect</button>}<span className="field-help">TontineKit never receives your seed phrase or private keys.</span></section>
      <section className="section-card bitcoin-send"><div className="card-heading"><div><h2>Send Signet sats</h2><p>Your wallet reviews the recipient, amount, and network fee.</p></div><ArrowUpRight size={19}/></div><form className="modal-form" onSubmit={(e) => void send(e)}><label>Recipient Signet address<input value={to} onChange={(e) => setTo(e.target.value)} placeholder="tb1…" required /></label><label>Amount (sats)<input type="number" min="1" step="1" value={sats} onChange={(e) => setSats(e.target.value)} required /></label><button className="primary-button" disabled={busy || !account}>{busy ? 'Waiting for wallet…' : 'Review in wallet'} <ArrowUpRight size={16}/></button></form>{error && <p className="form-message error" role="alert">{error}</p>}{message && <p className="form-message success" role="status">{message}</p>}{txid && <a className="explorer-link" href={`https://mempool.space/signet/tx/${encodeURIComponent(txid)}`} target="_blank" rel="noreferrer">View Signet transaction <ExternalLink size={14}/></a>}</section>
    </div>
    <div className="bitcoin-notice"><CircleAlert size={18}/><div><b>Test network only</b><p>Signet coins have no real-world value. The wallet displays the network fee before you approve. Do not use this flow for tontine contributions or real funds. Contribution records stay in XOF and are separate.</p></div></div>
  </div>
}
