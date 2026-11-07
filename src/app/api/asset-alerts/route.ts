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

interface AssetAlert {
  asset_pair: string
  asset_sold: string
  asset_bought: string
  entry_price: number
  current_price: number
  price_delta_pct: number
  threshold_breached: boolean
  momentum_indicator: {
    direction: 'UP' | 'DOWN' | 'FLAT'
    short_term_volume: number
    short_term_price_delta_pct: number
  }
  entry_timestamp: string
  latest_timestamp: string
  trade_count: number
}

// Stablecoins/fiat are pass-through routing nodes only — excluded from asset-to-asset tracking
const STABLECOINS = new Set([
  'USD', 'USDT', 'USDC', 'AUDD', 'EUR', 'GBP', 'JPY', 'CNY',
  'BUSD', 'DAI', 'TUSD', 'USDP', 'GUSD', 'FRAX', 'LUSD', 'UST', 'USTC'
])

const PROFIT_THRESHOLD = 0.50 // 50% profit threshold for informational alerts
const MOMENTUM_WINDOW_HOURS = 1 // Look back 1 hour for short-term momentum

export async function GET() {
  try {
    const client = new Client(dbConfig)
    await client.connect()

    // Fetch all pure asset-to-asset transactions (no XRP, no stablecoins)
    // Ordered by timestamp DESC so we can compute entry vs current price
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
      ORDER BY timestamp DESC
      LIMIT 2000
    `

    const result = await client.query(query)

    // Also fetch recent transactions for momentum calculation (last MOMENTUM_WINDOW_HOURS)
    const momentumQuery = `
      SELECT
        asset_sold,
        asset_bought,
        amount_sold,
        amount_bought,
        timestamp
      FROM transactions
      WHERE asset_sold != 'XRP'
        AND asset_bought != 'XRP'
        AND timestamp >= dateadd('h', -${MOMENTUM_WINDOW_HOURS}, now())
      ORDER BY timestamp DESC
    `

    const momentumResult = await client.query(momentumQuery)
    await client.end()

    // Filter out stablecoins from results
    const rows = result.rows.filter(
      (r: any) => !STABLECOINS.has(r.asset_sold) && !STABLECOINS.has(r.asset_bought)
    )
    const momentumRows = momentumResult.rows.filter(
      (r: any) => !STABLECOINS.has(r.asset_sold) && !STABLECOINS.has(r.asset_bought)
    )

    // Group by asset pair (bidirectional: A→B and B→A are different pairs)
    const pairMap = new Map<string, {
      entries: Array<{ timestamp: string; amount_sold: number; amount_bought: number; price: number }>
      trade_count: number
    }>()

    for (const row of rows) {
      const pairKey = `${row.asset_sold}→${row.asset_bought}`
      const price = row.amount_sold > 0 ? row.amount_bought / row.amount_sold : 0

      if (!pairMap.has(pairKey)) {
        pairMap.set(pairKey, { entries: [], trade_count: 0 })
      }

      const entry = pairMap.get(pairKey)!
      entry.entries.push({
        timestamp: row.timestamp,
        amount_sold: row.amount_sold,
        amount_bought: row.amount_bought,
        price,
      })
      entry.trade_count++
    }

    // Build momentum data: group by pair for short-term analysis
    const momentumPairMap = new Map<string, Array<{ timestamp: string; price: number; volume: number }>>()
    for (const row of momentumRows) {
      const pairKey = `${row.asset_sold}→${row.asset_bought}`
      const price = row.amount_sold > 0 ? row.amount_bought / row.amount_sold : 0

      if (!momentumPairMap.has(pairKey)) {
        momentumPairMap.set(pairKey, [])
      }
      momentumPairMap.get(pairKey)!.push({
        timestamp: row.timestamp,
        price,
        volume: row.amount_sold,
      })
    }

    // Generate alerts for each pair
    const alerts: AssetAlert[] = []

    for (const [pairKey, data] of pairMap) {
      if (data.entries.length < 2) continue // Need at least 2 trades to compare

      // Entry price (P_0) = price of the earliest trade in our window (oldest = last in DESC array)
      const oldestEntry = data.entries[data.entries.length - 1]
      const latestEntry = data.entries[0]

      const entryPrice = oldestEntry.price
      const currentPrice = latestEntry.price

      if (entryPrice <= 0) continue

      const priceDeltaPct = (currentPrice - entryPrice) / entryPrice
      const thresholdBreached = priceDeltaPct >= PROFIT_THRESHOLD

      // Compute momentum indicator from short-term window
      const momentumData = momentumPairMap.get(pairKey) || []
      let momentumDirection: 'UP' | 'DOWN' | 'FLAT' = 'FLAT'
      let shortTermPriceDeltaPct = 0
      let shortTermVolume = 0

      if (momentumData.length >= 2) {
        const recentPrice = momentumData[0].price
        const olderPrice = momentumData[momentumData.length - 1].price
        if (olderPrice > 0) {
          shortTermPriceDeltaPct = (recentPrice - olderPrice) / olderPrice
        }
        shortTermVolume = momentumData.reduce((sum, d) => sum + d.volume, 0)

        if (shortTermPriceDeltaPct > 0.02) {
          momentumDirection = 'UP'
        } else if (shortTermPriceDeltaPct < -0.02) {
          momentumDirection = 'DOWN'
        }
      }

      alerts.push({
        asset_pair: pairKey,
        asset_sold: latestEntry.amount_sold > 0 ? data.entries[0].amount_sold > 0 ? pairKey.split('→')[0] : pairKey.split('→')[0] : pairKey.split('→')[0],
        asset_bought: pairKey.split('→')[1],
        entry_price: entryPrice,
        current_price: currentPrice,
        price_delta_pct: priceDeltaPct,
        threshold_breached: thresholdBreached,
        momentum_indicator: {
          direction: momentumDirection,
          short_term_volume: shortTermVolume,
          short_term_price_delta_pct: shortTermPriceDeltaPct,
        },
        entry_timestamp: oldestEntry.timestamp,
        latest_timestamp: latestEntry.timestamp,
        trade_count: data.trade_count,
      })
    }

    // Sort: breached alerts first, then by price delta descending
    alerts.sort((a, b) => {
      if (a.threshold_breached !== b.threshold_breached) {
        return a.threshold_breached ? -1 : 1
      }
      return b.price_delta_pct - a.price_delta_pct
    })

    const breachedCount = alerts.filter((a) => a.threshold_breached).length

    return NextResponse.json({
      alerts,
      summary: {
        total_monitored_pairs: alerts.length,
        breached_alerts: breachedCount,
        threshold: PROFIT_THRESHOLD,
        threshold_label: '+50%',
      },
    })
  } catch (error) {
    console.error('Asset alerts fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch asset alerts' },
      { status: 500 }
    )
  }
}