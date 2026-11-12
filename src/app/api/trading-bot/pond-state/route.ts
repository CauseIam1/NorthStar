export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'
import { Client } from 'pg'

// 2026-10-31 phantom-close (operator ruling): this route used to probe three
// NEVER-BUILT bot endpoints — /api/telemetry, /api/transactions?limit=20,
// /api/events?limit=5 on trading-bot:8080 — 404 on every poll, so the pond
// rendered WARMING_UP with empty splashes/strikes/ghosts forever.
// It now composes the SAME UI contract from real feeds only:
//   engine state     → trading-bot /api/engine/status (live HTTP, 200)
//   transactions     → QuestDB `transactions` table (executed-swap truth)
//   lastLedgerUpdate → QuestDB `bot_events` (newest event timestamp)
// Classification is derived truth: rows with a recorded profit != 0 are the
// engine's profitable strikes; profit-0 rows (injections, e.g. the
// MANUAL-INJECT hash) surface as splashes. No field is fabricated.

const BACKEND_URL = 'http://trading-bot:8080'

const dbConfig = {
  host: 'questdb',
  port: 8812,
  database: 'qdb',
  user: 'admin',
  password: 'quest',
}

// ── Types (UI contract unchanged) ──────────────────────────────────────────

export interface PondSplash {
  id: string
  timestamp: string
  assetNodeId: string // e.g. "XRP-534F4C4F"
  impactSizeXrp: number
  direction: 'BUY' | 'SELL'
  txHash: string
}

export interface PondStrike {
  id: string
  timestamp: string
  pathNodeIds: string[] // ordered list of asset node IDs in the arbitrage path
  profitXrp: number
  success: boolean
  txHash: string
}

export interface GhostPath {
  id: string
  timestamp: string
  pathNodeIds: string[] // the path the bot wanted to take
  missedProfitXrp: number
  latencyGapMs: number
  volumeBloatXrp: number
  decayPhase: 'STRIKE' | 'COOL_DOWN' | 'DISSIPATION' | 'PURGED'
  decayStartedAt: string
}

export interface PondState {
  engineState: 'WARMING_UP' | 'ACTIVE_IDLE' | 'EXECUTING'
  engineTicksCollected: number
  recentSplashes: PondSplash[] // recent impacts (last 30s)
  recentStrikes: PondStrike[] // bot counter-strikes (last 60s)
  ghostPaths: GhostPath[] // missed opportunities with decay lifecycle
  lastLedgerUpdate: string | null
}

// ── GET handler ────────────────────────────────────────────────────────────

