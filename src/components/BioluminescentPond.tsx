'use client'

import { useEffect, useRef, useMemo } from 'react'
import type { PondState, PondSplash, PondStrike, GhostPath } from '@/app/api/trading-bot/pond-state/route'
import { getCurrencyColor, getCurrencyColorHSL } from '@/utils/currencyColor'

// ── Constants ───────────────────────────────────────────────────────────────

const POND_BG = '#050510'
const GRID_COLOR = 'rgba(15, 30, 60, 0.5)'
const GRID_COLOR_MAJOR = 'rgba(20, 50, 90, 0.7)'
const LABEL_COLOR = 'rgba(100, 180, 255, 0.85)'
const LABEL_FONT = '9px "JetBrains Mono", "Fira Code", monospace'
const SPLASH_COLOR = 'rgba(56, 189, 248, 0.7)'   // sky-400
const STRIKE_COLOR = 'rgba(52, 211, 153, 0.7)'    // emerald-400
const GHOST_COLOR = 'rgba(251, 191, 36, 0.5)'      // amber-400
const ENGINE_BADGE_COLOR = 'rgba(34, 211, 238, 0.9)' // cyan-400

const RIPPLE_LIFETIME_MS = 2000
const FLASH_LIFETIME_MS = 800
const GHOST_LIFETIME_MS = 3000
const GRID_SPACING = 10 // percentage units (0-100)

// ── Types ───────────────────────────────────────────────────────────────────

interface Ripple {
  x: number
  y: number
  startTime: number
  radius: number
  color: string
}

interface Flash {
  x: number
  y: number
  startTime: number
  color: string
}

interface GhostTrail {
  fromX: number
  fromY: number
  toX: number
  toY: number
  startTime: number
}

