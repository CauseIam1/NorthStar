'use client'

import { useState, useEffect, useRef, useCallback } from 'react'

// ── Types ──────────────────────────────────────────────────────────────────

export interface TradingBalance {
  currency: string
  balance: number
  wallet: string
  issuer: string
  wallet_category: string
  last_updated: string
}

export interface RadarTelemetryState {
  balances: TradingBalance[]
  totalBalance: number
  assetCount: number
  loading: boolean
  error: string | null
  lastFetched: number | null
}

// ── Hook ───────────────────────────────────────────────────────────────────

const POLL_INTERVAL_MS = 5_000 // 5-second refresh for manual position tracking

export function useRadarTelemetry(): RadarTelemetryState & { refetch: () => void } {
  const [balances, setBalances] = useState<TradingBalance[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastFetched, setLastFetched] = useState<number | null>(null)
  const mountedRef = useRef(true)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const fetchBalances = useCallback(async () => {
    try {
      const res = await fetch('/api/trading-bot/trading-balances')
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`)
      }
      const json = await res.json()
      if (!json.success) {
        throw new Error(json.error ?? 'Unknown error')
      }
      if (mountedRef.current) {
        const data: TradingBalance[] = json.data ?? []
        setBalances(data)
        setError(null)
        setLastFetched(Date.now())
      }
    } catch (err: any) {
      if (mountedRef.current) {
        setError(err.message ?? 'Failed to fetch trading balances')
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true

    // Initial fetch
    fetchBalances()

    // Polling loop
    intervalRef.current = setInterval(fetchBalances, POLL_INTERVAL_MS)

    return () => {
      mountedRef.current = false
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [fetchBalances])

  const totalBalance = balances.reduce((sum, b) => sum + b.balance, 0)
  const assetCount = balances.length

  return {
    balances,
    totalBalance,
    assetCount,
    loading,
    error,
    lastFetched,
    refetch: fetchBalances,
  }
}