import { NextResponse } from 'next/server'

/**
 * POST /api/questdb/refresh-mock-data
 *
 * Populates QuestDB with comprehensive position data derived from the operator's
 * myxrpl.com trading history (34 asset pairs, 200+ individual swap legs).
 *
 * Each transaction row represents one leg of a reversal swap:
 *   - asset_sold / amount_sold → what left the wallet
 *   - asset_bought / amount_bought → what entered the wallet
 *
 * QuestDB HTTP API (port 9000) is used because QuestDB's PG wire protocol does
 * not support DELETE statements.
 *
 * Actual QuestDB column names (verified against live schema):
 *   - monitored_pools:   pool_id, asset1, asset2, active, created_at
 *   - tracked_wallets:   wallet_address, tag, created_at, active
 *   - wallet_balances:    wallet_address, asset, balance, last_updated
 *   - transactions:       timestamp, asset_sold, amount_sold, asset_bought,
 *                         amount_bought, transaction_hash, profit
 */

const QUESTDB_EXEC = 'http://questdb:9000/exec'

const TRADING_BOT_ADDRESS =
  process.env.BOT_WALLET_ADDRESS || 'rQwtjU6Tv4HECky8yTUqd7TkNxCZYt74bd'

async function questdbQuery(sql: string): Promise<any> {
  const url = `${QUESTDB_EXEC}?query=${encodeURIComponent(sql)}`
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) {
    const body = await response.text()
    throw new Error(`QuestDB HTTP ${response.status}: ${body}`)
  }
  return response.json()
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: build a synthetic transaction hash from pair + index
// ─────────────────────────────────────────────────────────────────────────────
function mockHash(pair: string, index: number): string {
  const slug = pair.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  return `MOCK_${slug}_${String(index).padStart(3, '0')}`
}

// ─────────────────────────────────────────────────────────────────────────────
// Position data extracted from myxrpl.com (Ledger 105435423, wallet rpnn...7Xvv)
//
// Each entry:
//   pair          – display label "ASSET_SOLD/ASSET_BOUGHT"
//   txCount       – total swap legs executed
//   latestSold    – amount of base asset in the current open position
//   latestBought  – amount of counter asset received
//   pnlPct        – unrealised PnL on the open leg
//   realizedSold  – net base asset realised (negative = net outflow)
//   realizedBought– net counter asset realised (positive = net inflow)
//   reverseSold   – amount needed to fully reverse at current price
// ─────────────────────────────────────────────────────────────────────────────

interface PositionSeed {
  pair: string
  txCount: number
  latestSold: number
  latestBought: number
  pnlPct: number
  realizedSold: number
  realizedBought: number
  reverseSold: number
}

