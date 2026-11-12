'use client'

import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useLedgerSync } from '@/hooks/useLedgerSync'
import { useHolodeckTelemetry, type HolodeckTelemetry } from '@/hooks/useHolodeckTelemetry'

// ──────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────
interface GatewayPanel {
  label: string
  route: string
  description: string
  accentClass: string
  /** Key for micro-feed data lookup */
  feedKey: 'radar' | 'bot' | 'matrix' | 'pulse' | 'comms' | 'lodestone' | 'gev'
}

const GATEWAYS: GatewayPanel[] = [
  { label: 'RADAR', route: '/radar', description: 'Mean reversion reversal detection engine', accentClass: 'shadow-cyan-500/30 border-cyan-500/40', feedKey: 'radar' },
  { label: 'BOT', route: '/bot', description: 'Automated mesh arbitrage execution core', accentClass: 'shadow-emerald-500/30 border-emerald-500/40', feedKey: 'bot' },
  { label: 'MATRIX', route: '/matrix', description: 'Asset pile inventory & node cluster topology', accentClass: 'shadow-indigo-500/30 border-indigo-500/40', feedKey: 'matrix' },
  { label: 'PULSE', route: '/pulse', description: 'System health & ledger heartbeat monitor', accentClass: 'shadow-amber-500/30 border-amber-500/40', feedKey: 'pulse' },
  { label: 'COMMS', route: '/comms', description: 'Notification center & alert dispatch log', accentClass: 'shadow-rose-500/30 border-rose-500/40', feedKey: 'comms' },
  { label: 'LODESTONE', route: '/lodestone', description: 'Forensic lineage walker & ghost topology', accentClass: 'shadow-violet-500/30 border-violet-500/40', feedKey: 'lodestone' },
  { label: 'GEV', route: '/gev', description: "God's Eye View — tactical globe & mobile tracking", accentClass: 'shadow-teal-500/30 border-teal-500/40', feedKey: 'gev' },
]

