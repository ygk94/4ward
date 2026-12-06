// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
// [FRONT] Fonds animés de l'écran coupé en deux (accueil, choix du côté). Canvas 2D, dessinés seulement quand ils
// sont à l'écran ; image fixe si l'utilisateur limite les animations.
// - `fx` (entreprise, bleu) : le geste de l'icône FxLock en grand. Un cours de change se trace en s'agitant, puis la
//   couverture le fige : un point, puis la ligne horizontale (le prix bloqué, sa bande de protection autour) et le
//   cours évité, en pointillé pâle, avancent ensemble vers la droite, pointe contre pointe : on voit l'écart se creuser
//   pendant que le prix reste plat. Puis tout s'efface et un nouveau cours repart.
// - `pool` (investisseur, violet) : « Parity Orbit ». Le globe en points des continents (même masque que le panneau
//   pool) au centre, l'orbite des devises inclinée autour comme un anneau de planète, et l'hexagone plein = le pool.
//   Une couverture est toujours une devise contre le dollar (le pool ne détient que des USDC) : un arc bleu se trace
//   entre New York et la ville de la devise, le pool envoie de la liquidité jusqu'à l'arc qui passe en violet (adossé),
//   un point le parcourt, puis la commission revient au pool. À chaque commission le pool grossit et le rendement
//   cumulé monte ; plein, il repart petit. La souris fait pivoter un peu l'orbite.
//   (Ancien fond en colonnes de points : commit 8670e17.)
import { useEffect, useRef } from 'react'
import { CITIES } from '../visual/cities'
import { isCoast, isLand } from '../visual/landMask'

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

/**
 * Cycle du cours figé (s) : tracé du cours, blocage (point + onde), avancée commune de la ligne bloquée et du cours
 * évité, pause, effacement.
 */
const FX = { draw: 2.6, lock: 0.5, run: 2.8, hold: 1.4, fade: 0.8 }
const FX_CYCLE = FX.draw + FX.lock + FX.run + FX.hold + FX.fade

// --- pool ---
const INK = '35, 37, 46'
const V = '140, 123, 255'
const VI = '106, 88, 240'
const BLUE = '47, 107, 255'
const MONO = '"Geist Mono", ui-monospace, monospace'
const RAD = Math.PI / 180
/** Phases d'une couverture (s) : tracé de l'arc, liquidité envoyée, vie, commission qui revient, effacement. */
const HEDGE = { open: 0.7, back: 0.6, live: 1.6, settle: 0.7, end: 0.5 }
const HEDGE_TOTAL = HEDGE.open + HEDGE.back + HEDGE.live + HEDGE.settle + HEDGE.end
/** Taille du pool (× rayon de base) : départ, gain par commission, plafond avant de repartir. */
const SIZE = { start: 0.5, step: 0.22, max: 1.8 }
const ORBIT = ['EUR', 'BRL', 'MXN', 'USD', 'ARS']
type P3 = [number, number, number]
const toVec = ([lat, lon]: [number, number]): P3 => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)]
/** Globe en points : lignes de la grille, et nuances d'opacité (selon la profondeur) pour remplir les points par paquets. */
const GLOBE_ROWS = 48
const SHADES = 16
const GLOBE_TILT = 6 * RAD
/**
 * Points de la grille qui tombent sur le disque du globe, une fois pour toutes : position (rayon 1), latitude et
 * longitude avant la rotation du globe (degrés), nuance de profondeur. Le globe tourne autour de son axe : à l'image,
 * la longitude vaut theta + rotation ; la latitude ne change pas.
 */
