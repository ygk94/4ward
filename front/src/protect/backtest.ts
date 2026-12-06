// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Backtest des paiements d'une entreprise : ce que chaque paiement en devise lui aurait coûté en USD,
// de trois façons, sur les vrais cours historiques.
// - Banque : cours du jour du paiement + marge de change bancaire + frais SWIFT fixes (2 à 5 jours).
// - Stellar seul : cours du jour du paiement, path payment sur le DEX (petit écart), quelques secondes, pas de protection.
// - 4ward : le jour de la facture, taux à terme bloqué (+ spread du pool) avec une protection plafonnée ±cap ; au jour
//   du paiement, la PME paie le fournisseur via Stellar et la couverture lui verse (ou lui prend) l'écart, dans la
//   limite de la marge. On compte aussi le rendement perdu sur la marge déposée.
// Cours : BCE via Frankfurter (MXN, BRL, EUR), dollar officiel Banco Nación via ArgentinaDatos (ARS), lus en direct.
// Hypothèses de prix : README (« Ce que paie la PME ») et scripts/rates.snapshot. Ce sont des ordres de grandeur.

export const BT_CURRENCIES = ['MXN', 'BRL', 'EUR', 'ARS'] as const
export type BtCurrency = (typeof BT_CURRENCIES)[number]

/** Taux d'intérêt annuels (scripts/rates.snapshot) : donnent le taux à terme, comme le contrat. */
export const ANNUAL_RATE: Record<'USD' | BtCurrency, number> = { USD: 0.036, MXN: 0.0555, BRL: 0.1148, EUR: 0.021, ARS: 0.22 }

export interface Assumptions {
  /** Marge de change de la banque sur le cours du jour (fraction). */
  bankMarkup: number
  /** Frais fixes par virement international (USD). */
  swiftFee: number
  /** Écart du path payment sur le DEX Stellar (fraction). */
  dexSpread: number
  /** Spread du pool 4ward (fraction). */
  spread: number
  /** Bande de protection (fraction) : couverture et perte maximale. */
  cap: number
  /** Jours entre la facture (couverture ouverte) et le paiement. */
  horizonDays: number
}

export const DEFAULT_ASSUMPTIONS: Assumptions = { bankMarkup: 0.025, swiftFee: 35, dexSpread: 0.001, spread: 0.005, cap: 0.1, horizonDays: 90 }

export interface Payment {
  /** Date du paiement (AAAA-MM-JJ). */
  date: string
  /** Montant dans la devise. */
  amount: number
}

/** Cours quotidiens : unités de devise pour 1 USD, dates triées. */
export interface Series {
  dates: string[]
  perUsd: number[]
}

// ---------- cours ----------

const cache = new Map<string, Promise<Series>>()

async function fetchEcb(cur: Exclude<BtCurrency, 'ARS'>, from: string, to: string): Promise<Series> {
  const r = await fetch(`https://api.frankfurter.dev/v1/${from}..${to}?base=USD&symbols=${cur}`)
  if (!r.ok) throw new Error(`ECB rates unavailable (${r.status})`)
  const j = (await r.json()) as { rates: Record<string, Record<string, number>> }
  const dates = Object.keys(j.rates).sort()
  return { dates, perUsd: dates.map((d) => j.rates[d][cur]) }
}

async function fetchArs(): Promise<Series> {
  const r = await fetch('https://api.argentinadatos.com/v1/cotizaciones/dolares/oficial')
  if (!r.ok) throw new Error(`ARS rates unavailable (${r.status})`)
  const j = (await r.json()) as { compra: number; venta: number; fecha: string }[]
  const rows = j.filter((x) => x.compra > 0 && x.venta > 0).sort((a, b) => a.fecha.localeCompare(b.fecha))
  return { dates: rows.map((x) => x.fecha), perUsd: rows.map((x) => (x.compra + x.venta) / 2) }
}

/** Cours d'une devise couvrant [from, to] (gardés en mémoire le temps de la visite). */
export function loadSeries(cur: BtCurrency, from: string, to: string): Promise<Series> {
  const key = cur === 'ARS' ? 'ARS' : `${cur}:${from}:${to}`
  let p = cache.get(key)
  if (!p) {
    p = cur === 'ARS' ? fetchArs() : fetchEcb(cur, from, to)
    p.catch(() => cache.delete(key))
    cache.set(key, p)
  }
  return p
}

