'use client'

import { useState, useEffect, useCallback } from 'react'

// ─── Types ───────────────────────────────────────────────────────────────────

interface AssetEfficiencyRow {
  asset: string
  trade_count: number
  total_volume_sold: number
  total_volume_bought: number
  total_volume: number
  net_pnl: number
  win_count: number
  loss_count: number
  win_rate_pct: number
  last_active: string
}

interface AssetEfficiencyResponse {
  assets: AssetEfficiencyRow[]
  summary: {
    total_assets: number
    total_trades: number
    total_volume: number
    best_performer: string | null
    worst_performer: string | null
  }
}

// ─── Color & Size Helpers ────────────────────────────────────────────────────

/**
 * Maps win rate (0–100) to a color on a green→yellow→red gradient.
 * ≥ 70% → strong green, 50% → yellow, ≤ 30% → strong red.
 */
function winRateToColor(winRate: number): string {
  if (winRate >= 70) {
    // 70–100: green range
    const t = Math.min((winRate - 70) / 30, 1)
    const r = Math.round(16 + (1 - t) * (16 - 16)) // stays dark
    const g = Math.round(185 + t * (255 - 185))
    const b = Math.round(129 + t * (129 - 129))
    return `rgb(${r}, ${g}, ${b})`
  }
  if (winRate >= 50) {
    // 50–70: yellow-green range
    const t = (winRate - 50) / 20
    const r = Math.round(234 - t * (234 - 16))
    const g = Math.round(179 + t * (185 - 179))
    const b = Math.round(8 + t * (129 - 8))
    return `rgb(${r}, ${g}, ${b})`
  }
  if (winRate >= 30) {
    // 30–50: orange range
    const t = (winRate - 30) / 20
    const r = Math.round(239 - t * (239 - 234))
    const g = Math.round(68 + t * (179 - 68))
    const b = Math.round(68 + t * (8 - 68))
    return `rgb(${r}, ${g}, ${b})`
  }
  // 0–30: red range
  const t = Math.max(winRate / 30, 0)
  const r = Math.round(220 + t * (239 - 220))
  const g = Math.round(38 + t * (68 - 38))
  const b = Math.round(38 + t * (68 - 38))
  return `rgb(${r}, ${g}, ${b})`
}

/**
 * Maps volume to a tile size percentage (10%–100% of the container).
 */
function volumeToSizePct(volume: number, maxVolume: number): number {
  if (maxVolume === 0) return 10
  const ratio = volume / maxVolume
  return 10 + ratio * 90
}

// ─── Formatting ──────────────────────────────────────────────────────────────

function formatVolume(value: number): string {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(1) + 'M'
  if (value >= 1_000) return (value / 1_000).toFixed(1) + 'K'
  return value.toFixed(1)
}

