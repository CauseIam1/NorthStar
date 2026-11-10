export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'

// 2026-10-31 phantom-close: this proxy used to fetch a NEVER-BUILT bot route
// (/api/xaman/pending on trading-bot:8080 — 404 on every poll, so the Comms
// pending bay stayed at its degraded empty-{pending} fallthrough forever).
// The REAL pending truth is the durable XamanPayloadStore inside
// trading-myxrpl (GET /api/manual/pending) — the same store the Radar bay's
// /api/manual/pending proxy already reads. This route now proxies THAT and
// maps rows to the PayloadBay PendingPayload shape (no field invented).

const MYXRPL_URL = 'http://trading-myxrpl:8085'

export interface PendingPayload {
  id: string
  asset: string
  amount: string
  targetAsset: string
  createdAt: string
  status: 'PENDING_SIGNATURE' | 'EXPIRED' | 'SIGNED' | 'REJECTED'
  description: string
}

export async function GET() {
  try {
    const res = await fetch(`${MYXRPL_URL}/api/manual/pending`, {
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) {
      return NextResponse.json({ pending: [] })
    }
    const data = await res.json()
    // FLOP-v2 sign window (2026-11-05): the engine reports its configured
    // payload expiration (minutes) once, alongside per-row `expired` truth —
    // a staged payload PAST the window maps to the EXPIRED chip for the gap
    // window until the 120s Xaman-truth sweep drops the meta.expired row from
    // the durable store entirely. No invented clock: both truth sources come
    // from the engine itself.
    const expiryMinutes: number | null =
      typeof data?.expirationMinutes === 'number' && data.expirationMinutes > 0
        ? data.expirationMinutes
        : null
    const payloads: PendingPayload[] = (data.payloads || []).map((p: any) => ({
      id: p.xamanUuid ?? `${p.pairKey ?? 'unknown'}@${p.timestamp ?? 'staged'}`,
      asset: String(p.sourceAsset ?? '').split(' ')[0],
      targetAsset: String(p.targetAsset ?? '').split(' ')[0],
      amount: String(p.amount ?? ''),
      createdAt: new Date(p.timestamp ?? Date.now()).toISOString(),
      status:
        p.expired === true ||
        (expiryMinutes !== null &&
          typeof p.ageSeconds === 'number' &&
          p.ageSeconds > expiryMinutes * 60)
          ? 'EXPIRED'
          : 'PENDING_SIGNATURE',
      description:
        `${p.pairKey ?? ''} · stage → Xaman${p.pushed ? ' (pushed)' : ' (not yet pushed)'}` +
        (typeof p.profitMultiplier === 'number' ? ` · peakRatio ×${p.profitMultiplier}` : ''),
    }))
    return NextResponse.json({ pending: payloads, count: payloads.length })
  } catch {
    return NextResponse.json({ pending: [] })
  }
}