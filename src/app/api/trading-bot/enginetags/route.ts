export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'

// ── Types (shape mirrors the bot's GET /api/enginetags/status) ────────────

export interface EngineTagRow {
  /** Persisted engine code (FFE01 / 4HA01 / MAN01 / ROT01 / LEG01 / UNK). */
  code: string
  label: string
  /** MemoData wire form (uppercase hex of the code) for the NSTAGV1 stamp. */
  memoDataHex: string
  count: number
  count24h: number
  /** Epoch millis of the newest stamped swap; 0 = never. */
  lastDateEpochMs: number
  lastHash: string | null
}

export interface EngineTagStatus {
  standard: string
  /** NSTAGV1 envelope wire forms: MemoType / MemoFormat (uppercase hex). */
  memoTypeHex: string
  memoFormatHex: string
  /** false = QuestDB read backend unavailable — counts are zeroed
   *  placeholders, NOT truth. The EngineTagStrip renders '--' for these. */
  dbAvailable: boolean
  generatedAtEpochMs: number
  totals: { all: number; last24h: number }
  tags: EngineTagRow[]
}

export async function GET() {
  try {
    const res = await fetch('http://trading-bot:8080/api/enginetags/status', {
      signal: AbortSignal.timeout(3000),
    })

    if (!res.ok) {
      return NextResponse.json(
        { degraded: true, message: 'Backend error' },
        { status: 200 },
      )
    }

    const data: EngineTagStatus = await res.json()
    return NextResponse.json(data)
  } catch {
    return NextResponse.json(
      { degraded: true, message: 'Backend unreachable' },
      { status: 200 },
    )
  }
}
