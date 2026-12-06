// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Petites illustrations animées à droite des étapes (How it works côté entreprise, How it earns côté
// investisseur). Du SVG au trait, couleur de l'espace (currentColor) ; les animations sont en CSS (index.css,
// « Illustrations des étapes ») et partent quand l'étape apparaît à l'écran (classe `in` posée par useReveal).
// Sous chaque illustration, une flèche se trace jusqu'à l'étape suivante dès que celle-ci apparaît.
// Classes : d = trait qui se dessine, grow = ligne qui s'allonge, pop = rebond d'apparition, fade = fondu ;
// les autres (shackle, coin-drop…) ont leur propre mouvement. `--d` = retard de chaque morceau.
import type { CSSProperties, ReactNode } from 'react'

export type StepKind = 'invoice' | 'lock' | 'wallet' | 'settle' | 'supply' | 'fee' | 'payout'

const at = (s: number) => ({ '--d': `${s}s` }) as CSSProperties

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
    // Investisseur 01 : le pool (deux niveaux, Safe en bas), une pièce USDC y tombe
    case 'supply':
      return (
        <Art kind={kind} last={last}>
          <path className="fade" style={at(0.55)} d="M40.6 64H99.4V75L70 92 40.6 75z" fill="currentColor" fillOpacity="0.16" stroke="none" />
          <path className="d" pathLength={1} style={at(0.2)} d="M70 24l29.4 17v34L70 92 40.6 75V41z" />
          <path className="d" pathLength={1} style={at(0.5)} d="M40.6 64H99.4" />
          <text className="fade art-text" style={at(0.7)} x="70" y="53" textAnchor="middle" stroke="none" fill="currentColor">
            Dynamic
          </text>
          <text className="fade art-text" style={at(0.75)} x="70" y="79" textAnchor="middle" stroke="none" fill="currentColor">
            Safe
          </text>
          <g className="coin-drop" style={at(1.0)}>
            <circle cx="70" cy="8" r="7" fill="currentColor" fillOpacity="0.16" />
            <path d="M70 4.5v7" strokeWidth="1.4" />
          </g>
          <circle className="pulse" style={at(1.45)} cx="70" cy="58" r="30" strokeWidth="1.5" />
        </Art>
      )
    // Investisseur 02 : une entreprise bloque un prix, sa commission de 0,5 % part vers le pool
    case 'fee':
      return (
        <Art kind={kind} last={last}>
          <g className="pop" style={at(0.2)}>
            <rect x="12" y="50" width="28" height="24" rx="5" fill="currentColor" fillOpacity="0.12" />
            <path d="M18 50v-7a8 8 0 0 1 16 0v7" />
          </g>
          <path className="d" pathLength={1} style={at(0.35)} d="M112 34l19 11v22l-19 11-19-11V45z" />
          <path className="fade" style={at(0.6)} d="M44 50Q68 18 90 44" strokeDasharray="3 5" strokeWidth="1.5" />
          <g className="fee-travel" style={at(0.9)}>
            <rect x="30" y="41" width="28" height="14" rx="7" fill="var(--bg-2)" />
            <text x="44" y="51" textAnchor="middle" className="art-text" stroke="none" fill="currentColor">
              0.5%
            </text>
          </g>
          <path className="fade" style={at(1.75)} d="M112 34l19 11v22l-19 11-19-11V45z" fill="currentColor" fillOpacity="0.18" stroke="none" />
        </Art>
      )
    // Investisseur 03 : le pool règle dans les deux sens, puis le prix de la part monte
    case 'payout':
      return (
        <Art kind={kind} last={last}>
          <path className="d" pathLength={1} style={at(0.2)} d="M38 28l21 12v24L38 76 17 64V40z" />
          <path className="d" pathLength={1} style={at(0.5)} d="M66 44h26M86 39l6 5-6 5" />
          <path className="d" pathLength={1} style={at(0.7)} d="M92 60H66M72 55l-6 5 6 5" />
          <path className="fade" style={at(0.9)} d="M100 84h34" strokeWidth="1.5" />
          <path className="d" pathLength={1} style={at(1.0)} strokeWidth="2.4" d="M100 78l10-7 9 3 14-17" />
          <circle className="pop" style={at(1.5)} cx="133" cy="57" r="3.5" fill="currentColor" stroke="none" />
        </Art>
      )
  }
}
