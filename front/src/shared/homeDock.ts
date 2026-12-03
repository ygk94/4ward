// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] État partagé accueil → barre du haut : les deux cases (Get protected / Start investing) sont-elles sorties
// de l'écran par le haut ? Si oui, leurs boutons « s'amarrent » dans la barre (cf. Dock dans TopBar.tsx).
import { useSyncExternalStore } from 'react'

let docked = false
const listeners = new Set<() => void>()

export function setDocked(v: boolean) {
  if (v === docked) return
  docked = v
  listeners.forEach((l) => l())
}

export function useDocked() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => docked,
  )
}
