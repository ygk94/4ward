// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Strates « investisseur » : trois plaques empilées (les tranches du vault), même tracé en deux passes
// que le bouclier (Shield.tsx), au dégradé violet. Pendant du bouclier côté entreprise.
import { useId } from 'react'

const TOP = 'M8 22 L32 11 L56 22 L32 33 Z'
const MID = 'M8 33 L32 44 L56 33'
const LOW = 'M8 43 L32 54 L56 43'

export function Layers({ className, size }: { className?: string; size?: number }) {
  const id = useId()
  return (
    <svg className={`shield ${className ?? ''}`} viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8c7bff" />
          <stop offset="0.6" stopColor="#6a58f0" />
          <stop offset="1" stopColor="#6fd3ff" />
        </linearGradient>
      </defs>
      <path d={TOP} fill={`url(#${id}-g)`} opacity="0.12" />
      <path d={TOP} fill="none" stroke="#6fd3ff" strokeWidth="1" opacity="0.5" transform="translate(1.2 -0.8)" />
      <path className="shield-line" d={TOP} fill="none" stroke={`url(#${id}-g)`} strokeWidth="2.6" strokeLinejoin="round" pathLength={1} />
      <path className="shield-line" d={MID} fill="none" stroke={`url(#${id}-g)`} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
      <path className="shield-check" d={LOW} fill="none" stroke={`url(#${id}-g)`} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
    </svg>
  )
}
