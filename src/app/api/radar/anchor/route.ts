export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextRequest, NextResponse } from 'next/server'
import { Client } from 'pg'

const dbConfig = {
  host: 'questdb',
  port: 8812,
  database: 'qdb',
  user: 'admin',
  password: 'quest',
}

/**
 * GET /api/radar/anchor
 *
 * Pulls the single most recent Manual Position Tracker snapshot for each
 * trading pair from QuestDB to serve as the baseline entry position anchor.
 *
 * Source: mpt_state_snapshot — the `trades` table this route originally
 * targeted was never created by any bot boot migration.
 *
 * Uses QuestDB 8.x's LATEST ON syntax (legacy bare LATEST BY is rejected
 * with "'on' expected"):
 *   SELECT * FROM mpt_state_snapshot LATEST ON timestamp PARTITION BY pair_key;
 */
export async function GET(_request: NextRequest) {
  const client = new Client(dbConfig)

  try {
    await client.connect()

    const query = `
      SELECT
        pair_key,
        engine_state,
        source_currency,
        source_issuer,
        target_currency,
        target_issuer,
        entry_price,
        current_price,
        pnl_raw,
        cost_basis_xrp,
        live_pool_depth,
        recorded_at
      FROM mpt_state_snapshot
      LATEST ON timestamp PARTITION BY pair_key
    `

    const result = await client.query(query)

    const anchors = result.rows.map((row: any) => ({
      pair: row.pair_key,
      engine_state: row.engine_state ?? null,
      source_currency: row.source_currency ?? null,
      source_issuer: row.source_issuer ?? null,
      target_currency: row.target_currency ?? null,
      target_issuer: row.target_issuer ?? null,
      entry_price: row.entry_price ?? null,
      current_price: row.current_price ?? null,
      pnl_raw: row.pnl_raw ?? null,
      cost_basis_xrp: row.cost_basis_xrp ?? null,
      live_pool_depth: row.live_pool_depth ?? null,
      recorded_at: row.recorded_at ?? null,
    }))

    return NextResponse.json({
      anchors,
      count: anchors.length,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('[ANCHOR] QuestDB query failed:', error)
    return NextResponse.json(
      { error: 'Failed to fetch anchor trades from QuestDB' },
      { status: 500 }
    )
  } finally {
    await client.end().catch(() => {})
  }
}