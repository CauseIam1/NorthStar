export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'
import { Client } from 'pg'

// ── Types ──────────────────────────────────────────────────────────────────

export interface MptStateSnapshot {
  pair_key: string
  engine_state: string // 'OUTSIDE_WATCH_ZONE' | 'EXPANDING' | 'APEX' | 'COMPRESSION' | 'DRAWDOWN'
  source_currency: string
  source_issuer: string
  target_currency: string
  target_issuer: string
  entry_price: number
  current_price: number
  pnl_raw: number
  cost_basis_xrp: number
  live_pool_depth: number
  consecutive_direction: number
  last_updated: string
  // Trailing Stop Peak Detection fields
  peak_ratio: number
  profit_threshold_crossed: boolean
  pullback_from_peak: number
  recv_amount: number | null // raw units of target received by the LATEST injected swap (null for legacy rows)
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

    // LATEST ON ... PARTITION BY pair_key collapses historical snapshot rows
    // so each trading pair appears exactly once with its most recent engine
    // state. This prevents stale snapshots from duplicating active 3D nodes.
    // (QuestDB 8.x rejects legacy LATEST BY.)
    const result = await client.query(`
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
        consecutive_direction,
        recorded_at,
        peak_ratio,
        profit_threshold_crossed,
        pullback_from_peak,
        recv_amount
      FROM mpt_state_snapshot
      LATEST ON timestamp PARTITION BY pair_key
    `)

    const rawRows: any[] = result.rows
    // engine_state=RETIRED rows are boot-time tombstones written by the MPT's
    // ghost-retire pass (DatabaseService.retireMptGhostSnapshotPairs) for
    // pairs no longer tracked — an INSERT-only way to bury stale rows that
    // this QuestDB build (no DELETE FROM) cannot remove. Never render them.
    const visibleRows = rawRows.filter((row) => row.engine_state !== 'RETIRED')

    const snapshots: MptStateSnapshot[] = visibleRows.map((row: any) => ({
      pair_key: row.pair_key,
      engine_state: row.engine_state,
      source_currency: row.source_currency ?? '',
      source_issuer: row.source_issuer ?? '',
      target_currency: row.target_currency ?? '',
      target_issuer: row.target_issuer ?? '',
      entry_price: Number(row.entry_price ?? 0),
      current_price: Number(row.current_price ?? 0),
      pnl_raw: Number(row.pnl_raw ?? 0),
      cost_basis_xrp: Number(row.cost_basis_xrp ?? 0),
      live_pool_depth: Number(row.live_pool_depth ?? 0),
      consecutive_direction: Number(row.consecutive_direction ?? 0),
      last_updated: row.recorded_at instanceof Date
        ? row.recorded_at.toISOString()
        : String(row.recorded_at ?? ''),
      // Trailing Stop Peak Detection fields
      peak_ratio: Number(row.peak_ratio ?? 0),
      profit_threshold_crossed: Boolean(row.profit_threshold_crossed ?? false),
      pullback_from_peak: Number(row.pullback_from_peak ?? 0),
      recv_amount: row.recv_amount == null ? null : Number(row.recv_amount),
    }))

    return NextResponse.json({
      success: true,
      data: snapshots,
      count: snapshots.length,
    })
  } catch (error: any) {
    console.error('[mpt-state] Query failed:', error.message)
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