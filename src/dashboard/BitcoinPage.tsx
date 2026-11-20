import { useState } from 'react'
import { ArrowUpRight, Bitcoin, CircleAlert, ExternalLink, WalletCards } from 'lucide-react'
import Wallet, { AddressPurpose } from 'sats-connect'
import { api } from '../lib/api'

type Connected = { address: string; publicKey?: string }
export function BitcoinPage() {
  const [account, setAccount] = useState<Connected | null>(null); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [to, setTo] = useState(''); const [sats, setSats] = useState('1000'); const [txid, setTxid] = useState(''); const [confirmation, setConfirmation] = useState<{ confirmed: boolean; blockHeight: number | null } | null>(null); const [checking, setChecking] = useState(false)
  const connect = async () => {
    setBusy(true); setError(''); setMessage('')
    try {
      const res = await Wallet.request('getAccounts', { purposes: [AddressPurpose.Payment], message: 'Connect to TontineKit. Please select a Bitcoin Signet account.' })
      if (res.status === 'error') throw new Error(walletError(res.error.message))
      const candidate = res.result.find((x) => x.address)
      if (!candidate?.address) throw new Error('The wallet did not return a Bitcoin address.')
      setAccount({ address: candidate.address, publicKey: candidate.publicKey }); setMessage('Connected. Confirm that your wallet is set to Signet before sending.')
    } catch (e) { setError(walletError(e instanceof Error ? e.message : 'Could not connect to a compatible Bitcoin wallet.')) }
    finally { setBusy(false) }
  }
  const send = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage(''); setTxid('')
    try {
      if (!account) throw new Error('Connect a Bitcoin wallet first.')
      const network = await Wallet.request('wallet_getNetwork', null)
      if (network.status === 'error') throw new Error(walletError(network.error.message))
      if (network.result.bitcoin.name !== 'Signet') throw new Error('Switch your wallet to Bitcoin Signet before sending. No transaction was submitted.')
      const value = Number(sats)
      if (!Number.isSafeInteger(value) || value < 1) throw new Error('Enter a positive whole number of satoshis.')
      if (!/^(tb1|bcrt1|[mn2])[a-zA-HJ-NP-Z0-9]{20,90}$/i.test(to.trim())) throw new Error('Enter a valid test-network Bitcoin address.')
      const result = await Wallet.request('sendTransfer', { recipients: [{ address: to.trim(), amount: value }] })
      if (result.status === 'error') throw new Error(walletError(result.error.message))
      const id = result.result.txid
      setTxid(id); setMessage('The wallet accepted the Signet transaction.'); setConfirmation(null)
      try { const status = await api.verifySignetTransaction(id, to.trim(), value); setConfirmation({ confirmed: status.confirmed, blockHeight: status.blockHeight }) }
      catch { setMessage('Broadcast by your wallet. The Signet explorer has not indexed it yet; use Refresh status or open the explorer link.') }
    } catch (e) { setError(walletError(e instanceof Error ? e.message : 'The Signet payment was not completed.')) }
    finally { setBusy(false) }
  }
  const refreshStatus = async () => { setChecking(true); try { const status = await api.verifySignetTransaction(txid, to.trim(), Number(sats)); setConfirmation({ confirmed: status.confirmed, blockHeight: status.blockHeight }); setMessage(status.confirmed ? 'Signet transaction is confirmed on the test network.' : 'Transaction found on Signet and is awaiting confirmation.') } catch (e) { setError(e instanceof Error ? e.message : 'Could not refresh transaction status.') } finally { setChecking(false) } }
  return <div className="content-wrap dashboard-page"><div className="page-title-row"><div><div className="eyebrow">BITCOIN · SIGNET</div><h1>Signet payments</h1><p>Send test-network Bitcoin from a wallet you control.</p></div><span className="network-badge"><i/>SIGNET</span></div>
    <div className="bitcoin-grid"><section className="section-card bitcoin-connect"><div className="bitcoin-mark"><Bitcoin size={25}/></div><h2>{account ? 'Wallet connected' : 'Connect a Bitcoin wallet'}</h2><p>{account ? account.address : 'Connect with Sats Connect. Compatible browser wallets include Xverse and UniSat.'}</p>{!account ? <button className="dark-button" disabled={busy} onClick={() => void connect()}><WalletCards size={17}/>{busy ? 'Waiting for wallet…' : 'Connect wallet'}</button> : <button className="outline-button" onClick={() => setAccount(null)}>Disconnect</button>}{error && <div className="wallet-connect-error" role="alert"><b>Wallet connection</b><span>{error}</span><small>Install and unlock a Bitcoin wallet extension, set it to Signet, then try again.</small><div><a href="https://www.xverse.app/download" target="_blank" rel="noreferrer">Get Xverse</a><a href="https://unisat.io/download" target="_blank" rel="noreferrer">Get UniSat</a></div></div>}<span className="field-help">TontineKit never receives your seed phrase or private keys.</span></section>
      <section className="section-card bitcoin-send"><div className="card-heading"><div><h2>Send Signet sats</h2><p>Your wallet reviews the recipient, amount, and network fee.</p></div><ArrowUpRight size={19}/></div><form className="modal-form" onSubmit={(e) => void send(e)}><label>Recipient Signet address<input value={to} onChange={(e) => setTo(e.target.value)} placeholder="tb1…" required /></label><label>Amount (sats)<input type="number" min="1" step="1" value={sats} onChange={(e) => setSats(e.target.value)} required /></label><button className="primary-button" disabled={busy || !account}>{busy ? 'Waiting for wallet…' : 'Review in wallet'} <ArrowUpRight size={16}/></button></form>{error && <p className="form-message error" role="alert">{error}</p>}{message && <p className="form-message success" role="status">{message}</p>}{txid && <div className="signet-transaction-proof"><b>{confirmation ? confirmation.confirmed ? `Confirmed on Signet${confirmation.blockHeight ? ` · block ${confirmation.blockHeight}` : ''}` : 'Found on Signet · awaiting confirmation' : 'Broadcast · waiting for explorer status'}</b><code>{txid}</code><div><button className="tiny-action" onClick={() => void refreshStatus()} disabled={checking}>{checking ? 'Checking…' : 'Refresh status'}</button><a href={`https://mempool.space/signet/tx/${encodeURIComponent(txid)}`} target="_blank" rel="noreferrer">Open explorer <ExternalLink size={13}/></a></div><small>This confirms only a Signet test-network transaction. It does not confirm an XOF contribution or payout.</small></div>}</section>
    </div>
    <div className="bitcoin-notice"><CircleAlert size={18}/><div><b>Test network only</b><p>Signet coins have no real-world value. The wallet displays the network fee before you approve. Do not use this flow for tontine contributions or real funds. Contribution records stay in XOF and are separate.</p></div></div>
  </div>
}

function walletError(message: string) {
  const normalized = message.toLocaleLowerCase()
  if (normalized.includes('no wallet provider') || normalized.includes('no wallets detected') || normalized.includes('provider was found')) return 'No Sats Connect compatible Bitcoin wallet was detected. Install and unlock Xverse or UniSat in this browser, then try again.'
  return message
}
