'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'

/** One manual-wallet swap payload from trading-myxrpl's durable store. */
interface PendingPosition {
  pairKey: string
  sourceAsset: string
  targetAsset: string
  amount?: number
  profitMultiplier?: number
  peakRatio?: number
  ageSeconds?: number
  timestamp?: number
  pushed?: boolean
  xamanUuid?: string
  signUrl?: string
}

/** One live tracked swap position from the Java MPT table via /api/mpt —
 *  row-shape mirrors the Radar page's MptPosition (page.tsx), same upstream
 *  the canvas circles read. 2026-10-21 right-drawer re-source. */
interface MptLivePosition {
  asset: string
  issuer: string
  balance: number
  xrp_equivalent: number | null
  entry_price_xrp: number | null
  current_price_xrp: number | null
  pnl_pct: number | null
  pair_key?: string
  state?: string
  target_asset?: string
  target_issuer?: string
  wallet?: string
  peak_ratio?: number
  pullback_from_peak?: number
  live_pool_depth?: number
  // Latest Position legs (operator full-pile-reset ruling 2026-10-24):
  // recv_amount = delivered target pile; spent_amount = source units the
  // latest injection spent (0 on legacy rows until their next injection).
  recv_amount?: number
  spent_amount?: number
  // Reciprocal-collapse key (2026-11-06 "latest one on the go" ruling) —
  // epoch millis on the live /api/mpt row (wire-verified Nov 6, 2026);
  // comparator reads it with `?? 0` fallbacks.
  last_updated?: number
}

/** One flop-back watch run from GET /api/trading-bot/flipflop-status —
 *  the FlipFlopEvaluator watch book (Bot-Page parity). Leg codes arrive in
 *  wire form (40-hex for nonstandard tokens, plain 3-char/ASCII otherwise);
 *  `ffeRunKey`/`nameLeg` decode them. 2026-11-05 drawer FFE join; promoted
 *  to THE bot-book row source 2026-11-12 (operator re-source ruling — the
 *  drawer's bot list now IS this watch book, 1:1 with the bot page's
 *  Engine Watch Book). */
interface FfeRun {
  pairKey: string
  armed?: boolean
  grossProfitPercent?: number
  runSwapCount?: number
  runSpentCurrency?: string | null
  runSpentAmount?: number
  runRecvCurrency?: string | null
  runRecvAmount?: number
  // Issuer legs (wire-verified 2026-11-12): mirror the bot page's
  // FlipFlopPosition so the §43 WATCH seed prefers the typed issuers and
  // only falls back to the wire pairKey halves when absent.
  runSpentIssuer?: string | null
  runRecvIssuer?: string | null
  reverseAmount?: number | null
  reverseCurrency?: string | null
  // Engine pile truth (wire-verified 2026-11-12): the run's held value in
  // XRP and the epoch-ms of the engine's last evaluation pass (drives the
  // live age chip between the panel's 10s polls).
  heldXrpValue?: number
  lastEvaluatedEpochMs?: number
}

/** One advisory manual-book run from flipflop-status `manualBook.positions`
 *  (Option A, 2026-11-05) — the READ-ONLY engine-truth TRADING_WALLET watch
 *  (myxrpl ManualRotationEngine remains the sole manual-flop stager/ringer). */
interface ManualRun {
  pairKey: string
  book?: 'TRADING_WALLET'
  runSwapCount?: number
  runSpentCurrency?: string | null
  runSpentIssuer?: string | null
  runSpentAmount?: number
  runRecvCurrency?: string | null
  runRecvIssuer?: string | null
  runRecvAmount?: number
}

/** One canonical matrix row from GET /api/amm/positions (trading-myxrpl
 *  asset_rotation_matrix LATEST rows) — the durable rotation-watch truth the
 *  ManualRotationEngine re-arms from at boot (`principal > 0`). */
interface MatrixRow {
  pairKey: string
  principal?: number
  state?: string
}

/** "SOLO:rSOUL…4char" → "SOLO·…4char"; bare codes (XRP) pass through. */
const fmtAsset = (code: string): string => {
  if (!code) return '—'
  const colon = code.indexOf(':')
  const sepIdx = colon >= 0 ? colon : code.indexOf('|')
  if (sepIdx < 0) return code
  const cur = code.slice(0, sepIdx)
  const issuer = code.slice(sepIdx + 1)
  return issuer ? `${cur}·…${issuer.slice(-4)}` : cur
}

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

/** Live age between 10s polls; falls back to the engine snapshot. */
const fmtAge = (p: PendingPosition, nowMs: number): string => {
  let secs: number | null = null
  if (typeof p.timestamp === 'number' && p.timestamp > 0) {
    const tsMs = p.timestamp < 1e12 ? p.timestamp * 1000 : p.timestamp
    secs = Math.max(0, Math.floor((nowMs - tsMs) / 1000))
  } else if (typeof p.ageSeconds === 'number' && p.ageSeconds >= 0) {
    secs = p.ageSeconds
  }
  return fmtSecs(secs)
}

/** Compose "CUR:issuer" → fmtAsset short form; bare codes (XRP) pass through. */
const fmtPairLeg = (cur: string | undefined, iss: string | undefined | null): string =>
  iss ? fmtAsset(`${cur ?? ''}:${iss}`) : fmtAsset(cur ?? '')

// ── Engine-truth join helpers (2026-11-05 drawer re-source) ─────────────────

/** 40-hex wire currency code → readable text — AssetWhitelist.readablePair
 *  parity (2026-11-05 §29 spec): plain codes (XRP/SGB/404) pass through;
 *  40-hex decodes byte-wise and strips zero padding ("24 54 52 55 4D 50" →
 *  "$TRUMP"). Mirrors the Java hexToString idempotence. */
const readableCode = (code: string): string => {
  const t = (code ?? '').trim()
  if (!/^[0-9A-Fa-f]{40}$/.test(t)) return t
  let out = ''
  for (let i = 0; i < 40; i += 2) {
    out += String.fromCharCode(parseInt(t.slice(i, i + 2), 16))
  }
  return out.replace(/\u0000/g, '').trim() || t
}

/** Split any "CUR:issuer" / "CUR|issuer" compound (mirrors the page's
 *  shortPairLeg defense); bare codes pass through. */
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

/** flipflop wire pairKey "CODE-issuer→CODE-issuer" ("XRP-XRP") → canonical
 *  "SRC-TGT"; unparseable → null (the run is skipped, never faked). */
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

