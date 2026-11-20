import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Check, Printer, Share2, ShieldCheck } from 'lucide-react'
import { api } from '../lib/api'
import { useI18n } from '../i18n/I18nContext'

type Receipt = { id: string; amountXof: number; note: string | null; createdAt: string; confirmedAt: string | null; memberName: string; circleName: string; confirmation: 'member-confirmed' | 'organizer-recorded'; history: Array<{ type: string; details: { before?: { amountXof?: number; note?: string | null }; after?: { amountXof?: number; note?: string | null }; reason?: string }; createdAt: string }> }
export function ReceiptPage() {
  const { id = '' } = useParams(); const { t } = useI18n(); const [receipt, setReceipt] = useState<Receipt | null>(null); const [error, setError] = useState(''); const [copied, setCopied] = useState(false)
  useEffect(() => { api.receipt(id).then((r) => setReceipt(r.receipt)).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Receipt could not be loaded.')) }, [id])
  const share = async () => { const link = window.location.href; try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2500) } catch { setError('Could not copy the receipt link.') } }
  if (error) return <div className="content-wrap dashboard-page"><div className="page-alert">{error}</div></div>
  if (!receipt) return <div className="content-wrap dashboard-page"><div className="section-card loading-state">{t('loading')}</div></div>
  return <div className="content-wrap dashboard-page receipt-page"><div className="page-title-row"><div><div className="eyebrow">TONTINEKIT · RECEIPT</div><h1>Contribution record</h1><p>{receipt.circleName}</p></div><div className="receipt-actions"><button className="outline-button" onClick={() => void share()}><Share2 size={14}/>{copied ? t('copied') : 'Share link'}</button><button className="primary-button compact" onClick={() => window.print()}><Printer size={15}/>{t('print')}</button></div></div>
    <article className="receipt-paper"><header><div className="receipt-brand"><span className="brand-symbol">t</span><strong>tontinekit</strong></div><span className={`receipt-confirmation ${receipt.confirmedAt ? 'confirmed' : 'recorded'}`}>{receipt.confirmedAt ? <Check size={13}/> : <ShieldCheck size={13}/>} {receipt.confirmedAt ? t('receipt.confirmed') : t('receipt.recorded')}</span></header>
      <div className="receipt-amount">{new Intl.NumberFormat('fr-SN').format(receipt.amountXof)} <span>XOF</span></div><div className="receipt-grid"><div><small>CIRCLE</small><b>{receipt.circleName}</b></div><div><small>MEMBER</small><b>{receipt.memberName}</b></div><div><small>RECORDED ON</small><b>{new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(receipt.createdAt))}</b></div><div><small>RECORD ID</small><b>{receipt.id.slice(0, 8).toUpperCase()}</b></div>{receipt.note && <div><small>NOTE</small><b>{receipt.note}</b></div>}{receipt.confirmedAt && <div><small>MEMBER CONFIRMED</small><b>{new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(receipt.confirmedAt))}</b></div>}</div>
      {receipt.history.length > 0 && <section className="receipt-history"><h2>Entry history</h2>{receipt.history.map((event, index) => <div key={`${event.type}-${index}`}><b>{event.type === 'contribution.corrected' ? 'Organizer correction' : 'Member confirmation'}</b><span>{event.type === 'contribution.corrected' ? `${event.details.before?.amountXof ?? '—'} → ${event.details.after?.amountXof ?? '—'} XOF · ${event.details.reason ?? 'No reason recorded'}` : 'The member confirmed this entry.'}</span><small>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(event.createdAt))}</small></div>)}</section>}
      <p className="receipt-disclaimer">{t('receipt.disclaimer')} The original entry and its correction history are shown separately.</p>
    </article>
  </div>
}
