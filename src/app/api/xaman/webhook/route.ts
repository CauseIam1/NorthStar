export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextRequest, NextResponse } from 'next/server'

/**
 * Xaman Webhook Handler — "Close the Loop"
 *
 * POST /api/xaman/webhook
 *
 * Receives callbacks from Xaman when a user signs or rejects a payload.
 * Updates the ManualPositionTrackerService state accordingly.
 *
 * Xaman webhook payload format:
 * {
 *   "payload_uuidv4": "...",
 *   "signed": true/false,
 *   "txid": "..." (if signed),
 *   "user_token": "...",
 *   "custom_meta": { ... }
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { payload_uuidv4, signed, txid, custom_meta } = body

    console.log('[XAMAN WEBHOOK] Received callback:', {
      uuid: payload_uuidv4,
      signed,
      txid: txid || '(none)',
    })

    if (!payload_uuidv4) {
      return NextResponse.json(
        { error: 'Missing payload_uuidv4 in webhook body' },
        { status: 400 }
      )
    }

    // Resolve pairKey BEFORE forwarding: the Xaman callback carries no pair
    // identity, but the durable pending store in trading-myxrpl does (payload
    // rows keyed by xamanUuid). 2026-10-31 — the bot's /api/mpt/webhook is now
    // BUILT (signed → clearEscalation, declined → bumpThreshold), restoring
    // the Oct-8 operator-decline ladder loop that this forward previously
    // dead-ended into a 404 "No context found" on :8080.
    let pairKey: string | null =
      (custom_meta && typeof custom_meta.pair_key === 'string'
        ? (custom_meta.pair_key as string)
        : null) || null
    if (!pairKey) {
      try {
        const storeRes = await fetch('http://trading-myxrpl:8085/api/manual/pending', {
          signal: AbortSignal.timeout(3000),
        })
        if (storeRes.ok) {
          const store = await storeRes.json()
          const match = (store.payloads || []).find(
            (p: any) => p.xamanUuid && p.xamanUuid === payload_uuidv4
          )
          if (match) pairKey = match.pairKey ?? null
        }
      } catch {
        // Store unreachable — forward without pairKey; the bot answers honestly
      }
    }

    // Forward the webhook response to the Java backend
    try {
      const backendResponse = await fetch(
        'http://trading-bot:8080/api/mpt/webhook',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            payloadUuid: payload_uuidv4,
            signed: signed === true,
            txHash: txid || null,
            pairKey,
            customMeta: custom_meta || {},
          }),
          // Short timeout — the backend should respond quickly
          signal: AbortSignal.timeout(10000),
        }
      )

      if (!backendResponse.ok) {
        console.error(
          '[XAMAN WEBHOOK] Backend returned error:',
          backendResponse.status
        )
      } else {
        const backendResult = await backendResponse.json()
        console.log('[XAMAN WEBHOOK] Backend acknowledged:', backendResult)
      }
    } catch (backendError) {
      // Log but don't fail — Xaman still needs a 200 response
      console.error(
        '[XAMAN WEBHOOK] Failed to reach backend:',
        backendError
      )
    }

    // Always return 200 to Xaman to acknowledge receipt
    // Xaman will retry if it doesn't get a 2xx response
    return NextResponse.json({
      received: true,
      uuid: payload_uuidv4,
      result: signed ? 'signed' : 'rejected',
    })
  } catch (error) {
    console.error('[XAMAN WEBHOOK] Error processing webhook:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

/**
 * GET handler — returns webhook status info for debugging
 */
export async function GET() {
  return NextResponse.json({
    endpoint: '/api/xaman/webhook',
    status: 'active',
    method: 'POST',
    description:
      'Receives Xaman payload callbacks (sign/reject) and forwards to trading-bot backend',
  })
}