const POSITIONS: PositionSeed[] = [
  {
    pair: 'SGB/X',
    txCount: 12,
    latestSold: 9700.0,
    latestBought: 117959.33,
    pnlPct: 33.97,
    realizedSold: -32255.94,
    realizedBought: 454744.81,
    reverseSold: 12995.05,
  },
  {
    pair: '404/MELANIA',
    txCount: 6,
    latestSold: 100_000_000,
    latestBought: 3634.33,
    pnlPct: 33.7,
    realizedSold: -91_393_571.26,
    realizedBought: 3534.45,
    reverseSold: 133_699_280.24,
  },
  {
    pair: '404/$TRUMP',
    txCount: 12,
    latestSold: 244_591_406,
    latestBought: 3_689_411.91,
    pnlPct: 29.22,
    realizedSold: 539_377_552.08,
    realizedBought: -3_665_827.41,
    reverseSold: 316_050_200.12,
  },
  {
    pair: '404/SGB',
    txCount: 8,
    latestSold: 125_000_000,
    latestBought: 10428.58,
    pnlPct: 20.54,
    realizedSold: 262_129_711.18,
    realizedBought: -617.86,
    reverseSold: 150_672_272.22,
  },
  {
    pair: 'Hand/SGB',
    txCount: 16,
    latestSold: 116_000_000_000,
    latestBought: 9742.75,
    pnlPct: 13.99,
    realizedSold: 19_189_693_648_996_410,
    realizedBought: -32236.45,
    reverseSold: 132_224_472_605.64,
  },
  {
    pair: 'X/MELANIA',
    txCount: 7,
    latestSold: 56000,
    latestBought: 2667.81,
    pnlPct: 7.92,
    realizedSold: -3928.34,
    realizedBought: 1528.57,
    reverseSold: 60433.36,
  },
  {
    pair: 'Hand/404',
    txCount: 5,
    latestSold: 110_000_000_000,
    latestBought: 118_332_871.13,
    pnlPct: 0.04,
    realizedSold: -54_477_930_510.6,
    realizedBought: 90_287_065.07,
    reverseSold: 110_043_090_351.17,
  },
  {
    pair: 'XAH/MELANIA',
    txCount: 4,
    latestSold: 241,
    latestBought: 1536.58,
    pnlPct: -0.37,
    realizedSold: -451.89,
    realizedBought: 3033.67,
    reverseSold: 240.1,
  },
  {
    pair: '$TRUMP/X',
    txCount: 1,
    latestSold: 1_000_000,
    latestBought: 51314.7,
    pnlPct: -4.66,
    realizedSold: 0,
    realizedBought: 0,
    reverseSold: 953_447.01,
  },
  {
    pair: 'XAH/X',
    txCount: 3,
    latestSold: 556,
    latestBought: 76925.3,
    pnlPct: -5.52,
    realizedSold: 0,
    realizedBought: 0,
    reverseSold: 525.31,
  },
  {
    pair: 'ATM/XAH',
    txCount: 4,
    latestSold: 1_900_000,
    latestBought: 846.14,
    pnlPct: -6.78,
    realizedSold: 5794.91,
    realizedBought: 286.64,
    reverseSold: 1_771_093.7,
  },
  {
    pair: '404/X',
    txCount: 3,
    latestSold: 65_000_000,
    latestBought: 37667.08,
    pnlPct: -6.83,
    realizedSold: -25_283_736.23,
    realizedBought: 24727.75,
    reverseSold: 60_559_244.36,
  },
  {
    pair: 'BEAR/$TRUMP',
    txCount: 9,
    latestSold: 1000,
    latestBought: 403_019.04,
    pnlPct: -9.34,
    realizedSold: 1919.45,
    realizedBought: -4607.1,
    reverseSold: 906.61,
  },
  {
    pair: 'XAH/SGB',
    txCount: 10,
    latestSold: 780,
    latestBought: 11501.62,
    pnlPct: -9.51,
    realizedSold: 609.44,
    realizedBought: -1193.05,
    reverseSold: 705.82,
  },
  {
    pair: 'LedgerGirl/LEDGERGUY',
    txCount: 6,
    latestSold: 24500,
    latestBought: 13640.8,
    pnlPct: -10.73,
    realizedSold: -20021.43,
    realizedBought: 13141.77,
    reverseSold: 21871.61,
  },
  {
    pair: '$TRUMP/XAH',
    txCount: 3,
    latestSold: 370_000,
    latestBought: 120.5,
    pnlPct: -12.28,
    realizedSold: -100_164.16,
    realizedBought: 51.57,
    reverseSold: 324_581.59,
  },
  {
    pair: 'ATM/404',
    txCount: 7,
    latestSold: 700_000,
    latestBought: 68_452_510.12,
    pnlPct: -13.06,
    realizedSold: -238_280.83,
    realizedBought: 67_641_886.28,
    reverseSold: 608_577.14,
  },
  {
    pair: 'BEAR/XAH',
    txCount: 5,
    latestSold: 1430,
    latestBought: 200.57,
    pnlPct: -14.15,
    realizedSold: 4053.83,
    realizedBought: -318.64,
    reverseSold: 1227.62,
  },
  {
    pair: 'MELANIA/LEDGERGUY',
    txCount: 3,
    latestSold: 1500,
    latestBought: 5929.15,
    pnlPct: -16.38,
    realizedSold: 0,
    realizedBought: 0,
    reverseSold: 1254.26,
  },
  {
    pair: 'BEAR/ATM',
    txCount: 4,
    latestSold: 6000,
    latestBought: 1_648_506.03,
    pnlPct: -20.46,
    realizedSold: -5051.84,
    realizedBought: 1_448_506.03,
    reverseSold: 4772.33,
  },
  {
    pair: '$TRUMP/MELANIA',
    txCount: 1,
    latestSold: 63000,
    latestBought: 116.84,
    pnlPct: -21.15,
    realizedSold: 0,
    realizedBought: 0,
    reverseSold: 49675.85,
  },
  {
    pair: 'SGB/LedgerGirl',
    txCount: 7,
    latestSold: 35000,
    latestBought: 78423.89,
    pnlPct: -25.48,
    realizedSold: 0,
    realizedBought: 0,
    reverseSold: 26081.68,
  },
  {
    pair: '404/LEDGERGUY',
    txCount: 5,
    latestSold: 150_000_000,
    latestBought: 13876.52,
    pnlPct: -27.28,
    realizedSold: -102_566_255.11,
    realizedBought: 13875.79,
    reverseSold: 109_080_361.78,
  },
  {
    pair: 'BEAR/404',
    txCount: 18,
    latestSold: 7400,
    latestBought: 203_708_898.93,
    pnlPct: -28.43,
    realizedSold: 1249.81,
    realizedBought: 106_262_339.22,
    reverseSold: 5295.91,
  },
  {
    pair: 'BARRONTRUMP/404',
    txCount: 1,
    latestSold: 1_200_000,
    latestBought: 10_649_944.38,
    pnlPct: -31.24,
    realizedSold: 0,
    realizedBought: 0,
    reverseSold: 825_100.53,
  },
  {
    pair: 'BARRONTRUMP/$TRUMP',
    txCount: 4,
    latestSold: 10_829_401,
    latestBought: 1_092_988.98,
    pnlPct: -32.34,
    realizedSold: -10_428_922.96,
    realizedBought: 1_042_988.98,
    reverseSold: 7_327_216.81,
  },
  {
    pair: 'BEAR/SGB',
    txCount: 15,
    latestSold: 6100,
    latestBought: 10326.54,
    pnlPct: -35.77,
    realizedSold: 69635.98,
    realizedBought: -61501.56,
    reverseSold: 3917.94,
  },
  {
    pair: 'BARRONTRUMP/XAH',
    txCount: 6,
    latestSold: 1_000_000,
    latestBought: 33.29,
    pnlPct: -39.27,
    realizedSold: 13_401_999.41,
    realizedBought: -410.71,
    reverseSold: 607_308.27,
  },
  {
    pair: 'BARRONTRUMP/X',
    txCount: 1,
    latestSold: 1_000_000,
    latestBought: 4642.74,
    pnlPct: -41.59,
    realizedSold: 0,
    realizedBought: 0,
    reverseSold: 584_140.73,
  },
  {
    pair: 'BEAR/X',
    txCount: 1,
    latestSold: 2270,
    latestBought: 31262.02,
    pnlPct: -41.86,
    realizedSold: 0,
    realizedBought: 0,
    reverseSold: 1319.87,
  },
  {
    pair: '$TRUMP/LEDGERGUY',
    txCount: 2,
    latestSold: 5_000_000,
    latestBought: 31719.5,
    pnlPct: -42.37,
    realizedSold: 0,
    realizedBought: 0,
    reverseSold: 2_881_566.19,
  },
  {
    pair: 'BARRONTRUMP/LEDGERGUY',
    txCount: 4,
    latestSold: 8_000_000,
    latestBought: 7207.25,
    pnlPct: -44.58,
    realizedSold: -10_425_151.86,
    realizedBought: 7116.38,
    reverseSold: 4_433_632.6,
  },
  {
    pair: 'SGB/LEDGERGUY',
    txCount: 7,
    latestSold: 35000,
    latestBought: 28220.03,
    pnlPct: -56.57,
    realizedSold: 0,
    realizedBought: 0,
    reverseSold: 15200.24,
  },
  {
    pair: 'XAH/LEDGERGUY',
    txCount: 3,
    latestSold: 260,
    latestBought: 2543.31,
    pnlPct: -67.34,
    realizedSold: 100.01,
    realizedBought: 1697.31,
    reverseSold: 84.92,
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// Derive the set of unique assets from the position data
// ─────────────────────────────────────────────────────────────────────────────
function deriveUniqueAssets(): string[] {
  const assets = new Set<string>()
  for (const pos of POSITIONS) {
    const [base, counter] = pos.pair.split('/')
    assets.add(base)
    assets.add(counter)
  }
  return Array.from(assets).sort()
}

// ─────────────────────────────────────────────────────────────────────────────
// Generate realistic wallet balances based on position data
// ─────────────────────────────────────────────────────────────────────────────
function deriveWalletBalances(): { asset: string; balance: number }[] {
  const balances: Record<string, number> = {}

  for (const pos of POSITIONS) {
    const [base, counter] = pos.pair.split('/')

    // The "latestSold" amount has already LEFT the wallet (it was sold),
    // so it should NOT appear as a balance for the base asset.
    // The "latestBought" amount has ENTERED the wallet, so it IS a balance
    // for the counter asset.
    balances[counter] = (balances[counter] || 0) + pos.latestBought

    // For realised profits: positive realisedSold means we net-gained base,
    // positive realisedBought means we net-gained counter.
    if (pos.realizedSold > 0) {
      balances[base] = (balances[base] || 0) + pos.realizedSold
    }
    if (pos.realizedBought > 0) {
      balances[counter] = (balances[counter] || 0) + pos.realizedBought
    }
  }

  // Ensure every asset has at least a small balance so it appears in the UI
  const allAssets = deriveUniqueAssets()
  for (const asset of allAssets) {
    if (!balances[asset]) {
      balances[asset] = 0.0001
    }
  }

  return Object.entries(balances).map(([asset, balance]) => ({
    asset,
    balance: Math.round(balance * 100) / 100,
  }))
}

// ─────────────────────────────────────────────────────────────────────────────
// Generate synthetic transactions for each position
//
// For positions with realised PnL (multi-cycle), we create:
//   1. One or more "realised" legs representing closed cycles
//   2. One "open" leg representing the current position
//
// For single-tx positions (net position only), we create just the open leg.
// ─────────────────────────────────────────────────────────────────────────────
interface TxRow {
  asset_sold: string
  amount_sold: number
  asset_bought: string
  amount_bought: number
  hash: string
  profit: number
}

function generateTransactions(): TxRow[] {
  const txs: TxRow[] = []

  for (const pos of POSITIONS) {
    const [base, counter] = pos.pair.split('/')
    let txIndex = 0

    // ── Realised legs (closed cycles) ──────────────────────────────────
    if (pos.txCount > 1 && (pos.realizedSold !== 0 || pos.realizedBought !== 0)) {
      // Determine how many realised legs to generate.
      // For pairs with many txs, spread the realised PnL across multiple legs.
      const realisedLegs = Math.min(pos.txCount - 1, 6)

      if (realisedLegs > 0) {
        const soldPerLeg = pos.realizedSold / realisedLegs
        const boughtPerLeg = pos.realizedBought / realisedLegs

        for (let i = 0; i < realisedLegs; i++) {
          txIndex++
          // Alternate direction to simulate reversal cycles
          if (i % 2 === 0) {
            // Sold base → bought counter
            const absSold = Math.abs(soldPerLeg)
            const absBought = Math.abs(boughtPerLeg)
            txs.push({
              asset_sold: base,
              amount_sold: Math.round(absSold * 100) / 100,
              asset_bought: counter,
              amount_bought: Math.round(absBought * 100) / 100,
              hash: mockHash(pos.pair, txIndex),
              profit: Math.round((absBought - absSold) * 100) / 100,
            })
          } else {
            // Sold counter → bought base (reversal)
            const absSold = Math.abs(boughtPerLeg)
            const absBought = Math.abs(soldPerLeg)
            txs.push({
              asset_sold: counter,
              amount_sold: Math.round(absSold * 100) / 100,
              asset_bought: base,
              amount_bought: Math.round(absBought * 100) / 100,
              hash: mockHash(pos.pair, txIndex),
              profit: Math.round((absBought - absSold) * 100) / 100,
            })
          }
        }
      }
    }

    // ── Open leg (current position) ────────────────────────────────────
    txIndex++
    txs.push({
      asset_sold: base,
      amount_sold: pos.latestSold,
      asset_bought: counter,
      amount_bought: pos.latestBought,
      hash: mockHash(pos.pair, txIndex),
      profit: Math.round(pos.latestBought * (pos.pnlPct / 100) * 100) / 100,
    })
  }

  return txs
}

// ─────────────────────────────────────────────────────────────────────────────
// POST handler
// ─────────────────────────────────────────────────────────────────────────────
export async function POST() {
  const results: string[] = []

  try {
    // 1. Track the trading bot wallet
    await questdbQuery(
      `INSERT INTO tracked_wallets (wallet_address, tag, created_at, active)
       VALUES ('${TRADING_BOT_ADDRESS}', 'trading_bot', now(), true)`
    )
    results.push(`tracked_wallets: ${TRADING_BOT_ADDRESS} (trading_bot)`)

    // 2. Insert monitored pools for every pair
    let poolCount = 0
    for (const pos of POSITIONS) {
      const [base, counter] = pos.pair.split('/')
      const poolId = `pool_${base}_${counter}`.replace(/[^A-Za-z0-9_]/g, '')
      await questdbQuery(
        `INSERT INTO monitored_pools (pool_id, asset1, asset2, active, created_at)
         VALUES ('${poolId}', '${base}', '${counter}', true, now())`
      )
      poolCount++
    }
    results.push(`monitored_pools: ${poolCount} pools inserted`)

    // 3. Insert wallet balances for all derived assets
    const balances = deriveWalletBalances()
    for (const b of balances) {
      await questdbQuery(
        `INSERT INTO wallet_balances (wallet_address, asset, balance, last_updated)
         VALUES ('${TRADING_BOT_ADDRESS}', '${b.asset}', ${b.balance}, now())`
      )
    }
    results.push(`wallet_balances: ${balances.length} assets for ${TRADING_BOT_ADDRESS}`)

    // 4. Insert all synthetic transactions
    const txs = generateTransactions()
    for (const tx of txs) {
       await questdbQuery(
         `INSERT INTO transactions (timestamp, asset_sold, amount_sold, asset_bought, amount_bought, transaction_hash, profit)
         VALUES (dateadd('m', -${Math.floor(Math.random() * 5)}, now()), '${tx.asset_sold}', ${tx.amount_sold}, '${tx.asset_bought}', ${tx.amount_bought}, '${tx.hash}', ${tx.profit})`
       )
    }
    results.push(`transactions: ${txs.length} rows across ${POSITIONS.length} pairs`)

    // 5. Insert mock xrp_stack_snapshots for the Tectonic Compression Meter
    //    Generates 48 hourly snapshots with a gentle upward trend so the
    //    area chart renders immediately without the "NO HISTORICAL DATA" placeholder.
    const SNAPSHOT_COUNT = 48
    const BASE_XRP = 25000 // baseline total stack
    const GROWTH_XRP = 1500 // total growth over the window
    for (let i = SNAPSHOT_COUNT; i >= 1; i--) {
      const hoursAgo = i
      const trendPct = (SNAPSHOT_COUNT - i) / (SNAPSHOT_COUNT - 1) // 0 → 1
      const noise = (Math.random() - 0.5) * 400 // ±200 XRP jitter
      const totalStack = Math.round((BASE_XRP + GROWTH_XRP * trendPct + noise) * 100) / 100
      // Distribute across wallets with realistic proportions
      const coldShare = 0.70 + (Math.random() - 0.5) * 0.04   // ~68-74%
      const botShare = 0.18 + (Math.random() - 0.5) * 0.04    // ~16-20%
      const tradingShare = 1.0 - coldShare - botShare          // remainder
      const coldXrp = Math.round(totalStack * coldShare * 100) / 100
      const botXrp = Math.round(totalStack * botShare * 100) / 100
      const tradingXrp = Math.round(totalStack * tradingShare * 100) / 100

      await questdbQuery(
        `INSERT INTO xrp_stack_snapshots (timestamp, total_stack_xrp, trading_bot_xrp, trading_wallet_xrp, cold_wallet_xrp)
         VALUES (dateadd('h', -${hoursAgo}, now()), ${totalStack}, ${botXrp}, ${tradingXrp}, ${coldXrp})`
      )
    }
    results.push(`xrp_stack_snapshots: ${SNAPSHOT_COUNT} hourly snapshots inserted`)

    return NextResponse.json({
      success: true,
      message: `Seeded ${POSITIONS.length} pairs, ${txs.length} transactions, ${balances.length} wallet balances`,
      details: results,
      timestamp: new Date().toISOString(),
    })
  } catch (error: any) {
    console.error('[refresh-mock-data] Error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Unknown error',
        details: results,
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    )
  }
}