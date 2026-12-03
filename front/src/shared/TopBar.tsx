// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT — Hugo] Barre du haut : logo à gauche, puis les onglets de l'espace en cours (Get protected / Invest),
// pastille qui glisse d'un onglet à l'autre (bleue côté entreprise, violette côté investisseur).
// À droite : le wallet, seulement dans les espaces (on ne se connecte pas sur l'accueil), et le menu trois barres,
// qui se déplie au survol, au tap ou au clavier.
import { useEffect, useRef, useState } from 'react'
import { BRAND } from './config'
import { LogoMark } from './Logo'
import { go, SPACES, spaceOf, useRoute, type Route, type Space } from './router'
import { useSlidingPill } from './useSlidingPill'
import { shortAddress, useWallet } from './wallet'

const MENU: { route: Route; label: string; hint: string; match: (r: Route) => boolean }[] = [
  { route: '/protect', label: 'Get protected', hint: 'Lock an FX rate', match: (r) => spaceOf(r) === 'protect' },
  { route: '/invest', label: 'Invest', hint: 'Earn on USDC', match: (r) => spaceOf(r) === 'invest' },
  { route: '/faq', label: 'FAQ', hint: 'Questions, answered', match: (r) => r === '/faq' },
  { route: '/about', label: 'About', hint: 'The whole story', match: (r) => r === '/about' },
]

/** Onglets de l'espace avec la pastille glissante (cf. useSlidingPill). */
function SpaceTabs({ space, route }: { space: Space; route: Route }) {
  const { wrap, pill } = useSlidingPill(route)
  return (
    <div className={`nav-pills has-pill space-${space}`} ref={wrap}>
      <span className="slide-pill nav-indicator" ref={pill} aria-hidden />
      {SPACES[space].tabs.map((t) => (
        <button key={t.route} className={`nav-pill ${route === t.route ? 'active' : ''}`} onClick={() => go(t.route)}>
          {t.label}
        </button>
      ))}
    </div>
  )
}

/** Menu trois barres : s'ouvre au survol (souris), au clic/tap, et se ferme en sortant, sur Échap ou après un choix. */
function Menu({ route }: { route: Route }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const closeTimer = useRef<number | undefined>(undefined)
  const hover = typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  const enter = () => {
    window.clearTimeout(closeTimer.current)
    if (hover) setOpen(true)
  }
  // petite tolérance : le pointeur peut traverser l'espace entre le bouton et le panneau
  const leave = () => {
    if (hover) closeTimer.current = window.setTimeout(() => setOpen(false), 220)
  }

  return (
    <div className={`menu ${open ? 'open' : ''}`} ref={wrap} onMouseEnter={enter} onMouseLeave={leave}>
      <button
        className="menu-btn"
        aria-label="Menu"
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpen((o) => !o)}
      >
        <span />
        <span />
        <span />
      </button>
      <nav id="site-menu" className="menu-panel" aria-hidden={!open}>
        {MENU.map((m) => (
          <button
            key={m.route}
            className={`menu-item ${m.match(route) ? 'active' : ''}`}
            tabIndex={open ? 0 : -1}
            onClick={() => {
              setOpen(false)
              go(m.route)
            }}
          >
            <span className="menu-label">{m.label}</span>
            <span className="menu-hint">{m.hint}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

export function TopBar() {
  const route = useRoute()
  const space = spaceOf(route)
  return (
    <header className="topbar">
      <nav className="topbar-left">
        <button className="brand" onClick={() => go('/')}>
          <LogoMark className="brand-mark" />
          <span className="brand-word">
            {BRAND.slice(0, 1)}
            <i>{BRAND.slice(1)}</i>
          </span>
        </button>
        {space && <SpaceTabs space={space} route={route} />}
      </nav>
      <div className="topbar-right">
        {space && <WalletButton />}
        <Menu route={route} />
      </div>
    </header>
  )
}

export function WalletButton() {
  const { address, connect, disconnect } = useWallet()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!address) {
    return (
      <button
        className="btn btn-wallet"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try {
            await connect()
          } catch (e) {
            console.warn('[wallet] connexion annulée', e)
          } finally {
            setBusy(false)
          }
        }}
      >
        <span className="rainbow">{busy ? 'Connecting…' : 'Connect wallet'}</span>
      </button>
    )
  }

  return (
    <div className="wallet-menu">
      <button className="btn btn-wallet connected" onClick={() => setOpen((o) => !o)}>
        <span className="rainbow">{shortAddress(address)}</span>
      </button>
      {open && (
        <div className="wallet-dropdown" onMouseLeave={() => setOpen(false)}>
          <p className="mono small">{address}</p>
          <button className="link" onClick={() => navigator.clipboard?.writeText(address)}>
            Copy address
          </button>
          <button
            className="link danger"
            onClick={() => {
              setOpen(false)
              disconnect()
            }}
          >
            Disconnect
          </button>
        </div>
      )}
    </div>
  )
}
