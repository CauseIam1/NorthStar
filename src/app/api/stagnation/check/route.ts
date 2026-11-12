import { NextRequest, NextResponse } from 'next/server'

/**
 * Stagnation Monitor Manual Check API
 *
 * POST /api/stagnation/check — Manually triggers the StagnantPositionMonitor
 * to immediately evaluate all positions for stagnation or force-swap conditions.
 * Used for on-demand pile accumulation checks outside the scheduled interval.
 *
 * Response:
 *   {
 *     success: boolean,
 *     message: string,
 *     timestamp: number
 *   }
 */

const BACKEND_URL = 'http://trading-bot:8080/api/stagnation/check'

export async function POST(request: NextRequest) {
  try {
    const response = await fetch(BACKEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    })

    const data = await response.json()

    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: data.message || data.error || 'Stagnation check failed' },
        { status: response.status }
      )
    }

    return NextResponse.json({
      success: true,
      data,
    })
  } catch (error: any) {
    console.error('[stagnation-check] Request failed:', error.message)
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}