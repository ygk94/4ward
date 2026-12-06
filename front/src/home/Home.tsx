// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT — Hugo] Page d'accueil, à défilement. Écran 1 : titre et capital déposé, sur le vault entier. Écran 2 : le
// choix du côté (se protéger / investir), en écran coupé en deux ; on n'entre dans l'app qu'en choisissant un côté.
// En dessous : la présentation (About), la FAQ et le pied de page. Le fond plein écran (Background) sert de décor et s'estompe dès qu'on descend.
// Au premier affichage, le vault se construit seul, puis le texte arrive (titre ligne par ligne, TVL qui compte) et
// enfin l'invitation à défiler. Une fois le choix dépassé, ses boutons s'amarrent dans la barre du haut (homeDock).
// /about et /faq servent cette même page, défilée jusqu'à la section.
import { useEffect, useRef, useState } from 'react'
import { fmtUsdc } from '../shared/contract'
import { setDocked } from '../shared/homeDock'
import { burst } from '../visual/burst'
import type { HomeSection, Route } from '../shared/router'
import { usePoolStats } from '../shared/usePool'
import { useReveal } from '../shared/useReveal'
import { useSmoothScroll } from '../shared/useSmoothScroll'
import { About } from './About'
import { Faq } from './Faq'
import { Footer } from './Footer'
import { SplitChoice } from './SplitChoice'

/** Le premier affichage de l'accueil est mis en scène (le vault se construit, puis le texte arrive) ; pas les suivants. */
let homeSeen = false
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Compte de 0 jusqu'à `value` (après `delayMs`, sur `durMs`) ; valeur finale d'emblée si `animate` est faux. */
function useCountUp(value: bigint | undefined, animate: boolean, delayMs: number, durMs: number) {
  const [shown, setShown] = useState<bigint | undefined>(animate ? 0n : value)
  const [start] = useState(() => performance.now() + delayMs)
  useEffect(() => {
    if (value === undefined) return
    let raf = 0
    const tick = () => {
      const u = animate ? Math.min(1, Math.max(0, (performance.now() - start) / durMs)) : 1
      const e = 1 - (1 - u) ** 3
      setShown((value * BigInt(Math.round(e * 1000))) / 1000n)
      if (u < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, animate, start, durMs])
  return shown
}

/**
 * Choix dépassé → boutons dans la barre. Le vault de fond suit le défilement, comme l'ancien
 * bouton « Enter » : il éclate sur le premier écran, puis ses arêtes rejoignent le graphique en points des autres pages,
 * et le fond s'estompe une fois le haut quitté.
 */
function useHomeScrollState() {
  useEffect(() => {
    const clamp = (v: number) => Math.min(1, Math.max(0, v))
    const onScroll = () => {
      const [y, vh] = [window.scrollY, window.innerHeight]
      // écran 1 : vault entier ; il éclate pendant qu'arrive le choix, puis devient le graphique en points
      burst.home = clamp((y - vh * 0.3) / (vh * 0.9))
      burst.chart = clamp((y - vh * 1.5) / (vh * 0.7))
      document.body.classList.toggle('home-scrolled', y > vh * 0.6)
      // le choix est dépassé quand ses deux boutons sont passés sous la barre du haut (72 px)
      setDocked(btnBottoms.length > 0 && btnBottoms.every((b) => b - y < 72))
    }
    // Bas des boutons dans la page, mesuré une fois puis à chaque changement de taille de la page (polices, fenêtre) :
    // mesurer à chaque événement de défilement forçait le calcul de la mise en page. offsetTop ignore les transform
    // (apparition des cases), on lit donc la position finale.
    let btnBottoms: number[] = []
    const measure = () => {
      btnBottoms = [...document.querySelectorAll<HTMLElement>('.split-btn')].map((b) => {
        let top = b.offsetHeight
        for (let e: HTMLElement | null = b; e; e = e.offsetParent as HTMLElement | null) top += e.offsetTop
        return top
      })
      onScroll()
    }
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      ro.disconnect()
      window.removeEventListener('scroll', onScroll)
      document.body.classList.remove('home-scrolled')
      burst.home = 0
      burst.chart = 0
      setDocked(false)
    }
  }, [])
}

export function Home({ route }: { route: Route }) {
  const { stats, demo } = usePoolStats()
  const [first] = useState(() => !homeSeen && !reducedMotion())
  useEffect(() => {
    homeSeen = true
  }, [])
  const tvl = useCountUp(stats?.totalAssets, first, 2300, 1400)
  // les cases arrivent après le titre au premier affichage
  const root = useReveal<HTMLElement>(first ? 2500 : 0)
  const lenis = useSmoothScroll()
  useHomeScrollState()

  // Défile jusqu'à la section de l'adresse (/about, /faq ; / = en haut) : d'un coup à l'ouverture, en douceur ensuite.
  const opened = useRef(false)
  useEffect(() => {
    const scrollTo = (section: HomeSection | null, immediate: boolean) => {
      const el = section ? document.getElementById(section) : null
      const l = lenis.current
      if (l) l.scrollTo(el ?? 0, { offset: el ? -72 : 0, immediate, duration: 1.4 })
      else if (el) el.scrollIntoView({ behavior: immediate ? 'auto' : 'smooth' })
      else window.scrollTo({ top: 0, behavior: immediate ? 'auto' : 'smooth' })
    }
    const section = route === '/about' ? 'about' : route === '/faq' ? 'faq' : null
    const first = !opened.current
    opened.current = true
    // à l'ouverture, on attend que la mise en page soit posée (polices, cases)
    const t = first ? setTimeout(() => section && scrollTo(section, true), 80) : (scrollTo(section, false), undefined)
    // même adresse redemandée depuis le menu : pas de hashchange, l'événement suffit
    const onSection = (e: Event) => scrollTo((e as CustomEvent<HomeSection>).detail, false)
    window.addEventListener('home-section', onSection)
    return () => {
      if (t) clearTimeout(t)
      window.removeEventListener('home-section', onSection)
    }
  }, [route, lenis])

  return (
    <div className="home-page">
      <section className={`home ${first ? 'home-first' : ''}`} ref={root}>
        <div className="home-copy">
          <p className="eyebrow">FX hedging for SMEs · backed by a USDC pool</p>
          <h1 className="display">
            <span className="line">
              <span>Lock today’s rate</span>
            </span>
            <span className="line">
              <span className="accent">for tomorrow’s invoice.</span>
            </span>
          </h1>
        </div>

        <div className="home-gauge">
          <p className="eyebrow">Total value locked {demo && <span className="chip">demo</span>}</p>
          <p className="gauge-num">
            {stats && tvl !== undefined ? fmtUsdc(tvl) : '—'}
            <span>USDC</span>
          </p>
        </div>

        <p className="home-scroll-hint">Scroll to choose your side ↓</p>
      </section>
      <SplitChoice />
      <About />
      <Faq />
      <Footer />
    </div>
  )
}
