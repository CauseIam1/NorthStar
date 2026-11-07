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

export async function GET() {
  try {
    const client = new Client(dbConfig)
    await client.connect()

    // Fetch last 200 transactions ordered by timestamp descending
    const query = `
      SELECT
        timestamp,
        transaction_hash,
        asset_sold,
        amount_sold,
        asset_bought,
        amount_bought,
        profit
      FROM transactions
      ORDER BY timestamp DESC
      LIMIT 200
    `

    const result = await client.query(query)
    await client.end()

    // Deduplicate by tx_hash — keep the first occurrence (most recent timestamp per hash)
    const seen = new Set<string>()
    const deduped = result.rows.filter(row => {
      if (seen.has(row.transaction_hash)) return false
      seen.add(row.transaction_hash)
      return true
    })

    return NextResponse.json({
      transactions: deduped,
      count: deduped.length,
    })
  } catch (error) {
    console.error('Transactions fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch transactions' },
      { status: 500 }
    )
  }
}