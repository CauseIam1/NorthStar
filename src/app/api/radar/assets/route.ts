export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'

const BACKEND_URL = 'http://trading-bot:8080'

/**
 * Asset universe for injection dropdowns — sourced from the bot's
 * AssetWhitelist (XRP + configured meme coins; fiat/stablecoins are marked
 * non-injectable by the backend per the constitutional fiat pass-through rule).
 */
export async function GET() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/radar/assets`, {
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) {
      throw new Error(`Backend returned ${res.status}`)
    }
    const data = await res.json()
    return NextResponse.json({
      success: data.success ?? true,
      assets: data.assets ?? [],
      count: data.count ?? (data.assets ?? []).length,
    })
  } catch (error) {
    console.error('Radar assets fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch asset universe from engine' },
      { status: 502 }
    )
  }
}