/** Cours (USD par unité) au dernier jour publié ≤ date, à 7 jours près ; null s'il n'y en a pas. */
export function usdPerUnit(s: Series, date: string): number | null {
  let lo = 0
  let hi = s.dates.length - 1
  let found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (s.dates[mid] <= date) {
      found = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  if (found < 0 || daysBetween(s.dates[found], date) > 7) return null
  return 1 / s.perUsd[found]
}

// ---------- dates ----------

export const iso = (d: Date) => d.toISOString().slice(0, 10)
export const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return iso(d)
}
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)

/** Paiements récurrents du même jour du mois, de `start` à `end` inclus (mensuel = 1, trimestriel = 3). */
export function recurring(amount: number, start: string, end: string, everyMonths: number): Payment[] {
  const out: Payment[] = []
  const s = new Date(`${start}T00:00:00Z`)
  for (let i = 0; i < 600; i++) {
    const d = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + i * everyMonths, 1))
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
    d.setUTCDate(Math.min(s.getUTCDate(), last))
    const date = iso(d)
    if (date > end) break
    out.push({ date, amount })
  }
  return out
}

/**
 * Séparateur seul suivi de groupes de 3 chiffres : des milliers (« 1,500 », « 2.000 », « 12.345.678 »). Pas si le nombre
 * commence par 0 (« 0,500 » = 0,5). Un montant de paiement à 3 décimales n'existe pas en pratique.
 */
const THOUSANDS = (sep: ',' | '.') => new RegExp(`^[1-9]\\d{0,2}(\\${sep}\\d{3})+$`)

/** Montant tel qu'on le tape ou le colle (« 100 000 », « 100,000.50 », « 100000,5 », « 2.000 »). */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/[\s '’]/g, '').replace(/[^\d.,-]/g, '')
  if (!s) return null
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma >= 0 && lastDot >= 0) {
    // le dernier séparateur est la décimale, l'autre sépare les milliers
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  } else if (lastComma >= 0) {
    s = THOUSANDS(',').test(s) ? s.replace(/,/g, '') : s.replace(',', '.')
  } else if (THOUSANDS('.').test(s)) s = s.replace(/\./g, '') // « 2.000 » (tableur français) = 2 000, comme « 2,000 »
  const n = Number(s)
  return Number.isFinite(n) && n > 0 ? n : null
}

/** Ordre des dates à barres ou à points : jour/mois/année (Europe, Amérique latine) ou mois/jour/année (États-Unis). */
export type DateOrder = 'dmy' | 'mdy'

const SLASH_DATE = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/

/** Date AAAA-MM-JJ, ou JJ/MM/AAAA et JJ.MM.AAAA (MM/JJ/AAAA si `order` = 'mdy'). Refuse les jours qui n'existent pas. */
export function parseDate(raw: string, order: DateOrder = 'dmy'): string | null {
  const t = raw.trim()
  const isoM = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t)
  const slM = SLASH_DATE.exec(t)
  const ymd = isoM ? [isoM[1], isoM[2], isoM[3]] : slM ? (order === 'mdy' ? [slM[3], slM[1], slM[2]] : [slM[3], slM[2], slM[1]]) : null
  if (!ymd) return null
  const [y, m, d] = ymd.map(Number)
  // le 31/02 donnerait le 2 ou 3 mars : on vérifie que le jour existe dans ce mois
  const check = new Date(Date.UTC(y, m - 1, d))
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null
  return `${ymd[0]}-${ymd[1].padStart(2, '0')}-${ymd[2].padStart(2, '0')}`
}

const DATE_IN_LINE = /\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/.]\d{1,2}[/.]\d{4}/

/**
 * Ordre des dates à barres d'une liste, déduit des dates elles-mêmes : un premier nombre au-delà de 12 = jour/mois,
 * un deuxième au-delà de 12 = mois/jour. `null` s'il n'y a pas de date à barres ; `ambiguous` si rien ne permet de
 * trancher (toutes les dates ont jour et mois ≤ 12) : on lit alors jour/mois et on laisse l'utilisateur basculer.
 */
