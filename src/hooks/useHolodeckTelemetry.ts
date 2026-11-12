'use client'

import { useEffect, useRef, useState, useCallback } from 'react'

/**
 * Telemetry data structure for the Holodeck Perimeter HUD.
 * All fields are designed to be displayed at the viewport extremities.
 */
export interface HolodeckTelemetry {
  // Top Rim — High-Level Network Data
  tvl: number | null
  coreStatus: 'ONLINE' | 'DEGRADED' | 'OFFLINE'
  uptime: string | null

  // Left/Right Borders — Matrix Vitals
  activePoolCount: number | null
  systemHealthScore: number | null
  dbConnections: number | null

  // Bottom Rim — Terminal Ticker
  systemLogs: string[]
  blockHeight: number | null
  appVersion: string

  // Engine
  engineState: string | null
  engineTicksCollected: number | null

  // Micro-Feed — Lodestone forensic walk (lightweight aggregates, NOT summary)
  lodestoneGhosts: number | null
  lodestoneClusters: number | null

  // Micro-Feed — GEV globe viewer health (dashboard API proxy → gev:5001)
  gevOnline: boolean | null

  // Raw data for micro-feeds
  totalTrades: number | null
  recentTransactions: any[]
  metrics: any[]
}

const POLL_INTERVAL_MS = 5000

