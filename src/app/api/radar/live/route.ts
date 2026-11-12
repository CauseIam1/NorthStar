export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'
import { loadAssetWhitelist, getCapitalRetentionAssets, type WhitelistedAsset } from '@/utils/whitelist-config'

// ─── Types ─────────────────────────────────────────────────────────────

interface AmmAsset {
  currency: string
  issuer?: string
}

interface AmmPoolState {
  asset_pair: string
  asset1: string
  asset2: string
  asset1_balance: number
  asset2_balance: number
  lp_tokens: number
  trading_fee: number
  mid_price_asset1_in_asset2: number
  mid_price_asset2_in_asset1: number
  ledger_index: number
  error?: string
}

// ─── Rippled JSON-RPC Client ───────────────────────────────────────────

const RIPPLED_URL = process.env.RIPPLED_URL || 'http://rippled:5005'

async function rippledRequest(method: string, params: any[]): Promise<any> {
  const payload = {
    method,
    params,
    id: 1,
    jsonrpc: '2.0',
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)

  try {
    const resp = await fetch(`${RIPPLED_URL}/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })

    if (!resp.ok) {
      throw new Error(`rippled HTTP ${resp.status}`)
    }

    const json = await resp.json()
    if (json.result?.error) {
      throw new Error(json.result.error_message || json.result.error)
    }

    return json.result
  } finally {
    clearTimeout(timeout)
  }
}

// ─── AMM Info Fetcher ──────────────────────────────────────────────────

async function fetchAmmInfo(
  asset1: WhitelistedAsset,
  asset2: WhitelistedAsset
): Promise<AmmPoolState> {
  const pairKey = `${asset1.currency}/${asset2.currency}`

  const ammAsset1: AmmAsset = { currency: asset1.currency }
  if (asset1.issuer) ammAsset1.issuer = asset1.issuer

  const ammAsset2: AmmAsset = { currency: asset2.currency }
  if (asset2.issuer) ammAsset2.issuer = asset2.issuer

  try {
    const result = await rippledRequest('amm_info', [
      {
        asset: ammAsset1,
        asset2: ammAsset2,
        ledger_index: 'validated',
      },
    ])

    const amm = result.amm
    if (!amm) {
      return {
        asset_pair: pairKey,
        asset1: asset1.currency,
        asset2: asset2.currency,
        asset1_balance: 0,
        asset2_balance: 0,
        lp_tokens: 0,
        trading_fee: 0,
        mid_price_asset1_in_asset2: 0,
        mid_price_asset2_in_asset1: 0,
        ledger_index: result.ledger_index ?? 0,
        error: 'No AMM pool found',
      }
    }

    const amount1 = typeof amm.amount === 'string' ? parseFloat(amm.amount) : (amm.amount ?? 0)
    const amount2 = typeof amm.amount2 === 'string' ? parseFloat(amm.amount2) : (amm.amount2 ?? 0)
    const lpTokens = typeof amm.lp_token === 'object' ? parseFloat(amm.lp_token.value || '0') : (amm.lp_token ?? 0)
    const tradingFee = amm.trading_fee ?? 0

    // Mid-price: amount2 / amount1 gives price of asset1 in terms of asset2
    const midPrice1in2 = amount1 > 0 ? amount2 / amount1 : 0
    const midPrice2in1 = amount2 > 0 ? amount1 / amount2 : 0

    return {
      asset_pair: pairKey,
      asset1: asset1.currency,
      asset2: asset2.currency,
      asset1_balance: amount1,
      asset2_balance: amount2,
      lp_tokens: lpTokens,
      trading_fee: tradingFee,
      mid_price_asset1_in_asset2: midPrice1in2,
      mid_price_asset2_in_asset1: midPrice2in1,
      ledger_index: result.ledger_index ?? 0,
    }
  } catch (err: any) {
    return {
      asset_pair: pairKey,
      asset1: asset1.currency,
      asset2: asset2.currency,
      asset1_balance: 0,
      asset2_balance: 0,
      lp_tokens: 0,
      trading_fee: 0,
      mid_price_asset1_in_asset2: 0,
      mid_price_asset2_in_asset1: 0,
      ledger_index: 0,
      error: err.message || 'rippled request failed',
    }
  }
}

// ─── Pair Generation ───────────────────────────────────────────────────

/**
 * Generates all unique asset-to-asset pairs from the capital-retention assets.
 * This creates the full mesh: every asset paired with every other asset.
 * Pairs are ordered alphabetically for consistency.
 */
function generateAssetPairs(assets: WhitelistedAsset[]): Array<[WhitelistedAsset, WhitelistedAsset]> {
  const pairs: Array<[WhitelistedAsset, WhitelistedAsset]> = []
  for (let i = 0; i < assets.length; i++) {
    for (let j = i + 1; j < assets.length; j++) {
      // Order alphabetically so pair key is deterministic
      if (assets[i].currency < assets[j].currency) {
        pairs.push([assets[i], assets[j]])
      } else {
        pairs.push([assets[j], assets[i]])
      }
    }
  }
  return pairs
}

// ─── Route Handler ─────────────────────────────────────────────────────

export async function GET() {
  try {
    const allAssets = loadAssetWhitelist()
    const capitalAssets = getCapitalRetentionAssets()

    if (capitalAssets.length < 2) {
      return NextResponse.json(
        { pools: [], error: 'Insufficient capital-retention assets for pair generation' },
        { status: 200 }
      )
    }

    const pairs = generateAssetPairs(capitalAssets)

    // Fetch all AMM infos in parallel with individual error isolation
    const poolPromises = pairs.map(([a1, a2]) => fetchAmmInfo(a1, a2))
    const poolResults = await Promise.all(poolPromises)

    // Count successful fetches
    const successfulPools = poolResults.filter((p) => !p.error)
    const failedPools = poolResults.filter((p) => p.error)

    return NextResponse.json(
      {
        pools: poolResults,
        summary: {
          total_pairs: pairs.length,
          successful_pools: successfulPools.length,
          failed_pools: failedPools.length,
          total_assets: capitalAssets.length,
          assets: capitalAssets.map((a) => a.currency),
          ledger_index: successfulPools[0]?.ledger_index ?? 0,
        },
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
          'X-Content-Type-Options': 'nosniff',
        },
      }
    )
  } catch (err: any) {
    console.error('[radar/live] Fatal error:', err)
    return NextResponse.json(
      { pools: [], error: err.message || 'Internal server error' },
      { status: 500 }
    )
  }
}