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

const BACKEND_URL = 'http://trading-bot:8080'

export async function GET() {
  try {
    const client = new Client(dbConfig)
    await client.connect()

    // Fetch recent bot transactions (last 100)
    const txQuery = `
      SELECT
        timestamp,
        asset_sold,
        amount_sold,
        asset_bought,
        amount_bought,
        transaction_hash,
        profit
      FROM transactions
      ORDER BY timestamp DESC
      LIMIT 100
    `

    // Fetch recent trade events (last 200)
    const eventsQuery = `
      SELECT
        timestamp,
        transaction_hash,
        transaction_type,
        currency,
        issuer,
        net_volume
      FROM trade_events
      ORDER BY timestamp DESC
      LIMIT 200
    `

    // Aggregate metrics: total trades, profit by asset pair
    const metricsQuery = `
      SELECT
        asset_sold,
        asset_bought,
        COUNT(*) AS trade_count,
        SUM(amount_sold) AS total_sold,
        SUM(amount_bought) AS total_bought,
        SUM(profit) AS total_profit
      FROM transactions
      GROUP BY asset_sold, asset_bought
      ORDER BY trade_count DESC
    `

    // Count total transactions
    const countQuery = `
      SELECT COUNT(*) AS total_trades FROM transactions
    `

    const [txResult, eventsResult, metricsResult, countResult] = await Promise.all([
      client.query(txQuery),
      client.query(eventsQuery),
      client.query(metricsQuery),
      client.query(countQuery),
    ])

    await client.end()

    // Group trade events by transaction_hash for deduplication
    const eventsByHash: Record<string, any[]> = {}
    for (const row of eventsResult.rows) {
      const hash = row.transaction_hash
      if (!eventsByHash[hash]) {
        eventsByHash[hash] = []
      }
      eventsByHash[hash].push(row)
    }

    // Fetch engine status from Java backend
    let engineStatus = null
    let engineTicksCollected = 0
    let engineState: 'WARMING_UP' | 'ACTIVE_IDLE' | 'EXECUTING' = 'ACTIVE_IDLE'
    try {
      const engineRes = await fetch(`${BACKEND_URL}/api/engine/status`, {
        signal: AbortSignal.timeout(5000),
      })
      if (engineRes.ok) {
        engineStatus = await engineRes.json()
        engineTicksCollected = engineStatus?.ticksCollected ?? engineStatus?.ticks_collected ?? 0
        engineState = engineStatus?.state ?? engineStatus?.engineState ?? 'ACTIVE_IDLE'
      }
    } catch {
      // Engine status unavailable — not critical
    }

    // Fallback: derive ticks from transaction recency if engine didn't report
    if (engineTicksCollected === 0 && txResult.rows.length > 0) {
      const newestTx = txResult.rows[0]
      const oldestTx = txResult.rows[txResult.rows.length - 1]
      const spanMs = new Date(newestTx.timestamp).getTime() - new Date(oldestTx.timestamp).getTime()
      // Rough heuristic: ~1 tick per 4 seconds on XRPL
      engineTicksCollected = Math.min(10, Math.max(0, Math.floor(spanMs / 4000)))
    }

    // Compute total_profit across all asset pairs
    const totalProfit = metricsResult.rows.reduce(
      (sum: number, row: any) => sum + (Number(row.total_profit) || 0),
      0
    )

    // Derive uptime from engine status if available
    const uptimeSeconds = engineStatus?.uptimeSeconds ?? engineStatus?.uptime_seconds ?? 0

    // Fetch wallet XRP balance from rippled
    let walletBalanceXrp = 0
    const tradingBotAddress = process.env.TRADING_BOT_ADDRESS
    if (tradingBotAddress) {
      try {
        const balanceRes = await fetch('http://rippled:5005', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            method: 'account_info',
            params: [{ account: tradingBotAddress, ledger_index: 'validated', strict: true }],
          }),
          signal: AbortSignal.timeout(5000),
        })
        if (balanceRes.ok) {
          const balanceJson = await balanceRes.json()
          const drops = parseInt(balanceJson?.result?.account_data?.Balance || '0', 10)
          walletBalanceXrp = drops / 1_000_000
        }
      } catch {
        // Wallet balance unavailable — not critical
      }
    }

    return NextResponse.json({
      transactions: txResult.rows,
      trade_events: eventsResult.rows,
      events_by_hash: eventsByHash,
      metrics: metricsResult.rows,
      total_trades: countResult.rows[0]?.total_trades || 0,
      total_profit: totalProfit,
      wallet_balance_xrp: walletBalanceXrp,
      uptime_seconds: uptimeSeconds,
      engine_ticks_collected: engineTicksCollected,
      engine_state: engineState,
      engine: engineStatus,
    })

  } catch (error) {
    console.error('Trading bot data fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch trading bot data' },
      { status: 500 }
    )
  }
}