// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Deuxième écran de l'accueil : le choix du côté, en écran coupé en deux. À gauche (bleu) les entreprises,
// sur un cours de change qui se fige ; à droite (violet) les investisseurs, sur le pool qui adosse les couvertures. Même poids des deux
// côtés au repos ; au survol, une moitié s'élargit et l'autre s'efface. Toute la moitié mène à son espace ; le bouton
// reste là pour le clavier (et sert de point de départ quand il glisse dans la barre du haut, cf. Dock).
import { go, type Route } from '../shared/router'
import { useReveal } from '../shared/useReveal'
import { SplitBackdrop } from './SplitBackdrops'

type Side = {
  tone: 'sme' | 'lp'
  tag: string
  title: [string, string]
  pitch: string
  facts: [string, string][]
  cta: string
  to: Route
}

const SIDES: Side[] = [
  {
    tone: 'sme',
    tag: 'For businesses',
    title: ['I need', 'protection'],
    pitch: 'You pay a supplier in another currency, later. Lock today’s rate now.',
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
    tag: 'For investors',
    title: ['I want', 'to earn'],
    pitch: 'Back the hedges with USDC, at the risk level you choose, and earn a fee on each one.',
    facts: [
      ['0.5%', 'per hedge'],
      ['2', 'risk levels'],
      ['0', 'credit risk'],
    ],
    cta: 'Start investing',
    to: '/invest',
  },
]

function Half({ side }: { side: Side }) {
  const { tone, tag, title, pitch, facts, cta, to } = side
  return (
    <article className={`split-half ${tone}`} onClick={() => go(to)}>
      <SplitBackdrop kind={tone === 'sme' ? 'fx' : 'pool'} />
      <div className="split-copy">
        <p className="split-tag reveal">{tag}</p>
        <h3 className="split-title reveal">
          <span>{title[0]}</span>
          <span>{title[1]}</span>
        </h3>
        <p className="split-pitch reveal">{pitch}</p>
        <ul className="split-facts reveal">
          {facts.map(([k, l]) => (
            <li key={l}>
              <b>{k}</b>
              <span>{l}</span>
            </li>
          ))}
        </ul>
        <button
          className="btn btn-primary btn-enter split-btn reveal"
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

export function SplitChoice() {
  const root = useReveal<HTMLElement>()
  return (
    <section className="split" id="choose" aria-labelledby="split-title" ref={root}>
      <header className="choose-head">
        <p className="section-num reveal">Two sides, one vault</p>
        <h2 id="split-title" className="big reveal">
          Which side are you on?
        </h2>
      </header>
      <div className="split-halves">
        <Half side={SIDES[0]} />
        <span className="split-or reveal" aria-hidden>
          or
        </span>
        <Half side={SIDES[1]} />
      </div>
    </section>
  )
}
