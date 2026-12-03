// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Les deux portes d'entrée : se protéger (entreprise) ou investir (fournisseur de liquidité).
// Même gabarit et même poids des deux côtés ; seules la couleur (bleu / violet) et l'icône (cours figé / strates)
// changent. Au repos : icône, titre et bouton ; au survol, une phrase et trois chiffres se déplient. Toute la case est cliquable.
import type { ReactNode } from 'react'
import { go, type Route } from '../shared/router'
import { FxLock } from '../visual/FxLock'
import { Layers } from '../visual/Layers'

type Side = {
  tone: 'sme' | 'lp'
  icon: ReactNode
  tag: string
  title: string
  pitch: string
  facts: [string, string][]
  cta: string
  to: Route
}

const SIDES: Side[] = [
  {
    tone: 'sme',
    icon: <FxLock className="side-icon reveal" />,
    tag: 'For businesses',
    title: 'I need protection',
    pitch: 'Lock today’s FX rate for a payment you’ll make later.',
    facts: [
      ['~0.6%', 'all-in, 90 days'],
      ['5–20%', 'protection band'],
      ['0', 'credit line'],
    ],
    cta: 'Get protected',
    to: '/protect',
  },
  {
    tone: 'lp',
    icon: <Layers className="shield-xl side-icon reveal" />,
    tag: 'For investors',
    title: 'I want to earn',
    pitch: 'Back the hedges with USDC and earn a fee on each.',
    facts: [
      ['0.5%', 'per hedge'],
      ['2', 'tranches'],
      ['0', 'credit risk'],
    ],
    cta: 'Start investing',
    to: '/invest',
  },
]

function SideCard({ side }: { side: Side }) {
  const { tone, icon, tag, title, pitch, facts, cta, to } = side
  return (
    <article className={`side-card ${tone} reveal`} onClick={() => go(to)}>
      <div className="side-top">
        {icon}
        <span className="side-tag">{tag}</span>
      </div>
      <h3 className="side-title">{title}</h3>
      <div className="side-more-wrap">
        <div className="side-more-inner">
          <p className="side-pitch">{pitch}</p>
          <ul className="side-facts">
            {facts.map(([k, l]) => (
              <li key={l}>
                <b>{k}</b>
                <span>{l}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="side-actions">
        {/* le bouton reste pour le clavier ; le clic souris passe par toute la case */}
        <button
          className="btn btn-primary btn-enter"
          onClick={(e) => {
            e.stopPropagation()
            go(to)
          }}
        >
          {cta} <span aria-hidden>→</span>
        </button>
      </div>
    </article>
  )
}

export function SideCards({ className }: { className?: string }) {
  return (
    <div className={`sides-grid ${className ?? ''}`}>
      <SideCard side={SIDES[0]} />
      {/* apparaît avec les cases (sinon il flotte seul au rechargement) */}
      <span className="sides-or reveal" aria-hidden>
        or
      </span>
      <SideCard side={SIDES[1]} />
    </div>
  )
}
