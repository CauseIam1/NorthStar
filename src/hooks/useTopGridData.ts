/**
 * useTopGridData.ts
 * Fetches pool-matrix data and enriches it with streak/momentum
 * calculations from momentum-utils.ts for the TopGrid component.
 *
 * Multi-Asset Matrix Guardrail: All pairs are dynamic asset-to-asset;
 * no hardcoded XRP assumption.
 */

'use client'

import { useState, useEffect, useCallback } from 'react'
import { computeStreaks, type StreakResult, type TradeRow } from '@/utils/momentum-utils'

export interface PoolMatrixEntry {
  asset_pair: string
  asset_sold: string
  asset_bought: string
  total_swap_count: number
  total_volume_sold: number
  total_volume_bought: number
  win_count: number
  loss_count: number
  win_rate_pct: number
  net_pnl_raw: number
  avg_trade_size: number
  last_swap_timestamp: string
  first_swap_timestamp: string
}

export interface TopGridCard {
  /** Unique key: "ASSET_SOLD/ASSET_BOUGHT" */
  pairKey: string
  assetSold: string
  assetBought: string
  swapCount: number
  lastSwapTimestamp: string
  /** Streak data from momentum-utils */
  streak: StreakResult | null
  /** Whether this pair is currently paused (client-side state) */
  paused: boolean
}

interface PoolMatrixResponse {
  pools: PoolMatrixEntry[]
  summary: {
    total_active_pools: number
    total_swaps: number
    total_volume_sold: number
    overall_win_rate_pct: number
  }
}

interface UseTopGridDataReturn {
  cards: TopGridCard[]
  loading: boolean
  error: string | null
  /** Toggle pause state for a specific pair */
  togglePause: (pairKey: string) => void
  /** Refresh data */
  refresh: () => void
}

export function useTopGridData(refreshIntervalMs = 15000): UseTopGridDataReturn {
  const [cards, setCards] = useState<TopGridCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Track paused pairs client-side
  const [pausedKeys, setPausedKeys] = useState<Set<string>>(new Set())

  const fetchData = useCallback(async () => {
    try {
      // Fetch pool matrix for active pairs
      const matrixRes = await fetch('/api/pool-matrix')
      if (!matrixRes.ok) {
        throw new Error(`Pool matrix API returned ${matrixRes.status}`)
      }
      const matrixData: PoolMatrixResponse = await matrixRes.json()

      // Fetch momentum data for streak calculations
      const momentumRes = await fetch('/api/momentum')
      let trades: TradeRow[] = []
      if (momentumRes.ok) {
        const momentumData = await momentumRes.json()
        // The momentum API may return { trades: TradeRow[] } or just an array
        trades = Array.isArray(momentumData) ? momentumData : (momentumData.trades ?? [])
      }

      // Compute streaks from trade data
      const streaks = computeStreaks(trades)

      // Build a lookup map: "ASSET_SOLD/ASSET_BOUGHT" -> StreakResult
      const streakMap = new Map<string, StreakResult>()
      for (const s of streaks) {
        streakMap.set(s.asset_pair, s)
      }

      // Build cards from pool matrix, enriched with streak data
      const built: TopGridCard[] = matrixData.pools.map((pool) => {
        const pairKey = `${pool.asset_sold}/${pool.asset_bought}`
        return {
          pairKey,
          assetSold: pool.asset_sold,
          assetBought: pool.asset_bought,
          swapCount: pool.total_swap_count,
          lastSwapTimestamp: pool.last_swap_timestamp,
          streak: streakMap.get(pairKey) ?? null,
          paused: pausedKeys.has(pairKey),
        }
      })

      setCards(built)
      setError(null)
    } catch (err) {
      console.error('[useTopGridData] Fetch error:', err)
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }, [pausedKeys])

  // Initial fetch + polling
  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, refreshIntervalMs)
    return () => clearInterval(interval)
  }, [fetchData, refreshIntervalMs])

  const togglePause = useCallback((pairKey: string) => {
    setPausedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(pairKey)) {
        next.delete(pairKey)
      } else {
        next.add(pairKey)
      }
      return next
    })
  }, [])

  // Update cards when pausedKeys changes
  useEffect(() => {
    setCards((prev) =>
      prev.map((c) => ({
        ...c,
        paused: pausedKeys.has(c.pairKey),
      }))
    )
  }, [pausedKeys])

  return { cards, loading, error, togglePause, refresh: fetchData }
}