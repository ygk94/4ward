// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Petites illustrations animées à droite des étapes (How it works côté entreprise, How it earns côté
// investisseur). Du SVG au trait, couleur de l'espace (currentColor) ; les animations sont en CSS (index.css,
// « Illustrations des étapes ») et partent quand l'étape apparaît à l'écran (classe `in` posée par useReveal).
// Sous chaque illustration, une flèche se trace jusqu'à l'étape suivante dès que celle-ci apparaît.
// Classes : d = trait qui se dessine, grow = ligne qui s'allonge, pop = rebond d'apparition, fade = fondu ;
// les autres (shackle, coin-drop…) ont leur propre mouvement. `--d` = retard de chaque morceau.
import type { CSSProperties, ReactNode } from 'react'
import { isLand } from './landMask'

export type StepKind = 'invoice' | 'lock' | 'wallet' | 'settle' | 'supply' | 'fee' | 'payout'

const at = (s: number) => ({ '--d': `${s}s` }) as CSSProperties

/** Hexagone pointe en haut (comme le pool de l'accueil) ; `top` / `bottom` = sa moitié haute ou basse. */
function hex(cx: number, cy: number, r: number, half?: 'top' | 'bottom') {
  const w = r * Math.cos(Math.PI / 6)
  const [t, b, ul, ll] = [cy - r, cy + r, cy - r / 2, cy + r / 2]
  if (half === 'top') return `M${cx} ${t}L${cx + w} ${ul}V${cy}H${cx - w}V${ul}Z`
  if (half === 'bottom') return `M${cx - w} ${cy}H${cx + w}V${ll}L${cx} ${b}L${cx - w} ${ll}Z`
  return `M${cx} ${t}L${cx + w} ${ul}V${ll}L${cx} ${b}L${cx - w} ${ll}V${ul}Z`
}

/**
 * Globe en points (étape « Businesses hedge ») : même rendu que le globe de la Parity Orbit (accueil), vu depuis
 * l'Atlantique : grille régulière dans le disque, chaque point prend la couleur du lieu sous lui (terre plus marquée).
 */
const GLOBE = { cx: 70, cy: 40, r: 32, rows: 15 }
const GLOBE_DOTS: { x: number; y: number; land: boolean }[] = []
{
  const RAD = Math.PI / 180
  const [cp, sp] = [Math.cos(6 * RAD), Math.sin(6 * RAD)]
  const [cl, sl] = [Math.cos(-45 * RAD), Math.sin(-45 * RAD)]
  for (let r = 0; r < GLOBE.rows; r++)
    for (let c = 0; c < GLOBE.rows; c++) {
      const px = ((c + 0.5) / GLOBE.rows) * 2 - 1
      const py = 1 - ((r + 0.5) / GLOBE.rows) * 2
      const rho = Math.hypot(px, py)
      if (rho > 1) continue
      const z = Math.sqrt(1 - rho * rho)
      const y1 = py * cp + z * sp
      const z1 = -py * sp + z * cp
      const lat = Math.asin(Math.max(-1, Math.min(1, y1))) / RAD
      const lon = Math.atan2(px * cl + z1 * sl, -px * sl + z1 * cl) / RAD
      GLOBE_DOTS.push({ x: GLOBE.cx + px * GLOBE.r, y: GLOBE.cy - py * GLOBE.r, land: isLand(lat, lon) })
    }
}

function Art({ kind, last, children }: { kind: StepKind; last?: boolean; children: ReactNode }) {
  return (
    <div className={`step-art art-${kind}`} aria-hidden>
      <svg viewBox="0 0 140 100" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
      {!last && <i className="step-link" />}
    </div>
  )
}