function formatPnl(value: number): string {
  const sign = value >= 0 ? '+' : ''
  return sign + formatVolume(value)
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function AssetEfficiencyHeatmap() {
  const [data, setData] = useState<AssetEfficiencyResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedAsset, setSelectedAsset] = useState<AssetEfficiencyRow | null>(null)

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/asset-efficiency')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json: AssetEfficiencyResponse = await res.json()
      setData(json)
      setError(null)
    } catch (err: any) {
      console.error('Asset efficiency fetch failed:', err)
      setError(err.message || 'Failed to fetch asset efficiency data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 300_000) // refresh every 5 min
    return () => clearInterval(interval)
  }, [fetchData])

  // ─── Loading State ──────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Asset Efficiency Heatmap</h2>
        <div className="h-[400px] flex items-center justify-center">
          <div className="animate-pulse bg-gray-700 rounded-lg h-64 w-full max-w-2xl" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Asset Efficiency Heatmap</h2>
        <div className="h-[400px] flex items-center justify-center text-red-400">
          <p>{error}</p>
        </div>
      </div>
    )
  }

  if (!data || data.assets.length === 0) {
    return (
      <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Asset Efficiency Heatmap</h2>
        <div className="h-[400px] flex flex-col items-center justify-center text-gray-500 gap-3">
          <svg className="w-12 h-12 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
          <p className="text-sm">No trade data available yet</p>
          <p className="text-xs text-gray-600">Asset efficiency metrics appear after trades execute</p>
        </div>
      </div>
    )
  }

  // ─── Derived Values ─────────────────────────────────────────────────────

  const maxVolume = Math.max(...data.assets.map((a) => a.total_volume), 1)

  // ─── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-white">Asset Efficiency Heatmap</h2>
          <p className="text-gray-400 text-sm">
            {data.summary.total_assets} assets &middot; {data.summary.total_trades} trades
          </p>
        </div>
        {/* Legend */}
        <div className="flex items-center gap-3 text-xs text-gray-400">
          <span>Win Rate:</span>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-sm" style={{ background: 'rgb(220, 38, 38)' }} />
            <span>0%</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-sm" style={{ background: 'rgb(234, 179, 8)' }} />
            <span>50%</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-sm" style={{ background: 'rgb(16, 185, 129)' }} />
            <span>100%</span>
          </div>
        </div>
      </div>

      {/* Summary bar */}
      <div className="flex gap-4 mb-6 text-sm">
        <div className="bg-gray-700/50 rounded-lg px-3 py-2">
          <span className="text-gray-400">Best: </span>
          <span className="text-emerald-400 font-semibold">
            {data.summary.best_performer ?? '—'}
          </span>
        </div>
        <div className="bg-gray-700/50 rounded-lg px-3 py-2">
          <span className="text-gray-400">Worst: </span>
          <span className="text-red-400 font-semibold">
            {data.summary.worst_performer ?? '—'}
          </span>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="flex flex-wrap gap-3 justify-center min-h-[300px]">
        {data.assets.map((asset) => {
          const sizePct = volumeToSizePct(asset.total_volume, maxVolume)
          const bgColor = winRateToColor(asset.win_rate_pct)
          const isSelected = selectedAsset?.asset === asset.asset

          return (
            <button
              key={asset.asset}
              onClick={() =>
                setSelectedAsset(isSelected ? null : asset)
              }
              className={`
                relative flex flex-col items-center justify-center rounded-xl
                transition-all duration-200 hover:scale-105 hover:z-10
                border-2 cursor-pointer
                ${isSelected
                  ? 'border-white shadow-lg shadow-white/20 z-10'
                  : 'border-transparent hover:border-gray-500'
                }
              `}
              style={{
                width: `${Math.max(sizePct * 0.8, 80)}px`,
                height: `${Math.max(sizePct * 0.8, 80)}px`,
                backgroundColor: bgColor,
                minWidth: '80px',
                minHeight: '80px',
              }}
              title={`${asset.asset}: ${asset.win_rate_pct.toFixed(1)}% win rate, ${formatVolume(asset.total_volume)} vol`}
            >
              {/* Asset symbol */}
              <span
                className="font-bold text-center leading-tight px-1"
                style={{
                  color: asset.win_rate_pct >= 50 ? '#111827' : '#f9fafb',
                  fontSize: sizePct > 50 ? '0.95rem' : '0.75rem',
                }}
              >
                {asset.asset}
              </span>

              {/* Win rate */}
              <span
                className="text-xs mt-1 font-mono"
                style={{
                  color: asset.win_rate_pct >= 50 ? '#374151' : '#d1d5db',
                }}
              >
                {asset.win_rate_pct.toFixed(0)}%
              </span>

              {/* Trade count badge */}
              <span
                className="absolute top-1.5 right-2 text-[10px] font-mono opacity-70"
                style={{
                  color: asset.win_rate_pct >= 50 ? '#4b5563' : '#9ca3af',
                }}
              >
                {asset.trade_count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Drill-Down Panel */}
      {selectedAsset && (
        <div className="mt-6 bg-gray-750 border border-gray-600 rounded-xl p-5 animate-in slide-in-from-bottom-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-white">{selectedAsset.asset} — Detailed Stats</h3>
            <button
              onClick={() => setSelectedAsset(null)}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatBox label="Win Rate" value={`${selectedAsset.win_rate_pct.toFixed(1)}%`} />
            <StatBox label="Trades" value={selectedAsset.trade_count.toString()} />
            <StatBox label="W / L" value={`${selectedAsset.win_count} / ${selectedAsset.loss_count}`} />
            <StatBox
              label="Net PnL"
              value={formatPnl(selectedAsset.net_pnl)}
              highlight={selectedAsset.net_pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}
            />
            <StatBox label="Volume Sold" value={formatVolume(selectedAsset.total_volume_sold)} />
            <StatBox label="Volume Bought" value={formatVolume(selectedAsset.total_volume_bought)} />
            <StatBox label="Total Volume" value={formatVolume(selectedAsset.total_volume)} />
            <StatBox
              label="Last Active"
              value={selectedAsset.last_active
                ? new Date(selectedAsset.last_active).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '—'
              }
            />
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Sub-Components ──────────────────────────────────────────────────────────

function StatBox({
  label,
  value,
  highlight,
}: {
  label: string
  value: string
  highlight?: string
}) {
  return (
    <div className="bg-gray-700/40 rounded-lg px-4 py-3">
      <p className="text-gray-400 text-xs uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-lg font-mono font-semibold ${highlight ?? 'text-white'}`}>
        {value}
      </p>
    </div>
  )
}