export function useHolodeckTelemetry(): HolodeckTelemetry {
  const [telemetry, setTelemetry] = useState<HolodeckTelemetry>({
    tvl: null,
    coreStatus: 'OFFLINE',
    uptime: null,
    activePoolCount: null,
    systemHealthScore: null,
    dbConnections: null,
    systemLogs: [],
    blockHeight: null,
    appVersion: '1.0.0',
    engineState: null,
    engineTicksCollected: null,
    lodestoneGhosts: null,
    lodestoneClusters: null,
    gevOnline: null,
    totalTrades: null,
    recentTransactions: [],
    metrics: [],
  })

  const mountedRef = useRef(true)

  const fetchTelemetry = useCallback(async () => {
    try {
      // Fetch trading bot data (transactions, metrics, engine status)
      const botRes = await fetch('/api/trading-bot', {
        signal: AbortSignal.timeout(8000),
      })
      const botData = botRes.ok ? await botRes.json() : null

      // Fetch pool matrix for active pool count
      const poolRes = await fetch('/api/pool-matrix', {
        signal: AbortSignal.timeout(5000),
      })
      const poolData = poolRes.ok ? await poolRes.json() : null

      // Fetch wallet balances for TVL approximation
      const walletRes = await fetch('/api/wallets/balances', {
        signal: AbortSignal.timeout(5000),
      })
      const walletData = walletRes.ok ? await walletRes.json() : null

      // Fetch notifications for system logs
      const notifRes = await fetch('/api/notifications', {
        signal: AbortSignal.timeout(5000),
      })
      const notifData = notifRes.ok ? await notifRes.json() : null

      // Lodestone forensic metrics — lightweight count_distinct aggregates,
      // mirroring the summary verdicts without the 45k-row dump
      const lodeRes = await fetch('/api/lodestone?view=metrics', {
        signal: AbortSignal.timeout(5000),
      })
      const lodeData = lodeRes.ok ? await lodeRes.json() : null

      // GEV globe viewer health — isolated so a dark viewer can never
      // take down the HUD telemetry stream
      let gevOnline: boolean | null = null
      try {
        const gevRes = await fetch('/api/gev', {
          signal: AbortSignal.timeout(5000),
        })
        const gevData = gevRes.ok ? await gevRes.json() : null
        gevOnline = gevData?.status === 'online'
      } catch {
        gevOnline = null
      }

      if (!mountedRef.current) return

      // --- Compute TVL ---
      let tvl: number | null = null
      if (walletData?.wallets) {
        tvl = walletData.wallets.reduce(
          (sum: number, b: any) => sum + (b.balance_xrp || 0),
          0
        )
      }

      // --- Core Status ---
      const engineState = botData?.engine_state || 'ACTIVE_IDLE'
      let coreStatus: HolodeckTelemetry['coreStatus'] = 'ONLINE'
      if (!botData) {
        coreStatus = 'OFFLINE'
      } else if (engineState === 'WARMING_UP') {
        coreStatus = 'DEGRADED'
      }

      // --- Uptime ---
      let uptime: string | null = null
      if (botData?.uptime_seconds != null) {
        const secs = Number(botData.uptime_seconds)
        const h = Math.floor(secs / 3600)
        const m = Math.floor((secs % 3600) / 60)
        const s = secs % 60
        uptime = `${h}h ${m}m ${s}s`
      }

      // --- Active Pool Count ---
      let activePoolCount: number | null = null
      if (poolData?.pools) {
        activePoolCount = Array.isArray(poolData.pools)
          ? poolData.pools.length
          : Object.keys(poolData.pools).length
      } else if (botData?.metrics) {
        // Derive from unique asset pairs in metrics
        const pairs = new Set(
          botData.metrics.map((m: any) => `${m.asset_sold}|${m.asset_bought}`)
        )
        activePoolCount = pairs.size
      }

      // --- System Health Score ---
      let systemHealthScore: number | null = null
      if (botData) {
        const hasEngine = !!botData.engine
        const hasTxs = (botData.total_trades || 0) > 0
        const engineOk = engineState !== 'WARMING_UP'
        systemHealthScore = Math.round(
          ((hasEngine ? 40 : 0) + (hasTxs ? 30 : 0) + (engineOk ? 30 : 0))
        )
      }

      // --- DB Connections ---
      // Default: assume 1 active connection to QuestDB
      const dbConnections: number | null = 1

      // --- System Logs ---
      const systemLogs: string[] = []
      if (notifData?.notifications) {
        const notifs = Array.isArray(notifData.notifications)
          ? notifData.notifications
          : []
        for (const n of notifs.slice(0, 10)) {
          systemLogs.push(
            `[${n.date || n.timestamp || n.time || '--'}] ${n.message || n.title || 'System event'}`
          )
        }
      }
      if (botData?.transactions?.length > 0) {
        const latest = botData.transactions[0]
        systemLogs.unshift(
          `[${latest.timestamp}] Trade: ${latest.amount_sold} ${latest.asset_sold} → ${latest.amount_bought} ${latest.asset_bought}`
        )
      }
      // Keep only last 20
      const trimmedLogs = systemLogs.slice(0, 20)

      // --- Block Height ---
      // Live ledger clock — rides /api/ledger/latest (Nov 6, 2026): the ledger
      // probe runs server-side inside the container network where `rippled`
      // resolves (a browser can never reach Docker-internal DNS);
      // cache:'no-store' per the house GET-handler caching doctrine (live
      // clock — Next must never cache this feed). Isolated try so a dark
      // rippled clock can never take down the rest of the HUD stream —
      // fail-quiet keeps the '--'/'SYNCING' placeholders.
      let blockHeight: number | null = null
      try {
        const ledgerRes = await fetch('/api/ledger/latest', {
          cache: 'no-store',
          signal: AbortSignal.timeout(5000),
        })
        const ledgerData = ledgerRes.ok ? await ledgerRes.json() : null
        const candidate = Number(ledgerData?.data?.ledgerIndex)
        if (Number.isFinite(candidate)) {
          blockHeight = candidate
        }
      } catch {
        // fail-quiet: telemetry.blockHeight stays null on a dark clock
      }

      setTelemetry({
        tvl,
        coreStatus,
        uptime,
        activePoolCount,
        systemHealthScore,
        dbConnections,
        systemLogs: trimmedLogs,
        blockHeight,
        appVersion: '1.0.0',
        engineState,
        engineTicksCollected: botData?.engine_ticks_collected ?? null,
        lodestoneGhosts: lodeData?.ghosts != null ? Number(lodeData.ghosts) : null,
        lodestoneClusters: lodeData?.clusters != null ? Number(lodeData.clusters) : null,
        gevOnline,
        totalTrades: botData?.total_trades != null ? Number(botData.total_trades) : null,
        recentTransactions: botData?.transactions ?? [],
        metrics: botData?.metrics ?? [],
      })
    } catch (err) {
      console.warn('Holodeck telemetry fetch failed:', err)
      if (mountedRef.current) {
        setTelemetry((prev) => ({
          ...prev,
          coreStatus: 'OFFLINE',
          systemLogs: [
            ...prev.systemLogs,
            `[ERR] Telemetry fetch failed: ${err instanceof Error ? err.message : 'Unknown'}`,
          ].slice(-20),
        }))
      }
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true

    // Initial fetch
    fetchTelemetry()

    // Poll
    const interval = setInterval(fetchTelemetry, POLL_INTERVAL_MS)

    return () => {
      mountedRef.current = false
      clearInterval(interval)
    }
  }, [fetchTelemetry])

  return telemetry
}