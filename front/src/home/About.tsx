// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT — Hugo] Page de présentation, à défilement : ce qu'on propose aux PME et aux fournisseurs de liquidité.
import Lenis from 'lenis'
import { useEffect } from 'react'
import { fmtUsdc } from '../shared/contract'
import { BRAND, TRADABLE } from '../shared/config'
import { usePoolStats } from '../shared/usePool'
import { go } from '../shared/router'
import { useReveal } from '../shared/useReveal'
import { FxLock } from '../visual/FxLock'
import { HowSteps, SmeCards } from './pitch'

const CURRENCIES = ['MXN', 'BRL', 'ARS', 'EUR', 'COP', 'CLP', 'PEN', 'PHP', 'INR', 'NGN', 'KES', 'ZAR', 'TRY', 'GBP', 'JPY']

function useSmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({ lerp: 0.09 })
    let raf = 0
    const loop = (time: number) => {
      lenis.raf(time)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      lenis.destroy()
    }
  }, [])
}

export function About() {
  const root = useReveal()
  useSmoothScroll()
  const { stats } = usePoolStats()

  return (
    <div className="about" ref={root}>
      {/* 00 — ouverture */}
      <section className="about-hero">
        <p className="eyebrow reveal">{BRAND} — FX hedging for SMEs</p>
        <h1 className="mega">
          <span className="reveal">Pay later.</span>
          <span className="reveal indent">At today’s</span>
          <span className="reveal indent accent">price.</span>
        </h1>
        <p className="lede reveal">
          Lock the exchange rate of a future payment now, in USDC. On the due date, your supplier is paid in their own
          currency, at the promised rate. No bank, no credit line.
        </p>
        <p className="scroll-hint reveal">Scroll ↓</p>
      </section>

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

      {/* 02 — PME */}
      <section className="about-split sme" id="for-smes">
        <div className="split-head">
          <p className="section-num reveal">02 — For SMEs</p>
          <FxLock className="fx-lock-xl reveal" />
          <h2 className="big reveal">Lock it. Cap it. Forget it.</h2>
          <p className="lede reveal">A locked price, with the protection you choose.</p>
        </div>
        <SmeCards />
        <button className="btn btn-ghost btn-enter reveal" onClick={() => go('/protect/hedge')}>
          Hedge an invoice <span aria-hidden>→</span>
        </button>
      </section>

      {/* 03 — LP */}
      <section className="about-split alt" id="for-lps">
        <div className="split-head">
          <p className="section-num reveal">03 — For liquidity providers</p>
          <h2 className="big reveal">Be the shield. Keep the fees.</h2>
          <p className="lede reveal">Your USDC backs every hedge, and earns a fee on each one.</p>
        </div>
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
        <div className="lp-cta reveal">
          <button className="btn btn-primary btn-enter" onClick={() => go('/invest')}>
            Supply USDC <span aria-hidden>→</span>
          </button>
          <p className="muted small">
            {stats ? `${fmtUsdc(stats.totalAssets)} USDC already in the vault` : 'Deposit and withdraw anytime'}
          </p>
        </div>
      </section>

      {/* 04 — comment */}
      <section className="about-block">
        <p className="section-num reveal">04 — How it works</p>
        <HowSteps />
      </section>

      {/* 05 — chiffres + accès */}
      <section className="about-cta">
        <p className="section-num reveal">05 — The vault, live</p>
        <p className="mega-num reveal">{stats ? fmtUsdc(stats.totalAssets) : '—'}</p>
        <p className="lede reveal">USDC deposited on testnet, ready to hedge invoices.</p>
        <button className="btn btn-primary btn-enter reveal" onClick={() => go('/invest')}>
          See the pool <span aria-hidden>→</span>
        </button>
      </section>

      <footer className="about-foot">
        <span>{BRAND}</span>
        <span className="muted">HackMeridian · Lisbon · 2026</span>
        <span className="muted">Reflector · Soroban · Freighter</span>
        <span className="muted">© 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved.</span>
      </footer>
    </div>
  )
}
