export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'

const BACKEND_URL = 'http://trading-bot:8080'

export async function GET() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/engine/guardrails`, {
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) {
      throw new Error(`Backend returned ${res.status}`)
    }
    const data = await res.json()

    // Inject 80/20 capital partition defaults if backend doesn't provide them
    const enriched = {
      minPoolDepthXrp: data.minPoolDepthXrp ?? data.min_pool_depth_xrp ?? 100,
      activeWindowSize: data.activeWindowSize ?? data.active_window_size ?? 50,
      baseSweepTrigger: data.baseSweepTrigger ?? data.base_sweep_trigger ?? 0.005,
      ladderRecoveryDelta: data.ladderRecoveryDelta ?? data.ladder_recovery_delta ?? 0.002,
      minProfitLock: data.minProfitLock ?? data.min_profit_lock ?? 0.001,
      varianceDecayThreshold: data.varianceDecayThreshold ?? data.variance_decay_threshold ?? 3.0,
      maxTranches: data.maxTranches ?? data.max_tranches ?? 5,
      coreCapitalAllocation: data.coreCapitalAllocation ?? data.core_capital_allocation ?? 0.80,
      rotationalCapitalAllocation: data.rotationalCapitalAllocation ?? data.rotational_capital_allocation ?? 0.20,
      maxPositionSize: data.maxPositionSize ?? data.max_position_size ?? 0,
      maxDrawdown: data.maxDrawdown ?? data.max_drawdown ?? 0,
      dailyLossLimit: data.dailyLossLimit ?? data.daily_loss_limit ?? 0,
    }

    return NextResponse.json(enriched)
  } catch (error) {
    console.error('Guardrails fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch guardrails from engine' },
      { status: 502 }
    )
  }
}