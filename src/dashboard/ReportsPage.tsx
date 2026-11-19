import { useEffect, useState } from 'react'
import { Download, FileText } from 'lucide-react'
import { api, type ReportContribution } from '../lib/api'

const amount = (n: number) => `${new Intl.NumberFormat('fr-SN').format(n)} XOF`
const date = (s: string) => new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(s))
function csv(rows: ReportContribution[]) {
  const data = [['Member', 'Circle', 'Date', 'Amount (XOF)', 'Note'], ...rows.map((r) => [r.memberName, r.circleName, r.createdAt, String(r.amountXof), r.note ?? ''])]
  const escape = (v: string) => `"${(/^[\s]*[=+\-@]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`
  const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([data.map((r) => r.map(escape).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })); link.download = 'tontinekit-contributions.csv'; link.click(); URL.revokeObjectURL(link.href)
}
export function ReportsPage() {
  const [rows, setRows] = useState<ReportContribution[]>([]); const [hasMore, setHasMore] = useState(false); const [error, setError] = useState(''); const [loading, setLoading] = useState(true)
  useEffect(() => { api.contributionsReport().then((r) => { setRows(r.contributions); setHasMore(r.hasMore) }).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Report could not load.')).finally(() => setLoading(false)) }, [])
  return <div className="content-wrap dashboard-page"><div className="page-title-row"><div><div className="eyebrow">WORKSPACE RECORDS</div><h1>Reports</h1><p>Review and export contribution records across all your circles.</p></div><button className="primary-button compact" onClick={() => csv(rows)} disabled={!rows.length}><Download size={16}/> Export CSV</button></div>
    {error && <div className="page-alert" role="alert">{error}</div>}{hasMore && <div className="page-alert">Showing the latest 1,000 records. Narrowing by circle will be available in a later update.</div>}
    <section className="section-card report-card"><div className="card-heading"><div><h2>All contributions</h2><p>{rows.length} records · XOF</p></div><FileText size={19} color="#8393a9"/></div>{loading ? <div className="loading-state">Loading records…</div> : rows.length ? <div className="table-scroll"><table><thead><tr><th>MEMBER</th><th>CIRCLE</th><th>DATE</th><th>NOTE</th><th className="amount-col">AMOUNT</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td><b>{r.memberName}</b></td><td>{r.circleName}</td><td>{date(r.createdAt)}</td><td>{r.note || '—'}</td><td className="amount-col"><b>{amount(r.amountXof)}</b></td></tr>)}</tbody></table></div> : <div className="empty-activity">No contribution records yet.</div>}</section>
    <p className="analytics-note">These are organizer-entered records. A record does not confirm that money changed hands.</p></div>
}
