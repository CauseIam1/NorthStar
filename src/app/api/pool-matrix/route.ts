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

interface PoolMatrixRow {
  asset_pair: string
  asset_sold: string
  asset_bought: string
  total_swap_count: number
  total_volume_sold: number
  total_volume_bought: number
  win_count: number
  loss_count: number
  win_rate_pct: number
  net_pnl_raw: number
  avg_trade_size: number
  last_swap_timestamp: string
  first_swap_timestamp: string
}

export async function GET() {
  try {
    const client = new Client(dbConfig)
    await client.connect()

    // Aggregate all transactions by asset pair to build the pool matrix
    // Exclude XRP pairs — this is for pure asset-to-asset pool performance
    const query = `
      SELECT
        asset_sold,
        asset_bought,
        COUNT(*) AS swap_count,
        SUM(amount_sold) AS total_volume_sold,
        SUM(amount_bought) AS total_volume_bought,
        SUM(CASE WHEN amount_bought > amount_sold THEN 1 ELSE 0 END) AS win_count,
        SUM(CASE WHEN amount_bought <= amount_sold THEN 1 ELSE 0 END) AS loss_count,
        SUM(amount_bought - amount_sold) AS net_pnl_raw,
        AVG(amount_sold) AS avg_trade_size,
        MAX(timestamp) AS last_swap_timestamp,
        MIN(timestamp) AS first_swap_timestamp
      FROM transactions
      WHERE asset_sold != 'XRP'
        AND asset_bought != 'XRP'
      GROUP BY asset_sold, asset_bought
      ORDER BY swap_count DESC
    `

    const result = await client.query(query)
    await client.end()

    const rows: PoolMatrixRow[] = result.rows.map((r: any) => {
      const totalTrades = parseInt(r.swap_count, 10)
      const wins = parseInt(r.win_count, 10)
      const losses = parseInt(r.loss_count, 10)
      const winRate = totalTrades > 0 ? (wins / totalTrades) * 100 : 0

      return {
        asset_pair: `${r.asset_sold}→${r.asset_bought}`,
        asset_sold: r.asset_sold,
        asset_bought: r.asset_bought,
        total_swap_count: totalTrades,
        total_volume_sold: parseFloat(r.total_volume_sold),
        total_volume_bought: parseFloat(r.total_volume_bought),
        win_count: wins,
        loss_count: losses,
        win_rate_pct: winRate,
        net_pnl_raw: parseFloat(r.net_pnl_raw),
        avg_trade_size: parseFloat(r.avg_trade_size),
        last_swap_timestamp: r.last_swap_timestamp,
        first_swap_timestamp: r.first_swap_timestamp,
      }
    })

    // Summary stats
    const totalSwaps = rows.reduce((sum, r) => sum + r.total_swap_count, 0)
    const totalVolume = rows.reduce((sum, r) => sum + r.total_volume_sold, 0)
    const overallWinRate = rows.length > 0
      ? rows.reduce((sum, r) => sum + r.win_rate_pct, 0) / rows.length
      : 0

    return NextResponse.json({
      pools: rows,
      summary: {
        total_active_pools: rows.length,
        total_swaps: totalSwaps,
        total_volume_sold: totalVolume,
        overall_win_rate_pct: overallWinRate,
      },
    })
  } catch (error) {
    console.error('Pool matrix fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch pool matrix data' },
      { status: 500 }
    )
  }
}