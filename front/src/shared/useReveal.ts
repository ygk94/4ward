// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Apparition au défilement : ajoute la classe `in` aux éléments `.reveal` quand ils entrent à l'écran.
// `delayMs` retarde le départ (accueil : on attend que le titre soit arrivé).
import { useEffect, useRef } from 'react'

export function useReveal<T extends HTMLElement = HTMLDivElement>(delayMs = 0) {
  const root = useRef<T>(null)
  useEffect(() => {
    let io: IntersectionObserver | null = null
    const start = () => {
      io = new IntersectionObserver(
        (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add('in')),
        { threshold: 0.15 },
      )
      root.current?.querySelectorAll('.reveal').forEach((el) => io?.observe(el))
    }
    const t = delayMs > 0 ? setTimeout(start, delayMs) : (start(), undefined)
    return () => {
      if (t) clearTimeout(t)
      io?.disconnect()
    }
  }, [delayMs])
  return root
}
