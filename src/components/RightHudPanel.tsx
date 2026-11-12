'use client'

import { useState, useCallback, useEffect, useMemo } from 'react'

import type {
  FlipFlopStatus,
  FlipFlopPosition,
} from '@/app/api/trading-bot/flipflop-status/route'
import { normalizeCurrency } from '@/utils/currency-normalizer'

// ── Types ──────────────────────────────────────────────────────────────────

interface BotMetrics {
  activePools: number
  activeArbitragePaths: number
  meanReversionPositions: number
  splashAndStrikeTriggers: number
  totalVolume24h: number
  profit24h: number
  feeRecycle24h: number
  meshHealthScore: number
}

// Live feed: bot_events rows carry real backend event types (SWAP_EXECUTED,
// FLIPFLOP_FLOP, FLIPFLOP_FLIP, ROTATION_FLOP, ROTATION_FLIP, MPT_FORCE_EXIT,
// STAGNATION_EXIT, MANUAL_INJECTION, SWAP_SKIPPED, SWAP_FAILED, SWAP_BLOCKED,
// VARIANCE, ...). The type stays an open string so the feed can evolve
// without touching this UI; eventTypeStyle maps known types and defaults
// the rest to neutral styling.
interface BotEvent {
  id: string
  timestamp: string
  type: string
  description: string
  profit?: number
  assetPair?: string
}

interface CommsMessage {
  id: string
  timestamp: string
  level: 'INFO' | 'WARN' | 'ALERT' | 'SUCCESS'
  message: string
  rule?: string
}

interface MptOpportunity {
  pair_key: string
  engine_state: string
  source_currency: string
  source_issuer: string
  target_currency: string
  target_issuer: string
  entry_price: number
  current_price: number
  pnl_raw: number
  cost_basis_xrp: number
  live_pool_depth: number
  consecutive_direction: number
  last_updated: string
  peak_ratio: number
  profit_threshold_crossed: boolean
  pullback_from_peak: number
  recv_amount: number | null // raw units of target received by the LATEST injected swap (null for legacy rows)
}

// ── Part C helpers (module-level, pure) ────────────────────────────────────

/** A FFE position row with the run-leg fields exposed in flipflop-status. */
type FfeRunLegs = FlipFlopStatus['positions'][number]

/** Normalize ANY leg currency to one canonical join token: hex → readable
 *  (mirror of AssetWhitelist), empty/blank ("XRP" legs) → "XRP". MPT rows and
 *  FFE run legs pass through the SAME transform, so the join can never
 *  key-mismatch on hex-vs-display again. */
const curKey = (c?: string | null): string => {
  const raw = (c ?? '').trim()
  if (!raw) return 'XRP'
  const norm = normalizeCurrency(raw).trim()
  return !norm || norm.toUpperCase() === 'XRP' ? 'XRP' : norm.toUpperCase()
}

/** Display form of a currency code (readable; case preserved, e.g. Hand). */
const curDisp = (c?: string | null): string => {
  const raw = (c ?? '').trim()
  if (!raw) return 'XRP'
  const norm = normalizeCurrency(raw).trim()
  return !norm || norm.toUpperCase() === 'XRP' ? 'XRP' : norm
}

/** Orientation-agnostic ordered pair key: "CUR|ISS~CUR|ISS". */
const legKey = (
  c1?: string | null,
  i1?: string | null,
  c2?: string | null,
  i2?: string | null,
): string =>
  `${curKey(c1)}|${(i1 ?? '').trim().toUpperCase()}~${curKey(c2)}|${(i2 ?? '')
    .trim()
    .toUpperCase()}`

/** Amount formatter that survives both pile sizes (55,323,381,373.02 Hand)
 *  and pool ratios (0.00000285 XAH/X) — comma-grouped large, sig-fig tiny.
 *  Below 1e-6 toPrecision(6) flips to exponential ("1.23457e-12"); render
 *  the full zero-padded expansion instead, with the scientific form as a
 *  compact aside. */
const fmtRawAmount = (n: number | null | undefined): string => {
  if (n == null || !Number.isFinite(n)) return '—'
  const abs = Math.abs(n)
  if (abs >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 2 })
  if (abs >= 0.01) return n.toLocaleString(undefined, { maximumFractionDigits: 4 })
  if (abs === 0) return '0'
  if (abs >= 1e-6) return n.toPrecision(6).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
  const sci = n.toExponential(6).replace('e+', 'e')
  const [mant, expStr] = sci.split('e')
  const decs = Math.min(
    22,
    Math.abs(parseInt(expStr, 10)) + (mant.split('.')[1]?.length ?? 0),
  )
  return `${n.toFixed(decs).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')} (${sci})`
}

/**
 * ── §42 look-parity family (mirror of RightHudPanel_R, 2026-11-12) ──────────
 * The operator ruled the bot page's Engine Watch Book cards re-skin to the
 * Radar §41 drawer Bot-Book anatomy ("I love them") with the bot-card extras
 * kept inside the recipe box. This family is a copy-faithful mirror of
 * RightHudPanel_R's engine-join helpers — same 40-hex decode, same dash-key
 * convention, same park-at-neutral display rules — so both surfaces render
 * identical names, keys and percentages from identical wire data.
 */
/** One canonical matrix row from GET /api/amm/positions (trading-myxrpl
 *  asset_rotation_matrix LATEST rows) — the durable rotation-watch truth the
 *  ManualRotationEngine re-arms from at boot (`principal > 0`). */
interface MatrixRow {
  pairKey: string
  principal?: number
  state?: string
}

/** 40-hex wire currency code → readable text — AssetWhitelist.readablePair
 *  parity: plain codes (XRP/SGB/404) pass through; 40-hex decodes byte-wise
 *  and strips zero padding ("24 54 52 55 4D 50" → "$TRUMP"). */
const readableCode = (code: string): string => {
  const t = (code ?? '').trim()
  if (!/^[0-9A-Fa-f]{40}$/.test(t)) return t
  let out = ''
  for (let i = 0; i < 40; i += 2) {
    out += String.fromCharCode(parseInt(t.slice(i, i + 2), 16))
  }
  return out.replace(/\u0000/g, '').trim() || t
}

/** Split any "CUR:issuer" / "CUR|issuer" compound; bare codes pass through. */
const bareCode = (leg: string): string => {
  const t = (leg ?? '').trim()
  const colon = t.indexOf(':')
  const sep = colon >= 0 ? colon : t.indexOf('|')
  return sep >= 0 ? t.slice(0, sep) : t
}

/** Canonical engine join key — sanitized alnum, dash style; mirrors the
 *  Java matrixRowKey convention ("$TRUMP" → "TRUMP", "SGB-XAH"). Case and
 *  distinct tokens must survive (LEDGERGUY ≠ LedgerGirl, X ≠ XRP). */
const canonKey = (leg: string): string =>
  readableCode(bareCode(leg ?? '')).replace(/[^A-Za-z0-9]/g, '')

/** flipflop wire pairKey "CODE-issuer→CODE-issuer" → canonical "SRC-TGT";
 *  unparseable → null (the dot never fakes a watch). */
const ffeRunKey = (pairKey: string): string | null => {
  const halves = (pairKey ?? '').split('→')
  if (halves.length !== 2) return null
  const src = canonKey((halves[0].split('-')[0] ?? '').trim())
  const tgt = canonKey((halves[1].split('-')[0] ?? '').trim())
  return src && tgt ? `${src}-${tgt}` : null
}