// ──────────────────────────────────────────────
// Ocean Background — Canvas layer with Bezier waves & ghost ships
// Now accepts swellTrigger from external ledger sync
// ──────────────────────────────────────────────
function OceanBackground({ swellTrigger }: { swellTrigger: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)
  const shipsRef = useRef<Array<{ x: number; y: number; speed: number; scale: number; mastHeight: number; hullWidth: number }>>([])
  const wavePhaseRef = useRef(0)
  const swellEnergyRef = useRef(0)
  const lastSwellRef = useRef(0)
  const prevTriggerRef = useRef(swellTrigger)

  // Initialize ghost ship positions
  useEffect(() => {
    shipsRef.current = [
      { x: 0.15, y: 0.35, speed: 0.00008, scale: 0.875, mastHeight: 60, hullWidth: 50 },
      { x: 0.55, y: 0.28, speed: 0.00005, scale: 0.625, mastHeight: 45, hullWidth: 38 },
      { x: 0.80, y: 0.42, speed: 0.00011, scale: 1.0625, mastHeight: 70, hullWidth: 58 },
    ]
  }, [])

  // React to external swell trigger from ledger close events
  useEffect(() => {
    if (swellTrigger !== prevTriggerRef.current) {
      prevTriggerRef.current = swellTrigger
      swellEnergyRef.current = 1.0
      lastSwellRef.current = performance.now()
    }
  }, [swellTrigger])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const drawShip = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      scale: number,
      mastHeight: number,
      hullWidth: number
    ) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(scale, scale)

      // Hull — wireframe polygon
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(-hullWidth * 0.5, 0)
      ctx.lineTo(-hullWidth * 0.35, -8)
      ctx.lineTo(hullWidth * 0.35, -8)
      ctx.lineTo(hullWidth * 0.5, 0)
      ctx.lineTo(hullWidth * 0.3, 4)
      ctx.lineTo(-hullWidth * 0.3, 4)
      ctx.closePath()
      ctx.stroke()

      // Bowsprit
      ctx.beginPath()
      ctx.moveTo(hullWidth * 0.5, 0)
      ctx.lineTo(hullWidth * 0.8, -14)
      ctx.stroke()

      // Main mast
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)'
      ctx.beginPath()
      ctx.moveTo(0, -8)
      ctx.lineTo(0, -mastHeight)
      ctx.stroke()

      // Fore mast
      ctx.beginPath()
      ctx.moveTo(hullWidth * 0.2, -8)
      ctx.lineTo(hullWidth * 0.2, -mastHeight * 0.75)
      ctx.stroke()

      // Main sail — luminous white with glow
      ctx.shadowColor = 'rgba(255, 255, 255, 0.35)'
      ctx.shadowBlur = 12
      ctx.fillStyle = 'rgba(255, 255, 255, 0.10)'
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'
      ctx.beginPath()
      ctx.moveTo(0, -mastHeight * 0.85)
      ctx.quadraticCurveTo(hullWidth * 0.25, -mastHeight * 0.5, 0, -mastHeight * 0.15)
      ctx.quadraticCurveTo(-hullWidth * 0.2, -mastHeight * 0.5, 0, -mastHeight * 0.85)
      ctx.fill()
      ctx.stroke()

      // Fore sail — luminous white with glow
      ctx.shadowColor = 'rgba(255, 255, 255, 0.30)'
      ctx.shadowBlur = 10
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)'
      ctx.beginPath()
      ctx.moveTo(hullWidth * 0.2, -mastHeight * 0.65)
      ctx.quadraticCurveTo(hullWidth * 0.4, -mastHeight * 0.35, hullWidth * 0.2, -mastHeight * 0.1)
      ctx.quadraticCurveTo(hullWidth * 0.05, -mastHeight * 0.35, hullWidth * 0.2, -mastHeight * 0.65)
      ctx.fill()
      ctx.stroke()

      // Jib sail — luminous white with glow
      ctx.shadowColor = 'rgba(255, 255, 255, 0.30)'
      ctx.shadowBlur = 10
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)'
      ctx.beginPath()
      ctx.moveTo(hullWidth * 0.2, -mastHeight * 0.6)
      ctx.lineTo(hullWidth * 0.7, -12)
      ctx.lineTo(hullWidth * 0.2, -8)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      ctx.restore()
    }

    const drawWaves = (ctx: CanvasRenderingContext2D, w: number, h: number, time: number, swell: number) => {
      // Multiple wave layers
      const layers = [
        { baseY: h * 0.80, amplitude: 18 + swell * 40, frequency: 0.008, speed: 0.0003, opacity: 0.12 },
        { baseY: h * 0.85, amplitude: 12 + swell * 28, frequency: 0.012, speed: -0.0004, opacity: 0.15 },
        { baseY: h * 0.90, amplitude: 9 + swell * 18, frequency: 0.016, speed: 0.0005, opacity: 0.10 },
        { baseY: h * 0.94, amplitude: 6 + swell * 12, frequency: 0.022, speed: -0.0003, opacity: 0.13 },
      ]

      for (const layer of layers) {
        ctx.beginPath()
        ctx.moveTo(0, h)

        for (let x = 0; x <= w; x += 2) {
          const y =
            layer.baseY +
            Math.sin(x * layer.frequency + time * layer.speed) * layer.amplitude +
            Math.sin(x * layer.frequency * 2.3 + time * layer.speed * 1.7) * layer.amplitude * 0.4 +
            Math.sin(x * layer.frequency * 0.5 + time * layer.speed * 0.6) * layer.amplitude * 0.6
          ctx.lineTo(x, y)
        }

        ctx.lineTo(w, h)
        ctx.closePath()
        ctx.fillStyle = `rgba(100, 210, 255, ${layer.opacity})`
        ctx.fill()
      }
    }

    const animate = (timestamp: number) => {
      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)

      // Decay swell energy
      const elapsed = timestamp - lastSwellRef.current
      swellEnergyRef.current = Math.max(0, swellEnergyRef.current - elapsed / 2000)

      // Draw waves
      wavePhaseRef.current += 0.016
      drawWaves(ctx, w, h, timestamp, swellEnergyRef.current)

      // Draw ghost ships
      for (const ship of shipsRef.current) {
        ship.x += ship.speed
        if (ship.x > 1.15) ship.x = -0.15
        const sx = ship.x * w
        const sy = ship.y * h
        drawShip(ctx, sx, sy, ship.scale, ship.mastHeight, ship.hullWidth)
      }

      // Subtle vignette gradient overlay
      const vignette = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.8)
      vignette.addColorStop(0, 'rgba(9, 9, 11, 0)')
      vignette.addColorStop(1, 'rgba(9, 9, 11, 0.5)')
      ctx.fillStyle = vignette
      ctx.fillRect(0, 0, w, h)

      animRef.current = requestAnimationFrame(animate)
    }

    animRef.current = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: 0 }}
      aria-hidden="true"
    />
  )
}

