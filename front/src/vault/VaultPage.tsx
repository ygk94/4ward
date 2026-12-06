// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT — Hugo] Page vault : panneau à gauche (2/3), formulaire à droite (1/3). Le rôle vient de l'espace.
// « Pool » (Invest) : tableau de bord complet du pool. « Hedge an invoice » (Get protected) : pas de chiffres
// d'investisseurs (rendement LP, prix de la part…) ; le globe qui trace le trajet de la facture et la seule donnée du
// pool utile à la PME, la capacité disponible pour la couvrir.
import { useCallback, useState } from 'react'
import { HedgeScreen } from '../payment/HedgeScreen'
import { fmtUsdc, type PoolStats, type SideTag } from '../shared/contract'
import { go } from '../shared/router'
import { useActivity, usePoolStats } from '../shared/usePool'
import { LpForm } from './LpForm'
import { PoolPanel } from './PoolPanel'
import { VaultGlobe } from '../visual/VaultGlobe'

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
      {role === 'sme' ? (
        <HedgeIntro stats={stats} link={pick ? (pick.side === 'BuyCurrency' ? ['USD', pick.currency] : [pick.currency, 'USD']) : undefined} />
      ) : (
        <PoolPanel stats={stats} demo={demo} activity={activity} />
      )}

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

/** Côté entreprise : ce qu'elle fait ici, le trajet de sa facture sur le globe, et ce qui garantit sa couverture. */
function HedgeIntro({ stats, link }: { stats: PoolStats | null; link?: [string, string] }) {
  return (
    <section className="pool-panel hedge-intro">
      <header className="pool-title">
        <p className="eyebrow">Get protected · hedge an invoice</p>
        <h1>Lock the rate on your next invoice.</h1>
        <p className="muted">
          Fill in the invoice on the right: you see the price you will pay and the deposit before you sign.
        </p>
      </header>
      <VaultGlobe className="pool-vault is-globe" globe from={link?.[0]} to={link?.[1]} />
      <footer className="hedge-trust">
        <p>
          <b>{stats ? `${fmtUsdc(stats.capacity)} USDC` : '—'}</b> available in the pool to back your hedge.
        </p>
        <p className="muted small">
          The pool’s maximum loss on your hedge is reserved before you sign: no credit line, no margin call.{' '}
          <button className="link" onClick={() => go('/protect')}>
            How it works →
          </button>
        </p>
      </footer>
    </section>
  )
}
