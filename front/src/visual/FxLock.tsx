// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Icône « entreprise » : un cours de change qui s'agite, puis la couverture le fige sur une barre horizontale.
// Après le point de couverture, le cours continue de bouger en pointillé pâle (le risque évité) ; la barre, elle,
// reste plate (le taux bloqué). Tracé en deux temps comme le bouclier : le cours d'abord, puis la barre.
import { useId } from 'react'

const BEFORE = 'M4 40 L12 30 L19 36 L27 18 L34 28 L42 12 L50 26 L58 22'
const AFTER = 'M58 22 L66 38 L74 10 L82 34 L90 16 L98 44 L106 20 L116 46'
const LOCK = 'M58 22 H116'

export function FxLock({ className, size }: { className?: string; size?: number }) {
  const id = useId()
  return (
    <svg className={`shield fx-lock ${className ?? ''}`} viewBox="0 0 120 52" width={size} aria-hidden>
      <defs>
        {/* en unités de l'icône : sur une ligne horizontale (boîte de hauteur nulle), un dégradé relatif ne se peint pas */}
        <linearGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" x1="58" y1="0" x2="116" y2="0">
          <stop offset="0" stopColor="#2f6bff" />
          <stop offset="1" stopColor="#6fd3ff" />
        </linearGradient>
      </defs>
      {/* le cours qu'on n'aura pas à subir */}
      <path d={AFTER} fill="none" stroke="#8c7bff" strokeWidth="1.5" strokeDasharray="2.5 3.5" strokeLinejoin="round" opacity="0.5" />
      {/* le cours jusqu'à la couverture */}
      <path className="shield-line" d={BEFORE} fill="none" stroke="#23252e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
      {/* la barre du taux bloqué */}
      <path d={LOCK} fill="none" stroke="#2f6bff" strokeWidth="9" opacity="0.1" strokeLinecap="round" />
      <path className="shield-check" d={LOCK} fill="none" stroke={`url(#${id}-g)`} strokeWidth="3.4" strokeLinecap="round" pathLength={1} />
      <circle cx="58" cy="22" r="4" fill="#fbf8f1" stroke="#2f6bff" strokeWidth="2.2" />
    </svg>
  )
}