// ──────────────────────────────────────────────
// Top Rim — Ultra-thin status band with live telemetry
// ──────────────────────────────────────────────
function TopRim({ telemetry }: { telemetry: HolodeckTelemetry }) {
  const formatTVL = (v: number | null) => {
    if (v === null) return '--'
    return v >= 1_000_000 ? `$${(v / 1_000_000).toFixed(2)}M` : `$${v.toLocaleString()}`
  }

  const statusColor =
    telemetry.coreStatus === 'ONLINE'
      ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.5)] animate-pulse'
      : telemetry.coreStatus === 'DEGRADED'
      ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.5)] animate-pulse'
      : 'bg-red-500'

  const statusTextColor =
    telemetry.coreStatus === 'ONLINE'
      ? 'text-emerald-400'
      : telemetry.coreStatus === 'DEGRADED'
      ? 'text-amber-400'
      : 'text-red-500'

  return (
    <div className="fixed top-0 left-0 right-0 z-40 h-7 bg-zinc-950/90 backdrop-blur-sm border-b border-zinc-800/60 flex items-center px-3 gap-0 select-none">
      {/* TVL */}
      <div className="flex items-center gap-2 px-2 border-r border-zinc-800/40 h-full">
        <span className="text-zinc-600 text-[8px] font-bold uppercase tracking-[0.15em]">TVL</span>
        <span className="text-cyan-400 font-bold text-[10px] tracking-tight">{formatTVL(telemetry.tvl)}</span>
      </div>

      {/* Engine Status */}
      <div className="flex items-center gap-2 px-2 border-r border-zinc-800/40 h-full">
        <span className="text-zinc-600 text-[8px] font-bold uppercase tracking-[0.15em]">CORE</span>
        <div className="flex items-center gap-1">
          <span className={`w-1.5 h-1.5 rounded-none ${statusColor}`} />
          <span className={`text-[9px] font-bold tracking-widest ${statusTextColor}`}>
            {telemetry.coreStatus}
          </span>
        </div>
      </div>

      {/* Uptime */}
      <div className="flex items-center gap-2 px-2 border-r border-zinc-800/40 h-full">
        <span className="text-zinc-600 text-[8px] font-bold uppercase tracking-[0.15em]">UPTIME</span>
        <span className="text-zinc-300 text-[10px] font-medium">{telemetry.uptime ?? '--'}</span>
      </div>

      {/* Active Pools */}
      <div className="flex items-center gap-2 px-2 border-r border-zinc-800/40 h-full">
        <span className="text-zinc-600 text-[8px] font-bold uppercase tracking-[0.15em]">POOLS</span>
        <span className="text-indigo-400 text-[10px] font-medium">{telemetry.activePoolCount ?? '--'}</span>
      </div>

      {/* Engine Ticks */}
      <div className="flex items-center gap-2 px-2 border-r border-zinc-800/40 h-full">
        <span className="text-zinc-600 text-[8px] font-bold uppercase tracking-[0.15em]">TICKS</span>
        <span className="text-zinc-400 text-[10px] font-medium">{telemetry.engineTicksCollected ?? '--'}</span>
      </div>

      {/* Total Trades */}
      <div className="flex items-center gap-2 px-2 ml-auto h-full">
        <span className="text-zinc-600 text-[8px] font-bold uppercase tracking-[0.15em]">TRADES</span>
        <span className="text-zinc-500 text-[10px] font-medium">{telemetry.totalTrades?.toLocaleString() ?? '--'}</span>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────
// Left Border — Vertically rotated telemetry
// ──────────────────────────────────────────────
function LeftBorder({ telemetry }: { telemetry: HolodeckTelemetry }) {
  return (
    <div className="fixed left-0 top-7 bottom-6 w-6 z-30 flex flex-col items-center justify-center gap-6 select-none pointer-events-none">
      <span
        className="text-[8px] text-zinc-600 font-bold uppercase tracking-[0.2em] whitespace-nowrap"
        style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
      >
        POOLS:{telemetry.activePoolCount ?? '--'}
      </span>
      <span
        className="text-[8px] text-zinc-600 font-bold uppercase tracking-[0.2em] whitespace-nowrap"
        style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
      >
        DB:{telemetry.dbConnections !== null ? `${telemetry.dbConnections}CONN` : 'DOWN'}
      </span>
      <span
        className="text-[8px] text-zinc-600 font-bold uppercase tracking-[0.2em] whitespace-nowrap"
        style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
      >
        HLTH:{telemetry.systemHealthScore ?? '--'}%
      </span>
    </div>
  )
}

// ──────────────────────────────────────────────
// Right Border — Vertically rotated telemetry
// ──────────────────────────────────────────────
function RightBorder({ telemetry, ledgerIndex }: { telemetry: HolodeckTelemetry; ledgerIndex: number | null }) {
  const blockDisplay = ledgerIndex ?? telemetry.blockHeight
  return (
    <div className="fixed right-0 top-7 bottom-6 w-6 z-30 flex flex-col items-center justify-center gap-6 select-none pointer-events-none">
      <span
        className="text-[8px] text-zinc-600 font-bold uppercase tracking-[0.2em] whitespace-nowrap"
        style={{ writingMode: 'vertical-rl' }}
      >
        BLOCK:{blockDisplay !== null ? blockDisplay.toLocaleString() : '--'}
      </span>
      <span
        className="text-[8px] text-zinc-600 font-bold uppercase tracking-[0.2em] whitespace-nowrap"
        style={{ writingMode: 'vertical-rl' }}
      >
        NODE:SECURE
      </span>
      <span
        className="text-[8px] text-zinc-600 font-bold uppercase tracking-[0.2em] whitespace-nowrap"
        style={{ writingMode: 'vertical-rl' }}
      >
        VER:{telemetry.appVersion}
      </span>
    </div>
  )
}

function BottomRim({ telemetry, ledgerIndex }: { telemetry: HolodeckTelemetry; ledgerIndex: number | null }) {
  const blockDisplay = ledgerIndex ?? telemetry.blockHeight

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 h-10 bg-zinc-950/95 backdrop-blur-sm border-t border-zinc-800 flex items-center select-none overflow-hidden">
      <div className="flex items-center gap-6 whitespace-nowrap animate-marquee">
        
        {/* Live Ledger Index */}
        <span className="flex items-center gap-2 text-xs font-mono font-bold text-cyan-400">
          <span>LEDGER INDEX: #{blockDisplay?.toLocaleString() ?? 'SYNCING'}</span>
        </span>
        <span className="text-xs text-zinc-700">│</span>

        {/* Active Pools */}
        <span className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-400">
          <span>ACTIVE POOLS: {telemetry.activePoolCount ?? '--'}</span>
        </span>
        <span className="text-xs text-zinc-700">│</span>

        {/* System Health */}
        <span className="flex items-center gap-2 text-xs font-mono font-bold text-indigo-400">
          <span>SYSTEM HEALTH: {telemetry.systemHealthScore ?? '--'}%</span>
        </span>
        <span className="text-xs text-zinc-700">│</span>

        {/* TVL */}
        <span className="flex items-center gap-2 text-xs font-mono font-bold text-amber-400">
          <span>TVL: {telemetry.tvl ? `$${(telemetry.tvl / 1_000_000).toFixed(2)}M` : '--'}</span>
        </span>

        {/* Live System Logs Stream */}
        {telemetry.systemLogs.length > 0 && (
          <>
            <span className="text-xs text-zinc-700">│</span>
            <span className="text-xs font-mono text-zinc-300">
              LOG: {telemetry.systemLogs[telemetry.systemLogs.length - 1]}
            </span>
          </>
        )}

      </div>
    </div>
  )
}


