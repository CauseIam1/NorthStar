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

interface PoolMomentum {
  asset_pair: string
  base_asset: string
  counter_asset: string
  trend: 'SURGING' | 'RESISTANCE' | 'NEUTRAL'
  trade_count: number
  buy_volume: number
  sell_volume: number
  net_flow: number
  last_trade_timestamp: string
  recent_buy_count: number
  recent_sell_count: number
}

export async function GET() {
  try {
    const client = new Client(dbConfig)
    await client.connect()

    // Discover all distinct asset pairs from recent transactions
    const pairsQuery = `
      SELECT DISTINCT asset_sold, asset_bought
      FROM transactions
      WHERE timestamp >= dateadd('d', -7, now())
      ORDER BY asset_sold, asset_bought
    `
    const pairsResult = await client.query(pairsQuery)

    if (pairsResult.rows.length === 0) {
      await client.end()
      return NextResponse.json({ pools: [], count: 0 })
    }

    // For each pair, compute momentum metrics from the last 50 trades
    const pools: PoolMomentum[] = []

    for (const row of pairsResult.rows) {
      const rawAssetSold = row.asset_sold
      const rawAssetBought = row.asset_bought
      const displayAssetSold = normalizeCurrency(rawAssetSold)
      const displayAssetBought = normalizeCurrency(rawAssetBought)
      const pairKey = `${displayAssetSold}→${displayAssetBought}`

      // Get recent trades for this specific direction (query with raw DB values)
      const tradesQuery = `
        SELECT
          amount_sold,
          amount_bought,
          timestamp
        FROM transactions
        WHERE asset_sold = $1 AND asset_bought = $2
        ORDER BY timestamp DESC
        LIMIT 50
      `
      const tradesResult = await client.query(tradesQuery, [rawAssetSold, rawAssetBought])

      const trades = tradesResult.rows
      const tradeCount = trades.length

      if (tradeCount === 0) {
        pools.push({
          asset_pair: pairKey,
          base_asset: displayAssetSold,
          counter_asset: displayAssetBought,
          trend: 'NEUTRAL',
          trade_count: 0,
          buy_volume: 0,
          sell_volume: 0,
          net_flow: 0,
          last_trade_timestamp: '',
          recent_buy_count: 0,
          recent_sell_count: 0,
        })
        continue
      }

      // Compute volumes: selling asset_sold means we're moving OUT of it (sell pressure on asset_sold)
      // Buying asset_bought means we're accumulating it
      let totalSold = 0
      let totalBought = 0
      let recentBuyCount = 0
      let recentSellCount = 0

      // Determine direction: if asset_sold is XRP and asset_bought is meme, it's a BUY of meme
      // If asset_sold is meme and asset_bought is XRP, it's a SELL of meme
      for (const trade of trades) {
        totalSold += trade.amount_sold
        totalBought += trade.amount_bought

        // Every trade in a given direction (asset_sold→asset_bought) is a BUY of the counter-asset.
        // This works for ALL asset pairs including meme-to-meme (e.g., 404→MELANIA).
        // Selling asset_sold to acquire asset_bought = BUY pressure on asset_bought.
        recentBuyCount++
      }

      const netFlow = totalBought - totalSold
      const lastTimestamp = trades[0]?.timestamp || ''

      // Determine trend based on buy/sell ratio in recent window
      let trend: 'SURGING' | 'RESISTANCE' | 'NEUTRAL' = 'NEUTRAL'

      if (recentBuyCount + recentSellCount > 0) {
        const buyRatio = recentBuyCount / (recentBuyCount + recentSellCount)

        if (buyRatio >= 0.65) {
          trend = 'SURGING' // Strong buy pressure — accumulating the counter asset
        } else if (buyRatio <= 0.35) {
          trend = 'RESISTANCE' // Strong sell pressure — offloading the counter asset
        } else {
          trend = 'NEUTRAL'
        }
      }

      // Also factor in volume imbalance for stronger signal
      if (trend === 'NEUTRAL' && totalSold > 0 && totalBought > 0) {
        const volumeRatio = totalBought / totalSold
        if (volumeRatio > 2.0) {
          trend = 'SURGING'
        } else if (volumeRatio < 0.5) {
          trend = 'RESISTANCE'
        }
      }

      pools.push({
        asset_pair: pairKey,
        base_asset: displayAssetSold,
        counter_asset: displayAssetBought,
        trend,
        trade_count: tradeCount,
        buy_volume: totalBought,
        sell_volume: totalSold,
        net_flow: netFlow,
        last_trade_timestamp: lastTimestamp,
        recent_buy_count: recentBuyCount,
        recent_sell_count: recentSellCount,
      })
    }

    await client.end()

    // Sort: SURGING first, then RESISTANCE, then NEUTRAL; within each group, most trades first
    const trendOrder: Record<string, number> = { SURGING: 0, RESISTANCE: 1, NEUTRAL: 2 }
    pools.sort((a, b) => {
      const trendDiff = trendOrder[a.trend] - trendOrder[b.trend]
      if (trendDiff !== 0) return trendDiff
      return b.trade_count - a.trade_count
    })

    return NextResponse.json({
      pools,
      count: pools.length,
    })
  } catch (error) {
    console.error('Momentum data fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch momentum pool data' },
      { status: 500 }
    )
  }
}