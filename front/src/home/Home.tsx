// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT — Hugo] Page d'accueil : titre, capital déposé, puis le choix du côté (se protéger / investir).
// Le fond plein écran (Background) sert de décor. Au premier affichage, le vault se construit seul, puis le texte
// arrive (titre ligne par ligne, TVL qui compte) et enfin les deux cases. On n'entre dans l'app qu'en choisissant
// un côté ; About et FAQ restent dans le menu.
import { useEffect, useState } from 'react'
import { fmtUsdc } from '../shared/contract'
import { usePoolStats } from '../shared/usePool'
import { useReveal } from '../shared/useReveal'
import { SideCards } from './SideCards'

/** Le premier affichage de l'accueil est mis en scène (le vault se construit, puis le texte arrive) ; pas les suivants. */
let homeSeen = false
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Compte de 0 jusqu'à `value` (après `delayMs`, sur `durMs`) ; valeur finale d'emblée si `animate` est faux. */
function useCountUp(value: bigint | undefined, animate: boolean, delayMs: number, durMs: number) {
  const [shown, setShown] = useState<bigint | undefined>(animate ? 0n : value)
  const [start] = useState(() => performance.now() + delayMs)
  useEffect(() => {
    if (value === undefined) return
    let raf = 0
    const tick = () => {
      const u = animate ? Math.min(1, Math.max(0, (performance.now() - start) / durMs)) : 1
      const e = 1 - (1 - u) ** 3
      setShown((value * BigInt(Math.round(e * 1000))) / 1000n)
      if (u < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, animate, start, durMs])
  return shown
}

export function Home() {
  const { stats, demo } = usePoolStats()
  const [first] = useState(() => !homeSeen && !reducedMotion())
  useEffect(() => {
    homeSeen = true
  }, [])
  const tvl = useCountUp(stats?.totalAssets, first, 2300, 1400)
  // les cases arrivent après le titre au premier affichage
  const root = useReveal<HTMLElement>(first ? 2500 : 0)

  return (
    <section className={`home ${first ? 'home-first' : ''}`} ref={root}>
      <div className="home-copy">
        <p className="eyebrow">FX hedging for SMEs · Stellar</p>
        <h1 className="display">
          <span className="line">
            <span>Lock today’s rate</span>
          </span>
          <span className="line">
            <span className="accent">for tomorrow’s invoice.</span>
          </span>
        </h1>
      </div>

      <div className="home-gauge">
        <p className="eyebrow">Total value locked {demo && <span className="chip">demo</span>}</p>
        <p className="gauge-num">
          {stats && tvl !== undefined ? fmtUsdc(tvl) : '—'}
          <span>USDC</span>
        </p>
      </div>

      <SideCards className="home-sides" />
    </section>
  )
}
