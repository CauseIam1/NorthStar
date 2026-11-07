'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { getCurrencyColor } from '@/utils/currencyColor'

interface Transaction {
  timestamp: string
  transaction_hash: string
  asset_sold: string
  amount_sold: number
  asset_bought: string
  amount_bought: number
  profit: number
}

interface TapeData {
  transactions: Transaction[]
  count: number
}

function formatTime(ts: string): string {
  const d = new Date(ts)
  return d.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function formatDate(ts: string): string {
  const d = new Date(ts)
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
}

export default function LiveTape() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [paused, setPaused] = useState(false)
  const [filter, setFilter] = useState('')
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const [newRowIds, setNewRowIds] = useState<Set<string>>(new Set())
  const prevTxHashes = useRef<Set<string>>(new Set())
  const scrollRef = useRef<HTMLDivElement>(null)
  const [autoScroll, setAutoScroll] = useState(true)

  const fetchTransactions = useCallback(async () => {
    try {
      const res = await fetch('/api/trading-bot/transactions', {
        signal: AbortSignal.timeout(8000),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: TapeData = await res.json()

      // Detect new rows since last fetch
      const currentHashes = new Set(data.transactions.map(t => t.transaction_hash))
      const freshIds = new Set<string>()
      data.transactions.forEach(t => {
        if (!prevTxHashes.current.has(t.transaction_hash)) {
          freshIds.add(t.transaction_hash)
        }
      })
      prevTxHashes.current = currentHashes

      setTransactions(data.transactions)
      setNewRowIds(freshIds)
      setLastUpdate(new Date())
      setError(null)

      // Clear highlight after 2 seconds
      if (freshIds.size > 0) {
        setTimeout(() => setNewRowIds(new Set()), 2000)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fetch failed')
    } finally {
      setLoading(false)
    }
  }, [])

  // Initial fetch + polling
  useEffect(() => {
    fetchTransactions()
    const interval = setInterval(() => {
      if (!paused) {
        fetchTransactions()
      }
    }, 3000)
    return () => clearInterval(interval)
  }, [fetchTransactions, paused])

  // Auto-scroll to top (newest first)
  useEffect(() => {
    if (autoScroll && scrollRef.current && !paused) {
      scrollRef.current.scrollTop = 0
    }
  }, [transactions, autoScroll, paused])

  // Filter transactions client-side
  const filtered = filter.trim()
    ? transactions.filter(tx => {
        const q = filter.toLowerCase()
        return (
          tx.asset_sold.toLowerCase().includes(q) ||
          tx.asset_bought.toLowerCase().includes(q) ||
          tx.transaction_hash.toLowerCase().includes(q)
        )
      })
    : transactions

  // Export CSV
  const exportCSV = () => {
    const headers = ['Timestamp', 'Tx Hash', 'Asset Sold', 'Amount Sold', 'Asset Bought', 'Amount Bought', 'Profit']
    const rows = filtered.map(tx => [
      tx.timestamp,
      tx.transaction_hash,
      tx.asset_sold,
      tx.amount_sold.toString(),
      tx.asset_bought,
      tx.amount_bought.toString(),
      tx.profit.toString(),
    ])
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `live-tape-export-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg shadow-xl overflow-hidden">
      {/* Header Bar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-900/80">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${paused ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'}`} />
            <h2 className="text-xs uppercase tracking-widest text-zinc-300 font-bold">
              [LIVE_TAPE] Transaction Feed
            </h2>
          </div>
          <span className="text-[10px] text-zinc-600 font-mono">
            {filtered.length} TXs
          </span>
          {lastUpdate && (
            <span className="text-[10px] text-zinc-600 font-mono">
              Updated: {lastUpdate.toLocaleTimeString('en-US', { hour12: false })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Filter Input */}
          <div className="relative">
            <input
              type="text"
              value={filter}
              onChange={e => setFilter(e.target.value)}
              placeholder="Filter asset or hash..."
              className="w-44 bg-zinc-950 border border-zinc-700 rounded px-2.5 py-1 text-[11px] font-mono text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-amber-600 transition-colors"
            />
            {filter && (
              <button
                onClick={() => setFilter('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* Auto-scroll toggle */}
          <label className="flex items-center gap-1 text-[10px] text-zinc-500 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={e => setAutoScroll(e.target.checked)}
              className="w-3 h-3 accent-amber-600"
            />
            SCROLL
          </label>

          {/* Pause/Resume */}
          <button
            onClick={() => setPaused(!paused)}
            className={`px-2.5 py-1 text-[10px] tracking-wider uppercase font-bold rounded border transition-colors ${
              paused
                ? 'border-amber-700 bg-amber-950/30 text-amber-400 hover:bg-amber-950/50'
                : 'border-zinc-700 text-zinc-400 hover:text-zinc-200 hover:border-zinc-500'
            }`}
          >
            {paused ? '▶ RESUME' : '⏸ PAUSE'}
          </button>

          {/* Export CSV */}
          <button
            onClick={exportCSV}
            disabled={filtered.length === 0}
            className="px-2.5 py-1 text-[10px] tracking-wider uppercase font-bold rounded border border-zinc-700 text-zinc-400 hover:text-zinc-200 hover:border-zinc-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ⬇ CSV
          </button>
        </div>
      </div>

      {/* Tape Content */}
      <div
        ref={scrollRef}
        className="overflow-y-auto max-h-[500px]"
      >
        {loading && transactions.length === 0 ? (
          <div className="flex items-center justify-center py-16">
            <div className="text-center space-y-3">
              <div className="animate-spin rounded-full h-8 w-8 border-2 border-zinc-700 border-t-emerald-400 mx-auto" />
              <p className="text-[10px] tracking-widest text-zinc-600 uppercase">TUNNELING TRANSACTION STREAM...</p>
            </div>
          </div>
        ) : error && transactions.length === 0 ? (
          <div className="flex items-center justify-center py-16">
            <p className="text-[10px] tracking-widest text-red-400 uppercase bg-red-950/20 border border-red-900/50 px-4 py-2 rounded">
              STREAM ERROR: {error}
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex items-center justify-center py-16">
            <p className="text-[10px] tracking-widest text-zinc-600 uppercase">
              {filter ? 'NO MATCHING TRANSACTIONS' : 'NO TRANSACTIONS IN FEED'}
            </p>
          </div>
        ) : (
          <table className="w-full text-left text-[11px] font-mono">
            <thead className="sticky top-0 bg-zinc-900 z-10 border-b border-zinc-800">
              <tr className="text-zinc-500 uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3 bg-zinc-900">Time</th>
                <th className="py-2.5 px-3 bg-zinc-900">Date</th>
                <th className="py-2.5 px-3 bg-zinc-900">Sold</th>
                <th className="py-2.5 px-3 bg-zinc-900 text-right">Qty Out</th>
                <th className="py-2.5 px-3 bg-zinc-900">Bought</th>
                <th className="py-2.5 px-3 bg-zinc-900 text-right">Qty In</th>
                <th className="py-2.5 px-3 bg-zinc-900 text-right">Profit</th>
                <th className="py-2.5 px-3 bg-zinc-900">Tx Hash</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((tx, i) => {
                const isNew = newRowIds.has(tx.transaction_hash)
                return (
                  <tr
                    key={tx.transaction_hash + i}
                    className={`border-b border-zinc-800/40 transition-colors duration-700 ${
                      isNew
                        ? 'bg-emerald-950/20 animate-pulse'
                        : 'hover:bg-zinc-800/30'
                    }`}
                  >
                    <td className="py-2 px-3 text-zinc-400 whitespace-nowrap">
                      {formatTime(tx.timestamp)}
                    </td>
                    <td className="py-2 px-3 text-zinc-600 whitespace-nowrap">
                      {formatDate(tx.timestamp)}
                    </td>
                    <td className="py-2 px-3 font-bold" style={{ color: getCurrencyColor(tx.asset_sold) }}>
                      {tx.asset_sold}
                    </td>
                    <td className="py-2 px-3 text-right text-zinc-300 tabular-nums">
                      {tx.amount_sold.toLocaleString(undefined, { maximumFractionDigits: 6 })}
                    </td>
                    <td className="py-2 px-3 font-bold" style={{ color: getCurrencyColor(tx.asset_bought) }}>
                      {tx.asset_bought}
                    </td>
                    <td className="py-2 px-3 text-right text-zinc-300 tabular-nums">
                      {tx.amount_bought.toLocaleString(undefined, { maximumFractionDigits: 6 })}
                    </td>
                    <td className="py-2 px-3 text-right font-bold tabular-nums">
                      <span className={tx.profit >= 0 ? 'text-emerald-400' : 'text-rose-500'}>
                        {tx.profit >= 0 ? '+' : ''}
                        {tx.profit.toLocaleString(undefined, { maximumFractionDigits: 6 })}
                      </span>
                    </td>
                    <td className="py-2 px-3">
                      <code className="text-[10px] text-zinc-500 bg-zinc-950 border border-zinc-800 px-1.5 py-0.5 rounded select-all">
                        {tx.transaction_hash.slice(0, 10)}...
                      </code>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer Status */}
      <div className="px-4 py-2 border-t border-zinc-800 bg-zinc-900/80 flex items-center justify-between">
        <span className="text-[9px] text-zinc-600 tracking-wider uppercase">
          {paused ? '⏸ FEED PAUSED' : '● POLLING EVERY 3s'} • {filtered.length}/{transactions.length} DISPLAYED
        </span>
        {error && (
          <span className="text-[9px] text-red-400 tracking-wider uppercase">
            ⚠ {error}
          </span>
        )}
      </div>
    </div>
  )
}