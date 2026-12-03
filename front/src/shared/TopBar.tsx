// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT — Hugo] Barre du haut : logo à gauche, puis les onglets de l'espace en cours (Get protected / Invest),
// pastille qui glisse d'un onglet à l'autre (bleue côté entreprise, violette côté investisseur).
// À droite : le wallet, seulement dans les espaces (on ne se connecte pas sur l'accueil), et le menu trois barres,
// qui se déplie au survol, au tap ou au clavier. Sur l'accueil, une fois les deux cases sorties de l'écran, leurs
// boutons glissent jusque dans la barre (Dock) : depuis la FAQ, on entre dans un espace en un clic.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BRAND } from './config'
import { useDocked } from './homeDock'
import { LogoMark } from './Logo'
import { go, goSection, isHome, SPACES, spaceOf, useRoute, type Route, type Space } from './router'
import { useSlidingPill } from './useSlidingPill'
import { shortAddress, useWallet } from './wallet'

const MENU: { label: string; hint: string; open: () => void; match: (r: Route) => boolean }[] = [
  { label: 'Get protected', hint: 'Lock an FX rate', open: () => go('/protect'), match: (r) => spaceOf(r) === 'protect' },
  { label: 'Invest', hint: 'Earn on USDC', open: () => go('/invest'), match: (r) => spaceOf(r) === 'invest' },
  { label: 'About', hint: 'The whole story', open: () => goSection('about'), match: (r) => r === '/about' },
  { label: 'FAQ', hint: 'Questions, answered', open: () => goSection('faq'), match: (r) => r === '/faq' },
]

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Boutons d'entrée amarrés dans la barre (accueil uniquement). À l'amarrage, chacun part de la position de son bouton
 * dans l'écran du choix (sorti par le haut) et glisse jusqu'à sa place ; en remontant, ils s'effacent (CSS).
 */
function Dock({ on }: { on: boolean }) {
  const wrap = useRef<HTMLDivElement>(null)
  const was = useRef(on)
  useLayoutEffect(() => {
    if (on && !was.current && wrap.current && !reduced()) {
      wrap.current.querySelectorAll<HTMLElement>('[data-from]').forEach((b, i) => {
        const src = document.querySelector<HTMLElement>(`.split-half.${b.dataset.from} .split-btn`)
        const to = b.getBoundingClientRect()
        let [dx, dy, sx] = [0, -60, 1]
        if (src) {
          const r = src.getBoundingClientRect()
          dx = r.left - to.left
          dy = Math.max(r.top - to.top, -90) // le bouton est sorti par le haut : on part juste au-dessus de la barre
          sx = r.width / to.width
        }
        b.animate(
          [
            { transform: `translate(${dx}px, ${dy}px) scale(${sx})`, opacity: 0, filter: 'blur(4px)' },
            { opacity: 1, filter: 'blur(0)', offset: 0.55 },
            { transform: 'none', opacity: 1, filter: 'blur(0)' },
          ],
          { duration: 820, delay: i * 90, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'backwards' },
        )
      })
    }
    was.current = on
  }, [on])

  return (
    <div className={`dock ${on ? 'on' : ''}`} ref={wrap} aria-hidden={!on}>
      <button className="dock-btn sme" data-from="sme" tabIndex={on ? 0 : -1} onClick={() => go('/protect')}>
        <span className="dock-long">Get protected</span>
        <span className="dock-short">Protect</span>
      </button>
      <button className="dock-btn lp" data-from="lp" tabIndex={on ? 0 : -1} onClick={() => go('/invest')}>
        <span className="dock-long">Start investing</span>
        <span className="dock-short">Invest</span>
      </button>
    </div>
  )
}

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
            key={m.label}
            className={`menu-item ${m.match(route) ? 'active' : ''}`}
            tabIndex={open ? 0 : -1}
            onClick={() => {
              setOpen(false)
              m.open()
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
  const docked = useDocked()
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
        {isHome(route) && <Dock on={docked} />}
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
