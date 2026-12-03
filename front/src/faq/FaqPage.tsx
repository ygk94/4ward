// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] FAQ : questions courantes, rangées par public (entreprises, investisseurs, général), en accordéon natif
// (<details>), donc accessibles au clavier sans code. Réponses tirées du README (mécanique, coûts, risques connus).
import { TRADABLE } from '../shared/config'
import { go } from '../shared/router'
import { useReveal } from '../shared/useReveal'

type QA = { q: string; a: string }

const GROUPS: { tone: 'sme' | 'lp' | 'all'; title: string; items: QA[] }[] = [
  {
    tone: 'sme',
    title: 'For businesses',
    items: [
      {
        q: 'What exactly do I lock?',
        a: 'The forward rate: today’s rate adjusted for the interest-rate gap between the two currencies, plus the pool’s 0.5% spread. As long as the currency stays within your protection band, that is the price you pay on the due date.',
      },
      {
        q: 'How much does it cost?',
        a: 'About 0.6% of the invoice for 90 days, all-in: the 0.5% spread plus the yield your margin does not earn while it is locked. No subscription, no credit line, and Stellar fees are close to zero.',
      },
      {
        q: 'What if the currency moves more than my protection?',
        a: 'The margin you deposit (5 to 20%) sets both your protection and your maximum loss. Beyond it you are no longer protected, but you can never owe more than what you deposited: no margin call, no liquidation.',
      },
    ],
  },
  {
    tone: 'lp',
    title: 'For investors',
    items: [
      {
        q: 'Where does the yield come from?',
        a: 'From the 0.5% spread charged on every hedge, and from the hedges that end in the pool’s favor. Safe is paid a target rate first (not guaranteed); Dynamic takes everything else, gains and losses first.',
      },
      {
        q: 'Can I lose money?',
        a: 'In Dynamic, yes: it absorbs the pool’s FX losses first. They are capped, because the contract refuses any hedge once the maximum losses of open hedges would exceed the Dynamic capital. The Risk lab simulates thousands of years of it.',
      },
      {
        q: 'Can I withdraw at any time?',
        a: 'You withdraw your share of the free capital at the exit price. The capital reserved for open hedges stays in the pool until they settle, so nobody can leave and push their potential losses onto the others.',
      },
    ],
  },
  {
    tone: 'all',
    title: 'General',
    items: [
      {
        q: 'Who is on the other side of a hedge?',
        a: 'The pool: USDC supplied by investors, held in a Soroban smart contract on Stellar. Every maximum loss is deposited or reserved upfront, so there is no credit risk on either side.',
      },
      {
        q: 'Which currencies can I hedge?',
        a: `Today on testnet: ${TRADABLE.join(', ')}. The Reflector FX oracle covers 24 currencies on mainnet; the others are on the roadmap.`,
      },
      {
        q: 'Where does the price come from?',
        a: 'From Reflector, Stellar’s FX oracle. At maturity the hedge settles on the average of the last 30 minutes, not on a single print. On testnet, a mock oracle with the same interface replays the live rate.',
      },
      {
        q: 'What do I need to start? Is it real money?',
        a: 'A Stellar wallet such as Freighter. 4ward runs on Stellar testnet for now: the USDC is test money, nothing real is at stake.',
      },
    ],
  },
]

export function FaqPage() {
  const root = useReveal()
  return (
    <div className="space-page faq" ref={root}>
      <section className="space-hero">
        <p className="section-num reveal">FAQ</p>
        <h1 className="big reveal">Questions, answered.</h1>
      </section>

      {GROUPS.map((g) => (
        <section key={g.title} className={`faq-group ${g.tone}`}>
          <p className="faq-group-title reveal">{g.title}</p>
          <div className="faq-list">
            {g.items.map((it) => (
              <details key={it.q} className="faq-item reveal">
                <summary>
                  <span>{it.q}</span>
                  <i aria-hidden />
                </summary>
                <p>{it.a}</p>
              </details>
            ))}
          </div>
        </section>
      ))}

      <section className="space-block space-end">
        <h2 className="big reveal">Which side are you on?</h2>
        <div className="space-actions reveal">
          <button className="btn btn-primary btn-enter" onClick={() => go('/protect')}>
            Get protected <span aria-hidden>→</span>
          </button>
          <button className="btn btn-ghost btn-enter" onClick={() => go('/invest')}>
            Start investing <span aria-hidden>→</span>
          </button>
        </div>
      </section>
    </div>
  )
}
