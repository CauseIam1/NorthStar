import { useEffect, useState, useRef, useCallback } from 'react'

// ─────────────────────────────────────────────────────────────────────────
// Type Definitions for the Matrix Biome
// ─────────────────────────────────────────────────────────────────────────

export interface MatrixNode {
  id: string
  asset: string
  issuer: string
  balance: number
  xrpEquivalent: number | null
  category: 'volcanic' | 'stratus' | 'isolated' | 'xrp_core'
  // 80/20 split data
  coreCapital: number
  sidelinedCapital: number
  splitRatio: number
  // Position in 3D space (assigned by layout engine)
  position: [number, number, number]
  // Velocity tracking
  velocity: number
  velocityDirection: 'up' | 'down' | 'neutral'
}

export interface TransactionTracer {
  id: string
  fromAsset: string
  toAsset: string
  amount: number
  type: 'buy' | 'sell' | 'multi-hop'
  hopPath: string[]
  timestamp: number
  // Visual state
  progress: number // 0 to 1
  color: 'emerald' | 'red' | 'amber'
}

export interface MatrixSummary {
  totalActivePools: number
  totalSwaps: number
  totalVolumeSold: number
  overallWinRatePct: number
}

export interface StressTestState {
  deviationOverride: number | null
  guardrailBypass: boolean
  dryMode: boolean
}

export interface GuardrailState {
  minimumPoolDepthXrp: number
  activeGuardrails: string[]
}

export interface MatrixData {
  nodes: MatrixNode[]
  tracers: TransactionTracer[]
  summary: MatrixSummary | null
  stressTest: StressTestState
  guardrails: GuardrailState
  lastUpdate: number
}

// ─────────────────────────────────────────────────────────────────────────
// Layout Engine: Map assets to 3D positions
// ─────────────────────────────────────────────────────────────────────────

function computeNodeLayout(
  assets: any[],
  poolData: any
): MatrixNode[] {
  const nodes: MatrixNode[] = []
  const totalXrpEq =
    assets.reduce((sum: number, a: any) => sum + (a.xrp_equivalent || 0), 0) || 1

  // XRP Core at origin
  const xrpHoldings = assets.filter((a: any) => a.asset === 'XRP')
  const totalXrp = xrpHoldings.reduce((sum: number, a: any) => sum + a.balance, 0)

  nodes.push({
    id: 'xrp_core',
    asset: 'XRP',
    issuer: 'NATIVE',
    balance: totalXrp,
    xrpEquivalent: totalXrp,
    category: 'xrp_core',
    coreCapital: totalXrp * 0.8,
    sidelinedCapital: totalXrp * 0.2,
    splitRatio: 0.8,
    position: [0, -2, 0],
    velocity: 0,
    velocityDirection: 'neutral',
  })

  // Volcanic mountains (XRP-paired assets) - arranged in a ring at mid-height
  const volcanic = assets.filter(
    (a: any) =>
      a.asset !== 'XRP' &&
      a.xrp_equivalent !== null &&
      !a.asset.includes('/') &&
      a.issuer !== 'sky-pool' &&
      a.asset !== 'SGB' &&
      !a.asset.toLowerCase().includes('songbird')
  )

  volcanic.forEach((a: any, i: number) => {
    const angle = (i / Math.max(volcanic.length, 1)) * Math.PI * 2
    const radius = 3 + (a.xrp_equivalent || 0) / (totalXrpEq * 0.1)
    const height = 1 + (a.xrp_equivalent || 0) / (totalXrpEq * 0.05)
    const coreCapital = (a.balance || 0) * 0.8
    const sidelinedCapital = (a.balance || 0) * 0.2

    nodes.push({
      id: `volcanic_${a.asset}`,
      asset: a.asset,
      issuer: a.issuer,
      balance: a.balance,
      xrpEquivalent: a.xrp_equivalent,
      category: 'volcanic',
      coreCapital,
      sidelinedCapital,
      splitRatio: 0.8,
      position: [
        Math.cos(angle) * radius,
        height,
        Math.sin(angle) * radius,
      ],
      velocity: Math.random() * 0.5,
      velocityDirection: Math.random() > 0.5 ? 'up' : 'down',
    })
  })

  // Stratus ponds (non-XRP AMM pools) - floating above
  const stratus = assets.filter(
    (a: any) =>
      a.asset !== 'XRP' &&
      (a.xrp_equivalent === null || a.asset.includes('/') || a.issuer === 'sky-pool') &&
      a.asset !== 'SGB' &&
      !a.asset.toLowerCase().includes('songbird')
  )

  stratus.forEach((a: any, i: number) => {
    const angle = (i / Math.max(stratus.length, 1)) * Math.PI * 2 + Math.PI / 3
    const radius = 5
    const height = 4 + Math.random() * 2
    const coreCapital = (a.balance || 0) * 0.8
    const sidelinedCapital = (a.balance || 0) * 0.2

    nodes.push({
      id: `stratus_${a.asset}`,
      asset: a.asset,
      issuer: a.issuer,
      balance: a.balance,
      xrpEquivalent: a.xrp_equivalent,
      category: 'stratus',
      coreCapital,
      sidelinedCapital,
      splitRatio: 0.8,
      position: [
        Math.cos(angle) * radius,
        height,
        Math.sin(angle) * radius,
      ],
      velocity: Math.random() * 0.3,
      velocityDirection: 'neutral',
    })
  })

  // Isolated blobs - periphery
  const isolated = assets.filter(
    (a: any) =>
      a.asset === 'SGB' || a.asset.toLowerCase().includes('songbird')
  )

  isolated.forEach((a: any, i: number) => {
    const angle = (i / Math.max(isolated.length, 1)) * Math.PI * 2 + Math.PI
    const radius = 7
    const height = -1
    const coreCapital = (a.balance || 0) * 0.8
    const sidelinedCapital = (a.balance || 0) * 0.2

    nodes.push({
      id: `isolated_${a.asset}`,
      asset: a.asset,
      issuer: a.issuer,
      balance: a.balance,
      xrpEquivalent: a.xrp_equivalent,
      category: 'isolated',
      coreCapital,
      sidelinedCapital,
      splitRatio: 0.8,
      position: [
        Math.cos(angle) * radius,
        height,
        Math.sin(angle) * radius,
      ],
      velocity: 0,
      velocityDirection: 'neutral',
    })
  })

  return nodes
}