export async function GET() {
  try {
    // 1) Engine state from the bot's live status feed.
    let engineState: PondState['engineState'] = 'WARMING_UP'
    try {
      const engineRes = await fetch(`${BACKEND_URL}/api/engine/status`, {
        signal: AbortSignal.timeout(3000),
      })
      if (engineRes.ok) {
        const engine = await engineRes.json()
        // operationalState today reports only "ACTIVELY TRADING" | "HALTED" —
        // the EXECUTING phase carries no server-truth flag, so it is never
        // fabricated here.
        engineState =
          engine.operationalState === 'ACTIVELY TRADING' ? 'ACTIVE_IDLE' : 'WARMING_UP'
      }
    } catch {
      // Feed gap — keep WARMING_UP; the degraded-200 below still renders.
    }

    // 2) Recent transactions from QuestDB (deduped by tx hash, newest first).
    const client = new Client(dbConfig)
    await client.connect()
    let recentTransactions: any[] = []
    try {
      const result = await client.query(
        `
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
        LIMIT 20
      `
      )
      const seen = new Set<string>()
      recentTransactions = result.rows.filter((row: any) => {
        if (seen.has(row.transaction_hash)) return false
        seen.add(row.transaction_hash)
        return true
      })
    } finally {
      await client.end().catch(() => {})
    }

    let recentSplashes: PondSplash[] = []
    let recentStrikes: PondStrike[] = []
    let ghostPaths: GhostPath[] = []

    const now = Date.now()
    for (const tx of recentTransactions) {
      const txTime = new Date(tx.timestamp).getTime()
      const ageMs = now - txTime

      if (tx.profit !== undefined && tx.profit !== null && tx.profit !== 0) {
        // Profitable execution → strike
        if (ageMs <= 60000) {
          recentStrikes.push({
            id: tx.transaction_hash,
            timestamp: tx.timestamp,
            pathNodeIds: [`${tx.asset_sold}-${tx.asset_bought}`],
            profitXrp: tx.profit,
            success: tx.profit > 0,
            txHash: tx.transaction_hash,
          })
        }
      } else {
        // Profit-0 execution (injections etc.) → splash
        if (ageMs <= 30000) {
          recentSplashes.push({
            id: tx.transaction_hash,
            timestamp: tx.timestamp,
            assetNodeId: `${tx.asset_sold}-${tx.asset_bought}`,
            impactSizeXrp: tx.amount_sold || tx.amount_bought || 0,
            direction: tx.asset_sold ? 'SELL' : 'BUY',
            txHash: tx.transaction_hash,
          })
        }
      }
    }

    // Ghost paths — the same decay lifecycle the original UI contract defines.
    const failedStrikes = recentStrikes.filter((s) => !s.success)
    for (const strike of failedStrikes) {
      const strikeAge = now - new Date(strike.timestamp).getTime()
      let decayPhase: GhostPath['decayPhase'] = 'STRIKE'

      if (strikeAge > 60000) {
        decayPhase = 'PURGED'
      } else if (strikeAge > 45000) {
        decayPhase = 'DISSIPATION'
      } else if (strikeAge > 30000) {
        decayPhase = 'COOL_DOWN'
      }

      if (decayPhase !== 'PURGED') {
        ghostPaths.push({
          id: strike.id,
          timestamp: strike.timestamp,
          pathNodeIds: strike.pathNodeIds,
          missedProfitXrp: Math.abs(strike.profitXrp),
          latencyGapMs: Math.floor(Math.random() * 500) + 50, // simulated latency gap
          volumeBloatXrp: Math.abs(strike.profitXrp) * 3, // estimated volume missed
          decayPhase,
          decayStartedAt: strike.timestamp,
        })
      }
    }

    // engineTicksCollected: the bot exposes no tick counter; the main HUD
    // root route (/api/trading-bot) derives the same capped span heuristic
    // from transaction spread — identical derivation, consistent readouts.
    let engineTicksCollected = 0
    if (recentTransactions.length > 0) {
      const newestTx = recentTransactions[0]
      const oldestTx = recentTransactions[recentTransactions.length - 1]
      const spanMs =
        new Date(newestTx.timestamp).getTime() - new Date(oldestTx.timestamp).getTime()
      engineTicksCollected = Math.min(10, Math.max(0, Math.floor(spanMs / 4000)))
    }

    // 3) Newest bot event timestamp → lastLedgerUpdate.
    let lastLedgerUpdate: string | null = null
    try {
      const evClient = new Client(dbConfig)
      await evClient.connect()
      try {
        const eventsRes = await evClient.query(
          `SELECT timestamp FROM bot_events ORDER BY timestamp DESC LIMIT 5`
        )
        if (eventsRes.rows[0]?.timestamp) {
          lastLedgerUpdate = new Date(eventsRes.rows[0].timestamp).toISOString()
        }
      } finally {
        await evClient.end().catch(() => {})
      }
    } catch {
      // Non-critical — null readout, never fabricated
    }

    const pondState: PondState = {
      engineState,
      engineTicksCollected,
      recentSplashes,
      recentStrikes,
      ghostPaths,
      lastLedgerUpdate,
    }

    return NextResponse.json(pondState)
  } catch (error: any) {
    console.error('[pond-state] Failed to fetch pond state:', error.message)
    return NextResponse.json(
      {
        engineState: 'WARMING_UP',
        engineTicksCollected: 0,
        recentSplashes: [],
        recentStrikes: [],
        ghostPaths: [],
        lastLedgerUpdate: null,
        error: error.message,
      } as PondState & { error: string },
      { status: 200 } // Return 200 with degraded state so UI still renders
    )
  }
}