/** MPT tracked position → the canonical matrix row key of THIS row's
 *  orientation (source = asset / spent leg → target_asset / held leg) —
 *  the same orientation ManualRotationEngine.registerInjection seeds. */
const matrixKeyOf = (p: { asset: string; target_asset?: string }): string =>
  `${canonKey(p.asset)}-${canonKey(p.target_asset || p.asset)}`

/** Meme-name-only drawer legs (2026-11-06 operator ruling: "only show the
 *  meme name and not the r-addresses") — decodes 40-hex wire currency codes
 *  and strips CUR:issuer / CUR|issuer compounds down to the bare name.
 *  DISPLAY-ONLY: the injection portal's whitelist selector stays issuer-aware
 *  and the ledger keeps the full asset identity. */
const nameLeg = (code: string | undefined | null): string =>
  readableCode(bareCode(code ?? '')) || '—'

/** poolKey "A/B" → bare meme names ("MELANIA/rsqo1s…:…$TRUMP…" → "MELANIA / $TRUMP"). */
const poolLabel = (key: string | undefined | null): string =>
  (key ?? '—').split('/').map((leg) => nameLeg(leg)).join(' / ')

/** Signed 2dp percent; null-safe (unpriced / absent → '—'). */
const fmtPct = (pct: number | null | undefined): string =>
  typeof pct === 'number' && Number.isFinite(pct)
    ? `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`
    : '—'

/** PnL color — unpriced rows render neutral slate, never a fake red
 *  (mirrors the canvas' park-at-breakeven rule). */
const pnlCls = (p: MptLivePosition): string => {
  const pct = p.pnl_pct
  if (typeof pct !== 'number' || !Number.isFinite(pct) || !p.current_price_xrp) {
    return 'text-zinc-500'
  }
  return pct > 0 ? 'text-emerald-400' : pct < 0 ? 'text-red-400' : 'text-zinc-500'
}

/** Compact price — plain decimals in-band, exponent at the extremes; 0/null → '—'. */
const fmtPrice = (n: number | null | undefined): string => {
  if (typeof n !== 'number' || !Number.isFinite(n) || n === 0) return '—'
  if (n >= 1e6 || n < 1e-4) return n.toExponential(3)
  return n.toLocaleString('en-US', { maximumFractionDigits: 6 })
}

/** Engine gross-profit color (FfeRun economics) — same park-at-neutral
 *  rule as pnlCls: absent/zero → slate, never a fake red. */
const grossCls = (pct: number | null | undefined): string =>
  typeof pct === 'number' && Number.isFinite(pct)
    ? pct > 0 ? 'text-emerald-400' : pct < 0 ? 'text-red-400' : 'text-zinc-500'
    : 'text-zinc-500'

/** Props: `autoRotate` + `onToggleAutoRotate` — the 3D auto-orbit ⟳ chip:
 *  the Radar page owns the state, the panel only renders the chip on the
 *  "Position Monitor" line (2026-11-12 operator layout ruling — one row
 *  down from the drawer header, book suffix dropped for room). Guard-rendered
 *  like the bot page's RightHudPanel chip: no toggle handler passed → no
 *  chip. `topCircleCount` retired 2026-11-12 (bot-book re-source ruling):
 *  the bot list IS the engine watch book now — list, chip count and TOP
 *  circle read ONE feed, so the Oct-26 '-- on feed-gap' prop has no job
 *  left; feed gaps render the watch-book empty honesty line instead. */
