export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'

// ── Types (shape mirrors FlipFlopEvaluator.getStatus()) ───────────────────

export interface FlipFlopPosition {
  pairKey: string
  armed: boolean
  ratio: number
  grossProfitPercent: number
  peakRatio: number
  pullbackFromPeak: number
  runSwapCount: number
  lastEvaluatedEpochMs: number | null
  /** Part C leg-legible HUD: the merged run's exact legs (readable codes). */
  runSpentCurrency?: string | null
  runSpentIssuer?: string | null
  runSpentAmount?: number
  runRecvCurrency?: string | null
  runRecvIssuer?: string | null
  runRecvAmount?: number
  /** Held pile's gross XRP value + est. swap-back proceeds (spent-leg units). */
  heldXrpValue?: number
  reverseAmount?: number
  reverseCurrency?: string | null
  /** Book attribution (2026-11-05): positions[] is the live BOT book
   *  (MPT_RPN wallet); advisory manual runs live in `manualBook`. */
  book?: 'MPT_RPN'
  walletAddress?: string | null
}

/** One advisory manual-book run (Option A, 2026-11-05): a TRADING_WALLET
 *  ledger-truth position run mirrored READ-ONLY into the status — the myxrpl
 *  ManualRotationEngine stages/rings manual flops (sole ringer); the bot
 *  engine never executes on these rows. */
export interface ManualBookPosition {
  pairKey: string
  book: 'TRADING_WALLET'
  advisory: true
  walletAddress?: string | null
  runSwapCount?: number
  runHeadHash?: string | null
  runSpentCurrency?: string | null
  runSpentIssuer?: string | null
  runSpentAmount?: number
  runRecvCurrency?: string | null
  runRecvIssuer?: string | null
  runRecvAmount?: number
  lastEvaluatedEpochMs?: number | null
}

export interface ManualBook {
  wallet: string
  pairsTracked?: number
  swapsLoaded?: number
  lastRefreshEpochMs?: number | null
  positions: ManualBookPosition[]
}

export interface FlipFlopStatus {
  enabled: boolean
  running: boolean
  wallet: string
  frozen: boolean
  minProfitLock: number
  peakPullbackThreshold: number
  flopSpendCapXrp: number
  slippageTolerance: number
  scanIntervalSeconds: number
  pairsTracked: number
  swapsLoaded: number
  pairsEvaluatedLastScan: number
  lastScanEpochMs: number | null
  historyLastRefreshEpochMs: number | null
  positions: FlipFlopPosition[]
  /** Advisory manual-book watch (Option A, 2026-11-05): read-only TRADING_WALLET
   *  runs — engine-truth mirror, the myxrpl engine still rings manual flops. */
  manualBook?: ManualBook | null
}

// ── GET handler ────────────────────────────────────────────────────────────

export async function GET() {
  try {
    const res = await fetch('http://trading-bot:8080/api/flipflop/status', {
      signal: AbortSignal.timeout(3000),
    })

    if (!res.ok) {
      return NextResponse.json(
        { enabled: false, running: false, message: 'Backend error' },
        { status: 200 },
      )
    }

    const data: FlipFlopStatus = await res.json()
    return NextResponse.json(data)
  } catch {
    return NextResponse.json(
      { enabled: false, running: false, message: 'Backend unreachable' },
      { status: 200 },
    )
  }
}