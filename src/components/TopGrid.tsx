'use client'

import React, { useCallback } from 'react'
import { useTopGridData, type TopGridCard } from '@/hooks/useTopGridData'
import { getCurrencyColor } from '@/utils/currencyColor'

// ---------------------------------------------------------------------------
// Token logo / fallback helpers
// ---------------------------------------------------------------------------

function getTokenColor(symbol: string): string {
  return getCurrencyColor(symbol)
}

function getTokenInitial(symbol: string): string {
  return symbol.charAt(0).toUpperCase()
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/** Overlapping token logo pair */
function TokenPairLogos({
  assetSold,
  assetBought,
  hasStreak,
}: {
  assetSold: string
  assetBought: string
  hasStreak: boolean
}) {
  return (
    <div className="relative flex-shrink-0 w-10 h-10">
      {/* Sold token (back) */}
      <div
        className={`absolute top-0 left-0 w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white border-2 border-zinc-900 shadow-md transition-shadow ${
          hasStreak ? 'shadow-amber-500/40' : ''
        }`}
        style={{ backgroundColor: getTokenColor(assetSold), zIndex: 1 }}
        title={assetSold}
      >
        {getTokenInitial(assetSold)}
      </div>
      {/* Bought token (front, offset) */}
      <div
        className={`absolute bottom-0 right-0 w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white border-2 border-zinc-900 shadow-md transition-shadow ${
          hasStreak ? 'shadow-emerald-500/40' : ''
        }`}
        style={{ backgroundColor: getTokenColor(assetBought), zIndex: 2 }}
        title={assetBought}
      >
        {getTokenInitial(assetBought)}
      </div>
    </div>
  )
}

/** Streak badge showing direction + count */
function StreakBadge({ streak }: { streak: TopGridCard['streak'] }) {
  if (!streak) {
    return (
      <span className="text-[10px] text-zinc-600 bg-zinc-950 border border-zinc-800 px-1.5 py-0.5 rounded">
        NO STREAK
      </span>
    )
  }

  const isBuy = streak.direction === 'BUY'
  return (
    <span
      className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
        isBuy
          ? 'text-emerald-400 bg-emerald-950/50 border-emerald-800'
          : 'text-rose-400 bg-rose-950/50 border-rose-800'
      }`}
    >
      {streak.consecutive_count}x {isBuy ? 'BUYING' : 'SELLING'}
    </span>
  )
}

/** Velocity display */
function VelocityLabel({ streak }: { streak: TopGridCard['streak'] }) {
  if (!streak || streak.velocity_tph === 0) return null

  const isHot = streak.velocity_tph >= 5
  return (
    <span
      className={`text-[10px] ml-1 px-1 rounded ${
        isHot
          ? 'text-orange-400 bg-orange-950/50'
          : 'text-zinc-500 bg-zinc-950'
      }`}
      title={`${streak.velocity_tph.toFixed(1)} trades/hour`}
    >
      {streak.velocity_tph.toFixed(1)} tph
    </span>
  )
}

// ---------------------------------------------------------------------------
// TopGrid Card
// ---------------------------------------------------------------------------

interface TopGridCardProps {
  card: TopGridCard
  onForceSwap: (assetSold: string, assetBought: string) => void
  onTogglePause: (pairKey: string) => void
}

function TopGridCardItem({ card, onForceSwap, onTogglePause }: TopGridCardProps) {
  const hasStreak = card.streak !== null && card.streak.consecutive_count > 0
  const isPaused = card.paused

  const handleForceSwap = useCallback(() => {
    onForceSwap(card.assetSold, card.assetBought)
  }, [card.assetSold, card.assetBought, onForceSwap])

  const handleTogglePause = useCallback(() => {
    onTogglePause(card.pairKey)
  }, [card.pairKey, onTogglePause])

  return (
    <div
      className={`
        relative flex-shrink-0 w-[280px] rounded-lg border p-4
        transition-all duration-300 select-none
        ${isPaused ? 'opacity-50 border-zinc-800 bg-zinc-950/50' : 'border-zinc-800 bg-zinc-900 hover:border-zinc-700'}
        ${hasStreak && !isPaused ? 'ring-1 ring-amber-500/30 shadow-lg shadow-amber-500/10' : ''}
      `}
    >
      {/* Paused overlay */}
      {isPaused && (
        <div className="absolute inset-0 rounded-lg bg-zinc-950/60 flex items-center justify-center z-10">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">⏸ Paused</span>
        </div>
      )}

      {/* Top row: logos + pair name */}
      <div className="flex items-center gap-3 mb-3">
        <TokenPairLogos
          assetSold={card.assetSold}
          assetBought={card.assetBought}
          hasStreak={hasStreak}
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-zinc-200 truncate">
            {card.assetSold}
            <span className="text-zinc-600 mx-1">→</span>
            {card.assetBought}
          </p>
          <div className="flex items-center gap-1 mt-0.5">
            <StreakBadge streak={card.streak} />
            <VelocityLabel streak={card.streak} />
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="flex items-center justify-between text-[10px] text-zinc-500 mb-3">
        <span>{card.swapCount} swaps</span>
        <span>
          {card.lastSwapTimestamp
            ? new Date(card.lastSwapTimestamp).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : '—'}
        </span>
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-2">
        <button
          onClick={handleForceSwap}
          disabled={isPaused}
          className="flex-1 px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded border
                     border-amber-800 text-amber-400 bg-amber-950/30
                     hover:bg-amber-900/40 hover:border-amber-700
                     disabled:opacity-30 disabled:cursor-not-allowed
                     transition-colors"
          title={`Force a swap: ${card.assetSold} → ${card.assetBought}`}
        >
          ⚡ FORCE SWAP
        </button>
        <button
          onClick={handleTogglePause}
          className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded border
                     border-zinc-700 text-zinc-500 bg-zinc-950/30
                     hover:bg-zinc-800/50 hover:border-zinc-600 hover:text-zinc-300
                     transition-colors"
          title={isPaused ? 'Resume trading on this pair' : 'Pause trading on this pair'}
        >
          {isPaused ? '▶ RESUME' : '⏸ PAUSE'}
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// TopGrid — main export
// ---------------------------------------------------------------------------

export interface TopGridProps {
  /** Called when user clicks [FORCE SWAP] on a card */
  onForceSwap?: (assetSold: string, assetBought: string) => void
  /** Optional CSS class for the outer container */
  className?: string
}

export default function TopGrid({ onForceSwap, className = '' }: TopGridProps) {
  const { cards, loading, error, togglePause } = useTopGridData(15000)

  const handleForceSwap = useCallback(
    (assetSold: string, assetBought: string) => {
      onForceSwap?.(assetSold, assetBought)
    },
    [onForceSwap]
  )

  // Loading state
  if (loading && cards.length === 0) {
    return (
      <div className={`bg-zinc-900 border border-zinc-800 rounded-lg p-6 ${className}`}>
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-zinc-400">Loading active pools…</span>
        </div>
      </div>
    )
  }

  // Error state
  if (error && cards.length === 0) {
    return (
      <div className={`bg-zinc-900 border border-rose-800 rounded-lg p-6 ${className}`}>
        <p className="text-sm text-rose-400">Failed to load pool data: {error}</p>
      </div>
    )
  }

  // Empty state
  if (cards.length === 0) {
    return (
      <div className={`bg-zinc-900 border border-zinc-800 rounded-lg p-6 ${className}`}>
        <p className="text-sm text-zinc-500">No active asset-to-asset pools found.</p>
      </div>
    )
  }

  return (
    <div className={`bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden ${className}`}>
      {/* Header bar */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-zinc-800 bg-zinc-950/50">
        <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400">
          🔥 Active Pool Grid
        </h2>
        <span className="text-[10px] text-zinc-600">
          {cards.length} pair{cards.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Horizontally scrollable card row */}
      <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-zinc-950">
        <div className="flex gap-3 p-4 min-w-min">
          {cards.map((card) => (
            <TopGridCardItem
              key={card.pairKey}
              card={card}
              onForceSwap={handleForceSwap}
              onTogglePause={togglePause}
            />
          ))}
        </div>
      </div>
    </div>
  )
}