export default function RightHudPanel({
  autoRotate,
  onToggleAutoRotate,
}: {
  autoRotate?: boolean
  onToggleAutoRotate?: () => void
}) {
  // ── Queue Management & Execution State ───────────────────────────────────
  const [isFlushing, setIsFlushing] = useState(false)
  const [globalMute, setGlobalMute] = useState(false)

  // Live pending-payload truth from the durable store on trading-myxrpl —
  // drives the demoted Pending Signature Bay below; lifecycle is
  // operator-controlled (bay clears via FLUSH or per-swap signing).
  const [payloads, setPayloads] = useState<PendingPosition[]>([])
  const pendingPayloads = payloads.length

  // Live tracked-position truth from the Java MPT table via the /api/mpt
  // proxy (trading-bot:8080/api/mpt/positions) — 2026-10-21 re-source: the
  // panel's primary list mirrors the canvas circles' instrument. Feed-down
  // keeps last-good data on screen and retries every 10s tick.
  const [positions, setPositions] = useState<MptLivePosition[]>([])
  const [positionFeedDown, setPositionFeedDown] = useState(false)

  // Live FFE watch book (FlipFlopEvaluator runs, Bot-Page parity) — per-run
  // legs, swap-back recipe and profit; 2026-11-05 drawer re-source.
  const [ffeRuns, setFfeRuns] = useState<FfeRun[]>([])

  // Advisory manual engine-watch runs (Option A, 2026-11-05): the READ-ONLY
  // TRADING_WALLET book from the same flipflop-status payload (manualBook).
  const [manualRuns, setManualRuns] = useState<ManualRun[]>([])

  // Live matrix truth (existing /api/amm/positions proxy → trading-myxrpl
  // asset_rotation_matrix LATEST rows): `principal > 0` is the durable
  // rotation-watch set ManualRotationEngine picks up at boot.
  const [matrixRows, setMatrixRows] = useState<MatrixRow[]>([])

  // ── §43 operator-armed watch seeding (2026-11-12) ────────────────────────
  // Per-run arm bookkeeping (canonical SRC-TGT run key → arm lifecycle) and
  // the WATCH ALL pass counter. Optimistic arms flip the dot the moment the
  // register acks `matrixSeeded: true`; the 10s matrix poll then confirms
  // durably. Same §23 register contract the settle-tail uses — zero new
  // capital, no injection.
  const [matrixArmState, setMatrixArmState] = useState<MatrixArmMap>({})
  const [armAllRunning, setArmAllRunning] = useState(false)
  const [armAllDone, setArmAllDone] = useState(0)

  // Manual book: the MPT TRADING_WALLET rows (2026-10-20 Option-B book
  // attribution), MOST-PROFITABLE-FIRST (pnl desc, as rendered);
  // PARKED/unpriced rows dock last (neutral, never a fake red).
  const pnlSortKey = (p: MptLivePosition): number =>
    typeof p.pnl_pct === 'number' && Number.isFinite(p.pnl_pct) && p.current_price_xrp
      ? p.pnl_pct
      : -Infinity
  const byPnlDesc = (a: MptLivePosition, b: MptLivePosition): number =>
    pnlSortKey(b) - pnlSortKey(a)
  const manualPositions = positions
    .filter((p) => p.wallet === 'TRADING_WALLET')
    .sort(byPnlDesc)

  // Bot book (2026-11-12 operator re-source ruling): THE ENGINE WATCH BOOK —
  // one row per FlipFlopEvaluator run from the same flipflop-status
  // `positions[]` the TOP circle and the bot page's Engine Watch Book render
  // (the /api/mpt MPT_RPN book rows retired: their entry-vs-now percentages
  // and tracker orientation were ManualPositionTracker truth, not the
  // engine's run truth — the two books diverged by construction and the
  // operator ruled the engine's own book wins). Empty/whitespace pairKeys
  // and exact duplicates drop (never a fake row); MOST-PROFITABLE-FIRST per
  // the drawer law (grossProfitPercent desc, engine order breaks ties). The
  // Oct-26 `topCircleCount` prop retires alongside: list and count are now
  // ONE feed.
  const botRuns: Array<{ run: FfeRun; key: string | null }> = useMemo(() => {
    const seen = new Set<string>()
    const rows: Array<{ run: FfeRun; key: string | null }> = []
    for (const run of ffeRuns) {
      const pairKey = (run.pairKey ?? '').trim()
      if (!pairKey || seen.has(pairKey)) continue
      seen.add(pairKey)
      rows.push({ run, key: ffeRunKey(pairKey) })
    }
    return rows.sort(
      (a, b) =>
        (b.run.grossProfitPercent ?? -Infinity) - (a.run.grossProfitPercent ?? -Infinity)
    )
  }, [ffeRuns])

  // Matrix watch join: a book row is WATCHED iff the ManualRotationEngine
  // holds a matching dash-key pile row (principal > 0) in THIS row's own
  // orientation — the durable watch that survives restarts and stages the
  // flop payload. Rows without it (pre-Oct-21 injections, legacy book rows)
  // render the amber NO-WATCH tag; re-injection through the portal is the
  // sanctioned seeding path (LATEST-ON hardening, 2026-11-05).
  const watchedKeys = useMemo(
    () =>
      new Set(matrixRows.filter((r) => (r.principal ?? 0) > 0).map((r) => (r.pairKey ?? '').trim())),
    [matrixRows]
  )

  // Engine-run watch join (2026-11-12): the canonical "SRC-TGT" set of the
  // durable matrix piles (principal > 0) — the same dash-key form ffeRunKey
  // produces, so an FFE bot run lights ● WATCHED only when THIS
  // orientation's pile row is actually seeded (restart-durable flop
  // staging), never on name proximity.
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

  // ── §43 operator-armed watch seeding (2026-11-12) ────────────────────────
  // POST /api/amm/watch → trading-myxrpl /api/rotation/register with the
  // run's own merged-leg basis; per-card dot arm + header WATCH ALL. No
  // toast props on this drawer — the dots/button labels carry the state.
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

  const armRowWatch = useCallback(
    async (run: FfeRun, runKey: string | null) => {
      const body = matrixSeedBodyOf(run)
      if (!runKey || !body) return
      setMatrixArmState((s) => ({ ...s, [runKey]: { status: 'pending' } }))
      const result = await armMatrixWatch(body)
      setMatrixArmState((s) => ({
        ...s,
        [runKey]: result.ok
          ? { status: 'armed' }
          : { status: 'failed', error: result.error ?? 'unknown error' },
      }))
    },
    [armMatrixWatch],
  )

  // Unwatched-but-seedable runs — the WATCH ALL roster (recomputed as arms
  // land, so a mid-pass failure leaves the rest re-armable in one click).
  const armAllTargets = useMemo(() => {
    const targets: Array<{ runKey: string; body: MatrixSeedBody }> = []
    for (const { run, key } of botRuns) {
      if (!key || ffeWatchedKeys.has(key)) continue
      if (matrixArmState[key]?.status === 'armed') continue
      const body = matrixSeedBodyOf(run)
      if (body) targets.push({ runKey: key, body })
    }
    return targets
  }, [botRuns, ffeWatchedKeys, matrixArmState])

  const armAllUnwatched = useCallback(async () => {
    if (armAllRunning || armAllTargets.length === 0) return
    setArmAllRunning(true)
    setArmAllDone(0)
    for (const { runKey, body } of armAllTargets) {
      setMatrixArmState((s) => ({ ...s, [runKey]: { status: 'pending' } }))
      const result = await armMatrixWatch(body)
      setMatrixArmState((s) => ({
        ...s,
        [runKey]: result.ok
          ? { status: 'armed' }
          : { status: 'failed', error: result.error ?? 'unknown error' },
      }))
      setArmAllDone((d) => d + 1)
      // Small spacing between seeds so the engine ack and the matrix poll
      // stay calm during the pass.
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    setArmAllRunning(false)
  }, [armAllRunning, armAllTargets, armMatrixWatch])

  // Drift strip source: matrix piles NO book row covers in EITHER
  // orientation (file-of-truth vs books really disagree). The books are the
  // MPT rows AND, since the 2026-11-12 bot-book re-source, the FFE engine
  // watch runs — a pile covered by the engine but not the tracker (or vice
  // versa) is book-truth, not drift. The matrix legitimately carries
  // reciprocal pile rows (a flop's flip legs re-seed the opposite
  // orientation — e.g. 404-TRUMP beside the book's $TRUMP/404), so
  // orientation-agnostic matching is the honest strip join; the strict
  // per-orientation call stays on the WATCHED/NO-WATCH dots above.
  const unorderedKey = (key: string): string => {
    const legs = key.split('-')
    return legs.length === 2 ? legs.slice().sort().join('~') : key
  }
  const bookKeys = useMemo(
    () => new Set(positions.map((p) => unorderedKey(matrixKeyOf(p)))),
    [positions]
  )
  const watchBookKeys = useMemo(
    () =>
      new Set(
        ffeRuns
          .map((r) => ffeRunKey(r.pairKey))
          .filter((k): k is string => k !== null)
          .map(unorderedKey)
      ),
    [ffeRuns]
  )
  const allBookKeys = useMemo(
    () => new Set([...bookKeys, ...watchBookKeys]),
    [bookKeys, watchBookKeys]
  )
  const unmatchedMatrixPiles = useMemo(
    () =>
      matrixRows.filter(
        (r) => (r.principal ?? 0) > 0 && !allBookKeys.has(unorderedKey((r.pairKey ?? '').trim()))
      ),
    [matrixRows, allBookKeys]
  )

  // Reciprocal collapse (2026-11-06 operator ruling: "we should only have
  // the latest one on the go") — ONE node per pool in the manual book list.
  // Rows of the same unordered pool render only the NEWEST tracked swap
  // (max last_updated); the mirrored twin(s) surface as a "+N mirrored"
  // chip on the surviving row. Ledger truth stays whole: the drift strip
  // (allBookKeys above) and the matrix WATCH join read the UNCOLLAPSED
  // positions list — a collapsed twin still covers its matrix pile. The bot
  // book never needs it (2026-11-12 re-source): engine runs are already ONE
  // row per pairKey.
  const collapseReciprocal = (
    rows: MptLivePosition[]
  ): { pooled: MptLivePosition[]; hidden: Map<string, number> } => {
    const latest = new Map<string, MptLivePosition>()
    const hidden = new Map<string, number>()
    for (const p of rows) {
      const poolKey = unorderedKey(matrixKeyOf(p))
      hidden.set(poolKey, (hidden.get(poolKey) ?? 0) + 1)
      const cur = latest.get(poolKey)
      if (!cur || (p.last_updated ?? 0) > (cur.last_updated ?? 0)) latest.set(poolKey, p)
    }
    return { pooled: [...latest.values()].sort(byPnlDesc), hidden }
  }
  const manualPool = collapseReciprocal(manualPositions)
  const hiddenSum = (pool: { pooled: MptLivePosition[]; hidden: Map<string, number> }): number => {
    let total = 0
    for (const v of pool.hidden.values()) total += v
    return total - pool.pooled.length
  }
  const manualHidden = hiddenSum(manualPool)

  // ── Advisory engine watch join (Option A, 2026-11-05) ──────────────────
  // flipflop-status `manualBook.positions` = the TRADING_WALLET ledger-truth
  // runs mirrored READ-ONLY from the FlipFlopEvaluator (the myxrpl
  // ManualRotationEngine remains the sole manual-flop stager/ringer). Runs
  // key by the canonical "SRC-TGT" of the run's own legs (spent→recv), so a
  // manual-book MPT row's own orientation (matrixKeyOf) joins its engine
  // watch when one exists — and runs WITHOUT a book counterpart surface in
  // the amber strip below (engine sees a pile the books miss: drift truth).
  const manualRunByKey = useMemo(() => {
    const map = new Map<string, ManualRun>()
    for (const run of manualRuns) {
      const src = canonKey(run.runSpentCurrency ?? '')
      const tgt = canonKey(run.runRecvCurrency ?? '')
      if (src && tgt) map.set(`${src}-${tgt}`, run)
    }
    return map
  }, [manualRuns])
  const unbookedManualRuns = useMemo(
    () =>
      manualRunByKey.size === 0
        ? []
        : [...manualRunByKey.entries()].filter(
            ([key]) => !bookKeys.has(unorderedKey(key))
          ).map(([, run]) => run),
    [manualRunByKey, bookKeys]
  )

  // Ticks once per second so position ages stay honest between polls.
  const [nowTick, setNowTick] = useState(() => Date.now())

  // ── Live truth sync: durable pending list + shared mute flag ────────────
  // Polls trading-myxrpl through the thin dashboard proxies: GET
  // /api/manual/pending re-reads the durable truth file every 10s, and the
  // one-shot /api/shared/mute-state fetch reconciles the toggle with the
  // bot-shared mute_state.json instead of local-only component state.
  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false

    const sync = async () => {
      try {
        const res = await fetch('/api/manual/pending', {
          signal: controller.signal,
          cache: 'no-store',
        })
        if (res.ok && !cancelled) {
          const data = await res.json()
          if (Array.isArray(data?.payloads)) {
            setPayloads(data.payloads as PendingPosition[])
          }
        }
      } catch {
        // transient — next tick retries
      }

      // Live MPT books (same upstream the canvas circles read). The proxy
      // answers 500 {positions: []} when trading-bot is unreachable.
      try {
        const mptRes = await fetch('/api/mpt', {
          signal: controller.signal,
          cache: 'no-store',
        })
        if (mptRes.ok && !cancelled) {
          const mptData = await mptRes.json()
          if (Array.isArray(mptData?.positions)) {
            setPositions(mptData.positions as MptLivePosition[])
            setPositionFeedDown(false)
          }
        } else if (!cancelled) {
          setPositionFeedDown(true)
        }
      } catch {
        // transient — keep last-good positions; retry on the next tick
        if (!cancelled) setPositionFeedDown(true)
      }

      // FFE watch book (Bot-Page parity): the FlipFlopEvaluator runs that
      // drive the TOP circle — per-run legs + swap-back recipe the bot-book
      // rows join (best-effort; unjoined rows render book truth only).
      try {
        const ffRes = await fetch('/api/trading-bot/flipflop-status', {
          signal: controller.signal,
          cache: 'no-store',
        })
        if (ffRes.ok && !cancelled) {
          const ffData = await ffRes.json()
          if (Array.isArray(ffData?.positions)) {
            setFfeRuns(ffData.positions as FfeRun[])
          }
          if (ffData?.manualBook && Array.isArray(ffData.manualBook.positions)) {
            setManualRuns(ffData.manualBook.positions as ManualRun[])
          } else if (!cancelled) {
            setManualRuns([])
          }
        }
      } catch {
        // transient — keep last-good runs; retry on the next tick
      }

      // Matrix watch truth (existing /api/amm/positions proxy →
      // trading-myxrpl asset_rotation_matrix LATEST rows): principal > 0 is
      // the durable rotation-watch set ManualRotationEngine re-arms from.
      try {
        const mxRes = await fetch('/api/amm/positions', {
          signal: controller.signal,
          cache: 'no-store',
        })
        if (mxRes.ok && !cancelled) {
          const mxData = await mxRes.json()
          if (Array.isArray(mxData?.positions)) {
            setMatrixRows(mxData.positions as MatrixRow[])
          }
        }
      } catch {
        // transient — keep last-good matrix rows; retry on the next tick
      }
    }

    ;(async () => {
      try {
        const res = await fetch('/api/shared/mute-state', {
          signal: controller.signal,
          cache: 'no-store',
        })
        if (res.ok && !cancelled) {
          const data = await res.json()
          if (typeof data?.isMuted === 'boolean') setGlobalMute(data.isMuted)
        }
      } catch {
        // mute flag stays false on failure
      }
    })()

    sync()
    const timer = setInterval(sync, 10_000)
    const tick = setInterval(() => setNowTick(Date.now()), 1_000)

    return () => {
      cancelled = true
      controller.abort()
      clearInterval(timer)
      clearInterval(tick)
    }
  }, [])

  // ── Flush the Payload Bay ────────────────────────────────────────────────
  const handleFlushXamanQueue = async () => {
    setIsFlushing(true)
    try {
      const res = await fetch('/api/xaman/flush-pending', { method: 'POST' })
      if (res.ok) {
        setPayloads([])
      }
    } catch {
      // Handle error gracefully
    } finally {
      setTimeout(() => setIsFlushing(false), 1000)
    }
  }

  // ── Toggle Global Mute ───────────────────────────────────────────────────
  const handleToggleMute = async () => {
    const nextState = !globalMute
    setGlobalMute(nextState)
    try {
      await fetch('/api/shared/mute-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ muted: nextState }),
      })
    } catch {
      setGlobalMute(!nextState)
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-3 h-full overflow-y-auto pl-1
                    scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent">
      
      {/* ── Header ────────────────────────────────────────────────────────
          ⟳ Orbit chip lives HERE, on the Position Monitor line (2026-11-12
          operator layout ruling: moved one row down from the drawer header,
          "· TRADING_WALLET" dropped off for room — same chip classes as the
          bot page's RightHudPanel toggle; the page owns the auto-rotate
          state, the panel is render-only). */}
      <div className="flex items-center justify-between gap-2 px-1 pt-1 mb-1">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-1.5 h-1.5 rounded-full bg-cyan-400
                          shadow-[0_0_6px_rgba(34,211,238,0.5)]" />
          <span className="text-[11px] font-mono text-cyan-400/80
                           tracking-[0.15em] uppercase">
            Position Monitor
          </span>
        </div>
        {onToggleAutoRotate ? (
          <button
            type="button"
            onClick={onToggleAutoRotate}
            title={
              autoRotate
                ? 'Auto-orbit: ON — click to pause the spin'
                : 'Auto-orbit: OFF — click to resume the spin'
            }
            className={`text-[9px] font-mono tracking-wider uppercase px-2 py-0.5 rounded border transition-colors ${
              autoRotate
                ? 'text-cyan-300 border-cyan-800/50 bg-cyan-950/30 hover:bg-cyan-950/60'
                : 'text-zinc-500 border-zinc-800/60 bg-zinc-950/40 hover:text-zinc-300 hover:border-zinc-700'
            }`}
          >
            ⟳ Orbit {autoRotate ? 'ON' : 'OFF'}
          </button>
        ) : null}
      </div>

      {/* ── Active Swap Positions (both books, live) ───────────────────────
          Manual book: the MPT TRADING_WALLET rows (2026-10-21 re-source) —
          the BOTTOM-circle mirror. Bot book (2026-11-12 operator re-source
          ruling): THE ENGINE WATCH BOOK — one row per FlipFlopEvaluator run
          from the same flipflop-status feed the TOP circle renders, 1:1 with
          the bot page's Engine Watch Book (the /api/mpt MPT_RPN book rows
          retired — the FFE run's own legs, gross-profit economics and arm
          state are the engine's truth; the old rows' entry-vs-now tracker
          percentages and MPT orientation never matched them, by design).
          Both books MOST-PROFITABLE-FIRST; manual rows keep the pile legs +
          matrix WATCH dots, engine rows carry legs/recipe/pile/age. The
          staged Xaman bay stays demoted below. */}
      <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-3">
        <div className="flex items-center justify-between border-b border-zinc-800/60 pb-2">
          <span className="text-[11px] font-mono text-cyan-400 tracking-wider uppercase font-semibold">
            Active Swap Positions
          </span>
          <span className={`text-[12px] font-mono tabular-nums font-bold ${
            positions.length + botRuns.length > 0 ? 'text-cyan-400' : 'text-zinc-600'
          }`}>
            {positions.length + botRuns.length}
          </span>
        </div>

        {positions.length === 0 && botRuns.length === 0 ? (
          <div className="py-5 text-center space-y-1">
            <div className="text-[11px] font-mono text-zinc-500 tracking-[0.2em] uppercase">
              {positionFeedDown ? '⟲ Feed Retry' : '◇ No Tracked Positions'}
            </div>
            <div className="text-[9px] font-mono text-zinc-600 leading-relaxed">
              {positionFeedDown
                ? 'MPT feed unreachable — last-good retained, retrying every 10s.'
                : 'Both books clear — no MPT rows and no engine watch runs.'}
            </div>
          </div>
        ) : (
          <div className="mt-2 space-y-2">
            {/* Manual book — BOTTOM-circle mirror */}
            <div className="flex items-center justify-between pt-0.5">
              <span className="text-[9px] font-mono text-cyan-500/90 tracking-[0.15em] uppercase">
                Manual Wallet · TRADING_WALLET
              </span>
              <span className="text-[10px] font-mono tabular-nums text-cyan-400 font-bold">
                {manualPool.pooled.length}{manualHidden > 0 ? ` (+${manualHidden})` : ''}
              </span>
            </div>
            {manualPool.pooled.map((p, i) => {
              const key = p.pair_key ?? `${p.asset}-${i}`
              const unpriced = !p.current_price_xrp
              // Latest Position / Reverse position math (2026-10-24
              // full-pile-reset ruling): the tracked price is target-per-source
              // (recv-per-spent) ⇒ reverse = recv ÷ current. The spend is ONLY
              // the stored spent_amount — deriving it from a legacy entry ratio
              // would print garbage on pre-reset rows (blended anchor ≠ the
              // latest swap's ratio); those render "spend not recorded".
              const latestRecv = p.recv_amount ?? 0
              const latestSpent = p.spent_amount ?? 0
              const reverseAt = latestRecv > 0 && p.current_price_xrp
                ? latestRecv / p.current_price_xrp
                : 0
              const reversePct = reverseAt > 0 && latestSpent > 0
                ? ((reverseAt - latestSpent) / latestSpent) * 100
                : null
              const toGo = reverseAt > 0 && latestSpent > 0
                ? ((reverseAt - latestSpent * 1.2) / (latestSpent * 1.2)) * 100
                : null
              const stateLabel = unpriced
                ? 'UNPRICED'
                : (p.state ?? 'ACTIVE').toUpperCase()
              const chipCls = unpriced
                ? 'text-zinc-400 bg-zinc-800/60 border-zinc-700/60'
                : p.state === 'TACTICAL_OVERRIDE'
                  ? 'text-amber-400 bg-amber-950/30 border-amber-900/50'
                  : p.state === 'DRAWDOWN'
                    ? 'text-red-400 bg-red-950/30 border-red-900/50'
                    : 'text-cyan-400 bg-cyan-950/40 border-cyan-900/50'
              const watched = watchedKeys.has(matrixKeyOf(p))
              // Mirror chip (2026-11-06): reciprocal twin rows on this same
              // pool collapse to the latest swap — count the hidden twins.
              const mirroredCount =
                (manualPool.hidden.get(unorderedKey(matrixKeyOf(p))) ?? 0) - 1
              return (
                <div key={key} className="bg-zinc-900/60 border border-zinc-800/60 rounded p-2 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-zinc-200 truncate">
                      {nameLeg(p.asset)} <span className="text-zinc-600">→</span> {nameLeg(p.target_asset ?? p.asset)}
                    </span>
                    <span className={`shrink-0 text-[11px] font-mono tabular-nums font-bold ${pnlCls(p)}`}>
                      {fmtPct(p.pnl_pct)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[9px] font-mono">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`shrink-0 px-1.5 py-0.5 rounded border ${chipCls}`}>
                        {stateLabel}
                      </span>
                      {/* Matrix watch truth (2026-11-05): emerald = the
                          ManualRotationEngine holds THIS pile's dash-key
                          row (principal > 0) — restart-durable; amber =
                          no matrix pile in this orientation (pre-Oct-21
                          injection / legacy row) — re-inject to seed. */}
                      <span
                        className={`shrink-0 tracking-[0.1em] ${watched ? 'text-emerald-500' : 'text-amber-500'}`}
                        title={
                          watched
                            ? 'Rotation watch armed in asset_rotation_matrix (principal > 0) — survives restarts, stages the flop payload'
                            : 'No matrix pile in this orientation — restart drops flop staging; re-inject to seed'
                        }
                      >
                        {watched ? '● WATCHED' : '◌ NO WATCH'}
                      </span>
                      {mirroredCount > 0 && (
                        <span
                          className="shrink-0 text-[8px] font-mono text-zinc-500 tracking-[0.08em]"
                          title="Reciprocal twin rows on this same pool collapsed to the latest swap — display only, ledger truth unchanged"
                        >
                          +{mirroredCount} mirrored
                        </span>
                      )}
                    </div>
                    <span className="text-zinc-500 tabular-nums truncate">
                      {fmtPrice(p.entry_price_xrp)} <span className="text-zinc-700">→</span> {fmtPrice(p.current_price_xrp)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[9px] font-mono text-zinc-600">
                    <span className="tabular-nums">pile {fmtAmount(p.xrp_equivalent)} XRP</span>
                    <span className="truncate max-w-[60%]">{poolLabel(p.pair_key)}</span>
                  </div>

                  {/* ── Latest Position / Reverse position (2026-10-24
                      full-pile-reset ruling): the pair's latest injected
                      swap legs + the flip-back pile at the live ratio vs
                      the injected spend (+20% swap-back bar). Legacy rows
                      without recorded pile legs skip. */}
                  {latestRecv > 0 && (
                    <div className="rounded border border-zinc-800/60 bg-zinc-950/60 px-1.5 py-1 space-y-0.5 text-[9px] font-mono">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-zinc-500 tracking-[0.12em] uppercase">Latest Position</span>
                        <span className="tabular-nums text-cyan-300 truncate">
                          {latestSpent > 0
                            ? `${fmtAmount(latestSpent)} ${p.asset} `
                            : ''}
                          <span className="text-zinc-700">→</span> {fmtAmount(latestRecv)} {p.target_asset ?? ''}
                          {latestSpent <= 0 && <span className="text-zinc-600"> · spend not recorded</span>}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-zinc-500 tracking-[0.12em] uppercase">Reverse position</span>
                        <span className={`tabular-nums font-bold ${reversePct == null ? 'text-zinc-500' : reversePct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {fmtAmount(reverseAt)} {p.asset}
                          {reversePct != null ? ` (${reversePct >= 0 ? '+' : ''}${reversePct.toFixed(2)}%)` : ''}
                        </span>
                      </div>
                      {latestSpent > 0 && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-zinc-500 tracking-[0.12em] uppercase">Swap-back target</span>
                          <span className="tabular-nums text-zinc-400">
                            ≥ {fmtAmount(latestSpent * 1.2)} {p.asset} (+20%)
                            {toGo != null ? ` · ${toGo >= 0 ? '+' : ''}${toGo.toFixed(1)}%` : ''}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
            {manualPositions.length === 0 && (
              <div className="py-2 text-center text-[9px] font-mono text-zinc-600 leading-relaxed">
                No manual-wallet positions — inject a swap to grow the pile.
              </div>
            )}

            {/* Advisory engine-watch strip (Option A, 2026-11-05): TRADING_WALLET
                ledger-truth runs the FlipFlopEvaluator mirrors READ-ONLY from
                /api/trading-bot/flipflop-status manualBook — the pile the myxrpl
                ManualRotationEngine is actively watching/flop-ringing. ONLY runs
                with NO manual-book row list here (rows the books cover stay in
                the priced list above) — drift truth, never a duplicate row. */}
            {unbookedManualRuns.length > 0 && (
              <div className="pt-2 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-mono text-amber-400/90 tracking-[0.15em] uppercase">
                    Engine Watch · advisory
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-amber-300 font-bold">
                    {unbookedManualRuns.length}
                  </span>
                </div>
                {unbookedManualRuns.map((run) => (
                  <div key={run.pairKey} className="bg-amber-950/10 border border-amber-900/40 rounded p-2 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-zinc-200 truncate">
                        {nameLeg(run.runSpentCurrency)}
                        {' '}→ {' '}
                        {nameLeg(run.runRecvCurrency)}
                      </span>
                      <span className="shrink-0 text-[9px] font-mono text-amber-400 tracking-wider">
                        WATCH
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-500 tracking-[0.12em] uppercase">Pile held (engine truth)</span>
                      <span className="tabular-nums text-zinc-300">
                        {fmtAmount(run.runRecvAmount)} {canonKey(run.runRecvCurrency ?? '') || '—'}
                        {typeof run.runSwapCount === 'number' && run.runSwapCount > 0
                          ? ` · ${run.runSwapCount}-swap run`
                          : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-500 tracking-[0.12em] uppercase">Watch</span>
                      <span className="text-[9px] font-mono text-zinc-500 text-right leading-tight">
                        myxrpl rotation engine · flop rings Gotify · QR 5 min
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Bot book — THE ENGINE WATCH BOOK (2026-11-12 operator
                re-source ruling): one row per FlipFlopEvaluator run from the
                SAME flipflop-status feed the TOP circle renders — membership
                1:1 with the bot page's Engine Watch Book (the old /api/mpt
                MPT_RPN book diverged by construction: 22 collapsed tracker
                rows vs 41 engine runs, entry-vs-now economics vs the run's
                own swap-back economics). MOST-PROFITABLE-FIRST on the run's
                gross profit; per-row engine legs, swap-back recipe, pile
                value, arm state and the durable matrix WATCH dot. The
                2026-11-06 reciprocal collapse never applies here — engine
                runs are already one row per pairKey. */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[9px] font-mono text-violet-400/90 tracking-[0.15em] uppercase">
                Bot Book · FFE Watch
              </span>
              <div className="flex items-center gap-2">
                {/* §43: operator-armed watch seeding — one pass arms every
                    unwatched-but-seedable run from its own legs. */}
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
                <span className="text-[10px] font-mono tabular-nums text-violet-300 font-bold">
                  {botRuns.length} runs · TOP circle
                </span>
              </div>
            </div>
            {botRuns.map(({ run, key }) => {
              const rowKey = (run.pairKey ?? '').trim() || `ffe-${key ?? 'row'}`
              const halves = (run.pairKey ?? '').split('→')
              const srcName = nameLeg(halves[0]?.split('-')[0])
              const tgtName = nameLeg(halves[1]?.split('-')[0])
              const watched = key != null && ffeWatchedKeys.has(key)
              const armEntry = key != null ? matrixArmState[key] : undefined
              const seedBody = watched ? undefined : matrixSeedBodyOf(run)
              const ageSecs =
                run.lastEvaluatedEpochMs != null && run.lastEvaluatedEpochMs > 0
                  ? Math.max(0, Math.floor((nowTick - run.lastEvaluatedEpochMs) / 1000))
                  : null
              return (
                <div key={rowKey} className="bg-zinc-900/60 border border-violet-900/30 rounded p-2 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-zinc-200 truncate">
                      {srcName} <span className="text-zinc-600">→</span> {tgtName}
                    </span>
                    <span className={`shrink-0 text-[11px] font-mono tabular-nums font-bold ${grossCls(run.grossProfitPercent)}`}>
                      {fmtPct(run.grossProfitPercent)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[9px] font-mono">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`shrink-0 px-1.5 py-0.5 rounded border ${
                          run.armed
                            ? 'text-violet-300 bg-violet-950/30 border-violet-900/50 animate-pulse'
                            : 'text-zinc-500 bg-zinc-800/60 border-zinc-700/60'
                        }`}
                      >
                        {run.armed ? 'ARMED' : 'WATCH'}
                      </span>
                      {/* Matrix watch truth — same durable contract as the
                          manual rows but joined on the run's OWN canonical
                          legs: emerald = asset_rotation_matrix holds THIS
                          orientation's pile (principal > 0) — flop staging
                          restart-safe; amber = run not matrix-covered yet. */}
                      {watched || armEntry?.status === 'armed' ? (
                        <span
                          className="shrink-0 tracking-[0.1em] text-emerald-500"
                          title="Rotation watch armed in asset_rotation_matrix (principal > 0) — survives restarts, stages the flop payload"
                        >
                          ● WATCHED
                        </span>
                      ) : seedBody ? (
                        /* §43 operator-armed watch seed — the run's own legs
                           through §23 register; no capital moves. */
                        <button
                          type="button"
                          onClick={() => void armRowWatch(run, key)}
                          disabled={armEntry?.status === 'pending'}
                          title={
                            armEntry?.status === 'pending'
                              ? 'Arming — seeding the asset_rotation_matrix pile row for this run…'
                              : armEntry?.status === 'failed'
                                ? `Retry watch arm — last attempt: ${armEntry.error ?? 'unknown error'}`
                                : `Seed the matrix watch book from THIS run's own legs — anchor ${fmtAmount(seedBody.anchorRatio)} (spent ${fmtAmount(run.runSpentAmount ?? 0)} ${nameLeg(run.runSpentCurrency ?? '')} → pile ${fmtAmount(seedBody.deliveredAmount)} ${nameLeg(run.runRecvCurrency ?? '')}); no new capital, flop staging restart-durable`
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
                      pile ≈ {fmtAmount(run.heldXrpValue)} XRP · age {fmtSecs(ageSecs)}
                    </span>
                  </div>

                  {/* Engine-true legs + swap-back recipe (the §31 FFE box
                      promoted to row truth now the run IS the row): the held
                      pile of the run's latest leg, the flop-back estimate at
                      the live ratio, and the run's own gross economics. */}
                  {(run.runRecvAmount ?? 0) > 0 || (run.reverseAmount ?? 0) > 0 ? (
                    <div className="rounded border border-violet-900/40 bg-violet-950/20 px-1.5 py-1 space-y-0.5 text-[9px] font-mono">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-zinc-500 tracking-[0.12em] uppercase">
                          FFE RUN{run.runSwapCount != null && run.runSwapCount > 1 ? ` ×${run.runSwapCount}` : ''}
                        </span>
                        <span className="truncate tabular-nums text-cyan-300">
                          {(run.runRecvAmount ?? 0) > 0
                            ? `${fmtAmount(run.runRecvAmount)} ${nameLeg(run.runRecvCurrency ?? '')} held`
                            : '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-zinc-500 tracking-[0.12em] uppercase">
                          {run.armed ? 'Flop ready — swap back' : 'Swap back @ live ratio'}
                        </span>
                        <span className="truncate tabular-nums font-bold text-violet-300">
                          {(run.reverseAmount ?? 0) > 0
                            ? `≈ ${fmtAmount(run.reverseAmount)} ${nameLeg(run.reverseCurrency ?? '')}`
                            : '—'}
                          {typeof run.grossProfitPercent === 'number' && Number.isFinite(run.grossProfitPercent)
                            ? ` (${run.grossProfitPercent >= 0 ? '+' : ''}${run.grossProfitPercent.toFixed(2)}%)`
                            : ''}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              )
            })}
            {botRuns.length === 0 && (
              <div className="py-2 text-center text-[9px] font-mono text-zinc-600 leading-relaxed">
                Engine watch book empty · 0 runs — the TOP ring mirrors this.
              </div>
            )}

            {/* Matrix-truth drift strip (2026-11-05; coverage widened to the
                FFE watch book 2026-11-12): renders only when the watch file
                (asset_rotation_matrix) and the books (MPT rows + engine runs)
                actually disagree — zero fabricated warnings, same honesty
                contract as the circles. */}
            {unmatchedMatrixPiles.length > 0 && (
              <div className="rounded border border-red-900/50 bg-red-950/20 px-2 py-1.5 text-[9px] font-mono text-red-300 leading-relaxed">
                ⚠ {unmatchedMatrixPiles.length} matrix pile{unmatchedMatrixPiles.length === 1 ? '' : 's'} not on any book row: {unmatchedMatrixPiles.map((r) => r.pairKey).join(' · ')}
              </div>
            )}
          </div>
        )}
      </div>
      {/* ── Pending Signature Bay (staged Xaman payloads, demoted 2026-10-21) ── */}
      <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-3">
        <div className="flex items-center justify-between border-b border-zinc-800/60 pb-2">
          <span className="text-[11px] font-mono text-amber-400/90 tracking-wider uppercase font-semibold">
            Pending Signature Bay
          </span>
          <span className={`text-[12px] font-mono tabular-nums font-bold ${
            pendingPayloads > 0 ? 'text-amber-400 animate-pulse' : 'text-zinc-600'
          }`}>
            {pendingPayloads}
          </span>
        </div>

        {pendingPayloads === 0 ? (
          <div className="py-5 text-center space-y-1">
            <div className="text-[11px] font-mono text-zinc-500 tracking-[0.2em] uppercase">
              ◇ Bay Clear
            </div>
            <div className="text-[9px] font-mono text-zinc-600 leading-relaxed">
              No manual wallet swaps awaiting signature.<br />
              Stage one with ⊕ INJECT SWAP on the left HUD.
            </div>
          </div>
        ) : (
          <div className="mt-2 space-y-2">
            {payloads.map((p, i) => {
              const key = p.xamanUuid ?? `${p.pairKey}-${i}`
              const liveAge = fmtAge(p, nowTick)
              return (
                <div key={key} className="bg-zinc-900/60 border border-zinc-800/60 rounded p-2 space-y-1.5">
                  {/* Direction + delivery status */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-zinc-200 truncate">
                      {nameLeg(p.sourceAsset)} <span className="text-zinc-600">→</span> {nameLeg(p.targetAsset)}
                    </span>
                    {p.pushed ? (
                      <span className="shrink-0 text-[9px] font-mono text-cyan-400 bg-cyan-950/40 border border-cyan-900/50 px-1.5 py-0.5 rounded">
                        PUSHED
                      </span>
                    ) : (
                      <span className="shrink-0 text-[9px] font-mono text-amber-400 bg-amber-950/30 border border-amber-900/50 px-1.5 py-0.5 rounded">
                        IMPORT
                      </span>
                    )}
                  </div>

                  {/* Amount + engine metrics */}
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-cyan-400 tabular-nums">{fmtAmount(p.amount)}</span>
                    <span className="text-zinc-500 tabular-nums">
                      {typeof p.profitMultiplier === 'number' ? `×${p.profitMultiplier.toFixed(3)}` : '×—'}
                      {' · peak '}
                      {typeof p.peakRatio === 'number' ? p.peakRatio.toFixed(2) : '—'}
                    </span>
                  </div>

                  {/* Live age + pair key */}
                  <div className="flex items-center justify-between text-[9px] font-mono text-zinc-600">
                    <span className="tabular-nums">age {liveAge}</span>
                    <span className="truncate max-w-[60%]">{p.pairKey}</span>
                  </div>

                  {/* Signature handoff (Xaman-push mode only) */}
                  {p.signUrl && (
                    <a
                      href={p.signUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block text-center text-[10px] font-mono text-cyan-400 hover:text-cyan-300
                                 bg-cyan-950/40 border border-cyan-900/50 hover:border-cyan-700/70
                                 rounded py-1 tracking-wider transition-colors"
                    >
                      OPEN SIGN PROMPT →
                    </a>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Xaman Queue Management ──────────────────────────────────────── */}
      <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-3 space-y-4">
        <div className="flex items-center justify-between border-b border-zinc-800/60 pb-2">
          <span className="text-[11px] font-mono text-amber-400/90 tracking-wider uppercase font-semibold">
            Bay Controls
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-mono text-zinc-500">PENDING:</span>
            <span className={`text-[12px] font-mono tabular-nums font-bold ${pendingPayloads > 0 ? 'text-amber-400 animate-pulse' : 'text-zinc-600'}`}>
              {pendingPayloads}
            </span>
          </div>
        </div>

        {/* Global Mute Toggle */}
        <label className="flex items-center justify-between cursor-pointer group">
          <div>
            <span className="block text-[11px] font-mono text-zinc-300 group-hover:text-zinc-200 transition-colors">
              Global Push Mute
            </span>
            <span className="block text-[9px] font-mono text-zinc-600 mt-0.5 max-w-[140px] leading-tight">
              Suppress automated mobile alerts. Audit log continues silently.
            </span>
          </div>
          <button
            onClick={handleToggleMute}
            className={`relative w-9 h-4.5 rounded-full transition-all duration-300 ${
              globalMute ? 'bg-red-900/80 border border-red-700 shadow-[0_0_8px_rgba(185,28,28,0.5)]' : 'bg-zinc-800 border border-zinc-700'
            }`}
          >
            <span
              className={`absolute top-[1px] w-3.5 h-3.5 rounded-full bg-zinc-200 transition-transform duration-300 ${
                globalMute ? 'translate-x-[18px]' : 'translate-x-[1px]'
              }`}
            />
          </button>
        </label>

        {/* Flush Xaman Queue Button */}
        <div className="pt-2">
          <button
            onClick={handleFlushXamanQueue}
            disabled={isFlushing || pendingPayloads === 0}
            className="w-full py-2 bg-amber-950/30 border border-amber-900/50 hover:bg-amber-900/40 hover:border-amber-700/70 text-amber-400 text-[10px] font-mono rounded tracking-wider transition-all disabled:opacity-30 disabled:cursor-not-allowed group"
          >
            {isFlushing ? (
              <span className="animate-pulse">FLUSHING QUEUE...</span>
            ) : (
              <span className="flex items-center justify-center gap-1.5">
                <span className="group-hover:-rotate-180 transition-transform duration-500">⟳</span>
                FLUSH ALL POSITIONS
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ── Footer note ─────────────────────────────────────────────────── */}
      <div className="mt-auto pt-2 px-1 pb-4">
        <p className="text-[9px] font-mono text-zinc-600 leading-relaxed text-right">
          TRADING_WALLET_ADDRESS active. Awaiting operator payload consensus.
        </p>
      </div>
    </div>
  )
}
