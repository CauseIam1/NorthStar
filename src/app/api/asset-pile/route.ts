export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'

/**
 * 3-Wallet Asset Pile Aggregator API
 *
 * Queries the local rippled node for XRP balances AND trustline (IOU) balances
 * across all three wallets, then aggregates by currency to produce the total
 * ecosystem pile — the raw token inventory the operator actually holds.
 *
 * Wallets:
 *   - Trading Bot (trading_bot)   — automated strategy capital
 *   - Trading Wallet (trading_wallet) — manual trading capital
 *   - AMM Cold Wallet (cold_wallet)   — pool-owned liquidity
 *
 * Returns pure token quantities only — no fiat conversion.
 */

const RIPPLED_URL = process.env.RIPPLED_URL || 'http://rippled:5005'

// ─────────────────────────────────────────────────────────────────────────────
// Wallet Configuration (mirrors wallets/balances/route.ts)
// ─────────────────────────────────────────────────────────────────────────────

interface WalletConfig {
  address: string
  label: string
  tag: string
}

function getWalletConfigs(): WalletConfig[] {
  const configs: WalletConfig[] = []

  const tradingBot = process.env.TRADING_BOT_ADDRESS
  if (tradingBot) {
    configs.push({ address: tradingBot, label: 'Trading Bot', tag: 'trading_bot' })
  }

  const tradingWallet = process.env.TRADING_WALLET_ADDRESS
  if (tradingWallet) {
    configs.push({ address: tradingWallet, label: 'Trading Wallet', tag: 'trading_wallet' })
  }

  const coldWallet = process.env.COLD_WALLET_ADDRESS
  if (coldWallet) {
    configs.push({ address: coldWallet, label: 'Cold Wallet', tag: 'cold_wallet' })
  }

  return configs
}

// ─────────────────────────────────────────────────────────────────────────────
// Whitelist (hard-coded mirror of asset_whitelist.json tokens)
// ─────────────────────────────────────────────────────────────────────────────

const WHITELISTED_TOKENS = new Set([
  'XRP',
  '404', '404X', '404Y', '404Z', '404W', '404V', '404U', '404T', '404S', '404R',
  '404Q', '404P', '404O', '404N', '404M', '404L', '404K', '404J', '404I', '404H',
  '404G', '404F', '404E', '404D', '404C', '404B', '404A',
  'SGB',
  'MELANIA', 'TRUMP', 'DOGE', 'SHIB', 'PEPE', 'WIF', 'BONK', 'FLOKI',
  'BRETT', 'POPCAT', 'MOG', 'GOAT', 'NEIRO', 'TURBO', 'PONKE', 'MYRO',
  'MICHI', 'MANEKI', 'MOTHER', 'DADDY', 'BILLY', 'ANDY', 'WOLF', 'NPC',
  'SPX', 'GIGA', 'APU', 'SKI', 'KEYCAT', 'RETARDIO', 'MUMU', 'TOSHI',
  'DEGEN', 'MIGGLES', 'NORMIE', 'BAKED', 'LOCKIN', 'WEN', 'HOPPY',
  'MAGA', 'TREMP', 'BODEN', 'ELON', 'PEPECO', 'BITCOIN', 'MOON', 'CAT', 'DOG',
])

// ─────────────────────────────────────────────────────────────────────────────
// Rippled JSON-RPC helpers
// ─────────────────────────────────────────────────────────────────────────────

interface RippledResponse {
  result: {
    status: string
    error_message?: string
    error?: string
    account_data?: { Balance: string }
    lines?: TrustLine[]
    marker?: unknown
  }
}

interface TrustLine {
  account: string
  balance: string
  currency: string
  limit: string
  limit_peer: string
  quality_in: number
  quality_out: number
  no_ripple?: boolean
  no_ripple_peer?: boolean
  freeze?: boolean
  freeze_peer?: boolean
}

async function rippledCall(method: string, params: unknown[]): Promise<RippledResponse> {
  const payload = {
    method,
    params,
  }

  const response = await fetch(RIPPLED_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  })

  if (!response.ok) {
    throw new Error(`rippled HTTP ${response.status}`)
  }

  const json = await response.json()

  if (json.result?.status === 'error') {
    throw new Error(`rippled error: ${json.result.error_message || json.result.error}`)
  }

  return json
}

async function fetchXrpBalance(address: string): Promise<number> {
  const json = await rippledCall('account_info', [
    { account: address, ledger_index: 'validated', strict: true },
  ])
  const balanceDrops = parseInt(json.result?.account_data?.Balance || '0', 10)
  return balanceDrops / 1_000_000
}

