'use client'

import { useEffect, useRef, useCallback, useState } from 'react'

/**
 * WebSocket connection to the local XRPL rippled node.
 * Listens for ledger close events and exposes a `swellTrigger`
 * that increments on each new validated ledger.
 *
 * The rippled node exposes WS on port 6006 (port_ws_admin_local).
 */
export interface LedgerSyncState {
  /** Monotonically increasing counter — increments on each ledger close */
  swellTrigger: number
  /** Latest validated ledger index */
  ledgerIndex: number | null
  /** Approximate close time in seconds (derived from consecutive ledgers) */
  closeTime: number | null
  /** Whether the WebSocket is connected */
  connected: boolean
  /** Human-readable connection status */
  status: 'connecting' | 'connected' | 'disconnected' | 'error'
}

const WS_URL = 'ws://rippled:6006'

export function useLedgerSync(): LedgerSyncState {
  const [swellTrigger, setSwellTrigger] = useState(0)
  const [ledgerIndex, setLedgerIndex] = useState<number | null>(null)
  const [closeTime, setCloseTime] = useState<number | null>(null)
  const [connected, setConnected] = useState(false)
  const [status, setStatus] = useState<LedgerSyncState['status']>('connecting')

  const wsRef = useRef<WebSocket | null>(null)
  const lastCloseRef = useRef<number>(0)
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    setStatus('connecting')
    const ws = new WebSocket(WS_URL)

    ws.onopen = () => {
      setConnected(true)
      setStatus('connected')

      // Subscribe to ledger stream
      ws.send(JSON.stringify({
        id: 'holodeck-ledger-sub',
        command: 'subscribe',
        streams: ['ledger'],
      }))
    }

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)

        // Handle ledger close events
        if (data.type === 'ledgerClosed') {
          const idx = data.ledger_index
          setLedgerIndex(idx)

          // Calculate close time
          const now = Date.now()
          if (lastCloseRef.current > 0) {
            const delta = (now - lastCloseRef.current) / 1000
            setCloseTime(Math.round(delta * 10) / 10)
          }
          lastCloseRef.current = now

          // Trigger swell
          setSwellTrigger((prev) => prev + 1)
        }

        // Also handle subscribe confirmation which may include ledger_index
        if (data.type === 'response' && data.result?.ledger_index) {
          setLedgerIndex(data.result.ledger_index)
        }
      } catch {
        // Ignore parse errors on non-JSON messages
      }
    }

    ws.onerror = () => {
      setConnected(false)
      setStatus('error')
    }

    ws.onclose = () => {
      setConnected(false)
      setStatus('disconnected')
      wsRef.current = null

      // Reconnect after 3 seconds
      reconnectTimeoutRef.current = setTimeout(() => {
        connect()
      }, 3000)
    }

    wsRef.current = ws
  }, [])

  useEffect(() => {
    connect()

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
      if (wsRef.current) {
        wsRef.current.onclose = null // prevent reconnect on intentional close
        wsRef.current.close()
        wsRef.current = null
      }
    }
  }, [connect])

  return { swellTrigger, ledgerIndex, closeTime, connected, status }
}