// ─────────────────────────────────────────────────────────────────────────
// Main Hook
// ─────────────────────────────────────────────────────────────────────────

export function useMatrixData() {
  const [data, setData] = useState<MatrixData>({
    nodes: [],
    tracers: [],
    summary: null,
    stressTest: { deviationOverride: null, guardrailBypass: false, dryMode: true },
    guardrails: { minimumPoolDepthXrp: 0, activeGuardrails: [] },
    lastUpdate: Date.now(),
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const tracerIdCounter = useRef(0)
  const wsRef = useRef<WebSocket | null>(null)

  // Fetch initial data
  const fetchAll = useCallback(async () => {
    try {
      const [assetPileRes, poolMatrixRes, guardrailsRes, stressRes] =
        await Promise.all([
          fetch('/api/asset-pile'),
          fetch('/api/pool-matrix'),
          fetch('/api/trading-bot/guardrails'),
          fetch('/api/trading-bot/stress-test'),
        ])

      const assetPile = assetPileRes.ok ? await assetPileRes.json() : { assets: [] }
      const poolMatrix = poolMatrixRes.ok ? await poolMatrixRes.json() : { pools: [], summary: null }
      const guardrails = guardrailsRes.ok
        ? await guardrailsRes.json()
        : { minimumPoolDepthXrp: 0, activeGuardrails: [] }
      const stressTest = stressRes.ok
        ? await stressRes.json()
        : { deviationOverride: null, guardrailBypass: false, dryMode: true }

      const nodes = computeNodeLayout(assetPile.assets || [], poolMatrix)

      // Normalize snake_case API keys to camelCase for the MatrixSummary type
      const rawSummary = poolMatrix.summary
      const summary: MatrixSummary | null = rawSummary
        ? {
            totalActivePools: rawSummary.total_active_pools ?? 0,
            totalSwaps: rawSummary.total_swaps ?? 0,
            totalVolumeSold: rawSummary.total_volume_sold ?? 0,
            overallWinRatePct: rawSummary.overall_win_rate_pct ?? 0,
          }
        : null

      setData((prev) => ({
        ...prev,
        nodes,
        summary,
        guardrails: {
          minimumPoolDepthXrp: guardrails.minimumPoolDepthXrp || guardrails.MINIMUM_POOL_DEPTH_XRP || 0,
          activeGuardrails: guardrails.activeGuardrails || [],
        },
        stressTest,
        lastUpdate: Date.now(),
      }))
      setLoading(false)
    } catch (e: any) {
      setError(e.message)
      setLoading(false)
    }
  }, [])

  // Initial fetch + polling
  useEffect(() => {
    fetchAll()
    const interval = setInterval(fetchAll, 10000)
    return () => clearInterval(interval)
  }, [fetchAll])

  // WebSocket for live transaction tracers
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/api/radar/stream`

    function connect() {
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onmessage = (event) => {
        try {
          const tx = JSON.parse(event.data)
          const isMultiHop = tx.hopPath && tx.hopPath.length > 1
          const hopPath = isMultiHop
            ? tx.hopPath
            : [tx.assetSold || tx.fromAsset, tx.assetBought || tx.toAsset]

          const newTracer: TransactionTracer = {
            id: `tracer_${++tracerIdCounter.current}_${Date.now()}`,
            fromAsset: hopPath[0],
            toAsset: hopPath[hopPath.length - 1],
            amount: tx.amount || tx.amountSold || 0,
            type: isMultiHop ? 'multi-hop' : tx.type || 'buy',
            hopPath,
            timestamp: Date.now(),
            progress: 0,
            color: tx.type === 'sell' || tx.skip || tx.clamp ? 'red' : 'emerald',
          }

          setData((prev) => {
            // Keep max 50 active tracers to prevent memory issues
            const tracers = [...prev.tracers, newTracer].slice(-50)
            return { ...prev, tracers, lastUpdate: Date.now() }
          })

          // Remove tracer after animation completes
          setTimeout(() => {
            setData((prev) => ({
              ...prev,
              tracers: prev.tracers.filter((t) => t.id !== newTracer.id),
            }))
          }, 3000)
        } catch {
          // Ignore malformed messages
        }
      }

      ws.onclose = () => {
        // Reconnect after 3 seconds
        setTimeout(connect, 3000)
      }

      ws.onerror = () => {
        ws.close()
      }
    }

    connect()

    return () => {
      wsRef.current?.close()
    }
  }, [])

  // Simulate tracer progress animation
  useEffect(() => {
    const animInterval = setInterval(() => {
      setData((prev) => {
        const updated = prev.tracers
          .map((t) => ({
            ...t,
            progress: Math.min(1, t.progress + 0.02),
          }))
          .filter((t) => t.progress < 1)
        return { ...prev, tracers: updated }
      })
    }, 50)

    return () => clearInterval(animInterval)
  }, [])

  // Inject stress test override
  const setStressOverride = useCallback(
    async (deviationOverride: number | null, guardrailBypass: boolean) => {
      try {
        const res = await fetch('/api/trading-bot/stress-test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deviation_override: deviationOverride,
            guardrail_bypass: guardrailBypass,
          }),
        })
        if (res.ok) {
          const json = await res.json()
          setData((prev) => ({
            ...prev,
            stressTest: json.overrides,
            lastUpdate: Date.now(),
          }))
        }
      } catch (e) {
        console.error('Failed to set stress override:', e)
      }
    },
    []
  )

  // Reset stress test
  const resetStressTest = useCallback(async () => {
    try {
      const res = await fetch('/api/trading-bot/stress-test', { method: 'DELETE' })
      if (res.ok) {
        const json = await res.json()
        setData((prev) => ({
          ...prev,
          stressTest: json.overrides,
          lastUpdate: Date.now(),
        }))
      }
    } catch (e) {
      console.error('Failed to reset stress test:', e)
    }
  }, [])

  return {
    data,
    loading,
    error,
    setStressOverride,
    resetStressTest,
    refetch: fetchAll,
  }
}