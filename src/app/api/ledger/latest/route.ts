import { NextResponse } from 'next/server'

/**
 * Holodeck ledger-clock probe — latest validated ledger index from the local
 * private rippled node, read server-side over JSON-RPC.
 *
 * Why a server-side poll instead of the old browser WebSocket:
 * `ws://rippled:6006` inside the 'use client' hook resolved `rippled` in the
 * *browser* — a Docker-internal DNS name no LAN client can ever reach, so the
 * swell clock never beat outside the container and the failed handshake
 * retried every 3 seconds (the "LAN console noise"). The dashboard also runs
 * plain `next dev` (server.js WS brokers never start), so same-origin WS is
 * dead in dev by design. This route flips the reachability problem around:
 * the rippled fetch happens inside the container network where the `rippled`
 * hostname resolves, and every browser — localhost or LAN — reaches this
 * route same-origin like every other API feed on the Holodeck.
 */

const RIPPLED_RPC_URL = process.env.RIPPLED_URL || 'http://rippled:5005'
const RIPPLED_TIMEOUT_MS = 4000

// Live clock — Next must never cache this response.
// Next 14 pins GET route handlers in the persistent .next cache — engine-truth
// proxies must re-fetch per request (2026-10-31 sync-fix convention, verified
// live 2026-11-06 when this route served a ~2min-stale ledger under
// force-dynamic alone). fetchCache hard-bans the upstream fetch cache too.
export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

export async function GET() {
  try {
    const res = await fetch(RIPPLED_RPC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      // Port 5005 is the HTTP JSON-RPC port — it wants the JSON-RPC 2.0
      // envelope (method + params). The WS-style { command } envelope
      // returns "Null method" → HTTP 400 (verified live probe 2026-11-06:
      // this very port, before this fix was applied).
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 'holodeck-ledger-latest',
        method: 'ledger',
        params: [{ ledger_index: 'validated' }],
      }),
      signal: AbortSignal.timeout(RIPPLED_TIMEOUT_MS),
    })

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: `rippled RPC rejected: HTTP ${res.status}` },
        { status: 503 }
      )
    }

    const json = await res.json()
    const ledger = json?.result?.ledger
    // JSON-RPC returns big integers stringified (e.g. "108159640") — coerce.
    const ledgerIndex = Number(ledger?.ledger_index)
    if (!ledger || !Number.isFinite(ledgerIndex)) {
      return NextResponse.json(
        { success: false, error: 'rippled response carried no validated ledger' },
        { status: 502 }
      )
    }

    return NextResponse.json({
      success: true,
      data: {
        ledgerIndex,
        ledgerHash: ledger.ledger_hash ?? null,
        // Ripple-epoch seconds (offset from Unix epoch by 946684800) — kept
        // for potential exact close-time math; poll cadence stays the clock.
        closeTimeRippledEpoch:
          typeof ledger.close_time === 'number' ? ledger.close_time : null,
      },
    })
  } catch (error) {
    // Server-side log only — must never become browser console noise.
    console.error('Ledger latest probe error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to reach rippled for ledger clock' },
      { status: 503 }
    )
  }
}