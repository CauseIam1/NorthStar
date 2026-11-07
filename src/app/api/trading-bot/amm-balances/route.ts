export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'
import { Client } from 'pg'

// ── Types ──────────────────────────────────────────────────────────────────

export interface AmmBalance {
  currency: string
  capital_partition: string // 'CORE' | 'ROTATIONAL'
  balance: number
  wallet: string
  issuer: string
  wallet_category: string
  last_updated: string
}

// ── QuestDB connection config ──────────────────────────────────────────────

const dbConfig = {
  host: 'questdb',
  port: 8812,
  database: 'qdb',
  user: 'admin',
  password: 'quest',
}

// ── GET handler ────────────────────────────────────────────────────────────

export async function GET() {
  let client: Client | null = null

  try {
    client = new Client(dbConfig)
    await client.connect()

    // LATEST ON ... PARTITION BY currency, capital_partition collapses
    // historical snapshot rows so each (currency, partition) pair appears
    // exactly once with its most recent values. This prevents duplicate 3D
    // nodes from stale snapshots. (QuestDB 8.x rejects legacy LATEST BY.)
    const result = await client.query(`
      SELECT
        currency,
        capital_partition,
        balance,
        wallet,
        issuer,
        wallet_category,
        timestamp
      FROM amm_balances
      LATEST ON timestamp PARTITION BY currency, capital_partition
    `)

    const balances: AmmBalance[] = result.rows.map((row: any) => ({
      currency: row.currency,
      capital_partition: row.capital_partition,
      balance: Number(row.balance),
      wallet: row.wallet ?? '',
      issuer: row.issuer ?? '',
      wallet_category: row.wallet_category ?? '',
      last_updated: row.timestamp instanceof Date
        ? row.timestamp.toISOString()
        : String(row.timestamp ?? ''),
    }))

    return NextResponse.json({
      success: true,
      data: balances,
      count: balances.length,
    })
  } catch (error: any) {
    console.error('[amm-balances] Query failed:', error.message)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    )
  } finally {
    if (client) {
      try { await client.end() } catch {}
    }
  }
}