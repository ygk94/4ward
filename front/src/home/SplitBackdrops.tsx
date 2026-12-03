// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Fonds animés de l'écran coupé en deux (accueil, choix du côté). Canvas 2D, dessinés seulement quand ils
// sont à l'écran ; image fixe si l'utilisateur limite les animations.
// - `fx` (entreprise, bleu) : le geste de l'icône FxLock en grand. Un cours de change se trace en s'agitant, puis la
//   couverture le fige : un point, une ligne horizontale qui file vers la droite, la bande de protection autour ; le
//   cours évité continue en pointillé pâle. Puis tout s'efface et un nouveau cours repart.
// - `pool` (investisseur, violet) : un graphique en points (façon vault) dont les colonnes montent ; une nouvelle
//   colonne arrive à droite et la série glisse doucement vers la gauche.
import { useEffect, useRef } from 'react'

type Kind = 'fx' | 'pool'

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeOut = (u: number) => 1 - (1 - u) ** 3

/** Marche aléatoire rappelée vers 0 (un cours qui s'agite sans partir à l'infini). */
function walk(n: number, vol: number) {
  const out = new Float32Array(n)
  let v = 0
  for (let i = 0; i < n; i++) {
    v += (Math.random() - 0.5) * vol - v * 0.04
    out[i] = v
  }
  return out
}

/** Cycle du cours figé (s) : tracé du cours, couverture, cours évité, pause, effacement. */
const FX = { draw: 2.6, lock: 0.7, after: 2.6, hold: 1.4, fade: 0.8 }
const FX_CYCLE = FX.draw + FX.lock + FX.after + FX.hold + FX.fade

