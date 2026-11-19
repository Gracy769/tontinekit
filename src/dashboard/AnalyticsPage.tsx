import { useEffect, useState } from 'react'
import { api, type Analytics } from '../lib/api'

const money = (value: number) => `${new Intl.NumberFormat('fr-SN').format(value)} XOF`
const month = (value: string) => new Intl.DateTimeFormat('en', { month: 'short' }).format(new Date(`${value}-01T00:00:00Z`))

export function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { api.analytics().then(setData).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Analytics could not load.')) }, [])
  const values = data?.monthly ?? []
  const max = Math.max(1, ...values.map((v) => v.totalXof))
  const points = values.map((v, i) => `${values.length < 2 ? 50 : 28 + i * (544 / (values.length - 1))},${166 - (v.totalXof / max) * 130}`).join(' ')
  const total = data?.circles.reduce((sum, c) => sum + c.totalXof, 0) ?? 0
  const palette = ['#2856c9', '#69a48a', '#deb855', '#9c8bc3', '#86b4c0']
  let offset = 0
  const segments = (data?.circles ?? []).map((circle, i) => {
    const percent = total ? circle.totalXof / total * 100 : 0
    const start = offset; offset += percent
    return { ...circle, percent, start, color: palette[i % palette.length] }
  })
  return <div className="content-wrap dashboard-page">
    <div className="page-title-row"><div><div className="eyebrow">WORKSPACE INSIGHTS</div><h1>Analytics</h1><p>Compare contribution trends and circle activity.</p></div></div>
    {error && <div className="page-alert" role="alert">{error}</div>}
    {!data ? <div className="section-card loading-state">Loading analytics…</div> : <>
      <section className="analytics-grid">
        <article className="section-card chart-card chart-wide"><div className="card-heading"><div><h2>Monthly contributions</h2><p>Recorded contributions · XOF</p></div><span className="chart-period">Last 6 months</span></div>
          {values.length ? <><svg className="line-chart" viewBox="0 0 600 210" role="img" aria-label="Line chart comparing monthly contributions"><defs><linearGradient id="areaFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2856c9" stopOpacity=".2"/><stop offset="1" stopColor="#2856c9" stopOpacity="0"/></linearGradient></defs><path d={`M ${points.replaceAll(' ', ' L ')} L 572 186 L 28 186 Z`} fill="url(#areaFill)"/><polyline points={points} fill="none" stroke="#2856c9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>{values.map((v, i) => { const x = values.length < 2 ? 300 : 28 + i * (544 / (values.length - 1)); const y = 166 - (v.totalXof / max) * 130; return <g key={v.period}><circle cx={x} cy={y} r="5" fill="white" stroke="#2856c9" strokeWidth="3"/><text x={x} y="204" textAnchor="middle">{month(v.period)}</text></g> })}</svg><div className="chart-caption">{values.reduce((s, v) => s + v.recordCount, 0)} contribution records across this period</div></> : <div className="empty-activity">Monthly comparisons appear after contributions are recorded.</div>}
        </article>
        <article className="section-card chart-card"><div className="card-heading"><div><h2>Circle comparison</h2><p>Total recorded per circle</p></div></div>{segments.length ? <div className="bar-chart">{segments.map((c) => <div className="bar-row" key={c.id}><div className="bar-label"><span>{c.name}</span><b>{money(c.totalXof)}</b></div><div className="bar-track"><i style={{ width: `${Math.max(c.totalXof ? 3 : 0, c.totalXof / Math.max(1, ...segments.map((x) => x.totalXof)) * 100)}%`, background: c.color }}/></div></div>)}</div> : <div className="empty-activity">Create a circle and record contributions to compare activity.</div>}</article>
        <article className="section-card chart-card"><div className="card-heading"><div><h2>Contribution share</h2><p>Share of recorded totals by circle</p></div></div>{segments.length ? <div className="donut-layout"><div className="donut-chart" style={{ background: `conic-gradient(${segments.map((c) => `${c.color} ${c.start}% ${c.start + c.percent}%`).join(', ')})` }}><div><b>{money(total)}</b><span>Total recorded</span></div></div><div className="donut-legend">{segments.map((c) => <div key={c.id}><i style={{ background: c.color }}/><span>{c.name}</span><b>{Math.round(c.percent)}%</b></div>)}</div></div> : <div className="empty-activity">Your circle distribution will appear here.</div>}</article>
        <article className="section-card chart-card"><div className="card-heading"><div><h2>Top contributors</h2><p>By recorded amount</p></div></div>{data.members.length ? <div className="leader-list">{data.members.slice(0, 6).map((m, i) => <div key={m.id}><span className="leader-rank">{String(i + 1).padStart(2, '0')}</span><span className="leader-person"><b>{m.name}</b><small>{m.circleName}</small></span><strong>{money(m.totalXof)}</strong></div>)}</div> : <div className="empty-activity">Member comparisons appear when contributions are recorded.</div>}</article>
      </section>
      <p className="analytics-note">Charts summarize organizer-entered records. They are not bank statements or proof of completed payments.</p>
    </>}
  </div>
}
