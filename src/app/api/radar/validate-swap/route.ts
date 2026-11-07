import { NextRequest, NextResponse } from 'next/server'

const BACKEND_URL = 'http://trading-bot:8080'

/**
 * Proxy to the bot's radar validate-swap pre-check
 * (graph pair existence / pool depth / estimated output).
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const res = await fetch(`${BACKEND_URL}/api/radar/validate-swap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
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
    console.error('Validate swap proxy error:', error)
    return NextResponse.json(
      { error: 'Failed to forward validate-swap to backend' },
      { status: 502 }
    )
  }
}