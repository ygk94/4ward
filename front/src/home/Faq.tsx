// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] FAQ en accordéon natif (<details>), donc accessible au clavier sans code (questions : faqData.ts).
// Chaque public a ses questions dans son espace (FaqList en bas de How it works et de How it earns) ; la FAQ de
// l'accueil ne garde que les questions communes.
import { go } from '../shared/router'
import { useReveal } from '../shared/useReveal'
import { GENERAL_QA, type QA } from './faqData'

/** Liste de questions en accordéon. */
export function FaqList({ items }: { items: QA[] }) {
  return (
    <div className="faq-list">
      {items.map((it) => (
        <details key={it.q} className="faq-item reveal">
          <summary>
            <span>{it.q}</span>
            <i aria-hidden />
          </summary>
          <p>{it.a}</p>
        </details>
      ))}
    </div>
  )
}

export function Faq() {
  const root = useReveal()
  return (
    <div className="faq" id="faq" ref={root}>
      <section className="faq-hero">
        <p className="section-num reveal">FAQ</p>
        <h2 className="big reveal">Questions, answered.</h2>
      </section>

      <section className="faq-group all solo">
        <FaqList items={GENERAL_QA} />
        <p className="faq-more reveal">
          Questions about hedging an invoice or supplying USDC are answered in each space:{' '}
          <button className="link" onClick={() => go('/protect')}>
            Get protected
          </button>{' '}
          ·{' '}
          <button className="link" onClick={() => go('/invest')}>
            Invest
          </button>
        </p>
      </section>

    </div>
  )
}