/** Arm lifecycle of one operator-initiated matrix watch seed (§43). */
type MatrixArmStatus = 'pending' | 'armed' | 'failed'

/** Per-run arm bookkeeping keyed by the canonical SRC-TGT run key. */
type MatrixArmMap = Record<string, { status: MatrixArmStatus; error?: string }>

/** The exact §23 register contract trading-myxrpl
 *  /api/rotation/register validates (RotationRegisterHandler: issued legs
 *  need issuers, XRP legs need none; anchorRatio/deliveredAmount > 0). */
interface MatrixSeedBody {
  pairKey: string
  sourceCurrency: string
  sourceIssuer: string
  targetCurrency: string
  targetIssuer: string
  anchorRatio: number
  deliveredAmount: number
}

/** Issuer half of a wire pairKey leg "CODE-issuer" ('' for bare XRP halves). */
const halfIssuerOf = (half: string | undefined | null): string => {
  const t = (half ?? '').trim()
  const dash = t.indexOf('-')
  return dash >= 0 ? t.slice(dash + 1).trim() : ''
}

/**
 * ── §43 operator-armed watch seed (2026-11-12) ─────────────────────────────
 * Build the register body from a FlipFlopEvaluator run's OWN merged-leg
 * economics — ZERO new capital, no injection: anchorRatio is the run's own
 * entry basis (runSpentAmount / runRecvAmount = source units per delivered
 * target — the settle-tail register's spend/delivered contract) and
 * deliveredAmount is the pile the run actually holds (the honest SendMax
 * cap for the flop). Codes decode off the wire pairKey halves through the
 * §41 readableCode/canonKey family; issuers prefer the typed run legs and
 * fall back to the wire half. null ⇒ NOT seedable (unparseable halves, dead
 * legs, missing/absurd issuer on an issued leg) — the WATCH button never
 * fakes an arm.
 */
const matrixSeedBodyOf = (run: {
  pairKey?: string | null
  runSpentIssuer?: string | null
  runRecvIssuer?: string | null
  runSpentAmount?: number | null
  runRecvAmount?: number | null
}): MatrixSeedBody | null => {
  const halves = (run.pairKey ?? '').split('→')
  if (halves.length !== 2) return null
  const sourceCurrency = readableCode((halves[0].split('-')[0] ?? '').trim())
  const targetCurrency = readableCode((halves[1].split('-')[0] ?? '').trim())
  if (!sourceCurrency || !targetCurrency) return null
  const spent = run.runSpentAmount ?? 0
  const recv = run.runRecvAmount ?? 0
  if (!(spent > 0) || !(recv > 0)) return null
  const isXrp = (code: string): boolean => code.toUpperCase() === 'XRP'
  const sourceIssuer = (run.runSpentIssuer || halfIssuerOf(halves[0]) || '').trim()
  const targetIssuer = (run.runRecvIssuer || halfIssuerOf(halves[1]) || '').trim()
  if (!isXrp(sourceCurrency) && (!sourceIssuer || isXrp(sourceIssuer))) return null
  if (!isXrp(targetCurrency) && (!targetIssuer || isXrp(targetIssuer))) return null
  return {
    pairKey: `${canonKey(sourceCurrency)}-${canonKey(targetCurrency)}`,
    sourceCurrency,
    sourceIssuer: isXrp(sourceCurrency) ? '' : sourceIssuer,
    targetCurrency,
    targetIssuer: isXrp(targetCurrency) ? '' : targetIssuer,
    anchorRatio: spent / recv,
    deliveredAmount: recv,
  }
}

/** Meme-name-only card legs (2026-11-06 operator ruling: only show the meme
 *  name, not the r-addresses) — decode 40-hex wire codes, strip issuer
 *  compounds. DISPLAY-ONLY; ledger identity stays full. */
const nameLeg = (code: string | undefined | null): string =>
  readableCode(bareCode(code ?? '')) || '—'

/** Grouped plain decimal — zero-padded expansion, never e-notation. */
const fmtAmount = (n: unknown): string =>
  typeof n === 'number' && Number.isFinite(n)
    ? n.toLocaleString('en-US', { maximumFractionDigits: 6 })
    : '—'

/** Seconds → "45s / 3m12s / 5h02m"; null-safe ('—'). */
const fmtSecs = (secs: number | null): string => {
  if (secs === null) return '—'
  if (secs < 60) return `${secs}s`
  const m = Math.floor(secs / 60)
  const s = secs % 60
  if (m < 60) return `${m}m${String(s).padStart(2, '0')}s`
  const h = Math.floor(m / 60)
  return `${h}h${String(m % 60).padStart(2, '0')}m`
}

/** Signed 2dp percent; null-safe (unpriced / absent → '—'). */
const fmtPct = (pct: number | null | undefined): string =>
  typeof pct === 'number' && Number.isFinite(pct)
    ? `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`
    : '—'

/** Engine gross-profit color — park-at-neutral rule: absent/zero → slate,
 *  never a fake red (mirrors the canvas' park-at-breakeven doctrine). */
const grossCls = (pct: number | null | undefined): string =>
  typeof pct === 'number' && Number.isFinite(pct)
    ? pct > 0
      ? 'text-emerald-400'
      : pct < 0
        ? 'text-red-400'
        : 'text-zinc-500'
    : 'text-zinc-500'

// ── Component ──────────────────────────────────────────────────────────────

// Live bot-book MPT tracker rows → active-position cards. Display subset of
// the bot page's MptPosition type — a local interface rather than the
// MptOpportunity lead shape, keeping the same no-cross-file-import
// convention Radar's NODE DETAIL drawer uses. bot/page.tsx passes the bot
// book only: TRADING_WALLET rows are filtered out at the source
// (2026-10-20 wallet-wall ruling).
interface TrackedMptPosition {
  asset: string
  /** Held pile currency (the meme the engine parked XRP into). */
  target_asset?: string
  balance: number
  xrp_equivalent: number | null
  entry_price_xrp: number | null
  current_price_xrp: number | null
  pnl_pct: number | null
  /** Engine's parked state (e.g. LONG/SHORT) on tracker-tracked rows. */
  state?: string
  /** Legacy rows pre-date the engine-state columns. */
  direction?: string
  /** Stable React key when available (else asset-index is used). */
  pair_key?: string
  /** Issuer legs for the orientation-qualified FFE run join. */
  issuer?: string
  target_issuer?: string
  /** True once the engine re-prices the leg past +20% and rearms the swap. */
  profit_threshold_crossed?: boolean
  // Latest Position legs (operator full-pile-reset ruling 2026-10-24):
  // recv_amount = delivered target pile; spent_amount = source units the
  // latest injection spent (0 on legacy rows until their next injection).
  recv_amount?: number
  spent_amount?: number
}

