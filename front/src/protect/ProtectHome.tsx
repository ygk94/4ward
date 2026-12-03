// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Espace « Get protected », premier onglet : ce que l'entreprise obtient et comment se passe une couverture,
// avec l'accès direct à la page de trade et aux couvertures déjà ouvertes.
import { HowSteps, SmeCards } from '../home/pitch'
import { go, goSection } from '../shared/router'
import { useReveal } from '../shared/useReveal'
import { FxLock } from '../visual/FxLock'

export function ProtectHome() {
  const root = useReveal()
  return (
    <div className="space-page protect-home" ref={root}>
      <section className="space-hero">
        <p className="section-num reveal">Get protected · for businesses</p>
        <FxLock className="fx-lock-xl reveal" />
        <h1 className="big reveal">Lock it. Cap it. Forget it.</h1>
        <p className="lede reveal">
          You owe a supplier in a foreign currency. Lock the rate today: on the due date your supplier receives exactly
          their amount, and your loss is capped by the protection you choose.
        </p>
        <div className="space-actions reveal">
          <button className="btn btn-primary btn-enter" onClick={() => go('/protect/hedge')}>
            Hedge an invoice <span aria-hidden>→</span>
          </button>
          <button className="btn btn-ghost btn-enter" onClick={() => go('/protect/backtest')}>
            Backtest your payments
          </button>
        </div>
      </section>

      <section className="space-block">
        <SmeCards />
      </section>

      <section className="space-block">
        <p className="section-num reveal">How it works</p>
        <HowSteps />
      </section>

      <section className="space-block space-end">
        <h2 className="big reveal">Ready when your next invoice is.</h2>
        <div className="space-actions reveal">
          <button className="btn btn-primary btn-enter" onClick={() => go('/protect/hedge')}>
            Hedge an invoice <span aria-hidden>→</span>
          </button>
          <button className="link" onClick={() => goSection('faq')}>
            Questions? Read the FAQ →
          </button>
        </div>
      </section>
    </div>
  )
}
