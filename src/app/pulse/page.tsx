'use client'

import { useEffect, useState, useCallback } from 'react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import AssetEfficiencyHeatmap from '@/components/AssetEfficiencyHeatmap'

// ─────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────
interface WalletBalance {
  tag: string
  label: string
  address: string
  balance_xrp: number
  error: string | null
}

interface BalancesResponse {
  wallets: WalletBalance[]
  total_stack_xrp: number
  timestamp: string
  error?: string
}

interface SnapshotPoint {
  timestamp: string
  total_stack_xrp: number
  wallet_breakdown: Record<string, number>
}

interface SnapshotsResponse {
  snapshots: SnapshotPoint[]
  count: number
  period_days: number
  error?: string
  notice?: string
}

type WalletFilter = 'all' | 'trading_bot' | 'trading_wallet' | 'cold_wallet'

const WALLET_FILTERS: { value: WalletFilter; label: string; shortLabel: string }[] = [
  { value: 'all', label: 'ALL', shortLabel: 'ALL' },
  { value: 'trading_bot', label: 'BOT', shortLabel: 'BOT' },
  { value: 'trading_wallet', label: 'TRADE', shortLabel: 'TRD' },
  { value: 'cold_wallet', label: 'COLD', shortLabel: 'CLD' },
]

// ─────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────
function formatXrp(value: number): string {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(2) + 'M'
  if (value >= 1_000) return (value / 1_000).toFixed(2) + 'K'
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso)
  return (
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
    ' ' +
    d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  )
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const sec = Math.floor(diff / 1000)
  if (sec < 60) return `${sec}s ago`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ago`
  const hrs = Math.floor(min / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

// ─────────────────────────────────────────────────────────────────────────
// Chart Tooltip — Cybernetic Dark Theme
// ─────────────────────────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null
  return (
    <div className="bg-zinc-950/95 border border-zinc-700/60 rounded-sm px-4 py-2.5 shadow-[0_16px_32px_rgba(0,0,0,0.9)] backdrop-blur-xl">
      <p className="text-zinc-500 text-[9px] font-mono tracking-wider mb-1">
        {formatTimestamp(label)}
      </p>
      {payload.map((entry: any, idx: number) => (
        <p
          key={idx}
          className="text-xs font-mono font-bold tracking-tight text-emerald-400"
        >
          {entry.name.toUpperCase()}: {formatXrp(entry.value)}{' '}
          <span className="text-[9px] text-zinc-600 font-normal">XRP</span>
        </p>
      ))}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// Hijack Protocol — Critical Fault Override Panel
// ─────────────────────────────────────────────────────────────────────────
function HijackPanel({
  faults,
  onDismiss,
}: {
  faults: WalletBalance[]
  onDismiss: () => void
}) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="border-2 border-red-600/70 bg-zinc-950/95 backdrop-blur-xl rounded-sm px-8 py-6 max-w-lg w-full mx-4 shadow-[0_0_80px_rgba(220,38,38,0.3)] animate-in fade-in zoom-in-95 duration-300">
        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="relative">
            <span className="h-3 w-3 rounded-full bg-red-500 block animate-ping absolute inset-0" />
            <span className="h-3 w-3 rounded-full bg-red-500 block relative" />
          </div>
          <h2 className="text-sm font-bold tracking-[0.2em] text-red-400 uppercase">
            CRITICAL FAULT — VAULT NODE OFFLINE
          </h2>
        </div>

        {/* Fault List */}
        <div className="space-y-3 mb-6">
          {faults.map((f) => (
            <div
              key={f.tag}
              className="border border-red-900/50 bg-red-950/20 px-4 py-3 rounded-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-wider text-red-300 uppercase">
                  {f.label}
                </span>
                <span className="text-[9px] font-mono text-red-500">OFFLINE</span>
              </div>
              <p className="text-[10px] font-mono text-zinc-500 mt-1 truncate">
                {f.address}
              </p>
              {f.error && (
                <p className="text-[10px] font-mono text-red-400/80 mt-1">
                  {f.error}
                </p>
              )}
            </div>
          ))}
        </div>

        {/* Dismiss */}
        <button
          onClick={onDismiss}
          className="w-full border border-red-800/50 bg-red-950/30 hover:bg-red-950/50 text-red-400 text-xs font-bold tracking-[0.15em] uppercase py-2.5 rounded-sm transition-colors"
        >
          ACKNOWLEDGE & DISMISS
        </button>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// Main Pulse Page — Viewport Layout
// ─────────────────────────────────────────────────────────────────────────
export default function PerformanceCorePage() {
  const [balances, setBalances] = useState<BalancesResponse | null>(null)
  const [snapshots, setSnapshots] = useState<SnapshotPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<WalletFilter>('all')
  const [hijackDismissed, setHijackDismissed] = useState(false)

  // ─── Data Fetching ─────────────────────────────────────────────────────

  const fetchBalances = useCallback(async () => {
    try {
      const res = await fetch('/api/wallets/balances')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: BalancesResponse = await res.json()
      if (data.error) {
        setError(data.error)
      } else {
        setBalances(data)
        setError(null)
      }
    } catch (err: any) {
      console.error('Balance fetch failed:', err)
      setError(err.message || 'Failed to fetch wallet balances')
    }
  }, [])

  const fetchSnapshots = useCallback(async () => {
    try {
      const res = await fetch('/api/wallets/snapshots?days=30')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: SnapshotsResponse = await res.json()
      if (data.error) {
        console.warn('Snapshot fetch warning:', data.error)
      } else {
        setSnapshots(data.snapshots || [])
      }
    } catch (err: any) {
      console.warn('Snapshot fetch failed (may be expected if table not yet seeded):', err.message)
    }
  }, [])

  useEffect(() => {
    async function initialLoad() {
      setLoading(true)
      await Promise.all([fetchBalances(), fetchSnapshots()])
      setLoading(false)
    }
    initialLoad()

    const balanceInterval = setInterval(fetchBalances, 30_000)
    const snapshotInterval = setInterval(fetchSnapshots, 300_000)

    return () => {
      clearInterval(balanceInterval)
      clearInterval(snapshotInterval)
    }
  }, [fetchBalances, fetchSnapshots])

  // ─── Derived Data ───────────────────────────────────────────────────────

  const displayBalance = (() => {
    if (!balances) return 0
    if (filter === 'all') return balances.total_stack_xrp
    const wallet = balances.wallets.find((w) => w.tag === filter)
    return wallet?.balance_xrp ?? 0
  })()

  const chartData = snapshots.map((s) => ({
    timestamp: s.timestamp,
    'Total XRP': filter === 'all'
      ? s.total_stack_xrp
      : (s.wallet_breakdown?.[filter] ?? 0),
  }))

  // ─── Hijack Protocol Detection ──────────────────────────────────────────

  const faultedWallets = balances?.wallets.filter((w) => w.error) ?? []
  const showHijack = faultedWallets.length > 0 && !hijackDismissed

  // Reset hijack dismissal when new faults appear
  useEffect(() => {
    if (faultedWallets.length > 0) {
      setHijackDismissed(false)
    }
  }, [faultedWallets.length])

  // ─── Loading State ──────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
          <p className="text-[10px] font-mono tracking-[0.2em] text-zinc-600 uppercase">
            Initializing Pulse Telemetry...
          </p>
        </div>
      </div>
    )
  }

  // ─── Render — Viewport Layout ───────────────────────────────────────────

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-mono flex flex-col relative overflow-hidden selection:bg-emerald-500 selection:text-zinc-950">
      {/* ── Ambient Sea-Layer Shimmer Matrix ── */}
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_97%,rgba(16,185,129,0.008)_97%),linear-gradient(to_right,transparent_97%,rgba(16,185,129,0.008)_97%)] bg-[size:24px_24px] pointer-events-none z-0" />
      <div className="absolute top-0 inset-x-0 h-[400px] bg-gradient-to-b from-emerald-950/3 via-emerald-950/1 to-transparent pointer-events-none z-0" />

      {/* ── Hijack Protocol Overlay ── */}
      {showHijack && (
        <HijackPanel
          faults={faultedWallets}
          onDismiss={() => setHijackDismissed(true)}
        />
      )}

      {/* ════════════════════════════════════════════════════════════════════
          TOP RIM — Displacement Mass Node
          ════════════════════════════════════════════════════════════════ */}
      <header className="relative z-10 border-b border-zinc-800/50 bg-zinc-950/70 backdrop-blur-xl px-6 py-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          {/* Left: Title */}
          <div className="flex items-center gap-3">
            <div className="relative">
              <span className="h-2 w-2 rounded-full bg-emerald-500 block animate-pulse" />
              <span className="h-2 w-2 rounded-full bg-emerald-500/30 block animate-ping absolute inset-0" />
            </div>
            <div>
              <h1 className="text-[10px] font-bold tracking-[0.3em] text-zinc-300 uppercase">
                PULSE // TECTONIC COMPRESSION METER
              </h1>
              <p className="text-[8px] text-zinc-600 tracking-wider uppercase mt-0.5">
                Pure XRP Structural Volumetric Growth • 30-Day Epoch Horizon
              </p>
            </div>
          </div>

          {/* Center: Displacement Mass Readout */}
          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-[8px] font-bold tracking-[0.2em] text-zinc-600 uppercase mb-0.5">
                Displacement Mass
              </p>
              <p className="text-2xl font-bold tracking-tight text-emerald-400 tabular-nums">
                {formatXrp(displayBalance)}
                <span className="text-xs text-zinc-600 font-normal ml-1">XRP</span>
              </p>
            </div>

            {/* Tactical Layer Toggles */}
            <div className="flex bg-zinc-900/80 border border-zinc-800/50 rounded-sm p-0.5 gap-0.5">
              {WALLET_FILTERS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setFilter(f.value)}
                  className={`px-3 py-1.5 text-[9px] font-bold tracking-[0.15em] uppercase rounded-sm transition-all duration-200 ${
                    filter === f.value
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.15)]'
                      : 'text-zinc-600 hover:text-zinc-400 border border-transparent'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Timestamp */}
          <div className="text-right">
            <p className="text-[8px] font-bold tracking-[0.2em] text-zinc-600 uppercase mb-0.5">
              Last Sync
            </p>
            <p className="text-[10px] font-mono text-zinc-500 tabular-nums">
              {balances?.timestamp ? timeAgo(balances.timestamp) : '--'}
            </p>
          </div>
        </div>
      </header>

      {/* ════════════════════════════════════════════════════════════════════
          CENTER STAGE — Tectonic Compression Meter + Efficiency Matrix
          ════════════════════════════════════════════════════════════════ */}
      <main className="relative z-10 flex-1 flex flex-col px-6 py-4 gap-4 overflow-y-auto">
        {/* ── Tectonic Compression Meter (Area Chart) ── */}
        <section className="flex-1 min-h-[320px] border border-zinc-800/50 bg-zinc-950/70 backdrop-blur-xl rounded-sm p-4 flex flex-col shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-[10px] font-bold tracking-[0.25em] text-zinc-400 uppercase">
                Tectonic Compression Meter
              </h2>
              <p className="text-[8px] text-zinc-600 tracking-wider uppercase mt-0.5">
                30-Day Epoch • XRP Slope Analysis
              </p>
            </div>
            {chartData.length > 0 && (
              <div className="flex items-center gap-4 text-[9px] font-mono text-zinc-600">
                <span>
                  HIGH:{' '}
                  <span className="text-emerald-400">
                    {formatXrp(Math.max(...chartData.map((d) => d['Total XRP'])))}
                  </span>
                </span>
                <span>
                  LOW:{' '}
                  <span className="text-amber-400">
                    {formatXrp(Math.min(...chartData.map((d) => d['Total XRP'])))}
                  </span>
                </span>
                <span>
                  Δ:{' '}
                  <span
                    className={
                      chartData.length >= 2 &&
                      chartData[chartData.length - 1]['Total XRP'] >= chartData[0]['Total XRP']
                        ? 'text-emerald-400'
                        : 'text-red-400'
                    }
                  >
                    {chartData.length >= 2
                      ? (() => {
                          const first = chartData[0]['Total XRP']
                          const last = chartData[chartData.length - 1]['Total XRP']
                          const delta = last - first
                          const sign = delta >= 0 ? '+' : ''
                          return `${sign}${formatXrp(delta)}`
                        })()
                      : '--'}
                  </span>
                </span>
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center">
                <div className="text-center">
                  <p className="text-xs font-mono text-zinc-600 tracking-wider uppercase mb-1">
                    No Snapshot Data Available
                  </p>
                  <p className="text-[9px] text-zinc-700">
                    Hourly snapshots will populate as the backend cron job seeds the database.
                  </p>
                </div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="tectonicGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.25} />
                      <stop offset="50%" stopColor="#10b981" stopOpacity={0.06} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="tectonicStroke" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.6} />
                      <stop offset="50%" stopColor="#34d399" stopOpacity={1} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0.6} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(63,63,70,0.3)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="timestamp"
                    tickFormatter={(v) => {
                      const d = new Date(v)
                      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                    }}
                    tick={{ fontSize: 9, fill: '#71717a', fontFamily: 'monospace' }}
                    axisLine={{ stroke: 'rgba(63,63,70,0.4)' }}
                    tickLine={false}
                    minTickGap={40}
                  />
                  <YAxis
                    tickFormatter={(v) => formatXrp(v)}
                    tick={{ fontSize: 9, fill: '#71717a', fontFamily: 'monospace' }}
                    axisLine={false}
                    tickLine={false}
                    width={55}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="Total XRP"
                    stroke="url(#tectonicStroke)"
                    strokeWidth={1.5}
                    fill="url(#tectonicGradient)"
                    dot={false}
                    activeDot={{
                      r: 4,
                      fill: '#10b981',
                      stroke: '#064e3b',
                      strokeWidth: 2,
                    }}
                    animationDuration={800}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* ── Efficiency Matrix (Heatmap) ── */}
        <section className="border border-zinc-800/50 bg-zinc-950/70 backdrop-blur-xl rounded-sm p-4 shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
          <div className="mb-3">
            <h2 className="text-[10px] font-bold tracking-[0.25em] text-zinc-400 uppercase">
              Efficiency Matrix
            </h2>
            <p className="text-[8px] text-zinc-600 tracking-wider uppercase mt-0.5">
              Multi-Hop Arbitrage Win-Rates • Multi-Tranche Trade Volumes
            </p>
          </div>
          <AssetEfficiencyHeatmap />
        </section>
      </main>

      {/* ════════════════════════════════════════════════════════════════════
          BOTTOM RIM — Hardware Vault Bay Routing
          ════════════════════════════════════════════════════════════════ */}
      <footer className="relative z-10 border-t border-zinc-800/50 bg-zinc-950/70 backdrop-blur-xl px-6 py-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          {/* Left: Vault Bay Label */}
          <div>
            <p className="text-[8px] font-bold tracking-[0.2em] text-zinc-600 uppercase">
              Hardware Vault Bay Routing
            </p>
          </div>

          {/* Center: Wallet Health Indicators */}
          <div className="flex items-center gap-4">
            {balances?.wallets.map((wallet) => {
              const isHealthy = !wallet.error
              return (
                <div
                  key={wallet.tag}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-sm border ${
                    isHealthy
                      ? 'border-zinc-800/50 bg-zinc-900/50'
                      : 'border-red-900/40 bg-red-950/20'
                  }`}
                >
                  {/* Status Dot */}
                  <div className="relative">
                    <span
                      className={`h-1.5 w-1.5 rounded-full block ${
                        isHealthy ? 'bg-emerald-500' : 'bg-red-500'
                      }`}
                    />
                    {isHealthy && (
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/30 block animate-ping absolute inset-0" />
                    )}
                  </div>

                  {/* Wallet Info */}
                  <div>
                    <p className="text-[8px] font-bold tracking-[0.15em] text-zinc-500 uppercase">
                      {wallet.label}
                    </p>
                    <p
                      className={`text-[10px] font-mono tabular-nums ${
                        isHealthy ? 'text-zinc-400' : 'text-red-400'
                      }`}
                    >
                      {isHealthy
                        ? formatXrp(wallet.balance_xrp) + ' XRP'
                        : 'FAULT'}
                    </p>
                  </div>

                  {/* Address (truncated) */}
                  <p className="text-[7px] font-mono text-zinc-700 max-w-[80px] truncate hidden lg:block">
                    {wallet.address.slice(0, 8)}...
                  </p>
                </div>
              )
            })}
          </div>

          {/* Right: System Status */}
          <div className="flex items-center gap-3 text-right">
            {error ? (
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                <p className="text-[8px] font-mono text-amber-500/80 uppercase tracking-wider">
                  API Degraded
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <p className="text-[8px] font-mono text-emerald-600 uppercase tracking-wider">
                  All Systems Nominal
                </p>
              </div>
            )}
            <p className="text-[7px] font-mono text-zinc-700">
              {balances?.wallets.length ?? 0} VAULTS • {snapshots.length} SNAPSHOTS
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}