// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT — Hugo] Routage par hash : pas de config serveur pour le déploiement statique.
// Deux espaces séparés : « Get protected » (/protect/…) pour les entreprises, « Invest » (/invest/…) pour les
// fournisseurs de liquidité. L'accueil (/) ne propose que le choix du côté ; About et FAQ sont dans le menu.
import { useSyncExternalStore } from 'react'

export type Route =
  | '/'
  | '/about'
  | '/faq'
  | '/protect'
  | '/protect/hedge'
  | '/protect/hedges'
  | '/invest'
  | '/invest/risk'
  | '/invest/position'

const ROUTES: Route[] = ['/', '/about', '/faq', '/protect', '/protect/hedge', '/protect/hedges', '/invest', '/invest/risk', '/invest/position']

/** Anciennes adresses (liens partagés, vidéo de démo) : renvoyées vers leur équivalent dans les espaces. */
const LEGACY: Record<string, Route> = {
  '/vault': '/invest',
  '/positions': '/protect/hedges',
  '/risk': '/invest/risk',
}

export type Space = 'protect' | 'invest'

/** Onglets de chaque espace, dans l'ordre du menu (sert aussi au sens du glissement entre pages). */
export const SPACES: Record<Space, { label: string; tabs: { route: Route; label: string }[] }> = {
  protect: {
    label: 'Get protected',
    tabs: [
      { route: '/protect', label: 'How it works' },
      { route: '/protect/hedge', label: 'Hedge an invoice' },
      { route: '/protect/hedges', label: 'My hedges' },
    ],
  },
  invest: {
    label: 'Invest',
    tabs: [
      { route: '/invest', label: 'Pool' },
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
