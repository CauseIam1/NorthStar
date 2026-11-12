import { NextRequest, NextResponse } from 'next/server'

const BACKEND_URL = 'http://trading-bot:8080'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const { asset, amount, direction } = body

    if (!asset || !amount || !direction) {
      return NextResponse.json(
        { error: 'Missing required fields: asset, amount, direction' },
        { status: 400 }
      )
    }

    const res = await fetch(`${BACKEND_URL}/api/pricing/convert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ asset, amount, direction }),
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
    console.error('Convert proxy error:', error)
    return NextResponse.json(
      { error: 'Failed to forward convert request to backend' },
      { status: 502 }
    )
  }
}