function globeGrid() {
  const [x, y, lat, theta, shade]: number[][] = [[], [], [], [], []]
  const [cp, sp] = [Math.cos(GLOBE_TILT), Math.sin(GLOBE_TILT)]
  for (let r = 0; r < GLOBE_ROWS; r++)
    for (let c = 0; c < GLOBE_ROWS; c++) {
      const px = ((c + 0.5) / GLOBE_ROWS) * 2 - 1
      const py = 1 - ((r + 0.5) / GLOBE_ROWS) * 2
      const rho = Math.hypot(px, py)
      if (rho > 1) continue
      const z = Math.sqrt(1 - rho * rho)
      x.push(px)
      y.push(py)
      lat.push(Math.asin(Math.max(-1, Math.min(1, py * cp + z * sp))) / RAD)
      theta.push(Math.atan2(px, -py * sp + z * cp) / RAD)
      shade.push(Math.min(SHADES - 1, Math.floor(z * SHADES)))
    }
  return { x, y, lat, theta, shade }
}
interface Hedge {
  cur: string
  t0: number
  a: P3
  b: P3
  paid: boolean
}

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
    let series = walk(N * 2 + 1, 0.3)
    let cycle = -1

    // --- pool : globe, orbite, couvertures, taille du pool ---
    const globe = globeGrid()
    const buckets: number[][] = Array.from({ length: 3 * SHADES }, () => [])
    const orbit = ORBIT.map((code, i) => ({ code, a: (i / ORBIT.length) * Math.PI * 2 + 0.4 }))
    const hedges: Hedge[] = []
    let comp = 0
    let compV = 0
    let core = 0
    let mouse = 0
    let mouseT = 0
    let nextHedge = 1
    let size = reduced ? 1.1 : SIZE.start
    let shown = size
    let sizeV = 0
    let earned = reduced ? 1.5 : 0
    let resetAt = 0
    let lastT = 0
    const half = canvas.closest<HTMLElement>('.split-half')
    const onMove = (e: PointerEvent) => {
      const r = half!.getBoundingClientRect()
      mouseT = ((e.clientX - r.left) / r.width - 0.5) * 0.5
    }
    const onLeave = () => (mouseT = 0)
    if (kind === 'pool' && half) {
      half.addEventListener('pointermove', onMove)
      half.addEventListener('pointerleave', onLeave)
    }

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
        series = walk(N * 2 + 1, 0.3)
      }
      const ct = reduced ? FX.draw + FX.lock + FX.run : t - c * FX_CYCLE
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

      // couverture : point de blocage, puis la ligne bloquée (et sa bande) et le cours évité avancent ensemble.
      // Une seule progression pour les deux : leurs pointes ont toujours la même abscisse.
      const pLock = clamp01((ct - FX.draw) / FX.lock)
      if (pLock > 0) {
        const run = clamp01((ct - FX.draw - FX.lock) / FX.run)
        const endX = lockX + (W * 0.96 - lockX) * run
        const step2 = (W * 0.96 - lockX) / N
        const cap = amp * 0.45

        // bande de protection, jusqu'à la pointe
        if (run > 0) {
          const g = ctx.createLinearGradient(0, lockY - cap, 0, lockY + cap)
          g.addColorStop(0, 'rgba(47, 107, 255, 0)')
          g.addColorStop(0.5, 'rgba(47, 107, 255, 0.10)')
          g.addColorStop(1, 'rgba(47, 107, 255, 0)')
          ctx.globalAlpha = fade
          ctx.fillStyle = g
          ctx.fillRect(lockX, lockY - cap, endX - lockX, cap * 2)
        }

        // cours évité, en pointillé pâle, jusqu'à la même abscisse (dernier segment interpolé)
        const n = run * N
        const k = Math.floor(n)
        const tipY = k >= N ? y(N * 2) : y(N + k) + (y(N + k + 1) - y(N + k)) * (n - k)
        if (run > 0) {
          ctx.globalAlpha = 0.5 * fade
          ctx.strokeStyle = '#8c7bff'
          ctx.lineWidth = 1.3
          ctx.setLineDash([3, 5])
          ctx.beginPath()
          ctx.moveTo(lockX, lockY)
          for (let i = 1; i <= k; i++) ctx.lineTo(lockX + i * step2, y(N + i))
          ctx.lineTo(endX, tipY)
          ctx.stroke()
          ctx.setLineDash([])
        }

        // ligne bloquée (halo + trait en dégradé)
        if (run > 0) {
          const lg = ctx.createLinearGradient(lockX, 0, Math.max(lockX + 1, endX), 0)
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
        }

        // les deux pointes, côte à côte, tant qu'elles avancent
        if (run > 0 && run < 1) {
          ctx.globalAlpha = 0.85 * fade
          ctx.fillStyle = '#8c7bff'
          ctx.beginPath()
          ctx.arc(endX, tipY, 2.4, 0, Math.PI * 2)
          ctx.fill()
          ctx.globalAlpha = fade
          ctx.fillStyle = '#2f6bff'
          ctx.beginPath()
          ctx.arc(endX, lockY, 3.2, 0, Math.PI * 2)
          ctx.fill()
        }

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

    const label = (text: string, x: number, y: number, a: number, align: CanvasTextAlign = 'center', px = 11) => {
      ctx.font = `500 ${px}px ${MONO}`
      ctx.textAlign = align
      ctx.textBaseline = 'middle'
      ctx.fillStyle = `rgba(${INK}, ${a})`
      ctx.letterSpacing = '1.5px'
      ctx.fillText(text, x, y)
      ctx.letterSpacing = '0px'
    }
    const hexPath = (x: number, y: number, r: number) => {
      ctx.beginPath()
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3
        if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
        else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
      }
      ctx.closePath()
    }
    const dot = (x: number, y: number, r: number, fill: string) => {
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }

    const drawPool = (t: number) => {
      const dt = Math.min(0.05, t - lastT)
      lastT = t
      // zone du dessin : haut de la moitié (le texte est dessous), échelle par rapport à une maquette 350 × 300
      const k = Math.min(W / 350, (H * 0.42) / 300)
      const cx = W * 0.5
      const cy = H * 0.25
      mouse += (mouseT - mouse) * (1 - Math.exp(-dt * 3))
      const yaw = Math.sin(t * 0.18) * 0.22 + mouse
      const pitch = 0.5 + Math.sin(t * 0.13) * 0.05
      // plan de l'orbite → écran (lacet, tangage, perspective) ; z > 0 = loin
      const P = ([x, y, z]: P3): P3 => {
        const x1 = x * Math.cos(yaw) + z * Math.sin(yaw)
        const z1 = -x * Math.sin(yaw) + z * Math.cos(yaw)
        const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch)
        const z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch)
        const s = 900 / (900 + z2)
        return [cx + x1 * s, cy + y2 * s, z2]
      }
      const inPlane = (r: number, a: number): P3 => [Math.cos(a) * r, 0, Math.sin(a) * r]
      const depthA = (z: number, r: number, near: number, far: number) => far + (near - far) * clamp01((r - z) / (2 * r))
      /**
       * Cercle de l'orbite ; `part` coupe l'arrière (derrière le globe) de l'avant. L'opacité suit la profondeur, au
       * centième près : les segments voisins de même opacité partent en un seul tracé (une vingtaine au lieu de 120).
       */
      const ring = (r: number, rgb: string, near: number, far: number, dash = 0, rot = 0, part: 'all' | 'back' | 'front' = 'all') => {
        let prev: P3 | null = null
        let open = -1
        const flush = () => {
          if (open >= 0) ctx.stroke()
          open = -1
        }
        for (let i = 0; i <= 120; i++) {
          const p = P(inPlane(r, (i / 120) * Math.PI * 2 + rot))
          if (prev && (!dash || Math.floor(i / dash) % 2 === 0)) {
            const zm = (prev[2] + p[2]) / 2
            if (part === 'all' || (part === 'back') === zm >= 0) {
              const a = Math.round(depthA(zm, r, near, far) * 100)
              if (a !== open) {
                flush()
                ctx.strokeStyle = `rgba(${rgb}, ${a / 100})`
                ctx.beginPath()
                open = a
              }
              ctx.moveTo(prev[0], prev[1])
              ctx.lineTo(p[0], p[1])
            } else flush()
          }
          prev = p
        }
        flush()
      }

      // taille du pool : ressort vers la cible ; plein, il reste un instant puis repart petit
      if (resetAt && t > resetAt) {
        size = SIZE.start
        earned = 0
        resetAt = 0
      }
      sizeV += ((size - shown) * 40 - sizeV * 7) * dt
      shown += sizeV * dt
      const r0 = 16 * k * shown
      const GR = 64 * k
      const r2 = 94 * k
      const r3 = 140 * k
      ctx.lineWidth = 1

      for (const c of orbit) c.a += 0.1 * dt
      compV += (-comp * 18 - compV * 5) * dt
      comp += compV * dt

      // globe centré sur l'Atlantique (les cinq villes restent visibles), léger balancement
      const lonRot = (-45 + 22 * Math.sin(t * 0.1)) * RAD
      const [cl, sl, cp, sp] = [Math.cos(lonRot), Math.sin(lonRot), Math.cos(GLOBE_TILT), Math.sin(GLOBE_TILT)]
      const gview = (v: P3, lift = 1): P3 => {
        const x = v[0] * cl - v[2] * sl
        const z1 = v[0] * sl + v[2] * cl
        return [cx + x * GR * lift, cy - (v[1] * cp - z1 * sp) * GR * lift, v[1] * sp + z1 * cp]
      }

      // nouvelle couverture, une à la fois : USD contre une devise dont la ville est visible avec New York
      if (!reduced && t > nextHedge && hedges.length === 0) {
        const free = ['MXN', 'BRL', 'ARS', 'EUR'].filter((c) => gview(toVec(CITIES[c]))[2] > 0.15)
        if (gview(toVec(CITIES.USD))[2] > 0.15 && free.length) {
          const cur = free[Math.floor(Math.random() * free.length)]
          hedges.push({ cur, t0: t, a: toVec(CITIES.USD), b: toVec(CITIES[cur]), paid: false })
          compV += 1.1
          nextHedge = t + HEDGE_TOTAL + 0.2 + Math.random() * 0.6
        } else nextHedge = t + 0.3
      }

      // 1. arrière : anneau marché gradué, moitié arrière de l'anneau en pointillés
      ring(r3, INK, 0.32, 0.1)
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        const [p1, p2] = [P(inPlane(r3, a)), P(inPlane(r3 - 6 * k, a))]
        ctx.strokeStyle = `rgba(${INK}, ${depthA(p1[2], r3, 0.4, 0.12)})`
        ctx.beginPath()
        ctx.moveTo(p1[0], p1[1])
        ctx.lineTo(p2[0], p2[1])
        ctx.stroke()
      }
      ring(r2, V, 0.6, 0.18, 3, comp * 0.14, 'back')

      // 2. globe en points : grille régulière à l'écran, chaque point prend la couleur du lieu sous lui. La grille et
      // la latitude de chaque point sont fixes (cf. globeGrid) ; seule la longitude tourne. Les points sont rangés par
      // couleur (terre, côte, mer) et par opacité au 1/16 près, puis remplis par paquets : une quarantaine de
      // remplissages au lieu de 1 800.
      const g = (2 * GR) / GLOBE_ROWS
      const lonDeg = lonRot / RAD
      for (const b of buckets) b.length = 0
      for (let n = 0; n < globe.lat.length; n++) {
        const lat = globe.lat[n]
        const lon = globe.theta[n] + lonDeg
        const kind = isLand(lat, lon) ? 0 : isCoast(lat, lon) ? 1 : 2
        buckets[kind * SHADES + globe.shade[n]].push(n)
      }
      buckets.forEach((list, bi) => {
        if (!list.length) return
        const kind = Math.floor(bi / SHADES)
        const f = 0.5 + 0.5 * ((bi % SHADES) + 0.5) / SHADES
        const rad = g * (kind === 0 ? 0.34 : 0.26)
        ctx.fillStyle = kind === 0 ? `rgba(${VI}, ${0.9 * f})` : kind === 1 ? `rgba(${V}, ${0.3 * f})` : `rgba(${V}, ${0.08 * f})`
        ctx.beginPath()
        for (const n of list) {
          const x = cx + globe.x[n] * GR
          const y = cy - globe.y[n] * GR
          ctx.moveTo(x + rad, y)
          ctx.arc(x, y, rad, 0, Math.PI * 2)
        }
        ctx.fill()
      })

      // 3. le pool : hexagone plein, qui s'éclaire quand une commission rentre
      core *= Math.exp(-dt * 1.8)
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r0 * 2.2)
      glow.addColorStop(0, 'rgba(251, 248, 241, 0.75)')
      glow.addColorStop(0.6, `rgba(${V}, ${0.12 + 0.3 * core})`)
      glow.addColorStop(1, `rgba(${V}, 0)`)
      ctx.fillStyle = glow
      ctx.fillRect(cx - r0 * 2.2, cy - r0 * 2.2, r0 * 4.4, r0 * 4.4)
      hexPath(cx, cy, r0)
      ctx.fillStyle = `rgba(${VI}, ${0.78 + 0.22 * core})`
      ctx.fill()
      ctx.strokeStyle = 'rgba(251, 248, 241, 0.9)'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.lineWidth = 1
      // taille de départ en pointillés : on voit de combien il a grossi
      hexPath(cx, cy, 16 * k * SIZE.start)
      ctx.setLineDash([2, 3])
      ctx.strokeStyle = `rgba(251, 248, 241, ${0.5 * clamp01((shown - SIZE.start) * 4)})`
      ctx.stroke()
      ctx.setLineDash([])
      if (earned > 0) {
        const txt = `+${earned.toFixed(1)}%`
        const ty = cy + r0 + 11
        ctx.font = `600 10px ${MONO}`
        const w = ctx.measureText(txt).width + 8
        ctx.fillStyle = 'rgba(251, 248, 241, 0.85)'
        ctx.fillRect(cx - w / 2, ty - 7, w, 14)
        label(txt, cx, ty, 0.75, 'center', 10)
      }

      // 4. couvertures : arc entre les villes, liquidité du pool, vie, commission qui revient
      const lit = new Set<string>()
      for (let i = hedges.length - 1; i >= 0; i--) {
        const h = hedges[i]
        const age = t - h.t0
        if (age > HEDGE_TOTAL) {
          hedges.splice(i, 1)
          continue
        }
        lit.add('USD')
        lit.add(h.cur)
        // grand cercle entre les deux villes, soulevé au-dessus du globe
        const om = Math.acos(Math.max(-1, Math.min(1, h.a[0] * h.b[0] + h.a[1] * h.b[1] + h.a[2] * h.b[2])))
        const lift = 0.14 + 0.25 * (om / Math.PI)
        const at = (u: number) => {
          const s1 = Math.sin((1 - u) * om) / Math.sin(om || 1e-6)
          const s2 = Math.sin(u * om) / Math.sin(om || 1e-6)
          return gview([h.a[0] * s1 + h.b[0] * s2, h.a[1] * s1 + h.b[1] * s2, h.a[2] * s1 + h.b[2] * s2], 1 + lift * Math.sin(Math.PI * u))
        }
        const fadeOut = 1 - clamp01((age - (HEDGE_TOTAL - HEDGE.end)) / HEDGE.end)
        const drawn = easeOut(clamp01(age / HEDGE.open))
        const backed = clamp01((age - HEDGE.open - HEDGE.back * 0.8) / 0.3)
        // l'arc : bleu fin (la couverture demandée), puis violet plein une fois adossé au pool
        ctx.lineWidth = 1 + backed * 0.8
        ctx.strokeStyle = backed > 0 ? `rgba(${VI}, ${0.9 * fadeOut})` : `rgba(${BLUE}, ${0.8 * fadeOut})`
        ctx.beginPath()
        for (let n = 0; n <= 40; n++) {
          const p = at((n / 40) * drawn)
          if (n) ctx.lineTo(p[0], p[1])
          else ctx.moveTo(p[0], p[1])
        }
        ctx.stroke()
        ctx.lineWidth = 1
        for (const v of [h.a, h.b]) {
          const p = gview(v)
          dot(p[0], p[1], 2.4, `rgba(${VI}, ${fadeOut})`)
        }
        // fil du pool au sommet de l'arc
        const apex = at(0.5)
        const ctrl = [(cx + apex[0]) / 2 + (apex[1] - cy) * 0.25, (cy + apex[1]) / 2 - (apex[0] - cx) * 0.25]
        const onThread = (u: number) => [
          (1 - u) * (1 - u) * cx + 2 * (1 - u) * u * ctrl[0] + u * u * apex[0],
          (1 - u) * (1 - u) * cy + 2 * (1 - u) * u * ctrl[1] + u * u * apex[1],
        ]
        const threadA = clamp01((age - HEDGE.open) / 0.3) * fadeOut
        if (threadA > 0) {
          ctx.setLineDash([2, 4])
          ctx.strokeStyle = `rgba(${VI}, ${0.45 * threadA})`
          ctx.beginPath()
          ctx.moveTo(cx, cy)
          ctx.quadraticCurveTo(ctrl[0], ctrl[1], apex[0], apex[1])
          ctx.stroke()
          ctx.setLineDash([])
        }
        const out = clamp01((age - HEDGE.open) / HEDGE.back)
        if (out > 0 && out < 1) {
          const [x, y] = onThread(easeOut(out))
          dot(x, y, 2.6, `rgba(${VI}, 1)`)
        }
        const live = clamp01((age - HEDGE.open - HEDGE.back) / HEDGE.live)
        if (live > 0 && live < 1) {
          const p = at((live * 2) % 1)
          dot(p[0], p[1], 2.2, `rgba(${VI}, ${0.9 * fadeOut})`)
        }
        const back = clamp01((age - HEDGE.open - HEDGE.back - HEDGE.live) / HEDGE.settle)
        if (back > 0 && back < 1) {
          const [x, y] = onThread(1 - easeOut(back))
          dot(x, y, 2.6, `rgba(${VI}, 1)`)
          if (back < 0.6) label('+0.5%', x + 8, y - 8, 0.55 * (1 - back / 0.6), 'left', 9)
        }
        // la commission arrive au pool : comptée dès que ce moment est passé (même si aucune image n'y est tombée)
        if (back > 0.92 && !h.paid) {
          h.paid = true
          core = 1
          earned += 0.5
          size = Math.min(SIZE.max, size + SIZE.step)
          if (size >= SIZE.max && !resetAt) resetAt = t + 3.5
        }
        // paire, poussée vers l'extérieur du globe pour ne pas couvrir l'arc
        const dx = apex[0] - cx
        const dy = apex[1] - cy
        const dl = Math.hypot(dx, dy) || 1
        label(`USD / ${h.cur}`, apex[0] + (dx / dl) * 16, apex[1] + (dy / dl) * 12, 0.55 * clamp01((age - HEDGE.open * 0.6) / 0.4) * fadeOut, dx < -8 ? 'right' : dx > 8 ? 'left' : 'center', 9)
      }

      // 5. avant : moitié avant de l'anneau en pointillés, devises (celles de la couverture s'allument)
      ring(r2, V, 0.6, 0.18, 3, comp * 0.14, 'front')
      const tags = orbit.map((c) => ({ c, d: P(inPlane(r3, c.a)), lp: P(inPlane(r3 + 18 * k, c.a)) })).sort((a, b) => b.d[2] - a.d[2])
      for (const { c, d, lp } of tags) {
        const near = clamp01((r3 - d[2]) / (2 * r3))
        const on = lit.has(c.code)
        dot(d[0], d[1], 1.5 + near + (on ? 1 : 0), on ? `rgba(${VI}, 0.95)` : `rgba(${INK}, ${0.25 + 0.45 * near})`)
        label(c.code, lp[0], lp[1], on ? 0.85 : 0.22 + 0.4 * near, lp[0] > cx + 8 ? 'left' : lp[0] < cx - 8 ? 'right' : 'center', Math.round(9 + 2 * near))
      }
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
      half?.removeEventListener('pointermove', onMove)
      half?.removeEventListener('pointerleave', onLeave)
    }
  }, [kind])

  return <canvas className={`split-backdrop ${kind}`} ref={ref} aria-hidden />
}