export function SplitBackdrop({ kind }: { kind: Kind }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let W = 0
    let H = 0
    const resize = () => {
      const r = canvas.getBoundingClientRect()
      W = r.width
      H = r.height
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    resize()

    // --- fx : un cours par cycle ---
    const N = 90
    let series = walk(N * 2, 0.3)
    let cycle = -1

    // --- pool : colonnes de points qui montent ---
    const COLS = 34
    const pool: number[] = []
    let level = 0.25
    const pushCol = () => {
      level = Math.min(0.9, Math.max(0.15, level + (Math.random() - 0.32) * 0.07))
      pool.push(level)
      if (pool.length > COLS + 2) pool.shift()
    }
    for (let i = 0; i < COLS + 2; i++) pushCol()
    const COL_EVERY = 0.9
    let lastCol = 0

    const start = performance.now()
    let raf = 0
    let visible = true
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !raf) raf = requestAnimationFrame(frame)
    })
    io.observe(canvas)

    const drawFx = (t: number) => {
      const c = Math.floor(t / FX_CYCLE)
      if (c !== cycle) {
        cycle = c
        series = walk(N * 2, 0.3)
      }
      const ct = reduced ? FX.draw + FX.lock + FX.after : t - c * FX_CYCLE
      const lockX = W * 0.56
      // haut de la moitié seulement : le texte occupe le bas
      const top = H * 0.1
      const band = H * 0.3
      const mid = top + band / 2
      const amp = band * 0.42
      const fade = 1 - clamp01((ct - (FX_CYCLE - FX.fade)) / FX.fade)
      const x0 = W * 0.06
      const step = (lockX - x0) / N
      const y = (i: number) => mid - series[i] * amp
      const lockY = y(N)

      // cours jusqu'au point de couverture : se trace en s'agitant
      const pDraw = easeOut(clamp01(ct / FX.draw))
      const upto = Math.max(1, Math.floor(pDraw * N))
      ctx.globalAlpha = 0.55 * fade
      ctx.strokeStyle = '#23252e'
      ctx.lineWidth = 1.6
      ctx.lineJoin = 'round'
      ctx.beginPath()
      for (let i = 0; i <= upto; i++) {
        const jitter = i === upto ? 0 : Math.sin(t * 3 + i) * 0.6
        if (i) ctx.lineTo(x0 + i * step, y(i) + jitter)
        else ctx.moveTo(x0, y(0))
      }
      ctx.stroke()
      // pointe du cours tant qu'il se trace
      if (pDraw < 1) {
        ctx.globalAlpha = 0.8 * fade
        ctx.fillStyle = '#23252e'
        ctx.beginPath()
        ctx.arc(x0 + upto * step, y(upto), 2.6, 0, Math.PI * 2)
        ctx.fill()
      }

      // couverture : bande de protection, ligne figée qui file vers la droite, point
      const pLock = easeOut(clamp01((ct - FX.draw) / FX.lock))
      if (pLock > 0) {
        const endX = lockX + (W * 0.96 - lockX) * pLock
        const cap = amp * 0.45
        const g = ctx.createLinearGradient(0, lockY - cap, 0, lockY + cap)
        g.addColorStop(0, 'rgba(47, 107, 255, 0)')
        g.addColorStop(0.5, 'rgba(47, 107, 255, 0.10)')
        g.addColorStop(1, 'rgba(47, 107, 255, 0)')
        ctx.globalAlpha = fade
        ctx.fillStyle = g
        ctx.fillRect(lockX, lockY - cap, endX - lockX, cap * 2)

        // cours évité, en pointillé pâle (après la ligne : il passe derrière)
        const pAfter = clamp01((ct - FX.draw - FX.lock * 0.6) / FX.after)
        if (pAfter > 0) {
          const n = Math.floor(pAfter * N)
          const step2 = (W * 0.96 - lockX) / N
          ctx.globalAlpha = 0.5 * fade
          ctx.strokeStyle = '#8c7bff'
          ctx.lineWidth = 1.3
          ctx.setLineDash([3, 5])
          ctx.beginPath()
          ctx.moveTo(lockX, lockY)
          for (let i = 1; i <= n; i++) ctx.lineTo(lockX + i * step2, y(N + i))
          ctx.stroke()
          ctx.setLineDash([])
        }

        const lg = ctx.createLinearGradient(lockX, 0, endX, 0)
        lg.addColorStop(0, '#2f6bff')
        lg.addColorStop(1, '#6fd3ff')
        ctx.globalAlpha = 0.18 * fade
        ctx.strokeStyle = '#2f6bff'
        ctx.lineWidth = 12
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(lockX, lockY)
        ctx.lineTo(endX, lockY)
        ctx.stroke()
        ctx.globalAlpha = fade
        ctx.strokeStyle = lg
        ctx.lineWidth = 3.4
        ctx.beginPath()
        ctx.moveTo(lockX, lockY)
        ctx.lineTo(endX, lockY)
        ctx.stroke()
        ctx.lineCap = 'butt'

        // point de couverture, avec une onde au moment où le prix se fige
        const ring = clamp01((ct - FX.draw) / 0.9)
        if (ring < 1) {
          ctx.globalAlpha = (1 - ring) * 0.5 * fade
          ctx.strokeStyle = '#2f6bff'
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.arc(lockX, lockY, 6 + ring * 26, 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.globalAlpha = fade
        ctx.fillStyle = '#fbf8f1'
        ctx.strokeStyle = '#2f6bff'
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.arc(lockX, lockY, 5.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }
    }

    const drawPool = (t: number) => {
      if (!reduced && t - lastCol > COL_EVERY) {
        lastCol = t
        pushCol()
      }
      // glissement continu entre deux arrivées de colonne
      const slideU = reduced ? 0 : clamp01((t - lastCol) / COL_EVERY)
      const top = H * 0.08
      const band = H * 0.32
      const bottom = top + band
      const colW = (W * 0.9) / COLS
      const x0 = W * 0.05 - slideU * colW
      const dot = Math.max(2, Math.min(3.2, colW * 0.18))
      const rowH = dot * 2.6
      const rows = Math.floor(band / rowH)

      // grille pâle
      ctx.globalAlpha = 0.12
      ctx.fillStyle = '#23252e'
      ctx.beginPath()
      for (let c = 0; c <= COLS; c++)
        for (let r = 0; r < rows; r++) ctx.rect(W * 0.05 + c * colW - 0.7, bottom - r * rowH - 0.7, 1.4, 1.4)
      ctx.fill()

      // colonnes du pool : violet, la dernière arrive en montant
      for (let c = 0; c < pool.length; c++) {
        const x = x0 + c * colW
        if (x < W * 0.03 || x > W * 0.97) continue
        const isNew = c === pool.length - 1
        const h = pool[c] * (isNew ? easeOut(slideU) : 1)
        const n = Math.floor(h * rows)
        const edge = clamp01(Math.min((x - W * 0.03) / (W * 0.08), (W * 0.97 - x) / (W * 0.08)))
        ctx.globalAlpha = 0.75 * edge
        ctx.fillStyle = c >= pool.length - 3 ? '#6a58f0' : '#8c7bff'
        ctx.beginPath()
        for (let r = 0; r < n; r++) {
          const wob = Math.sin(t * 2 + c * 0.7 + r) * 0.4
          ctx.rect(x - dot / 2 + wob, bottom - r * rowH - dot / 2, dot, dot)
        }
        ctx.fill()
      }

      // ligne de tendance (valeur de la part) au sommet des colonnes
      ctx.globalAlpha = 0.5
      ctx.strokeStyle = '#6a58f0'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      let first = true
      for (let c = 0; c < pool.length - 1; c++) {
        const x = x0 + c * colW
        if (x < W * 0.03 || x > W * 0.97) continue
        const yy = bottom - Math.floor(pool[c] * rows) * rowH - rowH
        if (first) ctx.moveTo(x, yy)
        else ctx.lineTo(x, yy)
        first = false
      }
      ctx.stroke()
    }

    const frame = () => {
      raf = 0
      if (!visible) return
      if (!reduced) raf = requestAnimationFrame(frame)
      if (!W || !H) return
      const t = (performance.now() - start) / 1000
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalAlpha = 1
      ctx.clearRect(0, 0, W, H)
      if (kind === 'fx') drawFx(t)
      else drawPool(t)
      ctx.globalAlpha = 1
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
    }
  }, [kind])

  return <canvas className={`split-backdrop ${kind}`} ref={ref} aria-hidden />
}
