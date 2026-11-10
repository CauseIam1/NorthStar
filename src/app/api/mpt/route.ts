export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'

/**
 * Manual Position Tracker (MPT) API - Java Backend Integration
 *
 * GET /api/mpt — Returns the live MPT positions from the Java MPT service.
 * (POST /api/mpt — RETIRED 2026-10-31: no UI caller ever wired it, its
 * upstream /api/mpt/trigger was never built at the bot (phantom audit), and
 * forcing evaluatePositions() over HTTP would race the tracker's
 * unsynchronized poll loop — the safest honest refresh is simply GET, which
 * re-reads bot truth per request.)
 *
 * This API now queries the Java TradingBot service directly for the
 * historical swap positions bootstrapped from mpt_positions_bootstrap.txt on
 * startup. These represent the operator's manual trading activity with full
 * PnL tracking.
 */

const TRADING_BOT_API = process.env.TRADING_BOT_API || 'http://trading-bot:8080'

export async function GET() {
  try {
    // Fetch live positions from Java MPT service
    const response = await fetch(`${TRADING_BOT_API}/api/mpt/positions`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    })

    if (!response.ok) {
      throw new Error(`MPT service returned ${response.status}`)
    }

    const data = await response.json()
    const positions = data.positions || []
    
    // Map Java MPT positions to frontend MptPosition interface
    const mappedPositions = positions.map((pos: any) => ({
      asset: pos.sourceCurrency ?? '',
      issuer: pos.sourceIssuer ?? '',
      balance: pos.costBasisXrp ?? 0,
      xrp_equivalent: pos.costBasisXrp ?? 0,
      direction: pos.engineState ?? 'ACTIVE',
      entry_price_xrp: pos.entryPrice ?? 0,
      current_price_xrp: pos.currentPrice ?? 0,
      pnl_pct: pos.pnlRaw != null ? pos.pnlRaw * 100 : null, // Convert to percentage
      is_reverse_swap: true, // All bootstrapped positions are active swap positions
      pair_key: pos.pairKey ?? '',
      state: pos.engineState ?? 'ACTIVE',
      last_updated: pos.lastUpdated ?? new Date().toISOString(),
      // Option-B wallet attribution (2026-10-20): the book whose keys executed
      // the position's LATEST leg — 'MPT_RPN' bot / 'TRADING_WALLET' manual.
      wallet: pos.book ?? 'MPT_RPN',
      wallet_address: pos.walletAddress ?? null,
      // Additional MPT fields
      target_asset: pos.targetCurrency ?? '',
      target_issuer: pos.targetIssuer ?? '',
      live_pool_depth: pos.livePoolDepth ?? 0,
      tactical_override: pos.tacticalOverride ?? false,
      peak_ratio: pos.peakRatio ?? 0,
      profit_threshold_crossed: pos.profitThresholdCrossed ?? false,
      pullback_from_peak: pos.pullbackFromPeak ?? 0,
      // Latest Position legs (operator full-pile-reset ruling, 2026-10-24):
      // recvAmountB = delivered target pile; spentAmountA = raw source units
      // the LATEST injection spent (both 0.0 on legacy rows until their next
      // measured injection).
      recv_amount: pos.recvAmountB ?? 0,
      spent_amount: pos.spentAmountA ?? 0,
    }))

    return NextResponse.json({
      positions: mappedPositions,
      summary: {
        total_positions: mappedPositions.length,
        reverse_swap_count: mappedPositions.filter((p: any) => p.is_reverse_swap).length,
        // The old hardcoded `expected_positions: 19` (bootstrap rows) is gone:
        // seeding coverage is now shown live in the HUD as
        // {total_positions} / {FFE pairsTracked}, since the tracked-pair set
        // grows as the operator injects new pairs through the portal.
      },
      last_updated: new Date().toISOString(),
      source: 'java-mpt-service',
    })
  } catch (error: any) {
    console.error('[MPT API] Java backend query failed:', error.message)
    return NextResponse.json(
      {
        error: 'Failed to fetch position data from Java MPT service',
        positions: [],
        summary: { total_positions: 0, reverse_swap_count: 0 },
        message: error.message,
        source: 'java-mpt-service',
      },
      { status: 500 },
    )
  }
}