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

export interface AssetEfficiencyRow {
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

export interface AssetEfficiencyResponse {
  assets: AssetEfficiencyRow[]
  summary: {
    total_assets: number
    total_trades: number
    total_volume: number
    best_performer: string | null
    worst_performer: string | null
  }
}

export async function GET() {
  try {
    const client = new Client(dbConfig)
    await client.connect()

    // Aggregate per-asset efficiency metrics.
    // Step 1: collapse multi-row XRPL logs to one row per transaction_hash.
    // Step 2: pivot each transaction into two rows (sold-asset side + bought-asset side).
    // Step 3: aggregate per asset with deduplicated counts.
    // Win rate = fraction of involved trades where amount_bought > amount_sold.
    const query = `
      WITH deduped_txns AS (
        SELECT
          transaction_hash,
          MAX(asset_sold)   AS asset_sold,
          MAX(asset_bought) AS asset_bought,
          MAX(amount_sold)  AS amount_sold,
          MAX(amount_bought) AS amount_bought,
          MAX(timestamp)    AS timestamp
        FROM transactions
        GROUP BY transaction_hash
      ),
      asset_rows AS (
        SELECT asset_sold AS asset, amount_sold, amount_bought, timestamp, transaction_hash
        FROM deduped_txns
        UNION ALL
        SELECT asset_bought AS asset, amount_sold, amount_bought, timestamp, transaction_hash
        FROM deduped_txns
      )
      SELECT
        asset,
        COUNT(DISTINCT transaction_hash) AS trade_count,
        SUM(amount_sold)   AS total_volume_sold,
        SUM(amount_bought) AS total_volume_bought,
        SUM(amount_sold) + SUM(amount_bought) AS total_volume,
        SUM(amount_bought - amount_sold) AS net_pnl,
        SUM(CASE WHEN amount_bought > amount_sold THEN 1 ELSE 0 END) AS win_count,
        SUM(CASE WHEN amount_bought <= amount_sold THEN 1 ELSE 0 END) AS loss_count,
        MAX(timestamp) AS last_active
      FROM asset_rows
      GROUP BY asset
      ORDER BY total_volume DESC
    `

    const result = await client.query(query)
    await client.end()

    const rows: AssetEfficiencyRow[] = result.rows.map((r: any) => {
      const wins = parseInt(r.win_count, 10) || 0
      const losses = parseInt(r.loss_count, 10) || 0
      const total = wins + losses
      const winRate = total > 0 ? (wins / total) * 100 : 0

      return {
        asset: r.asset,
        trade_count: parseInt(r.trade_count, 10) || 0,
        total_volume_sold: parseFloat(r.total_volume_sold) || 0,
        total_volume_bought: parseFloat(r.total_volume_bought) || 0,
        total_volume: parseFloat(r.total_volume) || 0,
        net_pnl: parseFloat(r.net_pnl) || 0,
        win_count: wins,
        loss_count: losses,
        win_rate_pct: Math.round(winRate * 100) / 100,
        last_active: r.last_active,
      }
    })

    const totalTrades = rows.reduce((sum, r) => sum + r.trade_count, 0)
    const totalVolume = rows.reduce((sum, r) => sum + r.total_volume, 0)

    // Best / worst by win rate (only consider assets with ≥ 3 trades for significance)
    const significant = rows.filter((r) => r.trade_count >= 3)
    const bestPerformer =
      significant.length > 0
        ? significant.reduce((best, r) => (r.win_rate_pct > best.win_rate_pct ? r : best)).asset
        : null
    const worstPerformer =
      significant.length > 0
        ? significant.reduce((worst, r) => (r.win_rate_pct < worst.win_rate_pct ? r : worst)).asset
        : null

    return NextResponse.json({
      assets: rows,
      summary: {
        total_assets: rows.length,
        total_trades: totalTrades,
        total_volume: totalVolume,
        best_performer: bestPerformer,
        worst_performer: worstPerformer,
      },
    } satisfies AssetEfficiencyResponse)
  } catch (error) {
    console.error('Asset efficiency fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch asset efficiency data' },
      { status: 500 }
    )
  }
}