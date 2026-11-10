export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'
import { Client } from 'pg'
import { normalizeCurrency } from '@/utils/currency-normalizer'

const dbConfig = {
  host: 'questdb',
  port: 8812,
  database: 'qdb',
  user: 'admin',
  password: 'quest',
}

interface PositionSummary {
  asset_pair: string
  asset_sold: string
  asset_bought: string
  direction: 'BUY' | 'SELL'
  consecutive_count: number
  total_volume_spent: number
  total_volume_acquired: number
  last_trade_timestamp: string
  live_reversal_value: number
  pnl_raw: number
}

export async function GET() {
  try {
    const client = new Client(dbConfig)
    await client.connect()

    // Fetch all transactions ordered by timestamp descending
    const query = `
      SELECT
        asset_sold,
        asset_bought,
        amount_sold,
        amount_bought,
        timestamp,
        transaction_hash
      FROM transactions
      ORDER BY timestamp DESC
      LIMIT 500
    `

    const result = await client.query(query)
    await client.end()

    // Group by asset pair and apply direction-flip rule
    const pairMap = new Map<string, PositionSummary>()

    for (const row of result.rows) {
      const assetSold = normalizeCurrency(row.asset_sold)
      const assetBought = normalizeCurrency(row.asset_bought)
      const pairKey = `${assetSold}→${assetBought}`

      if (!pairMap.has(pairKey)) {
        // Every trade in a given direction (asset_sold→asset_bought) is a BUY of the counter-asset.
        // The reversal is detected when the opposite pair key (asset_bought→asset_sold) appears.
        // This works for ALL asset pairs including meme-to-meme (e.g., 404→MELANIA).
        const direction: 'BUY' | 'SELL' = 'BUY'

        pairMap.set(pairKey, {
          asset_pair: pairKey,
          asset_sold: assetSold,
          asset_bought: assetBought,
          direction,
          consecutive_count: 1,
          total_volume_spent: row.amount_sold,
          total_volume_acquired: row.amount_bought,
          last_trade_timestamp: row.timestamp,
          live_reversal_value: row.amount_bought,
          pnl_raw: row.amount_bought - row.amount_sold,
        })
        continue
      }

      const entry = pairMap.get(pairKey)!
      // Every trade in this pair direction is a BUY of the counter-asset.
      // Direction-flip is implicit: the opposite pair key (asset_bought→asset_sold)
      // is a separate entry in the map, so consecutive same-direction trades
      // always have the same direction.
      const currentDirection: 'BUY' | 'SELL' = 'BUY'

      // Direction-flip rule: if direction changed, stop aggregating
      if (currentDirection !== entry.direction) {
        // Direction flipped — this pair's consecutive run is complete
        // Skip this row (it starts a new run, but we only track the latest consecutive run)
        continue
      }

      // Same direction — aggregate
      entry.consecutive_count++
      entry.total_volume_spent += row.amount_sold
      entry.total_volume_acquired += row.amount_bought
      entry.live_reversal_value = entry.total_volume_acquired
      entry.pnl_raw = entry.total_volume_acquired - entry.total_volume_spent
    }

    // Convert map to array and sort by most recent activity
    const positions = Array.from(pairMap.values())
    positions.sort(
      (a, b) =>
        new Date(b.last_trade_timestamp).getTime() -
        new Date(a.last_trade_timestamp).getTime()
    )

    // Compute summary stats
    const totalPositions = positions.length
    const activeBuyPositions = positions.filter((p) => p.direction === 'BUY').length
    const activeSellPositions = positions.filter((p) => p.direction === 'SELL').length
    const totalPnlRaw = positions.reduce((sum, p) => sum + p.pnl_raw, 0)

    return NextResponse.json({
      positions,
      summary: {
        total_active_positions: totalPositions,
        active_buy_positions: activeBuyPositions,
        active_sell_positions: activeSellPositions,
        total_pnl_raw: totalPnlRaw,
      },
    })
  } catch (error) {
    console.error('Reversal radar data fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch reversal radar data' },
      { status: 500 }
    )
  }
}