interface AssetLabel {
  asset: string
  x: number // 0-100 normalized
  y: number // 0-100 normalized
  isXrp: boolean
  isStable: boolean
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

function easeOutQuad(t: number): number {
  return 1 - (1 - t) * (1 - t)
}

/**
 * Extract a short asset code from a node ID like "XRP-534F4C4F" or "XRP/USDT".
 * Returns just the first token portion.
 */
function extractAssetCode(nodeId: string): string {
  // Handle "XRP-534F4C4F" format (hex currency code)
  const dashIdx = nodeId.indexOf('-')
  if (dashIdx > 0) {
    const first = nodeId.slice(0, dashIdx)
    // If it looks like a hex code, try to decode or just use first 4 chars
    if (/^[0-9A-Fa-f]{8,}$/.test(first)) {
      return first.slice(0, 4).toUpperCase()
    }
    return first.toUpperCase()
  }
  // Handle "XRP/USDT" format
  const slashIdx = nodeId.indexOf('/')
  if (slashIdx > 0) {
    return nodeId.slice(0, slashIdx).toUpperCase()
  }
  return nodeId.toUpperCase()
}

/**
 * Assign a stable 2D position (0-100) for an asset name using a simple hash.
 */
function assetPosition(asset: string): { x: number; y: number } {
  let h = 0
  for (let i = 0; i < asset.length; i++) {
    h = (h * 31 + asset.charCodeAt(i)) & 0xffffffff
  }
  // Use golden angle for even distribution
  const angle = (h * 2.399963) % (Math.PI * 2)
  const radius = 20 + ((h % 73) / 73) * 35 // 20-55% from center
  return {
    x: 50 + Math.cos(angle) * radius,
    y: 50 + Math.sin(angle) * radius,
  }
}

// ── Component ───────────────────────────────────────────────────────────────

interface BioluminescentPondProps {
  pondState: PondState | null
  error: string | null
  threshold: number
}

export default function BioluminescentPond({
  pondState,
  error,
  threshold,
}: BioluminescentPondProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animFrameRef = useRef<number>(0)
  const dimsRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 })
  const dprRef = useRef<number>(1)
  const initializedRef = useRef(false)

  // Mutable refs so the animation loop reads latest data without restarting
  const pondStateRef = useRef<PondState | null>(null)
  const assetLabelsRef = useRef<AssetLabel[]>([])
  const ripplesRef = useRef<Ripple[]>([])
  const flashesRef = useRef<Flash[]>([])
  const ghostTrailsRef = useRef<GhostTrail[]>([])

  // Keep refs in sync with props
  pondStateRef.current = pondState

  // ── Derive asset labels from pond state (splashes + strikes) ────────────
  const assetLabels: AssetLabel[] = useMemo(() => {
    if (!pondState) return []

    const assetSet = new Set<string>()

    // Extract assets from splashes
    for (const splash of pondState.recentSplashes) {
      const code = extractAssetCode(splash.assetNodeId)
      assetSet.add(code)
    }

    // Extract assets from strikes
    for (const strike of pondState.recentStrikes) {
      for (const nodeId of strike.pathNodeIds) {
        const code = extractAssetCode(nodeId)
        assetSet.add(code)
      }
    }

    // Extract assets from ghost paths
    for (const ghost of pondState.ghostPaths) {
      for (const nodeId of ghost.pathNodeIds) {
        const code = extractAssetCode(nodeId)
        assetSet.add(code)
      }
    }

    // Always include XRP as the anchor
    assetSet.add('XRP')

    const labels: AssetLabel[] = []
    for (const asset of assetSet) {
      const pos = assetPosition(asset)
      const upper = asset.toUpperCase()
      labels.push({
        asset: upper,
        x: pos.x,
        y: pos.y,
        isXrp: upper === 'XRP',
        isStable: ['USDT', 'USDC', 'AUDD', 'USD', 'RLUSD'].includes(upper),
      })
    }
    return labels
  }, [pondState])

  assetLabelsRef.current = assetLabels

  // ── Spawn helpers (called from animation loop via refs) ──────────────────

  const spawnSplashRipples = (x: number, y: number) => {
    const now = performance.now()
    for (let i = 0; i < 3; i++) {
      ripplesRef.current.push({
        x,
        y,
        startTime: now + i * 150,
        radius: 0,
        color: SPLASH_COLOR,
      })
    }
  }

  const spawnStrikeFlashes = (x: number, y: number) => {
    const now = performance.now()
    flashesRef.current.push({ x, y, startTime: now, color: STRIKE_COLOR })
  }

  const spawnGhostTrails = (fromX: number, fromY: number, toX: number, toY: number) => {
    const now = performance.now()
    ghostTrailsRef.current.push({ fromX, fromY, toX, toY, startTime: now })
  }

  // ── Canvas sizing (runs once on mount + resize) ─────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const sizeCanvas = () => {
      const dpr = window.devicePixelRatio || 1
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return false

      canvas.width = rect.width * dpr
      canvas.height = rect.height * dpr
      dprRef.current = dpr
      dimsRef.current = { w: rect.width, h: rect.height }

      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
      return true
    }

    // Initial size
    const sized = sizeCanvas()
    if (sized) {
      initializedRef.current = true
    }

    // Resize observer for container changes
    const resizeObserver = new ResizeObserver(() => {
      sizeCanvas()
    })
    resizeObserver.observe(canvas.parentElement || canvas)

    window.addEventListener('resize', sizeCanvas)

    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', sizeCanvas)
    }
  }, [])

  // ── Animation loop (stable — runs once, reads latest data from refs) ────
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let running = true

    const animate = (now: number) => {
      if (!running) return

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        animFrameRef.current = requestAnimationFrame(animate)
        return
      }

      const { w, h } = dimsRef.current
      if (w === 0 || h === 0) {
        animFrameRef.current = requestAnimationFrame(animate)
        return
      }

      // ── Coordinate mappers (use display dimensions) ───────────────────
      const mapX = (v: number) => (v / 100) * w
      const mapY = (v: number) => (v / 100) * h

      // ── Clear ─────────────────────────────────────────────────────────
      ctx.clearRect(0, 0, w, h)

      // ── Background ────────────────────────────────────────────────────
      ctx.fillStyle = POND_BG
      ctx.fillRect(0, 0, w, h)

      // ── Grid ───────────────────────────────────────────────────────────
      ctx.strokeStyle = GRID_COLOR
      ctx.lineWidth = 0.5
      for (let i = 0; i <= 100; i += GRID_SPACING) {
        const px = mapX(i)
        const py = mapY(i)
        ctx.beginPath()
        ctx.moveTo(px, 0)
        ctx.lineTo(px, h)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(0, py)
        ctx.lineTo(w, py)
        ctx.stroke()
      }

      // Major grid lines at 25, 50, 75
      ctx.strokeStyle = GRID_COLOR_MAJOR
      ctx.lineWidth = 1
      for (const pct of [25, 50, 75]) {
        const px = mapX(pct)
        const py = mapY(pct)
        ctx.beginPath()
        ctx.moveTo(px, 0)
        ctx.lineTo(px, h)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(0, py)
        ctx.lineTo(w, py)
        ctx.stroke()
      }

      // ── Draw ghost trails ─────────────────────────────────────────────
      for (const g of ghostTrailsRef.current) {
        const elapsed = now - g.startTime
        if (elapsed > GHOST_LIFETIME_MS) continue
        const t = elapsed / GHOST_LIFETIME_MS
        const alpha = 1 - t
        const gx1 = mapX(g.fromX)
        const gy1 = mapY(g.fromY)
        const gx2 = mapX(g.toX)
        const gy2 = mapY(g.toY)

        ctx.strokeStyle = GHOST_COLOR.replace('0.5', String(0.5 * alpha))
        ctx.lineWidth = 1.5
        ctx.setLineDash([4, 6])
        ctx.beginPath()
        ctx.moveTo(gx1, gy1)
        ctx.lineTo(gx2, gy2)
        ctx.stroke()
        ctx.setLineDash([])

        // Arrowhead at midpoint
        const mx = lerp(gx1, gx2, 0.5 + Math.sin(t * Math.PI) * 0.3)
        const my = lerp(gy1, gy2, 0.5 + Math.sin(t * Math.PI) * 0.3)
        ctx.fillStyle = GHOST_COLOR.replace('0.5', String(0.5 * alpha))
        ctx.beginPath()
        ctx.arc(mx, my, 2, 0, Math.PI * 2)
        ctx.fill()
      }

      // ── Draw ripples ──────────────────────────────────────────────────
      for (const r of ripplesRef.current) {
        const elapsed = now - r.startTime
        if (elapsed < 0 || elapsed > RIPPLE_LIFETIME_MS) continue
        const t = elapsed / RIPPLE_LIFETIME_MS
        const rx = mapX(r.x)
        const ry = mapY(r.y)
        const maxRadius = 30
        const radius = easeOutCubic(t) * maxRadius
        const alpha = 1 - t

        ctx.strokeStyle = SPLASH_COLOR.replace('0.7', String(0.7 * alpha))
        ctx.lineWidth = 1.5 * (1 - t * 0.5)
        ctx.beginPath()
        ctx.arc(rx, ry, radius, 0, Math.PI * 2)
        ctx.stroke()

        // Inner glow
        ctx.strokeStyle = SPLASH_COLOR.replace('0.7', String(0.3 * alpha))
        ctx.lineWidth = 3 * (1 - t)
        ctx.beginPath()
        ctx.arc(rx, ry, radius * 0.6, 0, Math.PI * 2)
        ctx.stroke()
      }

      // ── Draw flashes ──────────────────────────────────────────────────
      for (const f of flashesRef.current) {
        const elapsed = now - f.startTime
        if (elapsed > FLASH_LIFETIME_MS) continue
        const t = elapsed / FLASH_LIFETIME_MS
        const fx = mapX(f.x)
        const fy = mapY(f.y)
        const alpha = 1 - t
        const size = 4 + easeOutQuad(1 - t) * 12

        // Outer glow
        const gradient = ctx.createRadialGradient(fx, fy, 0, fx, fy, size * 2)
        gradient.addColorStop(0, STRIKE_COLOR.replace('0.7', String(0.7 * alpha)))
        gradient.addColorStop(0.3, STRIKE_COLOR.replace('0.7', String(0.3 * alpha)))
        gradient.addColorStop(1, 'rgba(52, 211, 153, 0)')
        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.arc(fx, fy, size * 2, 0, Math.PI * 2)
        ctx.fill()

        // Core
        ctx.fillStyle = STRIKE_COLOR.replace('0.7', String(alpha))
        ctx.beginPath()
        ctx.arc(fx, fy, size * 0.3, 0, Math.PI * 2)
        ctx.fill()
      }

      // ── Draw asset labels ─────────────────────────────────────────────
      const labels = assetLabelsRef.current
      for (const label of labels) {
        const lx = mapX(label.x)
        const ly = mapY(label.y)

        // Node dot — deterministic per-asset color from getCurrencyColor()
        const baseColor = getCurrencyColor(label.asset)
        ctx.fillStyle = label.isStable
          ? 'rgba(161, 161, 170, 0.6)'
          : baseColor
        ctx.beginPath()
        ctx.arc(lx, ly, label.isXrp ? 4 : 3, 0, Math.PI * 2)
        ctx.fill()

        // Glow ring — semi-transparent variant of the asset's base color
        const hsl = getCurrencyColorHSL(label.asset)
        ctx.strokeStyle = label.isStable
          ? 'rgba(161, 161, 170, 0.2)'
          : `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, 0.3)`
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(lx, ly, label.isXrp ? 8 : 6, 0, Math.PI * 2)
        ctx.stroke()

        // Label text
        ctx.fillStyle = LABEL_COLOR
        ctx.font = LABEL_FONT
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'

        // Truncate long asset names
        let displayName = label.asset
        if (displayName.length > 8) {
          displayName = displayName.slice(0, 7) + '…'
        }

        // Offset label above the dot
        const labelY = ly - (label.isXrp ? 10 : 8)
        ctx.fillText(displayName, lx, labelY)

        // Draw a subtle connecting line from dot to label
        ctx.strokeStyle = 'rgba(100, 180, 255, 0.15)'
        ctx.lineWidth = 0.5
        ctx.beginPath()
        ctx.moveTo(lx, ly - (label.isXrp ? 4 : 3))
        ctx.lineTo(lx, labelY + 2)
        ctx.stroke()
      }

      // ── Draw engine state badge (bottom-right) ────────────────────────
      const state = pondStateRef.current?.engineState ?? 'UNKNOWN'
      const badgeW = 120
      const badgeH = 22
      const badgeX = w - badgeW - 12
      const badgeY = h - badgeH - 12

      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.4)'
      ctx.lineWidth = 1
      roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 4)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = ENGINE_BADGE_COLOR
      ctx.font = '8px "JetBrains Mono", monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(`ENGINE: ${state}`, badgeX + badgeW / 2, badgeY + badgeH / 2)

      // ── Draw stats overlay (top-right) ────────────────────────────────
      const ps = pondStateRef.current
      if (ps) {
        const statsX = w - 12
        const statsY = 12
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
        ctx.strokeStyle = 'rgba(100, 180, 255, 0.2)'
        ctx.lineWidth = 1
        const statsW = 140
        const statsH = 52
        roundRect(ctx, statsX - statsW, statsY, statsW, statsH, 4)
        ctx.fill()
        ctx.stroke()

        ctx.fillStyle = 'rgba(100, 180, 255, 0.8)'
        ctx.font = '8px "JetBrains Mono", monospace'
        ctx.textAlign = 'right'
        ctx.fillText(`Splashes: ${ps.recentSplashes.length}`, statsX - 8, statsY + 14)
        ctx.fillText(`Strikes:  ${ps.recentStrikes.length}`, statsX - 8, statsY + 28)
        ctx.fillText(`Ghosts:   ${ps.ghostPaths.length}`, statsX - 8, statsY + 42)
      }

      // ── Cleanup expired effects ───────────────────────────────────────
      ripplesRef.current = ripplesRef.current.filter(
        (r) => now - r.startTime < RIPPLE_LIFETIME_MS
      )
      flashesRef.current = flashesRef.current.filter(
        (f) => now - f.startTime < FLASH_LIFETIME_MS
      )
      ghostTrailsRef.current = ghostTrailsRef.current.filter(
        (g) => now - g.startTime < GHOST_LIFETIME_MS
      )

      animFrameRef.current = requestAnimationFrame(animate)
    }

    // Wait for canvas to be initialized before starting
    const startLoop = () => {
      if (initializedRef.current && dimsRef.current.w > 0) {
        animFrameRef.current = requestAnimationFrame(animate)
      } else {
        // Retry in 50ms if canvas not ready yet
        setTimeout(startLoop, 50)
      }
    }
    startLoop()

    return () => {
      running = false
      cancelAnimationFrame(animFrameRef.current)
    }
  }, []) // Empty deps — runs once, reads everything from refs

  // ── Spawn effects when pondState changes ──────────────────────────────
  const prevSplashCountRef = useRef(0)
  const prevStrikeCountRef = useRef(0)
  const prevGhostCountRef = useRef(0)

  useEffect(() => {
    if (!pondState) return

    const currentSplashes = pondState.recentSplashes.length
    const currentStrikes = pondState.recentStrikes.length
    const currentGhosts = pondState.ghostPaths.length

    // Spawn ripples for new splashes
    if (currentSplashes > prevSplashCountRef.current) {
      const newSplashes = pondState.recentSplashes.slice(prevSplashCountRef.current)
      for (const splash of newSplashes) {
        const code = extractAssetCode(splash.assetNodeId)
        const pos = assetPosition(code)
        spawnSplashRipples(pos.x, pos.y)
      }
    }

    // Spawn flashes for new strikes
    if (currentStrikes > prevStrikeCountRef.current) {
      const newStrikes = pondState.recentStrikes.slice(prevStrikeCountRef.current)
      for (const strike of newStrikes) {
        if (strike.pathNodeIds.length > 0) {
          const code = extractAssetCode(strike.pathNodeIds[0])
          const pos = assetPosition(code)
          spawnStrikeFlashes(pos.x, pos.y)
        }
      }
    }

    // Spawn ghost trails for new ghost paths
    if (currentGhosts > prevGhostCountRef.current) {
      const newGhosts = pondState.ghostPaths.slice(prevGhostCountRef.current)
      for (const ghost of newGhosts) {
        if (ghost.pathNodeIds.length >= 2) {
          const fromCode = extractAssetCode(ghost.pathNodeIds[0])
          const toCode = extractAssetCode(ghost.pathNodeIds[ghost.pathNodeIds.length - 1])
          const fromPos = assetPosition(fromCode)
          const toPos = assetPosition(toCode)
          spawnGhostTrails(fromPos.x, fromPos.y, toPos.x, toPos.y)
        }
      }
    }

    prevSplashCountRef.current = currentSplashes
    prevStrikeCountRef.current = currentStrikes
    prevGhostCountRef.current = currentGhosts
  }, [pondState])

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="absolute inset-0 rounded-lg overflow-hidden border border-zinc-800 bg-zinc-950 shadow-xl">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        style={{ background: POND_BG }}
      />

      {/* Overlay title */}
      <div className="absolute top-0 left-0 w-full p-4 pointer-events-none z-10">
        <h2 className="text-xs uppercase tracking-widest text-sky-400 font-bold flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
          [BIOLUMINESCENT_POND] Kinetic State Surface
        </h2>
        <p className="text-[10px] text-zinc-500 mt-1 tracking-wider">
          Ripples = external impacts · Flashes = bot strikes · Trails = ghost paths
        </p>
      </div>

      {/* Error indicator */}
      {error && (
        <div className="absolute bottom-3 right-3 bg-red-950/80 border border-red-800 rounded px-2 py-1 text-[9px] text-red-400 font-mono">
          ⚠ POLLING DEGRADED
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-3 left-3 flex gap-3 text-[9px] font-mono pointer-events-none">
        <span className="flex items-center gap-1 text-sky-400">
          <span className="w-2 h-2 rounded-full bg-sky-400" /> Splash
        </span>
        <span className="flex items-center gap-1 text-emerald-400">
          <span className="w-2 h-2 rounded-full bg-emerald-400" /> Strike
        </span>
        <span className="flex items-center gap-1 text-amber-400">
          <span className="w-2 h-2 rounded-full bg-amber-400" /> Ghost
        </span>
      </div>
    </div>
  )
}

// ── Canvas utility ──────────────────────────────────────────────────────────

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y, x + w, y + r, r)
  ctx.lineTo(x + w, y + h - r)
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
  ctx.lineTo(x + r, y + h)
  ctx.arcTo(x, y + h, x, y + h - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.closePath()
}