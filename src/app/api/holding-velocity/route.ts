export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'
import { Client } from 'pg'

const dbConfig = {
  host: 'questdb',
  port: 8812,
  database: 'qdb',
  user: 'admin',
  password: 'quest',
}

interface HoldingVelocityRow {
  asset_pair: string
  asset_sold: string
  asset_bought: string
  avg_holding_minutes: number
  avg_holding_hours: number
  median_holding_minutes: number
  min_holding_minutes: number
  max_holding_minutes: number
  total_exits: number
  total_entries: number
}

interface VelocitySummary {
  overall_avg_holding_minutes: number
  overall_avg_holding_hours: number
  fastest_exit_pair: string | null
  fastest_exit_minutes: number
  slowest_exit_pair: string | null
  slowest_exit_minutes: number
  total_pairs_analyzed: number
}

// Stablecoins/fiat are pass-through routing nodes only — excluded
const STABLECOINS = new Set([
  'USD', 'USDT', 'USDC', 'AUDD', 'EUR', 'GBP', 'JPY', 'CNY',
  'BUSD', 'DAI', 'TUSD', 'USDP', 'GUSD', 'FRAX', 'LUSD', 'UST', 'USTC'
])

export async function GET() {
  try {
    const client = new Client(dbConfig)
    await client.connect()

    // Fetch all pure asset-to-asset transactions ordered by timestamp ASC
    // so we can walk forward and match entries to exits
    const query = `
      SELECT
        asset_sold,
        asset_bought,
        amount_sold,
        amount_bought,
        timestamp,
        transaction_hash
      FROM transactions
      WHERE asset_sold != 'XRP'
        AND asset_bought != 'XRP'
      ORDER BY timestamp ASC
    `

    const result = await client.query(query)
    await client.end()

    // Filter out stablecoins
    const rows = result.rows.filter(
      (r: any) => !STABLECOINS.has(r.asset_sold) && !STABLECOINS.has(r.asset_bought)
    )

    // For each asset pair, track entry→exit cycles
    // An "entry" is a trade where we acquire the asset (BUY direction from perspective of asset_bought)
    // An "exit" is a trade where we sell the asset (SELL direction from perspective of asset_sold)
    // We match entries to exits chronologically within each pair

    const pairCycles = new Map<string, Array<{ entryTime: Date; exitTime: Date | null }>>()

    // Track open positions per pair: when we buy asset_bought, we open a position in that asset
    // When we later sell that same asset (as asset_sold), we close it
    // This requires tracking across pairs: buying MEME1 with MEME2 opens a MEME1 position
    // Selling MEME1 for MEME3 closes the MEME1 position

    // Simpler approach: for each pair A→B, an entry is when we trade A→B (acquiring B)
    // An exit is when we later trade B→A (selling B back for A) — but that's a different pair key
    // So we need to track by the asset being accumulated

    // Track open positions keyed by the asset we're holding
    const openPositions = new Map<string, Array<{ entryTime: Date; entryPair: string }>>()

    for (const row of rows) {
      const assetSold = row.asset_sold
      const assetBought = row.asset_bought
      const timestamp = new Date(row.timestamp)
      const pairKey = `${assetSold}→${assetBought}`

      // When we sell assetSold, we're reducing our position in assetSold
      // Check if we have open positions in assetSold to close
      const positionsInSold = openPositions.get(assetSold)
      if (positionsInSold && positionsInSold.length > 0) {
        // Close the oldest open position in this asset
        const closedPosition = positionsInSold.shift()!
        const cycleKey = closedPosition.entryPair

        if (!pairCycles.has(cycleKey)) {
          pairCycles.set(cycleKey, [])
        }
        pairCycles.get(cycleKey)!.push({
          entryTime: closedPosition.entryTime,
          exitTime: timestamp,
        })
      }

      // This trade opens a new position in assetBought
      if (!openPositions.has(assetBought)) {
        openPositions.set(assetBought, [])
      }
      openPositions.get(assetBought)!.push({
        entryTime: timestamp,
        entryPair: pairKey,
      })
    }

    // Compute holding velocity per pair
    const velocityRows: HoldingVelocityRow[] = []

    for (const [pairKey, cycles] of pairCycles) {
      const completedCycles = cycles.filter((c) => c.exitTime !== null)
      if (completedCycles.length === 0) continue

      const holdingMinutes = completedCycles.map(
        (c) => (c.exitTime!.getTime() - c.entryTime.getTime()) / 60000
      )

      // Sort for median calculation
      holdingMinutes.sort((a, b) => a - b)
      const median =
        holdingMinutes.length % 2 === 0
          ? (holdingMinutes[holdingMinutes.length / 2 - 1] + holdingMinutes[holdingMinutes.length / 2]) / 2
          : holdingMinutes[Math.floor(holdingMinutes.length / 2)]

      const avg = holdingMinutes.reduce((sum, v) => sum + v, 0) / holdingMinutes.length

      velocityRows.push({
        asset_pair: pairKey,
        asset_sold: pairKey.split('→')[0],
        asset_bought: pairKey.split('→')[1],
        avg_holding_minutes: avg,
        avg_holding_hours: avg / 60,
        median_holding_minutes: median,
        min_holding_minutes: holdingMinutes[0],
        max_holding_minutes: holdingMinutes[holdingMinutes.length - 1],
        total_exits: completedCycles.length,
        total_entries: cycles.length,
      })
    }

    // Sort by average holding time ascending (fastest exits first)
    velocityRows.sort((a, b) => a.avg_holding_minutes - b.avg_holding_minutes)

    // Compute overall summary
    const allMinutes = velocityRows.flatMap((v) => {
      const cycles = pairCycles.get(v.asset_pair) || []
      return cycles
        .filter((c) => c.exitTime !== null)
        .map((c) => (c.exitTime!.getTime() - c.entryTime.getTime()) / 60000)
    })

    const overallAvg = allMinutes.length > 0
      ? allMinutes.reduce((sum, v) => sum + v, 0) / allMinutes.length
      : 0

    const summary: VelocitySummary = {
      overall_avg_holding_minutes: overallAvg,
      overall_avg_holding_hours: overallAvg / 60,
      fastest_exit_pair: velocityRows.length > 0 ? velocityRows[0].asset_pair : null,
      fastest_exit_minutes: velocityRows.length > 0 ? velocityRows[0].avg_holding_minutes : 0,
      slowest_exit_pair: velocityRows.length > 0 ? velocityRows[velocityRows.length - 1].asset_pair : null,
      slowest_exit_minutes: velocityRows.length > 0 ? velocityRows[velocityRows.length - 1].avg_holding_minutes : 0,
      total_pairs_analyzed: velocityRows.length,
    }

    return NextResponse.json({
      pairs: velocityRows,
      summary,
    })
  } catch (error) {
    console.error('Holding velocity fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch holding velocity data' },
      { status: 500 }
    )
  }
}