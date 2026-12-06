// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Espace « Invest », premier onglet (How it earns) : ce que gagne un fournisseur de liquidité, d'où vient le
// rendement, quel risque il prend, et ses questions. Pendant de How it works côté entreprise ; le côté PME n'y est
// dit qu'en une phrase (qui paie la commission). Le tableau de bord et le dépôt sont dans l'onglet Pool.
import { FaqList } from '../home/Faq'
import { LP_QA } from '../home/faqData'
import { go, goSection } from '../shared/router'
import { useReveal } from '../shared/useReveal'
import { StepArt } from '../visual/StepIcons'

export function InvestHome() {
  const root = useReveal()
  return (
    <div className="space-page invest-home" ref={root}>
      <section className="space-hero">
        <p className="section-num reveal">Invest · for liquidity providers</p>
        <h1 className="big reveal">Be the shield. Keep the fees.</h1>
        <p className="lede reveal">
          Your USDC backs FX hedges for small businesses. Each one pays a fee to lock the rate on a foreign invoice, and
          the pool keeps it.
        </p>
        <div className="space-actions reveal">
          <button className="btn btn-primary btn-enter" onClick={() => go('/invest/pool')}>
            Supply USDC <span aria-hidden>→</span>
          </button>
          <button className="btn btn-ghost btn-enter" onClick={() => go('/invest/risk')}>
            Simulate the risk
          </button>
        </div>
      </section>

      <section className="space-block">
        <div className="cards">
          <article className="card reveal">
            <p className="card-k">0.5%</p>
            <p className="card-l">spread on every hedge opened</p>
            <p className="muted small">Collected by the pool, shared through the share price</p>
          </article>
          <article className="card reveal">
            <p className="card-k">~4%</p>
            <p className="card-l">target on idle capital in tokenized US Treasuries</p>
            <p className="muted small">Roadmap, not live on testnet</p>
          </article>
          <article className="card reveal">
            <p className="card-k">0</p>
            <p className="card-l">credit risk: every max loss is deposited or reserved upfront</p>
            <p className="muted small">Reserved capital ≤ Dynamic tranche capital, checked by the contract at each new hedge</p>
          </article>
        </div>
      </section>

      <section className="space-block">
        <p className="section-num reveal">How it earns</p>
        <ol className="steps has-art tone-lp">
          <li className="reveal">
            <span>01</span>
            <div>
              <h3>Supply USDC, pick your risk</h3>
              <p className="muted">
                Safe is paid a target rate first, not guaranteed. Dynamic takes everything else: the fees and the FX
                gains, and the losses first.
              </p>
            </div>
            <StepArt kind="supply" />
          </li>
          <li className="reveal">
            <span>02</span>
            <div>
              <h3>Businesses hedge their invoices</h3>
              <p className="muted">
                Each hedge pays the pool a 0.5% spread. Its maximum loss is reserved on the Dynamic capital before it
                opens, and the contract refuses any hedge the pool could not cover.
              </p>
            </div>
            <StepArt kind="fee" />
          </li>
          <li className="reveal">
            <span>03</span>
            <div>
              <h3>On the due date, the pool settles</h3>
              <p className="muted">
                It pays the business the difference if the currency rose, or keeps it if it fell. Fees and results
                flow into the share price.
              </p>
            </div>
            <StepArt kind="payout" last />
          </li>
        </ol>
      </section>

      <section className="space-block">
        <p className="section-num reveal">Questions</p>
        <div className="faq-group lp solo">
          <FaqList items={LP_QA} />
        </div>
      </section>

      <section className="space-block space-end">
        <h2 className="big reveal">Put your USDC to work.</h2>
        <div className="space-actions reveal">
          <button className="btn btn-primary btn-enter" onClick={() => go('/invest/pool')}>
            Supply USDC <span aria-hidden>→</span>
          </button>
          <button className="link" onClick={() => goSection('faq')}>
            More questions? Read the FAQ →
          </button>
        </div>
      </section>
    </div>
  )
}
