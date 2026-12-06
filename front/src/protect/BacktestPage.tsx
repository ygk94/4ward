// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Espace « Get protected », onglet Backtest : l'entreprise saisit ses paiements en devise (un seul, récurrents
// ou une liste collée depuis un tableur) et voit ce qu'ils lui auraient coûté par sa banque, par Stellar seul et par
// 4ward, sur les vrais cours historiques. Calcul : ./backtest.ts. Couleurs des séries validées (dataviz) :
// banque #c2410c, Stellar #15803d, 4ward #2f6bff, sur fond crème.
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { go } from '../shared/router'
import {
  addDays,
  backtest,
  BT_CURRENCIES,
  DEFAULT_ASSUMPTIONS,
  detectDateOrder,
  iso,
  loadSeries,
  parseAmount,
  parseList,
  recurring,
  stdev,
  type Assumptions,
  type BtCurrency,
  type DateOrder,
  type Payment,
  type Result,
  type Row,
} from './backtest'

type Mode = 'single' | 'recurring' | 'list'
type View = 'cumulative' | 'surprise'

const SERIES = [
  { key: 'bank', label: 'Bank', color: '#c2410c' },
  { key: 'stellar', label: 'Stellar only', color: '#15803d' },
  { key: 'ours', label: '4ward', color: '#2f6bff' },
] as const
type SeriesKey = (typeof SERIES)[number]['key']

const HORIZONS = [30, 60, 90, 180]
const today = iso(new Date())
const twoYearsAgo = addDays(today, -730)
const SAMPLE_LIST = `2024-01-10\t180 000
2024-03-05\t95 000
2024-05-20\t240 000
2024-08-12\t130 000
2024-11-02\t310 000
2025-02-14\t150 000`

const usd = (n: number, digits = 0) =>
  `${Math.round(n * 10 ** digits) < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits })}`
