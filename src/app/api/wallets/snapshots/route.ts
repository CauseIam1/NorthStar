export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'
import { Client } from 'pg'

/**
 * Historical XRP Stack Snapshots API
 * Returns time-series data of Total_Stack_XRP snapshots for the growth chart.
 *
 * Snapshots are stored in the `xrp_stack_snapshots` table in QuestDB.
 * If no snapshots exist yet, returns an empty array so the chart gracefully
 * shows "no data" state.
 */

const dbConfig = {
  host: 'questdb',
  port: 8812,
  database: 'qdb',
  user: 'admin',
  password: 'quest',
}

interface SnapshotRow {
  timestamp: string
  total_stack_xrp: number
  wallet_breakdown: Record<string, number>
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const days = parseInt(searchParams.get('days') || '30', 10)
  const limit = Math.min(days * 24, 720) // max 720 data points (30 days hourly)

  try {
    const client = new Client(dbConfig)
    await client.connect()

    // Query the most recent snapshots up to the limit
    const query = `
      SELECT
        timestamp,
        total_stack_xrp,
        trading_bot_xrp,
        trading_wallet_xrp,
        cold_wallet_xrp
      FROM xrp_stack_snapshots
      ORDER BY timestamp DESC
      LIMIT $1
    `

    const result = await client.query(query, [limit])
    await client.end()

    // Transform rows into chart-friendly format (chronological order)
    const snapshots: SnapshotRow[] = result.rows
      .map((row: any) => ({
        timestamp: row.timestamp,
        total_stack_xrp: parseFloat(row.total_stack_xrp) || 0,
        wallet_breakdown: {
          trading_bot: parseFloat(row.trading_bot_xrp) || 0,
          trading_wallet: parseFloat(row.trading_wallet_xrp) || 0,
          cold_wallet: parseFloat(row.cold_wallet_xrp) || 0,
        },
      }))
      .reverse() // oldest first for chart rendering

    return NextResponse.json({
      snapshots,
      count: snapshots.length,
      period_days: days,
    })
  } catch (error: any) {
    // If table doesn't exist yet, return empty gracefully
    if (error.message?.includes('relation') && error.message?.includes('does not exist')) {
      return NextResponse.json({
        snapshots: [],
        count: 0,
        period_days: days,
        notice: 'Snapshot table not yet initialized. Data will appear after the first snapshot is recorded.',
      })
    }

    console.error('Snapshot query failed:', error)
    return NextResponse.json(
      { error: 'Failed to fetch snapshot data', snapshots: [], count: 0, period_days: days },
      { status: 500 }
    )
  }
}