export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'

/**
 * 3-Wallet Balance Aggregator API
 * Queries the local rippled node for XRP balances across all three wallets:
 *   - Trading Bot (trading_bot)
 *   - Trading Wallet (trading_wallet)
 *   - AMM Cold Wallet (cold_wallet)
 *
 * Returns pure XRP balances only — no fiat conversion.
 */

const RIPPLED_URL = process.env.RIPPLED_URL || 'http://rippled:5005'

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

async function fetchXrpBalance(address: string): Promise<number> {
  const payload = {
    method: 'account_info',
    params: [
      {
        account: address,
        ledger_index: 'validated',
        strict: true,
      },
    ],
  }

  const response = await fetch(RIPPLED_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  })

  if (!response.ok) {
    throw new Error(`rippled HTTP ${response.status} for ${address}`)
  }

  const json = await response.json()

  if (json.result?.status === 'error') {
    throw new Error(`rippled error for ${address}: ${json.result.error_message || json.result.error}`)
  }

  // XRP balance is returned in drops (1 XRP = 1,000,000 drops)
  const balanceDrops = parseInt(json.result?.account_data?.Balance || '0', 10)
  return balanceDrops / 1_000_000
}

export async function GET() {
  const wallets = getWalletConfigs()

  if (wallets.length === 0) {
    return NextResponse.json(
      {
        error: 'No wallet addresses configured. Set TRADING_BOT_ADDRESS, TRADING_WALLET_ADDRESS, and COLD_WALLET_ADDRESS environment variables.',
        wallets: [],
        total_stack_xrp: 0,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    )
  }

  const walletBalances: {
    tag: string
    label: string
    address: string
    balance_xrp: number
    error: string | null
  }[] = []

  let totalStackXrp = 0

  // Fetch all wallet balances in parallel
  const results = await Promise.allSettled(
    wallets.map(async (w) => {
      const balance = await fetchXrpBalance(w.address)
      return { ...w, balance }
    })
  )

  for (const result of results) {
    if (result.status === 'fulfilled') {
      const { tag, label, address, balance } = result.value
      walletBalances.push({
        tag,
        label,
        address,
        balance_xrp: balance,
        error: null,
      })
      totalStackXrp += balance
    } else {
      // Find the wallet config that failed by matching the index
      const idx = results.indexOf(result)
      const w = wallets[idx]
      walletBalances.push({
        tag: w.tag,
        label: w.label,
        address: w.address,
        balance_xrp: 0,
        error: result.reason?.message || 'Unknown error',
      })
    }
  }

  return NextResponse.json({
    wallets: walletBalances,
    total_stack_xrp: totalStackXrp,
    timestamp: new Date().toISOString(),
  })
}