// ──────────────────────────────────────────────
// Micro-feed particle preview for glass panels
// Renders a low-opacity ambient animation inside each panel
// ──────────────────────────────────────────────
function MicroFeedPreview({ feedKey, telemetry }: { feedKey: GatewayPanel['feedKey']; telemetry: HolodeckTelemetry }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = canvas.width
    const h = canvas.height

    // Generate particles based on feed type
    interface Particle {
      x: number
      y: number
      vx: number
      vy: number
      alpha: number
      size: number
    }

    const particleCount = 12
    const particles: Particle[] = []

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        alpha: 0.03 + Math.random() * 0.05,
        size: 1 + Math.random() * 2,
      })
    }

    // Color per feed type
    const colors: Record<string, string> = {
      radar: 'rgba(6, 182, 212, OPACITY)',    // cyan
      bot: 'rgba(52, 211, 153, OPACITY)',      // emerald
      matrix: 'rgba(99, 102, 241, OPACITY)',   // indigo
      pulse: 'rgba(251, 191, 36, OPACITY)',    // amber
      comms: 'rgba(244, 63, 94, OPACITY)',     // rose
      lodestone: 'rgba(139, 92, 246, OPACITY)', // violet
      gev: 'rgba(20, 184, 166, OPACITY)',       // teal
    }

    const baseColor = colors[feedKey] || 'rgba(148, 163, 184, OPACITY)'

    const animate = () => {
      ctx.clearRect(0, 0, w, h)

      // Draw faint grid lines for matrix/comms/lodestone
      if (feedKey === 'matrix' || feedKey === 'comms' || feedKey === 'lodestone') {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.03)'
        ctx.lineWidth = 0.5
        for (let x = 0; x < w; x += 20) {
          ctx.beginPath()
          ctx.moveTo(x, 0)
          ctx.lineTo(x, h)
          ctx.stroke()
        }
        for (let y = 0; y < h; y += 20) {
          ctx.beginPath()
          ctx.moveTo(0, y)
          ctx.lineTo(w, y)
          ctx.stroke()
        }
      }

      // Draw particles
      for (const p of particles) {
        p.x += p.vx
        p.y += p.vy

        // Wrap around
        if (p.x < 0) p.x = w
        if (p.x > w) p.x = 0
        if (p.y < 0) p.y = h
        if (p.y > h) p.y = 0

        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.fillStyle = baseColor.replace('OPACITY', String(p.alpha))
        ctx.fill()
      }

      // Draw connecting lines for nearby particles (matrix/lodestone-style)
      if (feedKey === 'matrix' || feedKey === 'lodestone') {
        for (let i = 0; i < particles.length; i++) {
          for (let j = i + 1; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x
            const dy = particles[i].y - particles[j].y
            const dist = Math.sqrt(dx * dx + dy * dy)
            if (dist < 40) {
              ctx.beginPath()
              ctx.moveTo(particles[i].x, particles[i].y)
              ctx.lineTo(particles[j].x, particles[j].y)
              ctx.strokeStyle =
                feedKey === 'lodestone'
                  ? `rgba(139, 92, 246, ${0.02 * (1 - dist / 40)})`
                  : `rgba(99, 102, 241, ${0.02 * (1 - dist / 40)})`
              ctx.lineWidth = 0.5
              ctx.stroke()
            }
          }
        }
      }

      // Draw faint sine wave for pulse
      if (feedKey === 'pulse') {
        ctx.beginPath()
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.06)'
        ctx.lineWidth = 1
        for (let x = 0; x < w; x += 2) {
          const y = h / 2 + Math.sin(x * 0.05 + Date.now() * 0.002) * 15
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }

      // Draw a slowly rotating wireframe globe for gev
      if (feedKey === 'gev') {
        const t = Date.now() * 0.0006
        const cx = w / 2
        const cy = h * 0.42
        const r = Math.min(w, h) * 0.28
        ctx.strokeStyle = 'rgba(20, 184, 166, 0.08)'
        ctx.lineWidth = 0.5
        // Outer sphere
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.stroke()
        // Meridians — vertical ellipses sweeping through the phase
        for (let k = 0; k < 3; k++) {
          const rx = Math.abs(Math.cos(t + (Math.PI * k) / 3)) * r
          if (rx < 0.5) continue
          ctx.beginPath()
          ctx.ellipse(cx, cy, rx, r, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
        // Latitude lines
        for (const ly of [-0.45, 0, 0.45]) {
          const yy = cy + ly * r
          const half = Math.sqrt(Math.max(0, 1 - ly * ly)) * r
          ctx.beginPath()
          ctx.moveTo(cx - half, yy)
          ctx.lineTo(cx + half, yy)
          ctx.stroke()
        }
      }

      animRef.current = requestAnimationFrame(animate)
    }

    animRef.current = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(animRef.current)
    }
  }, [feedKey])

  // Live data micro-text based on feed
  const microText = useMemo(() => {
    switch (feedKey) {
      case 'radar':
        return telemetry.totalTrades !== null ? `${telemetry.totalTrades} signals` : 'idle scan'
      case 'bot':
        return telemetry.engineState ? `engine: ${telemetry.engineState}` : 'standby'
      case 'matrix':
        return telemetry.activePoolCount !== null ? `${telemetry.activePoolCount} pools` : 'loading'
      case 'pulse':
        return telemetry.systemHealthScore !== null ? `health ${telemetry.systemHealthScore}%` : 'monitoring'
      case 'comms':
        return telemetry.systemLogs.length > 0 ? `${telemetry.systemLogs.length} events` : 'clear'
      case 'lodestone':
        return telemetry.lodestoneGhosts !== null
          ? `${telemetry.lodestoneGhosts} ghosts · ${telemetry.lodestoneClusters ?? 0} clusters`
          : 'idle walk'
      case 'gev':
        return telemetry.gevOnline === true
          ? 'globe online'
          : telemetry.gevOnline === false
            ? 'globe dark'
            : 'linking…'
      default:
        return ''
    }
  }, [feedKey, telemetry])

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-none">
      <canvas
        ref={canvasRef}
        width={208}
        height={288}
        className="absolute inset-0 w-full h-full opacity-60"
      />
      {/* Micro text overlay */}
      <div className="absolute bottom-3 left-0 right-0 text-center">
        <span className="text-[7px] text-zinc-700 font-medium tracking-wider uppercase">
          {microText}
        </span>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────
