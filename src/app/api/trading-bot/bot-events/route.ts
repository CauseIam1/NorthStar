export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'
import { Pool } from 'pg'

const pool = new Pool({
  host: 'questdb',
  port: 8812,
  database: 'qdb',
  user: 'admin',
  password: 'quest',
})

export async function GET() {
  try {
    const client = await pool.connect()
    try {
      // Ensure bot_events table exists
      await client.query(`
        CREATE TABLE IF NOT EXISTS bot_events (
          timestamp TIMESTAMP,
          event_type SYMBOL,
          asset SYMBOL,
          message STRING,
          details STRING
        ) TIMESTAMP(timestamp) PARTITION BY DAY
      `)

      // Get last 200 events, newest first
      const result = await client.query(
        `SELECT timestamp, event_type, asset, message, details
         FROM bot_events
         ORDER BY timestamp DESC
         LIMIT 200`
      )

      const events = result.rows.map((row: any) => ({
        timestamp: row.timestamp,
        event_type: row.event_type,
        asset: row.asset,
        message: row.message,
        details: row.details,
      }))

      return NextResponse.json({ events })
    } finally {
      client.release()
    }
  } catch (error) {
    console.error('Bot events fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch bot events', events: [] },
      { status: 500 }
    )
  }
}