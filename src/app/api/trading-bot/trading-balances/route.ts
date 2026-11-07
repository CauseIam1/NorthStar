export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'
import { Client } from 'pg'

// ── Types ──────────────────────────────────────────────────────────────────

export interface TradingBalance {
  currency: string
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

    // LATEST ON ... PARTITION BY currency collapses historical snapshot rows
    // so each currency appears exactly once with its most recent values.
    // This isolates manual wallet positions from the AMM pool balances used
    // on the Bot page. (QuestDB 8.x rejects legacy LATEST BY.)
    const result = await client.query(`
      SELECT
        currency,
        balance,
        wallet,
        issuer,
        wallet_category,
        timestamp
      FROM trading_balances
      LATEST ON timestamp PARTITION BY currency
    `)

    const balances: TradingBalance[] = result.rows.map((row: any) => ({
      currency: row.currency,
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
    // trading_balances is a legacy table: the 2026-10-02 QuestDB data-dir
    // migration left it behind and no current bot write path recreates it.
    // Surface an empty dataset (200) instead of spamming 500s on every poll.
    if (typeof error?.message === 'string' && error.message.includes('table does not exist')) {
      console.warn('[trading-balances] trading_balances table not present — returning empty dataset')
      return NextResponse.json({
        success: true,
        data: [] as TradingBalance[],
        count: 0,
        note: 'legacy trading_balances table not present in QuestDB',
      })
    }
    console.error('[trading-balances] Query failed:', error.message)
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