// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT — Hugo] Présentation, sous le choix du côté sur l'accueil : le problème, puis comment les deux côtés se
// rejoignent (la PME bloque un prix, le pool le garantit, les investisseurs l'alimentent). Le détail de chaque côté
// (chiffres, étapes, questions) vit dans son espace : How it works (Get protected) et How it earns (Invest).
// Le défilement doux est porté par l'accueil.
import { TRADABLE } from '../shared/config'
import { go } from '../shared/router'
import { useReveal } from '../shared/useReveal'

const CURRENCIES = ['MXN', 'BRL', 'ARS', 'EUR', 'COP', 'CLP', 'PEN', 'PHP', 'INR', 'NGN', 'KES', 'ZAR', 'TRY', 'GBP', 'JPY']

export function About() {
  const root = useReveal()

  return (
    <div className="about" id="about" ref={root}>
      <div className="marquee" aria-hidden>
        <div className="marquee-track">
          {[...CURRENCIES, ...CURRENCIES].map((c, i) => (
            <span key={i}>{c}</span>
          ))}
        </div>
      </div>
      <p className="marquee-legend">
        Tradable today: {TRADABLE.join(', ')} · the others are on the roadmap
      </p>

      {/* 01 — le problème */}
      <section className="about-block">
        <p className="section-num reveal">01 — The problem</p>
        <h2 className="big reveal">
          Between the invoice and the payment, the <span className="accent-pink">rate moves</span>.
        </h2>
        <p className="lede reveal">
          Large companies call their bank to lock it. SMEs can’t: no credit line, no FX desk. The swing eats their margin.
        </p>
      </section>

      {/* 02 — les deux côtés, un seul schéma */}
      <section className="about-block">
        <p className="section-num reveal">02 — How it works</p>
        <h2 className="big reveal">One price locked, one pool behind it.</h2>
        <div className="two-sides">
          <article className="side-card sme reveal">
            <p className="side-who">The business</p>
            <h3>Locks a price</h3>
            <p className="muted">
              Enters an invoice, gets the price it will pay on the due date, and deposits its protection: 5 to 20%,
              also its maximum loss.
            </p>
            <button className="link" onClick={() => go('/protect')}>
              Get protected →
            </button>
          </article>
          <span className="side-arrow reveal" aria-hidden>
            →
          </span>
          <article className="side-card pool reveal">
            <p className="side-who">The pool</p>
            <h3>Backs the hedge</h3>
            <p className="muted">
              A Soroban contract on Stellar. Its maximum loss on each hedge is set aside before the business signs: no
              credit risk on either side.
            </p>
          </article>
          <span className="side-arrow reveal" aria-hidden>
            ←
          </span>
          <article className="side-card lp reveal">
            <p className="side-who">The investors</p>
            <h3>Supply the USDC</h3>
            <p className="muted">
              They choose their risk level and earn the 0.5% fee the business pays on each hedge.
            </p>
            <button className="link" onClick={() => go('/invest')}>
              Invest →
            </button>
          </article>
        </div>
        <p className="two-sides-end reveal">
          <b>On the due date</b>, the pool pays the business the difference if the currency rose, or takes it from the
          deposit if it fell. The supplier receives exactly their amount.
        </p>
      </section>
    </div>
  )
}
