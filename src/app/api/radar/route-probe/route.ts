import { NextRequest, NextResponse } from 'next/server'

const BACKEND_URL = 'http://trading-bot:8080'

/**
 * Proxy to the bot's open-mesh route probe — a read-only ripple_path_find
 * venue inventory (own-pool chains / direct-book default path / XRP-bridged
 * synthesis), classified by the execution funnel's own selection policy.
 * Nothing is built, signed, or submitted; the ledger stays untouched.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const res = await fetch(`${BACKEND_URL}/api/radar/route-probe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) {
      const errorText = await res.text()
      return NextResponse.json(
        { error: `Backend rejected: ${res.status} — ${errorText}` },
        { status: res.status }
      )
    }
    const result = await res.json()
    return NextResponse.json(result)
  } catch (error) {
    console.error('Route probe proxy error:', error)
    return NextResponse.json(
      { error: 'Failed to forward route-probe to backend' },
      { status: 502 }
    )
  }
}