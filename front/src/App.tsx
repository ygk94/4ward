// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT — Hugo] Mise en page générale et navigation entre les écrans.
// Accueil (choix du côté, présentation, FAQ), deux espaces (Get protected / Invest) avec leurs onglets.
import { useEffect, useRef } from 'react'
import { Home } from './home/Home'
import { PositionsPage } from './positions/PositionsPage'
import { InvestHome } from './invest/InvestHome'
import { BacktestPage } from './protect/BacktestPage'
import { ProtectHome } from './protect/ProtectHome'
import { RiskPage } from './risk/RiskPage'
import { isHome, SPACES, spaceOf, useRoute, type Route } from './shared/router'
import { TopBar } from './shared/TopBar'
import { VaultPage } from './vault/VaultPage'
import { Background } from './visual/Background'
import { slide } from './visual/burst'

/** Rang d'une page dans les onglets de son espace : donne le sens du glissement ; -1 hors espace ou d'un espace à l'autre. */
function rank(route: Route) {
  const space = spaceOf(route)
  return space ? SPACES[space].tabs.findIndex((t) => t.route === route) : -1
}

function App() {
  const route = useRoute()
  const prevRoute = useRef(route)
  const dir = useRef(0)
  const prev = prevRoute.current
  if (prev !== route) {
    const sameSpace = spaceOf(prev) !== null && spaceOf(prev) === spaceOf(route)
    const [a, b] = [rank(prev), rank(route)]
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    dir.current = !sameSpace || a < 0 || b < 0 || reduced ? 0 : Math.sign(b - a)
    prevRoute.current = route
    slide.dir = dir.current
    slide.start = performance.now()
  }
  // l'accueil sert /, /about et /faq : une seule page (pas de remontage), qui gère elle-même son défilement
  const page = isHome(route) ? 'home' : route.slice(1).replace('/', '-')
  useEffect(() => {
    if (page !== 'home') window.scrollTo(0, 0)
  }, [page])
  return (
    <>
      <Background dim={!isHome(route)} rebuild={route === '/invest/risk'} />
      <TopBar />
      <main className={`page page-${page} ${dir.current > 0 ? 'slide-fwd' : dir.current < 0 ? 'slide-back' : ''}`} key={page}>
        {isHome(route) && <Home route={route} />}
        {route === '/protect' && <ProtectHome />}
        {route === '/protect/backtest' && <BacktestPage />}
        {route === '/protect/hedge' && <VaultPage role="sme" />}
        {route === '/protect/hedges' && <PositionsPage view="hedges" />}
        {route === '/invest' && <InvestHome />}
        {route === '/invest/pool' && <VaultPage role="lp" />}
        {route === '/invest/risk' && <RiskPage />}
        {route === '/invest/position' && <PositionsPage view="lp" />}
      </main>
    </>
  )
}

export default App