export default function RightHudPanel({
  metrics,
  events,
  comms,
  mptOpportunities,
  flipFlopStatus,
  positions,
  onOpenInjection,
  autoRotate,
  onToggleAutoRotate,
  mptSummary,
  onToastSuccess,
  onToastError,
}: {
  metrics?: BotMetrics | null
  events?: BotEvent[] | null
  comms?: CommsMessage[] | null
  mptOpportunities?: MptOpportunity[] | null
  flipFlopStatus?: FlipFlopStatus | null
  /** Live bot-book MPT tracker positions → active-position cards. */
  positions?: TrackedMptPosition[] | null
  /** Open the ONE injection portal (operator picks both legs inside it). */
  onOpenInjection?: () => void
  /** Live 3D auto-orbit state — drives the ⟳ toggle chip in the header. */
  autoRotate?: boolean
  /** Flip the canvas auto-rotation (HUD ⟳ toggle, 2026-11-12). */
  onToggleAutoRotate?: () => void
  /** Live MPT summary (total positions) for the seeding-coverage strip. */
  mptSummary?: { total_positions: number } | null
  onToastSuccess?: (message: string) => void
  onToastError?: (message: string) => void
}) {
  // MPT Opps leads (2026-10-05 operator request): the right HUD now opens on
  // the working tab — the Metrics dials are an unwired stub (bot/page.tsx
  // never passes `metrics`), so Metrics keeps its slot but renders last.
  const [activeTab, setActiveTab] = useState<'metrics' | 'events' | 'comms' | 'opportunities'>('opportunities')
  // ── FFE join index (both orientations) ─────────────────────────────
  // flipflop-status positions[] carries the merged run's spent leg (what was
  // swapped in) and recv leg (the pile held). The FFE index is pre-keyed in
  // BOTH orientations so any MPT row joins, whatever direction it tracks.
  const ffeRunsByPair = useMemo(() => {
    const map = new Map<string, FfeRunLegs>()
    for (const p of flipFlopStatus?.positions ?? []) {
      if (!p.runSpentCurrency || !p.runRecvCurrency) continue
      map.set(
        legKey(p.runSpentCurrency, p.runSpentIssuer, p.runRecvCurrency, p.runRecvIssuer),
        p,
      )
      map.set(
        legKey(p.runRecvCurrency, p.runRecvIssuer, p.runSpentCurrency, p.runSpentIssuer),
        p,
      )
    }
    return map
  }, [flipFlopStatus])

  // ── Matrix watch truth (§42 look-parity self-fetch, 2026-11-12) ──────────
  // The §41 radar drawer Bot-Book card dots read the SAME durable feed:
  // GET /api/amm/positions → trading-myxrpl asset_rotation_matrix LATEST
  // rows (`principal > 0` is the durable rotation-watch set the
  // ManualRotationEngine re-arms from at boot). The bot page passes
  // flipflop-status in via props (bot/page.tsx owns that poll), so the
  // matrix join is a small self-contained 10s poll HERE — last-good
  // retention on transient failures, mirror of RightHudPanel_R's contract.
  const [matrixRows, setMatrixRows] = useState<MatrixRow[]>([])
  useEffect(() => {
    let cancelled = false
    const tick = async () => {
      try {
        const controller = new AbortController()
        const res = await fetch('/api/amm/positions', {
          signal: controller.signal,
          cache: 'no-store',
        })
        if (res.ok && !cancelled) {
          const data = await res.json()
          if (Array.isArray(data?.positions)) {
            setMatrixRows(data.positions as MatrixRow[])
          }
        }
      } catch {
        // transient — keep last-good matrix rows; retry on the next tick
      }
    }
    void tick()
    const iv = setInterval(() => void tick(), 10_000)
    return () => {
      cancelled = true
      clearInterval(iv)
    }
  }, [])

  // Engine-run watch join (mirror of RightHudPanel_R 2026-11-12): the
  // canonical "SRC-TGT" set of the durable matrix piles (principal > 0) —
  // the same dash-key form ffeRunKey produces, so a watch-book card lights
  // ● WATCHED only when THIS orientation's pile row is actually seeded
  // (restart-durable flop staging), never on name proximity.
  const ffeWatchedKeys = useMemo(
    () =>
      new Set(
        matrixRows
          .filter((r) => (r.principal ?? 0) > 0)
          .map((r) => {
            const halves = (r.pairKey ?? '').trim().split('-')
            const src = canonKey(halves[0] ?? '')
            const tgt = halves.length === 2 ? canonKey(halves[1]) : ''
            return src && tgt ? `${src}-${tgt}` : null
          })
          .filter((k): k is string => k !== null)
      ),
    [matrixRows]
  )

  // ── Engine watch book (2026-10-25): the ring's OWN data source ──────────
  // One entry per FlipFlopEvaluator live run from the SAME flipflop-status
  // poll the Outer Ring renders — dedup by pairKey (trimmed, empties
  // rejected), ring membership ≡ HUD rows by construction (the ring keeps
  // its own insertion order; the HUD applies the action-first sort below).
  // Engine truth ≠ MPT book: measured 27 runs vs 32 settled MPT rows with
  // divergent membership (#TRUMP→X, LEDGERGIRL→404, MELANIA→404, BEAR→404,
  // XRP→MELANIA live on the engine only) — this is the ACTIVE POSITIONS
  // list; the legacy MPT fold duplicate was removed 2026-11-04.
  const enginePositions = useMemo(() => {
    const seen = new Set<string>()
    return (flipFlopStatus?.positions ?? [])
      .filter((run) => {
        const k = (run.pairKey ?? '').trim()
        if (!k || seen.has(k)) return false
        seen.add(k)
        return true
      })
      // Action-first ordering (2026-11-04 operator ruling): ARMED cards —
      // the flop swap is crossable NOW — top the list; WATCHING (held +
      // monitored, below the arm line) queues behind; PARKED (unpriced
      // ratio ≤ 0 feed-gap rows) sinks. Within each tier the live gross
      // pnl leads, so the profit leaders are always the first cards.
      .sort((a, b) => {
        const statusOf = (p: FlipFlopPosition) =>
          p.armed ? 'armed' : p.ratio > 0 ? 'watching' : 'parked'
        const profit = (p: FlipFlopPosition) =>
          p.ratio > 0 ? p.grossProfitPercent : Number.NEGATIVE_INFINITY
        return (
          HUD_CARD_STATUS_TIER[statusOf(a)] - HUD_CARD_STATUS_TIER[statusOf(b)] ||
          profit(b) - profit(a)
        )
      })
  }, [flipFlopStatus])

  // ── §43 operator-armed watch seeding (2026-11-12) ────────────────────────
  // The ◌ WATCH dot-button + the header WATCH ALL: seed the durable matrix
  // pile row for a run's own orientation through the SAME §23 settle-tail
  // register contract the bot's BOOK_MANUAL tail uses — anchorRatio from
  // the run's own merged spend/delivered basis, pile from the run's held
  // target units. Zero new capital, no injection, latest-wins re-arm.
  // Per-card arm state is optimistic (dot flips on `matrixSeeded:true`);
  // the 10s /api/amm/positions poll then confirms durably.
  const [matrixArmState, setMatrixArmState] = useState<MatrixArmMap>({})
  const [armAllRunning, setArmAllRunning] = useState(false)
  const [armAllDone, setArmAllDone] = useState(0)

  /** POST /api/amm/watch → trading-myxrpl /api/rotation/register. */
  const armMatrixWatch = useCallback(
    async (body: MatrixSeedBody): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/amm/watch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          cache: 'no-store',
        })
        const data = (await res.json().catch(() => null)) as
          | { matrixSeeded?: boolean; error?: string }
          | null
        if (!res.ok) {
          return { ok: false, error: data?.error ?? `HTTP ${res.status}` }
        }
        if (data?.matrixSeeded === false) {
          // The engine watch armed in-memory but the durable matrix row
          // failed — the dot joins matrix rows, so this is honestly a
          // failure with the engine's seed error surfaced.
          return {
            ok: false,
            error: data?.error ?? 'matrix seed failed (watch armed in-memory only)',
          }
        }
        return { ok: true }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) }
      }
    },
    [],
  )

  const armRunWatch = useCallback(
    async (p: FlipFlopPosition) => {
      const runKey = ffeRunKey(p.pairKey ?? '')
      const body = matrixSeedBodyOf(p)
      if (!runKey || !body) return
      setMatrixArmState((s) => ({ ...s, [runKey]: { status: 'pending' } }))
      const result = await armMatrixWatch(body)
      setMatrixArmState((s) => ({
        ...s,
        [runKey]: result.ok
          ? { status: 'armed' }
          : { status: 'failed', error: result.error ?? 'unknown error' },
      }))
      if (result.ok) {
        onToastSuccess?.(
          `Watch armed: ${body.pairKey} — matrix pile seeded (${fmtAmount(body.deliveredAmount)} ${canonKey(body.targetCurrency)}), flop staging restart-durable`,
        )
      } else {
        onToastError?.(`Watch arm refused: ${body.pairKey} — ${result.error ?? 'unknown error'}`)
      }
    },
    [armMatrixWatch, onToastSuccess, onToastError],
  )

  // Unwatched-but-seedable runs — the WATCH ALL roster (recomputed as arms
  // land, so a mid-pass failure leaves the rest re-armable in one click).
  const armAllTargets = useMemo(() => {
    const targets: Array<{ runKey: string; body: MatrixSeedBody }> = []
    for (const p of enginePositions) {
      const runKey = ffeRunKey(p.pairKey ?? '')
      if (!runKey || ffeWatchedKeys.has(runKey)) continue
      if (matrixArmState[runKey]?.status === 'armed') continue
      const body = matrixSeedBodyOf(p)
      if (body) targets.push({ runKey, body })
    }
    return targets
  }, [enginePositions, ffeWatchedKeys, matrixArmState])

  const armAllUnwatched = useCallback(async () => {
    if (armAllRunning || armAllTargets.length === 0) return
    setArmAllRunning(true)
    setArmAllDone(0)
    let armed = 0
    let failed = 0
    for (const { runKey, body } of armAllTargets) {
      setMatrixArmState((s) => ({ ...s, [runKey]: { status: 'pending' } }))
      const result = await armMatrixWatch(body)
      setMatrixArmState((s) => ({
        ...s,
        [runKey]: result.ok
          ? { status: 'armed' }
          : { status: 'failed', error: result.error ?? 'unknown error' },
      }))
      if (result.ok) armed += 1
      else failed += 1
      setArmAllDone((d) => d + 1)
      // Small spacing between seeds so the engine ack and the matrix poll
      // stay calm during the pass.
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    setArmAllRunning(false)
    if (armed > 0) {
      onToastSuccess?.(
        `Watch book armed: ${armed} node${armed === 1 ? '' : 's'} seeded${failed ? ` · ${failed} failed` : ''} — flop staging now restart-durable`,
      )
    } else if (failed > 0) {
      onToastError?.(
        `Watch-all arm refused — ${failed} attempt${failed === 1 ? '' : 's'} failed; card dots carry the reasons`,
      )
    }
  }, [armAllRunning, armAllTargets, armMatrixWatch, onToastSuccess, onToastError])

  // ── Event type styling ──────────────────────────────────────────────────
  const eventTypeStyle = useCallback((type: BotEvent['type']) => {
    switch (type) {
      case 'ARBITRAGE':
        return 'text-cyan-400 border-cyan-800/40 bg-cyan-950/20'
      case 'MEAN_REVERSION':
        return 'text-emerald-400 border-emerald-800/40 bg-emerald-950/20'
      case 'SPLASH_STRIKE':
        return 'text-violet-400 border-violet-800/40 bg-violet-950/20'
      case 'FEE_RECYCLE':
        return 'text-amber-400 border-amber-800/40 bg-amber-950/20'
      case 'GUARDRAIL_HIT':
        return 'text-red-400 border-red-800/40 bg-red-950/20'
      case 'ERROR':
        return 'text-red-500 border-red-800/60 bg-red-950/30'
      // ── Live bot_events feed types ──────────────────────────────────
      case 'SWAP_EXECUTED':
      case 'MANUAL_INJECTION':
        return 'text-emerald-400 border-emerald-800/40 bg-emerald-950/20'
      // Operator-control flip-flop disarm (2026-11-04): the portal/manual
      // injection cancelled a live armed flop on the same pair — emerald to
      // group with MANUAL_INJECTION (an operator moment, informational)
      case 'FLIPFLOP_DISARMED_BY_INJECTION':
        return 'text-emerald-400 border-emerald-800/40 bg-emerald-950/20'
      case 'SWAP_QUEUED':
        // terQUEUED lane: pending on the node queue, not failed — amber to
        // match the QUEUED treatment in the inject portals
        return 'text-amber-400 border-amber-800/40 bg-amber-950/20'
      case 'FLIPFLOP_FLIP':
      case 'FLIPFLOP_FLOP':
      case 'ROTATION_FLIP':
      case 'ROTATION_FLOP':
        return 'text-cyan-400 border-cyan-800/40 bg-cyan-950/20'
      case 'MPT_FORCE_EXIT':
      case 'STAGNATION_EXIT':
        return 'text-violet-400 border-violet-800/40 bg-violet-950/20'
      case 'VARIANCE':
        return 'text-amber-400 border-amber-800/40 bg-amber-950/20'
      default:
        return 'text-zinc-400 border-zinc-800/40 bg-zinc-950/20'
    }
  }, [])

  const commsLevelStyle = useCallback((level: CommsMessage['level']) => {
    switch (level) {
      case 'INFO':
        return 'text-cyan-400'
      case 'WARN':
        return 'text-amber-400'
      case 'ALERT':
        return 'text-red-400'
      case 'SUCCESS':
        return 'text-emerald-400'
      default:
        return 'text-zinc-400'
    }
  }, [])

  // ── Format timestamp ────────────────────────────────────────────────────
  const formatTime = (ts: string) => {
    try {
      const d = new Date(ts)
      return d.toLocaleTimeString('en-US', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    } catch {
      return ts
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-3 h-full overflow-y-auto pr-1
                    scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 px-1 pt-1">
        <div className="w-1.5 h-1.5 rounded-full bg-cyan-400
                        shadow-[0_0_6px_rgba(34,211,238,0.5)]" />
        <span className="text-[10px] font-mono text-cyan-400/80
                         tracking-[0.15em] uppercase">
          Bot Telemetry
        </span>
        {/* ── 3D auto-orbit ⟳ toggle (2026-11-12 operator request) ──────── */}
        {onToggleAutoRotate ? (
          <button
            type="button"
            onClick={onToggleAutoRotate}
            title={
              autoRotate
                ? 'Auto-orbit: ON — click to pause the spin'
                : 'Auto-orbit: OFF — click to resume the spin'
            }
            className={`ml-auto text-[9px] font-mono tracking-wider uppercase px-2 py-0.5 rounded border transition-colors ${
              autoRotate
                ? 'text-cyan-300 border-cyan-800/50 bg-cyan-950/30 hover:bg-cyan-950/60'
                : 'text-zinc-500 border-zinc-800/60 bg-zinc-950/40 hover:text-zinc-300 hover:border-zinc-700'
            }`}
          >
            ⟳ Orbit {autoRotate ? 'ON' : 'OFF'}
          </button>
        ) : null}
      </div>

      {/* ── Tab Selector ────────────────────────────────────────────────── */}
      <div className="flex bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-0.5">
        {/* MPT Opps first / Metrics last (2026-10-05 operator request) */}
        {(['opportunities', 'events', 'comms', 'metrics'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-1.5 rounded text-[8px] font-mono tracking-wider
                        transition-colors uppercase ${
                          activeTab === tab
                            ? tab === 'opportunities'
                              ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-800/30'
                              : 'bg-cyan-950/40 text-cyan-400 border border-cyan-800/30'
                            : 'text-zinc-500 hover:text-zinc-400'
                        }`}
          >
            {tab === 'metrics' && '📊 Metrics'}
            {tab === 'events' && '⚡ Events'}
            {tab === 'comms' && '📡 Comms'}
            {tab === 'opportunities' && '🎯 MPT Opps'}
          </button>
        ))}
      </div>

      {/* ── Metrics Tab ─────────────────────────────────────────────────── */}
      {/* `metrics` is never passed by bot/page.tsx (unwired stub) — the ternary
          keeps the tab from rendering a literal void; a placeholder row shows. */}
      {activeTab === 'metrics' && (!metrics ? (
        <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-4 text-center">
          <span className="text-[9px] font-mono text-zinc-600">
            Engine metrics feed not yet wired
          </span>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Mesh Health Score */}
          <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[9px] font-mono text-zinc-500 tracking-wider uppercase">
                Mesh Health
              </span>
              <span className={`text-[11px] font-mono tabular-nums ${
                metrics.meshHealthScore >= 80
                  ? 'text-emerald-400'
                  : metrics.meshHealthScore >= 50
                  ? 'text-amber-400'
                  : 'text-red-400'
              }`}>
                {metrics.meshHealthScore.toFixed(1)}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-zinc-800/60 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  metrics.meshHealthScore >= 80
                    ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.4)]'
                    : metrics.meshHealthScore >= 50
                    ? 'bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.4)]'
                    : 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.4)]'
                }`}
                style={{ width: `${Math.min(100, metrics.meshHealthScore)}%` }}
              />
            </div>
          </div>

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-2.5">
              <span className="text-[8px] font-mono text-zinc-500 tracking-wider uppercase">
                Active Pools
              </span>
              <p className="mt-1 text-[12px] font-mono text-cyan-400 tabular-nums">
                {metrics.activePools}
              </p>
            </div>
            <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-2.5">
              <span className="text-[8px] font-mono text-zinc-500 tracking-wider uppercase">
                Arb Paths
              </span>
              <p className="mt-1 text-[12px] font-mono text-cyan-400 tabular-nums">
                {metrics.activeArbitragePaths}
              </p>
            </div>
            <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-2.5">
              <span className="text-[8px] font-mono text-zinc-500 tracking-wider uppercase">
                MR Positions
              </span>
              <p className="mt-1 text-[12px] font-mono text-emerald-400 tabular-nums">
                {metrics.meanReversionPositions}
              </p>
            </div>
            <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-2.5">
              <span className="text-[8px] font-mono text-zinc-500 tracking-wider uppercase">
                S&S Triggers
              </span>
              <p className="mt-1 text-[12px] font-mono text-violet-400 tabular-nums">
                {metrics.splashAndStrikeTriggers}
              </p>
            </div>
          </div>

          {/* Volume & Profit */}
          <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-3 space-y-2">
            <div className="flex justify-between">
              <span className="text-[9px] font-mono text-zinc-500">24h Volume</span>
              <span className="text-[10px] font-mono text-zinc-300 tabular-nums">
                {metrics.totalVolume24h.toLocaleString(undefined, { maximumFractionDigits: 2 })} XRP
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[9px] font-mono text-zinc-500">24h Profit</span>
              <span className={`text-[10px] font-mono tabular-nums ${
                metrics.profit24h >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}>
                {metrics.profit24h >= 0 ? '+' : ''}
                {metrics.profit24h.toFixed(4)} XRP
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[9px] font-mono text-zinc-500">Fee Recycle</span>
              <span className="text-[10px] font-mono text-amber-400 tabular-nums">
                {metrics.feeRecycle24h.toFixed(4)} XRP
              </span>
            </div>
          </div>

          {/* ── FlipFlop LIVE P/L (peak-riding waves) ──────────────────────── */}
          {flipFlopStatus && (flipFlopStatus.positions?.length ?? 0) > 0 && (
            <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-mono text-zinc-500 tracking-wider uppercase">
                  FlipFlop Live P/L
                </span>
                <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                  flipFlopStatus.frozen
                    ? 'bg-red-500/20 text-red-400'
                    : flipFlopStatus.running
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : 'bg-zinc-800/60 text-zinc-500'
                }`}>
                  {flipFlopStatus.frozen ? 'FROZEN' : flipFlopStatus.running ? 'LIVE' : 'IDLE'}
                </span>
              </div>
              {(flipFlopStatus.positions ?? []).map((p) => (
                <div key={p.pairKey} className="flex justify-between items-center gap-2">
                  <span className="text-[9px] font-mono text-zinc-300 truncate">
                    {p.pairKey}
                    {p.armed && <span className="ml-1 text-emerald-400">◆</span>}
                  </span>
                  <span className={`text-[10px] font-mono tabular-nums ${
                    p.grossProfitPercent >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}>
                    {p.grossProfitPercent >= 0 ? '+' : ''}
                    {p.grossProfitPercent.toFixed(1)}%
                  </span>
                </div>
              ))}
              <div className="flex justify-between border-t border-zinc-800/50 pt-1.5">
                <span className="text-[9px] font-mono text-zinc-500">Cap / Tolerance</span>
                <span className="text-[10px] font-mono text-cyan-400 tabular-nums">
                  {flipFlopStatus.flopSpendCapXrp > 0
                    ? `${flipFlopStatus.flopSpendCapXrp} XRP`
                    : 'uncapped'}
                  {' / '}
                  {(flipFlopStatus.slippageTolerance * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          )}

          {/* ── Tracked MPT Positions (live bot book from /api/mpt) ──────── */}
          {positions && positions.length > 0 && (
            <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-mono text-zinc-500 tracking-wider uppercase">
                  Tracked Positions
                </span>
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-zinc-800/60 text-zinc-500">
                  {positions.length}
                </span>
              </div>
              {positions.map((p, i) => {
                const held = curDisp(p.target_asset || p.asset).toUpperCase()
                const heldKey = p.pair_key || `${p.asset}-${i}`
                const entry = p.entry_price_xrp ?? 0
                const current = p.current_price_xrp ?? 0
                const engineState = (p.state ?? p.direction ?? '').trim().toUpperCase()
                // Engine-identical parked rule (bot ring metadata): no
                // trustworthy price pair → no P/L; legacy rows fall back to
                // the pnl_pct basis so the strip stays honest either way.
                const isUnpriced = !(current > 0) || !(entry > 0)
                const isArmed = p.profit_threshold_crossed === true
                // ── Latest Position / Reverse position / Swap-back target
                // (radar §24 card parity, 2026-10-25): FFE flop-back run
                // legs first — orientation-matched (the run's RECEIVED leg
                // must be this row's held pile, else the row is the pool's
                // other orientation and only its own tracker legs apply) —
                // else the MPT tracker legs (recv/spent, full-pile-reset
                // ruling). Reverse = recv ÷ current on the MPT path; the
                // FFE run ships its own live-quote reverse. Hidden while no
                // pile is recorded (legacy rows stay clean one-liners).
                const ffeRun =
                  ffeRunsByPair.get(
                    legKey(p.asset, p.issuer, p.target_asset, p.target_issuer),
                  ) ??
                  ffeRunsByPair.get(
                    legKey(p.target_asset, p.target_issuer, p.asset, p.issuer),
                  ) ??
                  null
                const aligned =
                  ffeRun &&
                  curKey(ffeRun.runRecvCurrency) === curKey(p.target_asset || p.asset)
                    ? ffeRun
                    : null
                const latestRecv = aligned ? (aligned.runRecvAmount ?? 0) : (p.recv_amount ?? 0)
                const latestSpent = aligned ? (aligned.runSpentAmount ?? 0) : (p.spent_amount ?? 0)
                const srcLeg = curDisp(aligned ? aligned.runSpentCurrency : p.asset).toUpperCase()
                const heldLeg = curDisp(
                  aligned ? aligned.runRecvCurrency : p.target_asset || p.asset,
                ).toUpperCase()
                const reverseAt = aligned
                  ? (aligned.reverseAmount ?? 0)
                  : latestRecv > 0 && current > 0
                    ? latestRecv / current
                    : 0
                const reversePct =
                  latestSpent > 0 && reverseAt > 0
                    ? ((reverseAt - latestSpent) / latestSpent) * 100
                    : null
                const toGo =
                  latestSpent > 0 && reverseAt > 0
                    ? ((reverseAt - latestSpent * 1.2) / (latestSpent * 1.2)) * 100
                    : null
                return (
                  <div key={heldKey} className="space-y-1">
                    <div className="flex justify-between items-center gap-2">
                    <span className="text-[9px] font-mono text-zinc-300 truncate">
                      {held}
                      {engineState && <span className="ml-1 text-zinc-600">{engineState}</span>}
                      {isArmed && <span className="ml-1 text-emerald-400">◆</span>}
                    </span>
                    {isUnpriced ? (
                      <span className="text-[10px] font-mono text-zinc-500">PARKED</span>
                    ) : (
                      <span
                        className={`text-[10px] font-mono tabular-nums ${
                          (p.pnl_pct ?? 0) >= 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {(p.pnl_pct ?? 0) >= 0 ? '+' : ''}
                        {(p.pnl_pct ?? 0).toFixed(1)}%
                      </span>
                    )}
                    </div>
                    {latestRecv > 0 && (
                      <div className="rounded border border-zinc-800/60 bg-zinc-950/60 px-1.5 py-1 space-y-0.5 text-[8px] font-mono">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-zinc-500 tracking-[0.12em] uppercase">
                            Latest Position
                          </span>
                          <span className="tabular-nums text-cyan-300 truncate">
                            {latestSpent > 0 ? `${fmtRawAmount(latestSpent)} ${srcLeg} ` : ''}
                            <span className="text-zinc-700">→</span> {fmtRawAmount(latestRecv)}{' '}
                            {heldLeg}
                            {latestSpent <= 0 && (
                              <span className="text-zinc-600"> · spend not recorded</span>
                            )}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-zinc-500 tracking-[0.12em] uppercase">
                            Reverse position
                          </span>
                          <span
                            className={`tabular-nums font-bold ${
                              reversePct == null
                                ? 'text-zinc-500'
                                : reversePct >= 0
                                  ? 'text-emerald-400'
                                  : 'text-red-400'
                            }`}
                          >
                            {reverseAt > 0 ? `${fmtRawAmount(reverseAt)} ${srcLeg}` : '—'}
                            {reversePct != null
                              ? ` (${reversePct >= 0 ? '+' : ''}${reversePct.toFixed(2)}%)`
                              : ''}
                          </span>
                        </div>
                        {latestSpent > 0 && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-zinc-500 tracking-[0.12em] uppercase">
                              Swap-back target
                            </span>
                            <span className="tabular-nums text-zinc-400">
                              ≥ {fmtRawAmount(latestSpent * 1.2)} {srcLeg} (+20%)
                              {toGo != null ? ` · ${toGo >= 0 ? '+' : ''}${toGo.toFixed(1)}%` : ''}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
              <div className="flex justify-between border-t border-zinc-800/50 pt-1.5">
                <span className="text-[9px] font-mono text-zinc-500">Pile XRP Worth (Σ)</span>
                <span className="text-[10px] font-mono text-cyan-400 tabular-nums">
                  {positions.reduce((acc, p) => acc + (p.xrp_equivalent ?? 0), 0)
                    .toLocaleString(undefined, { maximumFractionDigits: 4 })}{' '}
                  XRP
                </span>
              </div>
            </div>
          )}
        </div>
      ))}

      {/* ── Events Tab ──────────────────────────────────────────────────── */}
      {activeTab === 'events' && events && (
        <div className="space-y-1.5">
          {events.length === 0 ? (
            <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-4 text-center">
              <span className="text-[9px] font-mono text-zinc-600">
                No recent events
              </span>
            </div>
          ) : (
            events.map((event) => (
              <div
                key={event.id}
                className={`border rounded-lg p-2.5 ${eventTypeStyle(event.type)}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[8px] font-mono opacity-70">
                    {event.type.replace('_', ' ')}
                  </span>
                  <span className="text-[8px] font-mono text-zinc-500">
                    {formatTime(event.timestamp)}
                  </span>
                </div>
                <p className="text-[9px] font-mono leading-relaxed">
                  {event.description}
                </p>
                <div className="flex items-center gap-3 mt-1.5">
                  {event.assetPair && (
                    <span className="text-[8px] font-mono text-zinc-500">
                      {event.assetPair}
                    </span>
                  )}
                  {event.profit !== undefined && (
                    <span className={`text-[8px] font-mono tabular-nums ${
                      event.profit >= 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}>
                      {event.profit >= 0 ? '+' : ''}
                      {event.profit.toFixed(4)} XRP
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ── Comms Tab ───────────────────────────────────────────────────── */}
      {activeTab === 'comms' && comms && (
        <div className="space-y-1.5">
          {comms.length === 0 ? (
            <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-4 text-center">
              <span className="text-[9px] font-mono text-zinc-600">
                No comms messages
              </span>
            </div>
          ) : (
            comms.map((msg) => (
              <div
                key={msg.id}
                className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-2.5"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[8px] font-mono uppercase tracking-wider ${
                      commsLevelStyle(msg.level)
                    }`}>
                      {msg.level}
                    </span>
                    {msg.rule && (
                      <span className="text-[8px] font-mono text-zinc-600
                                       px-1 py-0.5 rounded bg-zinc-900/60
                                       border border-zinc-800/40">
                        {msg.rule}
                      </span>
                    )}
                  </div>
                  <span className="text-[8px] font-mono text-zinc-500">
                    {formatTime(msg.timestamp)}
                  </span>
                </div>
                <p className="text-[9px] font-mono text-zinc-400 leading-relaxed">
                  {msg.message}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {/* ── Positions Tab — ENGINE WATCH BOOK (ring truth) — THE single
             active-positions list on this tab ────────────────────────────── */}
      {activeTab === 'opportunities' &&
        ((mptOpportunities ?? []).length > 0 || enginePositions.length > 0) && (
        <div className="flex flex-col gap-2">
          {/* THE one injection portal — one screen: pick legs → live quote →
              position preview → hold 3s. Operator-sized raw units (pile truth). */}
          {onOpenInjection && (
            <button
              onClick={onOpenInjection}
              title="One screen: pick legs, live pool quote, position preview, hold 3s"
              className="w-full py-2.5 rounded-lg border border-cyan-700/50 font-mono text-[10px]
                         uppercase tracking-widest bg-cyan-950/40 text-cyan-300
                         hover:bg-cyan-900/40 hover:border-cyan-500/60
                         hover:shadow-[0_0_16px_rgba(34,211,238,0.2)] transition-all"
            >
              ⚡ Injection Portal
              <span className="block text-[8px] text-cyan-500/80 tracking-wide mt-0.5">
                meme → meme · operator-sized raw units
              </span>
            </button>
          )}

          {/* Part C: seeding coverage — the tracked-position set vs the pair
              set with swap-history basis; BOTH sides grow as the injection
              portal adds new pairs, so this is the live coverage gauge. */}
          {mptSummary && flipFlopStatus != null && (
            <div className="flex items-center justify-between px-1">
              <span className="text-[8px] font-mono text-zinc-500 uppercase tracking-wider">
                Pairs seeded
              </span>
              <span className="text-[9px] font-mono text-cyan-400 tabular-nums">
                {mptSummary.total_positions} / {flipFlopStatus.pairsTracked} pairs · {flipFlopStatus.swapsLoaded} swaps
              </span>
            </div>
          )}
          {/* ── ACTIVE POSITIONS — ENGINE WATCH BOOK (2026-10-25) ──────────
              One card per FlipFlopEvaluator live run — the SAME source and
              membership as the Outer Ring (dedup by pairKey in
              enginePositions), so this list, its count and its arm
              semantics match the ring nodes 1:1. Rendering order is the
              2026-11-04 action-first sort (armed first, profit-led inside
              each tier) so the flop-ready cards always lead. */}
          {flipFlopStatus != null && (
            <div className="rounded-lg border border-zinc-800/50 bg-zinc-950/70 p-2">
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-[9px] font-mono text-zinc-300 uppercase tracking-wider">
                  ◆ Active Positions — Engine Watch Book
                </span>
                <span className="text-[9px] font-mono text-cyan-400 tabular-nums">
                  {enginePositions.length} nodes ·{' '}
                  {enginePositions.filter((p) => p.armed).length} ARMED
                </span>
              </div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[8px] font-mono text-zinc-600 uppercase tracking-wider">
                  flipflop-status · same truth as the outer ring
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[8px] font-mono text-amber-400/90 tabular-nums">
                    arm at +{(((flipFlopStatus.minProfitLock - 1) * 100)).toFixed(1)}%
                  </span>
                  {/* §43: one pass arms every unwatched-but-seedable run —
                      each seed is the run's own legs through §23 register. */}
                  {armAllTargets.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void armAllUnwatched()}
                      disabled={armAllRunning}
                      title={
                        armAllRunning
                          ? `Arming ${armAllDone}/${armAllTargets.length} — seeding each unwatched run's matrix pile row from its own legs…`
                          : `One pass: seed the matrix watch book for all ${armAllTargets.length} unwatched runs (${armAllTargets
                              .map((t) => t.body.pairKey)
                              .join(', ')}) — each from its own run legs, no new capital`
                      }
                      className="text-[8px] font-mono px-1.5 py-0.5 rounded border border-amber-800/50 bg-amber-950/20 text-amber-500 hover:bg-amber-900/30 hover:text-amber-400 disabled:opacity-40 disabled:cursor-wait tabular-nums"
                    >
                      {armAllRunning
                        ? `◌ ARMING ${armAllDone}/${armAllTargets.length}`
                        : `◌ WATCH ALL (${armAllTargets.length})`}
                    </button>
                  )}
                </div>
              </div>
              {enginePositions.length === 0 ? (
                <div className="text-center py-2 text-[9px] font-mono text-zinc-600">
                  Engine watch book empty · 0 nodes — the ring will mirror this
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[360px] overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-800">
                  {enginePositions.map((p, idx) => {
                    const priced = p.ratio > 0
                    const gross = priced ? p.grossProfitPercent : null
                    const armPct = (flipFlopStatus.minProfitLock - 1) * 100
                    // §41 look-parity row fields (2026-11-12 §42 operator
                    // ruling): arrow titles on meme names, the engine's own
                    // gross % (park-at-neutral colors), ARMED violet pulse /
                    // WATCH zinc chips, matrix ● WATCHED / ◌ NO WATCH dot,
                    // pile ≈ XRP + run age — and the §31 FFE recipe box
                    // augmented with the bot-card extras (SWAPPED IN, ARM
                    // LINE +Δ, peak/pullback) so the radar look costs nothing.
                    const rowKey = (p.pairKey ?? '').trim() || `ffe-${idx}`
                    const halves = (p.pairKey ?? '').split('→')
                    const srcName = nameLeg(halves[0]?.split('-')[0])
                    const tgtName = nameLeg(halves[1]?.split('-')[0])
                    const runKey = ffeRunKey(p.pairKey ?? '')
                    const watched = runKey != null && ffeWatchedKeys.has(runKey)
                    const armEntry = runKey != null ? matrixArmState[runKey] : undefined
                    const seedBody = watched ? undefined : matrixSeedBodyOf(p)
                    const ageSecs =
                      p.lastEvaluatedEpochMs != null && p.lastEvaluatedEpochMs > 0
                        ? Math.max(0, Math.floor((Date.now() - p.lastEvaluatedEpochMs) / 1000))
                        : null
                    const spentName = nameLeg(p.runSpentCurrency ?? '')
                    const heldName = nameLeg(p.runRecvCurrency ?? '')
                    const backName = nameLeg(p.reverseCurrency ?? p.runSpentCurrency ?? '')
                    return (
                      <div
                        key={rowKey}
                        className="bg-zinc-900/60 border border-violet-900/30 rounded p-2 space-y-1"
                      >
                        {/* §41 title row — arrow form, meme names only */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-zinc-200 truncate">
                            {srcName} <span className="text-zinc-600">→</span> {tgtName}
                          </span>
                          <span
                            className={`shrink-0 text-[11px] font-mono tabular-nums font-bold ${grossCls(gross)}`}
                          >
                            {fmtPct(gross)}
                          </span>
                        </div>
                        {/* §41 chip row — flop state + matrix watch dot,
                            pile ≈ XRP + run age on the right; PARKED keeps
                            the bot page's unpriced feed-gap honesty in the
                            radar chip family */}
                        <div className="flex items-center justify-between gap-2 text-[9px] font-mono">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`shrink-0 px-1.5 py-0.5 rounded border ${
                                p.armed
                                  ? 'text-violet-300 bg-violet-950/30 border-violet-900/50 animate-pulse'
                                  : 'text-zinc-500 bg-zinc-800/60 border-zinc-700/60'
                              }`}
                            >
                              {p.armed ? 'ARMED' : priced ? 'WATCH' : 'PARKED'}
                            </span>
                            {watched || armEntry?.status === 'armed' ? (
                              <span
                                className="shrink-0 tracking-[0.1em] text-emerald-500"
                                title="Rotation watch armed in asset_rotation_matrix (principal > 0) — survives restarts, stages the flop payload"
                              >
                                ● WATCHED
                              </span>
                            ) : seedBody ? (
                              /* §43 operator-armed watch seed — the run's own
                                 legs through §23 register; no capital moves. */
                              <button
                                type="button"
                                onClick={() => void armRunWatch(p)}
                                disabled={armEntry?.status === 'pending'}
                                title={
                                  armEntry?.status === 'pending'
                                    ? 'Arming — seeding the asset_rotation_matrix pile row for this run…'
                                    : armEntry?.status === 'failed'
                                      ? `Retry watch arm — last attempt: ${armEntry.error ?? 'unknown error'}`
                                      : `Seed the matrix watch book from THIS run's own legs — anchor ${fmtAmount(seedBody.anchorRatio)} (spent ${fmtAmount(p.runSpentAmount ?? 0)} ${spentName} → pile ${fmtAmount(seedBody.deliveredAmount)} ${heldName}); no new capital, flop staging restart-durable`
                                }
                                className="shrink-0 tracking-[0.1em] px-1 py-0.5 -my-0.5 rounded border border-amber-800/40 bg-amber-950/20 text-amber-500 hover:bg-amber-900/30 hover:text-amber-400 disabled:opacity-40 disabled:cursor-wait"
                              >
                                {armEntry?.status === 'pending'
                                  ? '◌ ARMING…'
                                  : armEntry?.status === 'failed'
                                    ? '◌ RETRY'
                                    : '◌ WATCH'}
                              </button>
                            ) : (
                              <span
                                className="shrink-0 tracking-[0.1em] text-amber-500"
                                title="No matrix pile in this orientation — flop staging not seeded for this run"
                              >
                                ◌ NO WATCH
                              </span>
                            )}
                          </div>
                          <span className="text-zinc-500 tabular-nums truncate">
                            pile ≈ {fmtAmount(p.heldXrpValue)} XRP · age {fmtSecs(ageSecs)}
                          </span>
                        </div>

                        {/* §41 violet recipe box augmented (operator §42
                            ruling: radar look + keep the extras): SWAPPED IN
                            / FFE RUN held leg / flop-back swap-back estimate
                            / ARM LINE +Δ / peak · pullback. Rows without run
                            legs skip the box (radar-verbatim gate). */}
                        {(p.runRecvAmount ?? 0) > 0 || (p.reverseAmount ?? 0) > 0 ? (
                          <div className="rounded border border-violet-900/40 bg-violet-950/20 px-1.5 py-1 space-y-0.5 text-[9px] font-mono">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-zinc-500 tracking-[0.12em] uppercase">
                                Swapped in
                              </span>
                              <span className="truncate tabular-nums text-cyan-300">
                                {(p.runSpentAmount ?? 0) > 0
                                  ? `${fmtAmount(p.runSpentAmount)} ${spentName}`
                                  : '—'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-zinc-500 tracking-[0.12em] uppercase">
                                FFE RUN{p.runSwapCount > 1 ? ` ×${p.runSwapCount}` : ''}
                              </span>
                              <span className="truncate tabular-nums text-cyan-300">
                                {(p.runRecvAmount ?? 0) > 0
                                  ? `${fmtAmount(p.runRecvAmount)} ${heldName} held`
                                  : '—'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-zinc-500 tracking-[0.12em] uppercase">
                                {p.armed ? 'Flop ready — swap back' : 'Swap back @ live ratio'}
                              </span>
                              <span className="truncate tabular-nums font-bold text-violet-300">
                                {(p.reverseAmount ?? 0) > 0
                                  ? `≈ ${fmtAmount(p.reverseAmount)} ${backName}`
                                  : '—'}
                                {typeof gross === 'number' && Number.isFinite(gross)
                                  ? ` (${gross >= 0 ? '+' : ''}${gross.toFixed(2)}%)`
                                  : ''}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-zinc-500 tracking-[0.12em] uppercase">
                                Arm line
                              </span>
                              <span className="truncate tabular-nums text-amber-400/80">
                                +{armPct.toFixed(1)}%
                                {gross != null
                                  ? ` · Δ ${gross - armPct >= 0 ? '+' : ''}${(gross - armPct).toFixed(1)}%`
                                  : ''}
                              </span>
                            </div>
                            {p.peakRatio > 0 && (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-zinc-500 tracking-[0.12em] uppercase">
                                  Peak · pullback
                                </span>
                                <span className="truncate tabular-nums text-zinc-500">
                                  peak {fmtAmount(p.peakRatio)} · pull {p.pullbackFromPeak.toFixed(1)}%
                                </span>
                              </div>
                            )}
                          </div>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {/* ── Empty state when no data ────────────────────────────────────── */}
      {!metrics && !events && !comms && (!mptOpportunities || mptOpportunities.length === 0) && (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-2">
            <div className="w-2 h-2 rounded-full bg-zinc-700 mx-auto animate-pulse" />
            <p className="text-[9px] font-mono text-zinc-600">
              Awaiting telemetry...
            </p>
          </div>
        </div>
      )}

      {/* ── Footer note ─────────────────────────────────────────────────── */}
      <div className="mt-auto pt-2 px-1">
        <p className="text-[8px] font-mono text-zinc-600 leading-relaxed">
          Live telemetry from bot engine. Events and comms stream in real-time.
        </p>
      </div>
    </div>
  )
}
// ── Flop-state sort vocabulary (2026-11-04 operator ruling, §42-retained) ───
// The 2026-11-12 §42 re-skin retired the UnifiedPositionCard skeleton, its
// HudLegRow rows and the HUD_CARD_STATUS_CHIP glyph set (armed emerald-glow /
// watching sky-glow / parked slate) — the Engine Watch Book cards now render
// the Radar §41 Bot-Book anatomy (RightHudPanel_R parity: violet frame,
// arrow titles, ARMED violet pulse / WATCH zinc chips, matrix ● WATCHED /
// ◌ NO WATCH dot, pile ≈ + age, augmented FFE recipe box). HudCardStatus +
// HUD_CARD_STATUS_TIER below stay: the armed-first card ordering is the
// operator's 2026-11-04 ruling, re-affirmed in the §42 look-parity ruling.

type HudCardStatus = 'armed' | 'watching' | 'parked'

// Sort tier for the action-first card lists (2026-11-04 operator ruling):
// ARMED (the flop swap is crossable now) always leads, WATCHING queues,
// PARKED sinks.
const HUD_CARD_STATUS_TIER: Record<HudCardStatus, number> = {
  armed: 0,
  watching: 1,
  parked: 2,
}

// (§42 retirement, 2026-11-12: the UnifiedPositionCard skeleton + HudLegRow
// rows are gone — the Engine Watch Book cards render the Radar §41 Bot-Book
// anatomy inline; the HUD_CARD_STATUS_TIER record above stays armed-first.)