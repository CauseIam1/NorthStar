/**
 * momentum-utils.ts
 * Harvested from the deprecated Momentum Page (Slice 1).
 *
 * Pure utility functions for computing consecutive same-direction streaks
 * and trend velocity from raw trade rows. Designed to be pluggable into
 * the Reversal Radar dashboard or any other component.
 *
 * All calculations are token-symbol-aware per the Multi-Asset Matrix Guardrail.
 */

export interface TradeRow {
  transaction_hash: string
  timestamp: string // ISO-8601
  asset_sold: string
  asset_bought: string
  amount_sold: number
  amount_bought: number
  direction: 'BUY' | 'SELL'
}

export interface StreakResult {
  asset_pair: string
  asset_sold: string
  asset_bought: string
  direction: 'BUY' | 'SELL'
  consecutive_count: number
  total_volume_sold: number
  total_volume_bought: number
  first_trade_ts: string
  last_trade_ts: string
  /** Trades per hour over the streak window */
  velocity_tph: number
}

export interface MomentumSummary {
  streaks: StreakResult[]
  total_active_streaks: number
  buy_streaks: number
  sell_streaks: number
}

/**
 * Compute consecutive same-direction streaks from a chronologically ordered
 * list of trade rows. The algorithm walks forward through time; when the
 * direction flips, the previous streak is finalized and a new one begins.
 *
 * Direction-Flip Rule (from concept.md / blueprint.md):
 *   - Consecutive same-direction trades are aggregated.
 *   - On direction change, the old streak is wiped and a fresh one starts.
 *
 * @param trades - Trade rows sorted by timestamp ASC (oldest first).
 * @returns Array of active streak results (one per asset_pair).
 */
export function computeStreaks(trades: TradeRow[]): StreakResult[] {
  // Group trades by asset_pair for independent streak tracking
  const byPair = new Map<string, TradeRow[]>()

  for (const t of trades) {
    const key = `${t.asset_sold}/${t.asset_bought}`
    const existing = byPair.get(key)
    if (existing) {
      existing.push(t)
    } else {
      byPair.set(key, [t])
    }
  }

  const results: StreakResult[] = []

  for (const [pairKey, pairTrades] of byPair.entries()) {
    if (pairTrades.length === 0) continue

    // Walk backward from most recent to find the active streak
    const [assetSold, assetBought] = pairKey.split('/')
    const latest = pairTrades[pairTrades.length - 1]
    const activeDirection = latest.direction

    const streakTrades: TradeRow[] = []

    // Iterate from newest to oldest
    for (let i = pairTrades.length - 1; i >= 0; i--) {
      const t = pairTrades[i]
      if (t.direction === activeDirection) {
        streakTrades.unshift(t) // prepend to maintain chronological order
      } else {
        break // Direction flipped — stop looking back
      }
    }

    if (streakTrades.length === 0) continue

    const firstTs = streakTrades[0].timestamp
    const lastTs = streakTrades[streakTrades.length - 1].timestamp

    const totalVolumeSold = streakTrades.reduce((sum, t) => sum + t.amount_sold, 0)
    const totalVolumeBought = streakTrades.reduce((sum, t) => sum + t.amount_bought, 0)

    // Velocity: trades per hour over the streak window
    const durationMs =
      new Date(lastTs).getTime() - new Date(firstTs).getTime()
    const durationHours = durationMs / (1000 * 60 * 60)
    const velocityTph =
      durationHours > 0 ? streakTrades.length / durationHours : streakTrades.length

    results.push({
      asset_pair: pairKey,
      asset_sold: assetSold,
      asset_bought: assetBought,
      direction: activeDirection,
      consecutive_count: streakTrades.length,
      total_volume_sold: totalVolumeSold,
      total_volume_bought: totalVolumeBought,
      first_trade_ts: firstTs,
      last_trade_ts: lastTs,
      velocity_tph: Math.round(velocityTph * 100) / 100,
    })
  }

  // Sort by consecutive_count descending (hottest streaks first)
  results.sort((a, b) => b.consecutive_count - a.consecutive_count)

  return results
}

/**
 * Build a summary object from computed streak results.
 */
export function buildMomentumSummary(streaks: StreakResult[]): MomentumSummary {
  const buyStreaks = streaks.filter((s) => s.direction === 'BUY').length
  const sellStreaks = streaks.filter((s) => s.direction === 'SELL').length

  return {
    streaks,
    total_active_streaks: streaks.length,
    buy_streaks: buyStreaks,
    sell_streaks: sellStreaks,
  }
}

/**
 * Classify streak velocity into a human-readable tier.
 */
export function classifyVelocity(velocityTph: number): 'HOT' | 'WARM' | 'COLD' {
  if (velocityTph >= 10) return 'HOT'
  if (velocityTph >= 3) return 'WARM'
  return 'COLD'
}

/**
 * Get a display color class for a velocity tier (Tailwind CSS).
 */
export function velocityColorClass(tier: 'HOT' | 'WARM' | 'COLD'): string {
  switch (tier) {
    case 'HOT':
      return 'text-rose-400'
    case 'WARM':
      return 'text-amber-400'
    case 'COLD':
      return 'text-blue-400'
  }
}