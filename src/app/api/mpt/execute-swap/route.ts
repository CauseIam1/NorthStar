import { NextRequest, NextResponse } from 'next/server'

const TRADING_BOT_API = process.env.TRADING_BOT_API || 'http://trading-bot:8080'

/**
 * POST /api/mpt/execute-swap — Execute a reverse swap for an MPT position
 * 
 * This endpoint handles the "flip-flop" swap that closes an MPT position
 * by swapping back to the original asset direction.
 * 
 * Request body:
 * - pair_key: string (e.g., "XRP:GLO...USD:G...")
 * - direction: 'LONG' | 'SHORT'
 * - balance: number (amount to swap)
 * - asset: string (the meme coin asset code)
 * - issuer: string (the meme coin issuer)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const { pair_key, direction, balance, asset, issuer } = body

    // Validate required fields
    if (!pair_key || !direction || balance == null || !asset) {
      return NextResponse.json(
        { error: 'Missing required fields: pair_key, direction, balance, asset' },
        { status: 400 }
      )
    }

    // Determine swap direction based on position direction
    // LONG: Hold meme coin, swap to XRP
    // SHORT: Hold XRP, swap to meme coin
    const inputAsset = direction === 'LONG' ? asset : 'XRP'
    const outputAsset = direction === 'LONG' ? 'XRP' : asset

    // For non-XRP assets, include issuer
    const inputIssuer = inputAsset === 'XRP' ? '' : issuer
    const outputIssuer = outputAsset === 'XRP' ? '' : issuer

    const payload = {
      input_asset: inputAsset,
      input_issuer: inputIssuer,
      output_asset: outputAsset,
      output_issuer: outputIssuer,
      swap_amount: balance.toString(),
      amount_type: 'raw',
      pair_key: pair_key,
    }

    console.log('[MPT Execute Swap] Forwarding to backend:', {
      inputAsset: inputAsset,
      outputAsset: outputAsset,
      amount: balance,
      pairKey: pair_key,
    })

    const res = await fetch(`${TRADING_BOT_API}/api/trading-bot/inject-swap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30000),
    })

    if (!res.ok) {
      const errorText = await res.text()
      console.error('[MPT Execute Swap] Backend rejected:', res.status, errorText)
      return NextResponse.json(
        { error: `Backend rejected: ${res.status} — ${errorText}` },
        { status: res.status }
      )
    }

    const result = await res.json()
    console.log('[MPT Execute Swap] Success:', result)
    
    return NextResponse.json({
      success: true,
      message: `Reverse swap executed: ${balance} ${inputAsset} → ${outputAsset}`,
      result,
    })
  } catch (error) {
    console.error('[MPT Execute Swap] Proxy error:', error)
    return NextResponse.json(
      { error: 'Failed to execute reverse swap', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 502 }
    )
  }
}