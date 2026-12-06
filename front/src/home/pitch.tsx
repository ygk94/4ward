// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Espace « Get protected » (How it works) : chiffres clés côté entreprise et les quatre étapes d'une
// couverture, chacune avec son illustration animée (StepArt). Seule place de ce contenu : l'accueil ne le répète pas.
import { StepArt } from '../visual/StepIcons'

/** Trois chiffres clés côté entreprise. */
export function SmeCards() {
  return (
    <div className="cards">
      <article className="card reveal">
        <p className="card-k">~0.6%</p>
        <p className="card-l">of the invoice, all-in, for 90 days</p>
        <p className="muted small">No credit line needed</p>
      </article>
      <article className="card reveal">
        <p className="card-k">5–20%</p>
        <p className="card-l">margin of your choice = your protection</p>
        <p className="muted small">No margin calls, no liquidation</p>
      </article>
      <article className="card reveal">
        <p className="card-k">5 s</p>
        <p className="card-l">to pay the supplier in their currency</p>
        <p className="muted small">Stellar path payment</p>
      </article>
    </div>
  )
}

/** Les quatre étapes d'une couverture, de la facture au règlement. */
export function HowSteps() {
  return (
    <ol className="steps has-art tone-sme">
      <li className="reveal">
        <span>01</span>
        <div>
          <h3>Enter the invoice</h3>
          <p className="muted">Amount, currency, due date, supplier address.</p>
        </div>
        <StepArt kind="invoice" />
      </li>
      <li className="reveal">
        <span>02</span>
        <div>
          <h3>Get a locked price</h3>
          <p className="muted">Today’s rate, adjusted for 90 days: “this is what you’ll pay”, as long as the currency stays within your protection.</p>
        </div>
        <StepArt kind="lock" />
      </li>
      <li className="reveal">
        <span>03</span>
        <div>
          <h3>Sign in your wallet</h3>
          <p className="muted">The margin is deposited into the contract. Nothing more can ever be asked of you.</p>
        </div>
        <StepArt kind="wallet" />
      </li>
      <li className="reveal">
        <span>04</span>
        <div>
          <h3>On the due date, it all settles</h3>
          <p className="muted">The pool pays or takes the difference, and the supplier receives exactly their pesos.</p>
        </div>
        <StepArt kind="settle" last />
      </li>
    </ol>
  )
}
