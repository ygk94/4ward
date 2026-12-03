// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT — Hugo] Page vault : infos du pool à gauche (2/3), formulaire à droite (1/3).
// Le rôle vient de l'espace : « Hedge an invoice » (Get protected) ou « Pool » (Invest), plus de choix sur la page.
import { useCallback, useState } from 'react'
import { HedgeScreen } from '../payment/HedgeScreen'
import type { SideTag } from '../shared/contract'
import { useActivity, usePoolStats } from '../shared/usePool'
import { LpForm } from './LpForm'
import { PoolPanel } from './PoolPanel'

export function VaultPage({ role }: { role: 'sme' | 'lp' }) {
  const { stats, demo, refresh } = usePoolStats()
  const { activity, refresh: refreshActivity } = useActivity()
  // devise et sens choisis dans « Hedge an invoice » : le globe du panneau pool trace le trajet
  const [pick, setPick] = useState<{ currency: string; side: SideTag } | null>(null)
  const onPick = useCallback((currency: string, side: SideTag) => setPick({ currency, side }), [])
  const onDone = () => {
    refresh()
    refreshActivity()
  }

  return (
    <div className="vault-page">
      <PoolPanel
        stats={stats}
        demo={demo}
        activity={activity}
        globe={role === 'sme'}
        link={role === 'sme' && pick ? (pick.side === 'BuyCurrency' ? ['USD', pick.currency] : [pick.currency, 'USD']) : undefined}
      />

      <aside className="side-panel">
        <div className="role-form">
          {role === 'sme' ? (
            <>
              <h2>Hedge an invoice</h2>
              <HedgeScreen onDone={onDone} onPick={onPick} />
            </>
          ) : (
            <>
              <h2>Supply USDC</h2>
              <LpForm onDone={onDone} />
            </>
          )}
        </div>
      </aside>
    </div>
  )
}