const usdShort = (n: number) => {
  const a = Math.abs(n)
  const s = a >= 1e6 ? `${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M` : a >= 1e3 ? `${(a / 1e3).toFixed(a >= 1e4 ? 0 : 1)}k` : `${Math.round(a)}`
  return `${n < 0 ? '−' : ''}$${s}`
}
const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`

export function BacktestPage() {
  const [cur, setCur] = useState<BtCurrency>('MXN')
  const [mode, setMode] = useState<Mode>('recurring')
  const [amount, setAmount] = useState('100 000')
  const [date, setDate] = useState(addDays(today, -200))
  const [every, setEvery] = useState(1)
  const [from, setFrom] = useState(twoYearsAgo)
  const [to, setTo] = useState(addDays(today, -1))
  const [list, setList] = useState(SAMPLE_LIST)
  // dates à barres : ordre déduit de la liste ; si rien ne permet de trancher, jour/mois par défaut, au choix de l'utilisateur
  const [orderPick, setOrderPick] = useState<DateOrder>('dmy')
  const detected = useMemo(() => detectDateOrder(list), [list])
  const dateOrder: DateOrder = detected && !detected.ambiguous ? detected.order : orderPick
  const [horizon, setHorizon] = useState(DEFAULT_ASSUMPTIONS.horizonDays)
  const [cap, setCap] = useState(10)
  const [markup, setMarkup] = useState('2.5')
  const [swift, setSwift] = useState('35')

  // paiements saisis
  const input = useMemo((): { payments: Payment[]; error?: string; warn?: string } => {
    if (mode === 'list') {
      const { payments, errors } = parseList(list, dateOrder)
      if (!payments.length) return { payments, error: 'Paste one payment per line: a date and an amount.' }
      return { payments, warn: errors.length ? `Line${errors.length > 1 ? 's' : ''} ${errors.join(', ')} skipped (no date or amount).` : undefined }
    }
    const n = parseAmount(amount)
    if (!n) return { payments: [], error: 'Enter an amount.' }
    if (mode === 'single') return date <= today ? { payments: [{ date, amount: n }] } : { payments: [], error: 'Pick a past date.' }
    if (from > to) return { payments: [], error: 'The first payment must come before the last one.' }
    const p = recurring(n, from, to > today ? today : to, every)
    return p.length > 240 ? { payments: [], error: 'That is more than 240 payments: shorten the period.' } : { payments: p }
  }, [mode, list, dateOrder, amount, date, every, from, to])

  const assumptions: Assumptions = useMemo(
    () => ({
      ...DEFAULT_ASSUMPTIONS,
      horizonDays: horizon,
      cap: cap / 100,
      bankMarkup: Math.max(0, (parseAmount(markup) ?? 0) / 100),
      swiftFee: Math.max(0, parseAmount(swift) ?? 0),
    }),
    [horizon, cap, markup, swift],
  )

  // cours historiques (lus en direct), puis calcul
  const [result, setResult] = useState<Result | null>(null)
  const [loading, setLoading] = useState(false)
  const [fetchErr, setFetchErr] = useState<string | null>(null)
  useEffect(() => {
    const ps = input.payments
    if (!ps.length) return
    let live = true
    const t = setTimeout(async () => {
      setLoading(true)
      try {
        const s = await loadSeries(cur, addDays(ps[0].date, -horizon - 10), ps[ps.length - 1].date)
        if (!live) return
        setResult(backtest(ps, cur, s, assumptions))
        setFetchErr(null)
      } catch (e) {
        if (!live) return
        setResult(null)
        setFetchErr(e instanceof Error ? `${e.message}. Check your connection and try again.` : 'Rates unavailable.')
      } finally {
        if (live) setLoading(false)
      }
    }, 350)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [input, cur, horizon, assumptions])

  const r = input.payments.length ? result : null

  return (
    <div className="space-page backtest">
      <header className="space-hero bt-hero">
        <p className="section-num">Backtest · for businesses</p>
        <h1 className="big">What would your payments have cost?</h1>
        <p className="lede">
          Enter the payments you made to foreign suppliers. We replay them on the real exchange rates, through your bank,
          through Stellar alone, and through 4ward.
        </p>
        <p className="muted small">Past rates, not a promise of future results.</p>
      </header>

      <div className="bt-layout">
        <aside className="bt-form">
          <label className="field">
            <span>Currency you pay in</span>
            <div className="chips">
              {BT_CURRENCIES.map((c) => (
                <button key={c} type="button" className={cur === c ? 'on' : ''} onClick={() => setCur(c)}>
                  {c}
                </button>
              ))}
            </div>
          </label>

          <div className="seg" role="tablist" aria-label="Payments">
            {(['single', 'recurring', 'list'] as const).map((m) => (
              <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
                {m === 'single' ? 'One payment' : m === 'recurring' ? 'Recurring' : 'A list'}
              </button>
            ))}
          </div>

          {mode !== 'list' && (
            <label className="field">
              <span>Amount per payment</span>
              <div className="input-wrap">
                <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
                <em>{cur}</em>
              </div>
            </label>
          )}
          {mode === 'single' && (
            <label className="field">
              <span>Paid on</span>
              <div className="input-wrap">
                <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
              </div>
            </label>
          )}
          {mode === 'recurring' && (
            <>
              <div className="field">
                <span>Every</span>
                <div className="chips">
                  {[
                    [1, 'Month'],
                    [3, 'Quarter'],
                  ].map(([m, l]) => (
                    <button key={m} type="button" className={every === m ? 'on' : ''} onClick={() => setEvery(m as number)}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              <div className="bt-dates">
                <label className="field">
                  <span>First payment</span>
                  <div className="input-wrap">
                    <input type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)} />
                  </div>
                </label>
                <label className="field">
                  <span>Last payment</span>
                  <div className="input-wrap">
                    <input type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} />
                  </div>
                </label>
              </div>
            </>
          )}
          {mode === 'list' && (
            <label className="field">
              <span>
                Payments <small className="muted">· date and amount in {cur}, one per line, paste from a spreadsheet</small>
              </span>
              <textarea className="bt-list mono" rows={8} value={list} onChange={(e) => setList(e.target.value)} spellCheck={false} />
              <small className="muted">
                {input.payments.length} payment{input.payments.length === 1 ? '' : 's'} read
                {input.warn ? ` · ${input.warn}` : ''}
              </small>
              {detected && (
                <small className="muted bt-date-order">
                  Dates read as {dateOrder === 'dmy' ? 'day/month/year' : 'month/day/year (US)'}
                  {detected.ambiguous ? (
                    <>
                      {' '}
                      (these dates could be either).{' '}
                      <button type="button" className="bt-link" onClick={() => setOrderPick(dateOrder === 'dmy' ? 'mdy' : 'dmy')}>
                        Read as {dateOrder === 'dmy' ? 'month/day/year' : 'day/month/year'}
                      </button>
                    </>
                  ) : (
                    '.'
                  )}
                </small>
              )}
            </label>
          )}

          <div className="field">
            <span>Invoice received before payment</span>
            <div className="chips">
              {HORIZONS.map((h) => (
                <button key={h} type="button" className={horizon === h ? 'on' : ''} onClick={() => setHorizon(h)}>
                  {h} days
                </button>
              ))}
            </div>
            <small className="muted">With 4ward, the rate is locked the day the invoice arrives.</small>
          </div>

          <label className="field">
            <span>
              Protection: <b>±{cap}%</b>
            </span>
            <input className="range" type="range" min={5} max={20} step={1} value={cap} onChange={(e) => setCap(Number(e.target.value))} />
          </label>

          <details className="bt-assume">
            <summary>Your bank’s costs</summary>
            <div className="bt-dates">
              <label className="field">
                <span>FX markup</span>
                <div className="input-wrap">
                  <input inputMode="decimal" value={markup} onChange={(e) => setMarkup(e.target.value)} />
                  <em>%</em>
                </div>
              </label>
              <label className="field">
                <span>Wire fee</span>
                <div className="input-wrap">
                  <input inputMode="decimal" value={swift} onChange={(e) => setSwift(e.target.value)} />
                  <em>USD</em>
                </div>
              </label>
            </div>
          </details>
        </aside>

        <section className="bt-results" aria-live="polite">
          {input.error && <p className="tx tx-err">{input.error}</p>}
          {!input.error && fetchErr && <p className="tx tx-err">{fetchErr}</p>}
          {!input.error && !fetchErr && !r && <p className="muted">{loading ? 'Loading historical rates…' : ''}</p>}
          {!input.error && !fetchErr && r && <Results r={r} cur={cur} a={assumptions} loading={loading} />}
        </section>
      </div>
    </div>
  )
}

function Results({ r, cur, a, loading }: { r: Result; cur: BtCurrency; a: Assumptions; loading: boolean }) {
  // par défaut l'écart au budget : c'est là que la protection se voit (les coûts cumulés se ressemblent)
  const [view, setView] = useState<View>('surprise')
  const { totals: T, rows } = r
  if (!rows.length)
    return <p className="tx tx-err">No historical rate for these dates. Try more recent payments.</p>
  const saved = T.bank - T.ours
  const surpriseStellar = rows.map((x) => x.stellar - x.budget)
  const surpriseOurs = rows.map((x) => x.ours - x.budget)
  const worst = (xs: number[]) => Math.max(...xs.map(Math.abs))
  const worstRow = rows.reduce((w, x) => (Math.abs(x.stellar - x.budget) > Math.abs(w.stellar - w.budget) ? x : w), rows[0])
  const capped = rows.filter((x) => x.capped).length

  return (
    <div className={`bt-res ${loading ? 'is-loading' : ''}`}>
      <div className="bt-tiles">
        <article className="bt-tile">
          <p className="bt-k">{usd(saved)}</p>
          <p className="bt-l">saved vs your bank</p>
          <p className="muted small">
            {pct(saved / T.bank)} of {usd(T.bank)} · FX markup and {usd(T.fees)} of wire fees avoided
          </p>
        </article>
        <article className="bt-tile">
          <p className="bt-k">±{usd(worst(surpriseOurs))}</p>
          <p className="bt-l">max gap to budget, protected</p>
          <p className="muted small">
            Unprotected, one payment moved <span className="nowrap">{usd(worstRow.stellar - worstRow.budget)}</span> ({worstRow.date})
          </p>
        </article>
        <article className="bt-tile">
          <p className="bt-k">5 s</p>
          <p className="bt-l">to pay each supplier</p>
          <p className="muted small">On Stellar, vs 2–5 business days for a bank wire</p>
        </article>
      </div>

      <div className="bt-chart-card">
        <div className="bt-chart-head">
          <p className="eyebrow">
            {rows.length} payment{rows.length > 1 ? 's' : ''} in {cur} · {rows[0].date} → {rows[rows.length - 1].date}
          </p>
          {rows.length > 1 && (
            <div className="seg small-seg">
              <button className={view === 'surprise' ? 'on' : ''} onClick={() => setView('surprise')}>
                Gap to budget
              </button>
              <button className={view === 'cumulative' ? 'on' : ''} onClick={() => setView('cumulative')}>
                Total paid
              </button>
            </div>
          )}
        </div>
        {rows.length > 1 ? <Chart rows={rows} view={view} /> : <Bars row={rows[0]} />}
        {rows.length === 1 ? (
          <p className="muted small bt-chart-note">Cost of this payment in USD, three ways. The thin mark is the budget at the invoice-day rate.</p>
        ) : (
        <p className="muted small bt-chart-note">
          {view === 'surprise'
            ? 'Each payment’s cost minus what it would have cost at the rate of the day the invoice arrived. Flat means no surprise.'
            : 'Cumulative cost in USD of the same payments, paid three ways.'}{' '}
          Volatility of the gap: bank / Stellar {usd(stdev(surpriseStellar))}, 4ward {usd(stdev(surpriseOurs))}.
        </p>
        )}
      </div>

      <div className="bt-totals">
        {SERIES.map((s) => (
          <div key={s.key} className="bt-total">
            <i style={{ background: s.color }} aria-hidden />
            <span>{s.label}</span>
            <b>{usd(T[s.key])}</b>
          </div>
        ))}
        <div className="bt-total muted">
          <i className="bt-budget-swatch" aria-hidden />
          <span>Budget at invoice-day rates</span>
          <b>{usd(T.budget)}</b>
        </div>
      </div>

      <details className="bt-table-wrap" open={rows.length <= 12}>
        <summary>Payment by payment</summary>
        <div className="bt-table-scroll">
          <table className="bt-table">
            <thead>
              <tr>
                <th>Paid on</th>
                <th>{cur}</th>
                <th>Budget</th>
                <th>Bank</th>
                <th>Stellar only</th>
                <th>4ward</th>
                <th>Protection paid</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.date + x.amount}>
                  <td>{x.date}</td>
                  <td>{x.amount.toLocaleString('en-US')}</td>
                  <td>{usd(x.budget)}</td>
                  <td>{usd(x.bank)}</td>
                  <td>{usd(x.stellar)}</td>
                  <td>
                    <b>{usd(x.ours)}</b>
                  </td>
                  <td className={x.hedgePnl >= 0 ? 'pos' : 'neg'}>
                    {x.hedgePnl >= 0 ? '+' : ''}
                    {usd(x.hedgePnl)}
                    {x.capped ? ' ·cap' : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <div className="bt-foot">
        <p className="muted small">
          Assumptions: bank = rate of the payment day + {pct(a.bankMarkup)} markup + {usd(a.swiftFee)} per wire. Stellar = same rate
          via the DEX ({pct(a.dexSpread, 1)}). 4ward = forward rate locked {a.horizonDays} days before, + {pct(a.spread)} spread,
          protection ±{pct(a.cap, 0)} (beyond it you take the move{capped ? `: ${capped} payment${capped > 1 ? 's' : ''} hit the cap` : ''}),
          plus the yield forgone on the margin. Rates: ECB reference rates (Frankfurter){cur === 'ARS' ? ', Banco Nación official dollar (ArgentinaDatos)' : ''}.
          {r.skipped.length > 0 && ` ${r.skipped.length} payment${r.skipped.length > 1 ? 's' : ''} skipped (no rate on that date).`} Past rates, not a
          promise of future results.
        </p>
        <button className="btn btn-primary btn-enter" onClick={() => go('/protect/hedge')}>
          Hedge your next invoice <span aria-hidden>→</span>
        </button>
      </div>
    </div>
  )
}

/** Un seul paiement : trois barres horizontales, plus le budget en repère. */
function Bars({ row }: { row: Row }) {
  const max = Math.max(row.bank, row.stellar, row.ours, row.budget) * 1.08
  return (
    <div className="bt-bars">
      {SERIES.map((s) => (
        <div key={s.key} className="bt-bar">
          <span>{s.label}</span>
          <div className="bt-bar-track">
            <div className="bt-bar-fill" style={{ width: `${(row[s.key] / max) * 100}%`, background: s.color }} />
            <i className="bt-bar-budget" style={{ left: `${(row.budget / max) * 100}%` }} title="Budget at invoice-day rate" />
          </div>
          <b>{usd(row[s.key])}</b>
        </div>
      ))}
    </div>
  )
}

/** Courbes : coût cumulé, ou écart au budget paiement par paiement. Survol : réticule et infobulle. */
function Chart({ rows, view }: { rows: Row[]; view: View }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(640)
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const H = 280
  const m = { l: 56, r: 96, t: 14, b: 28 }
  const iw = w - m.l - m.r
  const ih = H - m.t - m.b
  const vals = useMemo(() => {
    const out: Record<SeriesKey, number[]> = { bank: [], stellar: [], ours: [] }
    const acc = { bank: 0, stellar: 0, ours: 0 }
    for (const x of rows)
      for (const s of SERIES) {
        if (view === 'cumulative') {
          acc[s.key] += x[s.key]
          out[s.key].push(acc[s.key])
        } else out[s.key].push(x[s.key] - x.budget)
      }
    return out
  }, [rows, view])
  const all = SERIES.flatMap((s) => vals[s.key])
  let lo = view === 'cumulative' ? 0 : Math.min(0, ...all)
  let hi = Math.max(0, ...all)
  const pad = (hi - lo) * 0.08 || 1
  hi += pad
  if (view === 'surprise') lo -= pad
  const t0 = Date.parse(rows[0].date)
  const t1 = Date.parse(rows[rows.length - 1].date)
  const x = (i: number) => m.l + ((Date.parse(rows[i].date) - t0) / (t1 - t0 || 1)) * iw
  const y = (v: number) => m.t + (1 - (v - lo) / (hi - lo)) * ih
  // graduations : 4 valeurs rondes, et des années / mois en abscisse
  const step = niceStep((hi - lo) / 4)
  const yTicks: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) yTicks.push(v)
  // une date tous les ~70 px au plus (sur mobile, on en saute)
  const allX = timeTicks(rows[0].date, rows[rows.length - 1].date)
  const keep = Math.ceil(allX.length / Math.max(1, Math.floor(iw / 70)))
  const xTicks = allX.filter((_, i) => i % keep === 0)
  // étiquettes de fin écartées si elles se chevauchent
  const ends = SERIES.map((s) => ({ s, y: y(vals[s.key][rows.length - 1]) })).sort((a, b) => a.y - b.y)
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14

  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - r.left + m.l
    let best = 0
    for (let i = 1; i < rows.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i
    setHover(best)
  }

  return (
    <div className="bt-chart" ref={wrap}>
      <div className="bt-legend">
        {SERIES.map((s) => (
          <span key={s.key}>
            <i style={{ background: s.color }} aria-hidden />
            {s.label}
          </span>
        ))}
      </div>
      <svg width={w} height={H} role="img" aria-label={view === 'cumulative' ? 'Cumulative cost per scenario' : 'Gap to budget per payment'}>
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={m.l + iw} y1={y(v)} y2={y(v)} className={v === 0 ? 'bt-zero' : 'bt-grid'} />
            <text x={m.l - 8} y={y(v)} className="bt-axis" textAnchor="end" dominantBaseline="middle">
              {usdShort(v)}
            </text>
          </g>
        ))}
        {xTicks.map((d) => {
          const px = m.l + ((Date.parse(d.date) - t0) / (t1 - t0 || 1)) * iw
          return (
            <text key={d.date} x={px} y={H - 8} className="bt-axis" textAnchor="middle">
              {d.label}
            </text>
          )
        })}
        {SERIES.map((s) => (
          <path
            key={s.key}
            d={vals[s.key].map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')}
            fill="none"
            stroke={s.color}
            strokeWidth={s.key === 'ours' ? 3 : 1.75}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {ends.map(({ s, y: ey }) => (
          <text key={s.key} x={m.l + iw + 8} y={ey} className="bt-end" dominantBaseline="middle">
            {s.label}
          </text>
        ))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={m.t} y2={m.t + ih} className="bt-cross" />
            {SERIES.map((s) => (
              <circle key={s.key} cx={x(hover)} cy={y(vals[s.key][hover])} r={4.5} fill={s.color} stroke="#fbf8f1" strokeWidth={2} />
            ))}
          </g>
        )}
        <rect x={m.l} y={m.t} width={iw} height={ih} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
      </svg>
      {hover !== null && (
        <div className="bt-tip" style={{ left: Math.min(x(hover) + 12, w - 190), top: m.t + 4 }}>
          <p className="bt-tip-date">
            {rows[hover].date} · {rows[hover].amount.toLocaleString('en-US')}
          </p>
          {SERIES.map((s) => (
            <p key={s.key}>
              <i style={{ background: s.color }} aria-hidden />
              <span>{s.label}</span>
              <b>{usd(vals[s.key][hover])}</b>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

function niceStep(raw: number) {
  const p = 10 ** Math.floor(Math.log10(raw || 1))
  const f = raw / p
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** Graduations de dates : années si la période est longue, sinon trimestres ou mois. */
function timeTicks(a: string, b: string) {
  const days = (Date.parse(b) - Date.parse(a)) / 86_400_000
  const stepM = days > 900 ? 12 : days > 400 ? 6 : days > 150 ? 3 : 1
  const out: { date: string; label: string }[] = []
  const d = new Date(`${a.slice(0, 7)}-01T00:00:00Z`)
  d.setUTCMonth(Math.ceil(d.getUTCMonth() / stepM) * stepM)
  while (iso(d) <= b) {
    if (iso(d) >= a) out.push({ date: iso(d), label: stepM >= 12 ? `${d.getUTCFullYear()}` : `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}` })
    d.setUTCMonth(d.getUTCMonth() + stepM)
  }
  return out
}
