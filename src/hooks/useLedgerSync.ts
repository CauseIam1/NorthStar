'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Ledger clock for the Holodeck — polls the same-origin /api/ledger/latest
 * route (a server-side rippled JSON-RPC probe, inside the container network
 * where the `rippled` hostname resolves) and exposes a `swellTrigger` that
 * increments on each new validated ledger index.
 *
 * Previously a browser-side `ws://rippled:6006` stream: unresolvable from
 * any browser vantage (Docker-internal DNS name), so the clock never beat
 * outside the container and every failed handshake retried every 3 seconds —
 * the "LAN console noise". XRPL ledgers close every ~4s, so a 1.5s poll
 * keeps the swell effectively real-time. The exported state shape is
 * unchanged; consumers needed no edits.
 */
export interface LedgerSyncState {
  /** Monotonically increasing counter — increments on each ledger close */
  swellTrigger: number
  /** Latest validated ledger index */
  ledgerIndex: number | null
  /** Approximate close time in seconds (derived from consecutive ledgers) */
  closeTime: number | null
  /** Whether the ledger clock is live */
  connected: boolean
  /** Human-readable connection status */
  status: 'connecting' | 'connected' | 'disconnected' | 'error'
}

const POLL_INTERVAL_MS = 1500
const POLL_TIMEOUT_MS = 4000

export function useLedgerSync(): LedgerSyncState {
  const [swellTrigger, setSwellTrigger] = useState(0)
  const [ledgerIndex, setLedgerIndex] = useState<number | null>(null)
  const [closeTime, setCloseTime] = useState<number | null>(null)
  const [connected, setConnected] = useState(false)
  const [status, setStatus] = useState<LedgerSyncState['status']>('connecting')

  const lastSeenIndexRef = useRef<number>(0)
  const lastSightingRef = useRef<number>(0)
  const failureLoggedRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | null = null

    // Self-rescheduling (not setInterval) so a slow rippled probe can never
    // stack overlapping in-flight requests during a node restart.
    const poll = async () => {
      if (cancelled) return
      try {
        const res = await fetch('/api/ledger/latest', {
          signal: AbortSignal.timeout(POLL_TIMEOUT_MS),
          cache: 'no-store',
        })
        if (cancelled) return
        const json = await res.json()
        const idx = json?.data?.ledgerIndex
        if (!res.ok || typeof idx !== 'number') {
          throw new Error(json?.error || `ledger probe HTTP ${res.status}`)
        }

        const now = Date.now()
        if (
          lastSeenIndexRef.current > 0 &&
          lastSightingRef.current > 0 &&
          idx > lastSeenIndexRef.current
        ) {
          // Close-time approximation: wall-clock gap between consecutive
          // ledger sightings. Poll jitter largely cancels between successive
          // sightings, keeping this honest to ~±1s (parity with the old
          // ledgerClosed-event deltas).
          const delta = (now - lastSightingRef.current) / 1000
          setCloseTime(Math.round(delta * 10) / 10)
          setSwellTrigger((prev) => prev + 1)
        }
        if (idx !== lastSeenIndexRef.current) {
          lastSeenIndexRef.current = idx
          lastSightingRef.current = now
          setLedgerIndex(idx)
        }

        setConnected(true)
        setStatus('connected')
        failureLoggedRef.current = false
      } catch {
        // Quiet degradation — a single warn on the first failure, never a
        // retry storm; the noise this hook must not produce again.
        setConnected(false)
        setStatus('disconnected')
        if (!failureLoggedRef.current) {
          console.warn('[useLedgerSync] ledger clock offline — retrying quietly')
          failureLoggedRef.current = true
        }
      } finally {
        if (!cancelled) {
          timer = setTimeout(poll, POLL_INTERVAL_MS)
        }
      }
    }

    poll()

    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [])

  return { swellTrigger, ledgerIndex, closeTime, connected, status }
}