// Glassmorphic Gateway Panel with micro-feed
// ──────────────────────────────────────────────
function GlassPanel({
  gateway,
  isActive,
  isZooming,
  holdProgress = 0,
  onSelect,
  telemetry,
}: {
  gateway: GatewayPanel
  isActive: boolean
  isZooming: boolean
  holdProgress?: number
  onSelect: () => void
  telemetry: HolodeckTelemetry
}) {
  return (
    <div
      onClick={(e) => {
        // Only select on tap — hold-to-enter is handled by the carousel container
        if (!isActive) {
          e.stopPropagation()
          onSelect()
        }
      }}
      className={`
        relative flex-shrink-0 w-52 h-72 rounded-none
        backdrop-blur-sm bg-zinc-950/5
        border border-zinc-800/50
        flex flex-col items-center justify-center gap-3
        transition-all duration-500 ease-out
        cursor-pointer select-none
        group
        ${isActive
          ? `scale-105 ${gateway.accentClass} border-opacity-70 shadow-[0_0_30px_rgba(6,182,212,0.15)]`
          : 'scale-95 opacity-70 hover:opacity-90 hover:scale-100'
        }
        ${isZooming ? 'animate-holodeck-zoom' : ''}
      `}
      style={{
        transformStyle: 'preserve-3d',
        perspective: '800px',
      }}
    >
      {/* Micro-feed ambient preview */}
      <MicroFeedPreview feedKey={gateway.feedKey} telemetry={telemetry} />

      {/* Inner glow on active */}
      {isActive && (
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-900/10 to-transparent pointer-events-none" />
      )}

      {/* Label */}
      <span
        className={`
          text-sm font-bold tracking-[0.3em] transition-all duration-300 relative z-10
          ${isActive ? 'text-zinc-100' : 'text-zinc-500 group-hover:text-zinc-300'}
        `}
      >
        {gateway.label}
      </span>

      {/* Divider line */}
      <div
        className={`
          w-8 h-px transition-all duration-300 relative z-10
          ${isActive ? 'bg-cyan-500/60 w-12' : 'bg-zinc-700 group-hover:bg-zinc-600'}
        `}
      />

      {/* Description */}
      <span className="text-[9px] text-zinc-600 font-medium tracking-wide text-center px-4 leading-relaxed relative z-10">
        {gateway.description}
      </span>

      {/* Corner accents */}
      <div className="absolute top-1.5 left-1.5 w-2 h-2 border-t border-l border-zinc-700/40 pointer-events-none" />
      <div className="absolute top-1.5 right-1.5 w-2 h-2 border-t border-r border-zinc-700/40 pointer-events-none" />
      <div className="absolute bottom-1.5 left-1.5 w-2 h-2 border-b border-l border-zinc-700/40 pointer-events-none" />
      <div className="absolute bottom-1.5 right-1.5 w-2 h-2 border-b border-r border-zinc-700/40 pointer-events-none" />

      {/* Active corner accents glow */}
      {isActive && (
        <>
          <div className="absolute top-1.5 left-1.5 w-2 h-2 border-t border-l border-cyan-500/40 pointer-events-none shadow-[0_0_4px_rgba(6,182,212,0.3)]" />
          <div className="absolute top-1.5 right-1.5 w-2 h-2 border-t border-r border-cyan-500/40 pointer-events-none shadow-[0_0_4px_rgba(6,182,212,0.3)]" />
          <div className="absolute bottom-1.5 left-1.5 w-2 h-2 border-b border-l border-cyan-500/40 pointer-events-none shadow-[0_0_4px_rgba(6,182,212,0.3)]" />
          <div className="absolute bottom-1.5 right-1.5 w-2 h-2 border-b border-r border-cyan-500/40 pointer-events-none shadow-[0_0_4px_rgba(6,182,212,0.3)]" />
        </>
      )}

      {/* Hold-to-enter progress ring on active panel */}
      {isActive && holdProgress > 0 && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 208 288"
        >
          <rect
            x="2"
            y="2"
            width="204"
            height="284"
            fill="none"
            stroke="rgba(6, 182, 212, 0.5)"
            strokeWidth="2"
            strokeDasharray={`${(204 + 284) * 2}`}
            strokeDashoffset={`${(204 + 284) * 2 * (1 - holdProgress)}`}
            className="transition-none"
          />
        </svg>
      )}
    </div>
  )
}