export function detectDateOrder(text: string): { order: DateOrder; ambiguous: boolean } | null {
  let [dmy, mdy, any] = [false, false, false]
  for (const line of text.split(/\r?\n/)) {
    const m = DATE_IN_LINE.exec(line)
    const s = m && SLASH_DATE.exec(m[0])
    if (!s) continue
    any = true
    if (+s[1] > 12) dmy = true
    if (+s[2] > 12) mdy = true
  }
  if (!any) return null
  return { order: mdy && !dmy ? 'mdy' : 'dmy', ambiguous: dmy === mdy }
}

/** Liste collée depuis un tableur : une ligne par paiement, une date et un montant, dans n'importe quel ordre. */
export function parseList(text: string, order: DateOrder = 'dmy'): { payments: Payment[]; errors: number[] } {
  const payments: Payment[] = []
  const errors: number[] = []
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return
    const m = DATE_IN_LINE.exec(line)
    const date = m ? parseDate(m[0], order) : null
    // le montant : ce qui reste une fois la date retirée, séparateurs de colonnes compris
    const amount = m ? parseAmount(line.replace(m[0], ' ').replace(/^[\s;,]+|[\s;,]+$/g, '')) : null
    if (date && amount) payments.push({ date, amount })
    else if (/\d/.test(line)) errors.push(i + 1) // une ligne sans chiffre est un en-tête
  })
  payments.sort((x, y) => x.date.localeCompare(y.date))
  return { payments, errors }
}

// ---------- calcul ----------

export interface Row extends Payment {
  invoiceDate: string
  /** USD par unité, jour de la facture et jour du paiement. */
  spotInvoice: number
  spotPay: number
  /** Taux bloqué par 4ward (USD par unité, spread compris). */
  locked: number
  bank: number
  stellar: number
  ours: number
  /** Coût prévu le jour de la facture, au cours de ce jour-là (le budget). */
  budget: number
  /** Ce que la couverture a versé (+) ou pris (−) au règlement. */
  hedgePnl: number
  /** Le cours est sorti de la bande : la protection a été plafonnée. */
  capped: boolean
}

export interface Result {
  rows: Row[]
  skipped: Payment[]
  totals: { bank: number; stellar: number; ours: number; budget: number; fees: number }
}

export function backtest(payments: Payment[], cur: BtCurrency, s: Series, a: Assumptions): Result {
  const t = a.horizonDays / 365
  const fwd = (1 + ANNUAL_RATE.USD * t) / (1 + ANNUAL_RATE[cur] * t)
  const rows: Row[] = []
  const skipped: Payment[] = []
  for (const p of payments) {
    const invoiceDate = addDays(p.date, -a.horizonDays)
    const si = usdPerUnit(s, invoiceDate)
    const sp = usdPerUnit(s, p.date)
    if (si === null || sp === null) {
      skipped.push(p)
      continue
    }
    const market = p.amount * sp
    const notional = p.amount * si * fwd // taux à terme du jour de la facture
    const capN = notional * a.cap
    // la couverture verse l'écart si la devise a monté, le prend si elle a baissé, dans la limite de la marge
    const hedgePnl = Math.max(-capN, Math.min(capN, market - notional))
    const stellar = market * (1 + a.dexSpread)
    rows.push({
      ...p,
      invoiceDate,
      spotInvoice: si,
      spotPay: sp,
      locked: si * fwd * (1 + a.spread),
      bank: market * (1 + a.bankMarkup) + a.swiftFee,
      stellar,
      ours: stellar - hedgePnl + notional * a.spread + capN * ANNUAL_RATE.USD * t,
      budget: p.amount * si,
      hedgePnl,
      capped: Math.abs(market - notional) > capN,
    })
  }
  const sum = (f: (r: Row) => number) => rows.reduce((x, r) => x + f(r), 0)
  return {
    rows,
    skipped,
    totals: {
      bank: sum((r) => r.bank),
      stellar: sum((r) => r.stellar),
      ours: sum((r) => r.ours),
      budget: sum((r) => r.budget),
      fees: rows.length * a.swiftFee,
    },
  }
}

/** Écart-type d'une série (variabilité du « coût surprise » par rapport au budget). */
export function stdev(xs: number[]) {
  if (xs.length < 2) return 0
  const m = xs.reduce((a, b) => a + b, 0) / xs.length
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1))
}