async function fetchTrustLines(address: string): Promise<TrustLine[]> {
  const allLines: TrustLine[] = []
  let marker: unknown = undefined

  // Paginate through all trustlines using the marker
  do {
    const params: Record<string, unknown> = {
      account: address,
      ledger_index: 'validated',
    }
    if (marker) {
      params.marker = marker
    }

    const json = await rippledCall('account_lines', [params])
    const lines = json.result?.lines || []
    allLines.push(...lines)
    marker = json.result?.marker || undefined
  } while (marker)

  return allLines
}

// ─────────────────────────────────────────────────────────────────────────────
// Aggregation types
// ─────────────────────────────────────────────────────────────────────────────

interface AggregatedHolding {
  asset: string
  issuer: string
  balance: number
  xrp_equivalent: number | null
  last_updated: string
}

interface WalletBreakdown {
  tag: string
  label: string
  address: string
  balance: number
}

// ─────────────────────────────────────────────────────────────────────────────
// GET handler
// ─────────────────────────────────────────────────────────────────────────────

export async function GET() {
  const wallets = getWalletConfigs()

  if (wallets.length === 0) {
    return NextResponse.json(
      {
        error:
          'No wallet addresses configured. Set TRADING_BOT_ADDRESS, TRADING_WALLET_ADDRESS, and COLD_WALLET_ADDRESS environment variables.',
        assets: [],
        accumulation_history: [],
        total_xrp_equivalent: null,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    )
  }

  // ── Fetch XRP balances for all wallets in parallel ──────────────────────
  const xrpResults = await Promise.allSettled(
    wallets.map(async (w) => {
      const balance = await fetchXrpBalance(w.address)
      return { tag: w.tag, label: w.label, address: w.address, balance }
    })
  )

  // ── Fetch trustlines for all wallets in parallel ────────────────────────
  const trustlineResults = await Promise.allSettled(
    wallets.map(async (w) => {
      const lines = await fetchTrustLines(w.address)
      return { tag: w.tag, label: w.label, address: w.address, lines }
    })
  )

  // ── Aggregate XRP ───────────────────────────────────────────────────────
  let totalXrp = 0
  const xrpBreakdown: WalletBreakdown[] = []

  for (const result of xrpResults) {
    if (result.status === 'fulfilled') {
      const { tag, label, address, balance } = result.value
      xrpBreakdown.push({ tag, label, address, balance })
      totalXrp += balance
    }
  }

  // ── Aggregate trustline tokens by (currency, issuer) ────────────────────
  // Map: "CURRENCY::issuer" -> AggregatedHolding
  const tokenMap = new Map<string, AggregatedHolding>()

  for (const result of trustlineResults) {
    if (result.status !== 'fulfilled') continue

    const { lines } = result.value

    for (const line of lines) {
      const currency = line.currency
      const issuer = line.account
      const balance = parseFloat(line.balance)

      // Skip zero or negative balances (these are debts, not holdings)
      if (balance <= 0) continue

      // Skip non-whitelisted tokens
      if (!WHITELISTED_TOKENS.has(currency)) continue

      const key = `${currency}::${issuer}`
      const existing = tokenMap.get(key)

      if (existing) {
        existing.balance += balance
      } else {
        tokenMap.set(key, {
          asset: currency,
          issuer,
          balance,
          xrp_equivalent: null, // No fiat conversion per system rules
          last_updated: new Date().toISOString(),
        })
      }
    }
  }

  // ── Build final asset list (XRP first, then tokens sorted by balance) ───
  const assets: AggregatedHolding[] = []

  if (totalXrp > 0) {
    assets.push({
      asset: 'XRP',
      issuer: 'NATIVE',
      balance: totalXrp,
      xrp_equivalent: totalXrp, // XRP is its own equivalent
      last_updated: new Date().toISOString(),
    })
  }

  // Sort tokens by balance descending
  const sortedTokens = Array.from(tokenMap.values()).sort((a, b) => b.balance - a.balance)
  assets.push(...sortedTokens)

  // ── Build accumulation history (snapshot of current state) ───────────────
  const now = new Date().toISOString()
  const accumulationHistory = assets.map((a) => ({
    timestamp: now,
    asset: a.asset,
    balance: a.balance,
  }))

  return NextResponse.json({
    assets,
    accumulation_history: accumulationHistory,
    total_xrp_equivalent: totalXrp, // Only XRP is tracked; tokens are raw units
    xrp_breakdown: xrpBreakdown,
    timestamp: now,
  })
}