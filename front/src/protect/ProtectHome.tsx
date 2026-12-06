// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Espace « Get protected », premier onglet : ce que l'entreprise obtient et comment se passe une couverture,
// avec l'accès direct à la page de trade et aux couvertures déjà ouvertes. Seule place des chiffres et des étapes
// côté entreprise (l'accueil ne les répète pas), avec un exemple chiffré et les questions des entreprises.
import { FaqList } from '../home/Faq'
import { SME_QA } from '../home/faqData'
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

      <section className="space-block">
        <p className="section-num reveal">An example</p>
        <h2 className="big reveal">1,000,000 pesos, due in 90 days.</h2>
        <p className="lede reveal">
          Locked price: <b>50,507 USDC</b>. Protection ±10%, so you deposit <b>5,051 USDC</b>. Here is what you pay in
          total on the due date, depending on where the peso ends up.
        </p>
        <div className="example-wrap reveal">
          <table className="example-table">
            <thead>
              <tr>
                <th>On the due date</th>
                <th>The supplier costs</th>
                <th>The pool</th>
                <th>You paid in total</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Peso 6% above the locked rate</td>
                <td className="num">53,537 USDC</td>
                <td>pays you 3,030</td>
                <td className="num total">50,507 USDC</td>
              </tr>
              <tr>
                <td>Peso 6% below the locked rate</td>
                <td className="num">47,477 USDC</td>
                <td>keeps 3,030 of your deposit</td>
                <td className="num total">50,507 USDC</td>
              </tr>
              <tr>
                <td>Peso 15% above, beyond your ±10%</td>
                <td className="num">58,083 USDC</td>
                <td>pays you 5,051, the maximum</td>
                <td className="num total">53,032 USDC</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="example-note reveal">
          Illustrative figures, rounded; the 0.5% fee is included in the locked price. Within your protection, the
          total never changes. To see it on your own past payments, use the{' '}
          <button className="link" onClick={() => go('/protect/backtest')}>
            Backtest
          </button>
          .
        </p>
      </section>

      <section className="space-block">
        <p className="section-num reveal">Questions</p>
        <div className="faq-group sme solo">
          <FaqList items={SME_QA} />
        </div>
      </section>

      <section className="space-block space-end">
        <h2 className="big reveal">Ready when your next invoice is.</h2>
        <div className="space-actions reveal">
          <button className="btn btn-primary btn-enter" onClick={() => go('/protect/hedge')}>
            Hedge an invoice <span aria-hidden>→</span>
          </button>
          <button className="link" onClick={() => goSection('faq')}>
            More questions? Read the FAQ →
          </button>
        </div>
      </section>
    </div>
  )
}
