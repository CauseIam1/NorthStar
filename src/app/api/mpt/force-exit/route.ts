import { NextRequest, NextResponse } from 'next/server'

/**
 * MPT Force Exit API
 *
 * POST /api/mpt/force-exit — Manually exits a tracked position by executing
 * a reverse swap, bypassing the trailing-stop validation. Used for stagnant
 * high-profit positions that never trigger the automated exit.
 *
 * Request body:
 *   { pairKey: string }  // e.g., "XRP/XAH"
 *
 * Response:
 *   {
 *     success: boolean,
 *     message: string,
 *     transactionHash?: string,
 *     pairKey?: string,
 *     pnlCaptured?: number,
 *     timestamp: number
 *   }
 */

const BACKEND_URL = 'http://trading-bot:8080/api/mpt/force-exit'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { pairKey } = body

    if (!pairKey || typeof pairKey !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Missing required field: pairKey' },
        { status: 400 }
      )
    }

    const response = await fetch(BACKEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pairKey }),
    })

    const data = await response.json()

    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: data.message || data.error || 'Force exit failed' },
        { status: response.status }
      )
    }

    return NextResponse.json({
      success: true,
      data,
    })
  } catch (error: any) {
    console.error('[mpt-force-exit] Request failed:', error.message)
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}