/** Illustration d'une étape ; `last` = pas de flèche vers une étape suivante. */
export function StepArt({ kind, last }: { kind: StepKind; last?: boolean }) {
  switch (kind) {
    // Entreprise 01 : la facture se remplit, puis la devise s'affiche
    case 'invoice':
      return (
        <Art kind={kind} last={last}>
          <path className="d" pathLength={1} style={at(0.2)} d="M46 10h38l12 12v66a4 4 0 0 1-4 4H46a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" />
          <path className="d" pathLength={1} style={at(0.55)} d="M84 10v12h12" />
          <line className="grow" style={at(0.7)} x1="52" y1="36" x2="80" y2="36" />
          <line className="grow" style={at(0.82)} x1="52" y1="46" x2="88" y2="46" />
          <line className="grow" style={at(0.94)} x1="52" y1="56" x2="74" y2="56" />
          <g className="pop" style={at(1.15)}>
            <rect x="52" y="66" width="34" height="15" rx="4" fill="currentColor" fillOpacity="0.14" stroke="none" />
            <text x="69" y="76.5" textAnchor="middle" className="art-text" stroke="none" fill="currentColor">
              MXN
            </text>
          </g>
        </Art>
      )
    // Entreprise 02 : le cours s'agite, le cadenas se ferme d'un coup, le cours repart à plat
    case 'lock':
      return (
        <Art kind={kind} last={last}>
          <path className="d" pathLength={1} style={at(0.2)} d="M6 62l7-9 7 7 7-12 7 9 6-4" />
          <g className="pop" style={at(0.5)}>
            <rect x="52" y="46" width="36" height="30" rx="6" fill="currentColor" fillOpacity="0.12" />
            <circle cx="70" cy="59" r="3" fill="currentColor" stroke="none" />
            <path d="M70 61v6" />
          </g>
          <path className="shackle" style={at(0.75)} d="M58 46v-9a12 12 0 0 1 24 0v9" />
          <circle className="pulse" style={at(1.05)} cx="70" cy="61" r="22" strokeWidth="1.5" />
          <path className="d" pathLength={1} style={at(1.15)} strokeWidth="3" d="M94 61h40" />
        </Art>
      )
    // Entreprise 03 : le dépôt tombe dans le wallet, coche de signature
    case 'wallet':
      return (
        <Art kind={kind} last={last}>
          <path className="d" pathLength={1} style={at(0.2)} d="M36 36h64a6 6 0 0 1 6 6v38a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V42a6 6 0 0 1 6-6z" />
          <path className="d" pathLength={1} style={at(0.5)} d="M106 52H90a7 7 0 0 0 0 14h16" />
          <g className="coin-drop" style={at(0.75)}>
            <circle cx="68" cy="12" r="9" fill="currentColor" fillOpacity="0.14" />
            <path d="M68 7v10M65 9.5h4.5a2 2 0 0 1 0 4H66.5a2 2 0 0 0 0 4H71" strokeWidth="1.4" />
          </g>
          <g className="pop" style={at(1.25)}>
            <circle cx="112" cy="30" r="11" fill="currentColor" stroke="none" />
          </g>
          <path className="d tick" pathLength={1} style={at(1.45)} d="M107 30l4 4 7-8" />
        </Art>
      )
    // Entreprise 04 : la date se coche, puis le paiement part chez le fournisseur
    case 'settle':
      return (
        <Art kind={kind} last={last}>
          <path className="d" pathLength={1} style={at(0.2)} d="M20 24h44a4 4 0 0 1 4 4v46a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4V28a4 4 0 0 1 4-4z" />
          <path className="d" pathLength={1} style={at(0.45)} d="M16 38h52M30 18v10M54 18v10" />
          <path className="d" pathLength={1} style={at(0.8)} strokeWidth="2.6" d="M30 58l7 7 13-14" />
          <path className="d" pathLength={1} style={at(0.5)} d="M104 80V50l15-11 15 11v30z" />
          <path className="d" pathLength={1} style={at(0.7)} d="M114 80v-12h10v12" />
          <path className="fade" style={at(1.9)} d="M104 80V50l15-11 15 11v30z" fill="currentColor" fillOpacity="0.16" stroke="none" />
          <g className="coin-travel" style={at(1.1)}>
            <circle cx="76" cy="62" r="7" fill="currentColor" fillOpacity="0.16" />
            <path d="M76 58.5v7" strokeWidth="1.4" />
          </g>
        </Art>
      )
    // Investisseur 01 : le pool (hexagone plein, Dynamic au-dessus, Safe en dessous) ; trois pièces USDC y tombent
    // et il grossit à chaque arrivée (comme le pool de la Parity Orbit, sur l'accueil)
    case 'supply':
      return (
        <Art kind={kind} last={last}>
          <g className="pop" style={at(0.2)}>
            <g className="pool-grow" style={at(0.7)}>
              <path d={hex(70, 58, 32, 'top')} fill="currentColor" fillOpacity="0.85" stroke="none" />
              <path d={hex(70, 58, 32, 'bottom')} fill="currentColor" fillOpacity="0.3" stroke="none" />
              <path d={hex(70, 58, 32)} stroke="var(--bg-2)" strokeWidth="1.5" />
              <path d="M42.3 58h55.4" stroke="var(--bg-2)" strokeWidth="1.5" />
              <text x="70" y="50" textAnchor="middle" className="art-text" stroke="none" fill="var(--bg-2)">
                Dynamic
              </text>
              <text x="70" y="72" textAnchor="middle" className="art-text" stroke="none" fill="currentColor">
                Safe
              </text>
            </g>
          </g>
          {[0.6, 1.0, 1.4].map((d) => (
            <g key={d} className="coin-drop" style={at(d)}>
              <circle cx="70" cy="6" r="6" fill="var(--bg-2)" />
              <path d="M70 3v6" strokeWidth="1.4" />
            </g>
          ))}
        </Art>
      )
    // Investisseur 02 : sur le globe en points, une couverture USD / MXN se trace (bleu), puis le pool, en dessous,
    // l'adosse : un fil le relie à l'arc, qui passe au violet
    case 'fee':
      return (
        <Art kind={kind} last={last}>
          <g className="fade" style={at(0.15)}>
            {GLOBE_DOTS.map(({ x, y, land }, n) => (
              <circle key={n} cx={x} cy={y} r={land ? 1.5 : 1.1} fill="currentColor" fillOpacity={land ? 0.55 : 0.14} stroke="none" />
            ))}
          </g>
          <path className="pop" style={at(0.3)} d={hex(70, 86, 12)} fill="currentColor" stroke="none" />
          <path className="d" pathLength={1} style={at(0.55)} d="M50 38Q66 6 86 44" stroke="var(--blue)" strokeWidth="1.8" />
          <path className="fade" style={at(1.0)} d="M70 75L68 26" strokeDasharray="2 4" strokeWidth="1.4" />
          <path className="d" pathLength={1} style={at(1.25)} d="M50 38Q66 6 86 44" strokeWidth="2.4" />
          <circle className="pop" style={at(0.45)} cx="50" cy="38" r="3" fill="currentColor" stroke="none" />
          <circle className="pop" style={at(0.5)} cx="86" cy="44" r="3" fill="currentColor" stroke="none" />
          <text className="fade art-text" style={at(0.6)} x="44" y="41" textAnchor="end" stroke="none" fill="currentColor">
            USD
          </text>
          <text className="fade art-text" style={at(0.65)} x="92" y="47" textAnchor="start" stroke="none" fill="currentColor">
            MXN
          </text>
        </Art>
      )
    // Investisseur 03 : à l'échéance, la commission « +0.5% » revient de la couverture vers le pool, qui grossit
    // d'un cran ; le prix de la part monte
    case 'payout':
      return (
        <Art kind={kind} last={last}>
          <path className="fade" style={at(0.15)} d="M86 34Q104 6 126 30" strokeDasharray="2 4" strokeWidth="1.4" />
          <g className="pop" style={at(0.25)}>
            <g className="pool-bump" style={at(1.35)}>
              <path d={hex(44, 54, 20)} fill="currentColor" fillOpacity="0.85" stroke="none" />
            </g>
          </g>
          <g className="fee-return" style={at(0.6)}>
            <rect x="90" y="20" width="30" height="14" rx="7" fill="var(--bg-2)" />
            <text x="105" y="30" textAnchor="middle" className="art-text" stroke="none" fill="currentColor">
              +0.5%
            </text>
          </g>
          <path className="fade" style={at(1.5)} d="M84 82h48" strokeWidth="1.2" />
          <path className="d" pathLength={1} style={at(1.6)} strokeWidth="2.2" d="M84 76l11-3 9 2 11-8 15-10" />
          <circle className="pop" style={at(2.1)} cx="130" cy="57" r="3" fill="currentColor" stroke="none" />
          <text className="fade art-text" style={at(2.0)} x="108" y="94" textAnchor="middle" stroke="none" fill="currentColor">
            1.00 → 1.02
          </text>
          <text className="fade art-text" style={at(1.9)} x="84" y="66" textAnchor="start" stroke="none" fill="currentColor">
            share
          </text>
        </Art>
      )
  }
}