// ──────────────────────────────────────────────
// Zoom overlay — full-screen expansion on click
// ──────────────────────────────────────────────
function ZoomOverlay({ active, targetRoute }: { active: boolean; targetRoute: string }) {
  const router = useRouter()

  useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => {
      router.push(targetRoute)
    }, 600)
    return () => clearTimeout(timer)
  }, [active, targetRoute, router])

  if (!active) return null

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950 animate-holodeck-zoom-in pointer-events-none" />
  )
}

// ──────────────────────────────────────────────
// Main Holodeck Page — The Command Deck
// ──────────────────────────────────────────────
export default function HolodeckPage() {
  const router = useRouter()
  const [activeIndex, setActiveIndex] = useState(0)
  const [zooming, setZooming] = useState(false)
  const [zoomTarget, setZoomTarget] = useState('')
  const [dragOffset, setDragOffset] = useState(0) // live drag offset in px
  const [holdProgress, setHoldProgress] = useState(0) // 0→1 during hold-to-enter
  const carouselRef = useRef<HTMLDivElement>(null)
  const holdAnimRef = useRef<number>(0)
  const activeIndexRef = useRef(activeIndex)
  // Keep activeIndexRef in sync for hold-timer closure
  useEffect(() => { activeIndexRef.current = activeIndex }, [activeIndex])
  const dragStateRef = useRef<{
    dragging: boolean
    startX: number
    lastX: number
    offset: number
    holdTimer: number | null
  }>({
    dragging: false,
    startX: 0,
    lastX: 0,
    offset: 0,
    holdTimer: null,
  })

  // Live data hooks
  const { swellTrigger, ledgerIndex, closeTime, connected: ledgerConnected } = useLedgerSync()
  const telemetry = useHolodeckTelemetry()

  // ── Panel selection → zoom → navigate ─────
  // useCallback so the keyboard effect and the hold-timer can list this as a
  // dependency without resubscribing every render — identity changes only
  // when `zooming` flips (setZoomTarget/setZooming are stable).
  const handlePanelSelect = useCallback(
    (route: string) => {
      if (zooming) return
      setZoomTarget(route)
      setZooming(true)
    },
    [zooming]
  )

  // ── Keyboard navigation ────────────────────
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (zooming) return
      if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev - 1 + GATEWAYS.length) % GATEWAYS.length)
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev + 1) % GATEWAYS.length)
      } else if (e.key === 'Enter') {
        handlePanelSelect(GATEWAYS[activeIndex].route)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [activeIndex, zooming, handlePanelSelect])

  // ── Drag-to-spin carousel handlers ─────────
  const PANEL_WIDTH = 200 // spacing between panel centers in the carousel
  const HOLD_DURATION = 150 // ms to hold before entering active panel

  const cancelHold = useCallback(() => {
    const ds = dragStateRef.current
    if (ds.holdTimer !== null) {
      clearTimeout(ds.holdTimer)
      ds.holdTimer = null
    }
    cancelAnimationFrame(holdAnimRef.current)
    setHoldProgress(0)
  }, [])

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (zooming) return
    // Capture pointer for reliable tracking
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)

    dragStateRef.current.dragging = true
    dragStateRef.current.startX = e.clientX
    dragStateRef.current.lastX = e.clientX
    dragStateRef.current.offset = 0
    setDragOffset(0)

    // Start hold-to-enter timer
    const startTime = Date.now()
    setHoldProgress(0)

    const animateHold = () => {
      if (!dragStateRef.current.dragging) return
      const elapsed = Date.now() - startTime
      const progress = Math.min(elapsed / HOLD_DURATION, 1)
      setHoldProgress(progress)
      if (progress < 1 && dragStateRef.current.dragging) {
        holdAnimRef.current = requestAnimationFrame(animateHold)
      }
    }
    holdAnimRef.current = requestAnimationFrame(animateHold)

    dragStateRef.current.holdTimer = window.setTimeout(() => {
      if (dragStateRef.current.dragging) {
        handlePanelSelect(GATEWAYS[activeIndexRef.current].route)
      }
      dragStateRef.current.holdTimer = null
      cancelAnimationFrame(holdAnimRef.current)
      setHoldProgress(0)
    }, HOLD_DURATION)
  }, [zooming, handlePanelSelect])

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragStateRef.current.dragging) return
    const dx = e.clientX - dragStateRef.current.startX

    // Cancel hold if user drags beyond a tiny threshold
    if (Math.abs(dx) > 5) {
      cancelHold()
    }

    dragStateRef.current.lastX = e.clientX
    dragStateRef.current.offset = dx
    setDragOffset(dx)
  }, [cancelHold])

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (!dragStateRef.current.dragging) return
    dragStateRef.current.dragging = false
    ;(e.target as HTMLElement).releasePointerCapture?.(e.pointerId)

    cancelHold()

    const totalDrag = dragStateRef.current.offset
    const absDrag = Math.abs(totalDrag)

    if (absDrag < 5) {
      // Tiny movement — treat as a tap, no further action needed
      setDragOffset(0)
      return
    }

    // Determine how many panels to shift
    const steps = Math.round(totalDrag / PANEL_WIDTH)
    if (steps !== 0) {
      setActiveIndex((prev) => {
        let next = prev - steps
        // Wrap around
        while (next < 0) next += GATEWAYS.length
        while (next >= GATEWAYS.length) next -= GATEWAYS.length
        return next
      })
    }

    // Reset drag offset with a smooth snap-back animation
    setDragOffset(0)
  }, [cancelHold])

  const handlePointerCancel = useCallback((e: React.PointerEvent) => {
    dragStateRef.current.dragging = false
    cancelHold()
    setDragOffset(0)
  }, [cancelHold])

  // ── Render ─────────────────────────────────
  return (
    <div className="relative min-h-screen bg-zinc-950 overflow-hidden flex flex-col">
      {/* Layer 0: Ocean Background — synced to ledger close events */}
      <OceanBackground swellTrigger={swellTrigger} />

      {/* Layer 1: Perimeter HUD — live telemetry at viewport extremities */}
      <TopRim telemetry={telemetry} />
      <LeftBorder telemetry={telemetry} />
      <RightBorder telemetry={telemetry} ledgerIndex={ledgerIndex} />
      <BottomRim telemetry={telemetry} ledgerIndex={ledgerIndex} />

      {/* Layer 2: Center Gateway Deck — drag-to-spin carousel */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-6">
        {/* Carousel container — all panels absolutely positioned, active one dead center */}
        <div
          ref={carouselRef}
          className="relative w-full cursor-grab active:cursor-grabbing touch-none select-none"
          style={{ height: '340px' }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
        >
          {GATEWAYS.map((gw, i) => {
            // Compute shortest modular distance for wrapping carousel
            const rawDist = i - activeIndex
            const n = GATEWAYS.length
            const distance = ((rawDist + n / 2) % n + n) % n - n / 2
            const absDist = Math.abs(distance)
            const dragShift = dragStateRef.current.dragging ? dragOffset : 0
            const baseX = distance * PANEL_WIDTH
            return (
              <div
                key={gw.label}
                className="absolute top-1/2 left-1/2"
                style={{
                  transform: `translate(calc(-50% + ${baseX + dragShift}px), -50%) scale(${1 - absDist * 0.06})`,
                  opacity: 1 - absDist * 0.25,
                  zIndex: 5 - absDist,
                  filter: absDist > 1 ? 'blur(1px)' : 'none',
                  transition: dragStateRef.current.dragging
                    ? 'none'
                    : 'transform 0.5s ease-out, opacity 0.5s ease-out, filter 0.5s ease-out',
                }}
              >
                  <GlassPanel
                    gateway={gw}
                    isActive={i === activeIndex}
                    isZooming={zooming && i === activeIndex}
                    holdProgress={i === activeIndex ? holdProgress : 0}
                    onSelect={() => setActiveIndex(i)}
                    telemetry={telemetry}
                  />
              </div>
            )
          })}
        </div>
      </div>

      {/* Layer 3: Zoom Overlay */}
      <ZoomOverlay active={zooming} targetRoute={zoomTarget} />
    </div>
  )
}
