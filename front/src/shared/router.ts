// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT — Hugo] Routage par hash : pas de config serveur pour le déploiement statique.
// Deux espaces séparés : « Get protected » (/protect/…) pour les entreprises, « Invest » (/invest/…) pour les
// fournisseurs de liquidité ; chaque espace s'ouvre sur sa page d'explication (How it works / How it earns). L'accueil (/) est une longue page : le choix du côté, puis la présentation, la FAQ et le
// pied de page ; /about et /faq affichent cet accueil, défilé jusqu'à la section (ancres du menu).
import { useSyncExternalStore } from 'react'

export type Route =
  | '/'
  | '/about'
  | '/faq'
  | '/protect'
  | '/protect/backtest'
  | '/protect/hedge'
  | '/protect/hedges'
  | '/invest'
  | '/invest/pool'
  | '/invest/risk'
  | '/invest/position'

const ROUTES: Route[] = ['/', '/about', '/faq', '/protect', '/protect/backtest', '/protect/hedge', '/protect/hedges', '/invest', '/invest/pool', '/invest/risk', '/invest/position']

/** Anciennes adresses (liens partagés, vidéo de démo) : renvoyées vers leur équivalent dans les espaces. */
const LEGACY: Record<string, Route> = {
  '/vault': '/invest/pool',
  '/positions': '/protect/hedges',
  '/risk': '/invest/risk',
}

/** Adresses servies par l'accueil (même page, sections différentes). */
export type HomeSection = 'about' | 'faq'
export function isHome(route: Route) {
  return route === '/' || route === '/about' || route === '/faq'
}

export type Space = 'protect' | 'invest'

/** Onglets de chaque espace, dans l'ordre du menu (sert aussi au sens du glissement entre pages). */
export const SPACES: Record<Space, { label: string; tabs: { route: Route; label: string }[] }> = {
  protect: {
    label: 'Get protected',
    tabs: [
      { route: '/protect', label: 'How it works' },
      { route: '/protect/backtest', label: 'Backtest' },
      { route: '/protect/hedge', label: 'Hedge an invoice' },
      { route: '/protect/hedges', label: 'My hedges' },
    ],
  },
  invest: {
    label: 'Invest',
    tabs: [
      { route: '/invest', label: 'How it earns' },
      { route: '/invest/pool', label: 'Pool' },
      { route: '/invest/risk', label: 'Risk lab' },
      { route: '/invest/position', label: 'My position' },
    ],
  },
}

export function spaceOf(route: Route): Space | null {
  if (route.startsWith('/protect')) return 'protect'
  if (route.startsWith('/invest')) return 'invest'
  return null
}

function current(): Route {
  const r = window.location.hash.replace(/^#/, '') || '/'
  if (r in LEGACY) return LEGACY[r]
  return (ROUTES as string[]).includes(r) ? (r as Route) : '/'
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (l) => {
      window.addEventListener('hashchange', l)
      return () => window.removeEventListener('hashchange', l)
    },
    current,
  )
}

export function go(route: Route) {
  window.location.hash = route
  window.scrollTo(0, 0)
}

/** Va à une section de l'accueil. Si on y est déjà (même adresse), pas de hashchange : on prévient l'accueil directement. */
export function goSection(section: HomeSection) {
  const route: Route = `/${section}`
  if (current() === route) window.dispatchEvent(new CustomEvent<HomeSection>('home-section', { detail: section }))
  else window.location.hash = route
}
