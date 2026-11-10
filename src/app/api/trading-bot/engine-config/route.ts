export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextRequest, NextResponse } from 'next/server'

const BACKEND_URL = 'http://trading-bot:8080'

// GET: Fetch current engine configuration
export async function GET() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/engine/config`, {
      signal: AbortSignal.timeout(5000),
    })

    if (!res.ok) {
      return NextResponse.json(
        { error: `Backend returned ${res.status}` },
        { status: res.status }
      )
    }

    const data = await res.json()
    return NextResponse.json(data)
  } catch (error) {
    console.error('Engine config fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch engine config from backend' },
      { status: 502 }
    )
  }
}

// POST: Update engine configuration (slider state updates)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const res = await fetch(`${BACKEND_URL}/api/engine/config`, {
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
    console.error('Engine config update error:', error)
    return NextResponse.json(
      { error: 'Failed to update engine config on backend' },
      { status: 502 }
    )
  }
}