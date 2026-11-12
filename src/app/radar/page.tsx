'use client'

import { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import StatusBar_R from '@/components/StatusBar_R'
import StellarCanvas from '@/components/StellarCanvas'
import type { StellarNode, StellarTracer } from '@/components/StellarCanvas'
import { BOT_THEME } from '@/components/StellarThemes'
import TopNavBar_R from '@/components/TopNavBar_R'
import LeftHudPanel_R from '@/components/LeftHudPanel_R'
import RightHudPanel_R from '@/components/RightHudPanel_R'
import InjectionModal from '@/components/InjectionModal'
import type { PondState } from '@/app/api/trading-bot/pond-state/route'
import type { FlipFlopStatus } from '@/app/api/trading-bot/flipflop-status/route'
import { getCurrencyColor } from '@/utils/currencyColor'
import { normalizeCurrency } from '@/utils/currency-normalizer'
import {
  MOCK_ENGINE_PARAMS,
  MOCK_GUARDRAILS,
  MOCK_BOT_METRICS,
  MOCK_COMMS,
} from '@/mocks/mockData'
import { RING_PNL_BUCKET_COLORS, pnlOrbitRadius, resolveUniqueRingColor } from '@/utils/ringColors'

// ── Helpers ────────────────────────────────────────────────────────────────

function computeMockUptimeSeconds(uptimeIso: string): number {
  const uptime = new Date(uptimeIso).getTime()
  const now = Date.now()
  return Math.max(0, Math.floor((now - uptime) / 1000))
}

/** Defensive unknown → metric string. Non-finite/absent renders an em dash. */
function fmtMetric(value: unknown, digits = 6): string {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return '—'
  const text = n.toFixed(digits)
  return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text
}

type NodeRowTone = 'up' | 'neutral' | 'warn' | 'critical'

const TONE_CLASSES: Record<NodeRowTone, string> = {
  up: 'text-emerald-400',
  neutral: 'text-zinc-200',
  warn: 'text-amber-400',
  critical: 'text-red-400',
}

/** Radar engine-state palette (#00ff88/#ffffff/#ff8800/#ff4444) as row tones. */
const ENGINE_STATE_TONES: Record<string, NodeRowTone> = {
  EXPANDING: 'up',
  APEX: 'neutral',
  COMPRESSION: 'warn',
  DRAWDOWN: 'critical',
}

interface DetailRow {
  label: string
  value: string
  tone: NodeRowTone
}

/** P&L cell honoring the feed-gap guard: unpriced rows are PARKED, never −100%. */
function fmtPnlCell(grossPercent: unknown, priced: unknown): DetailRow {
  if (priced === false) return { label: 'P&L', value: 'PARKED', tone: 'neutral' }
  const n = typeof grossPercent === 'number' ? grossPercent : Number(grossPercent)
  if (!Number.isFinite(n)) return { label: 'P&L', value: '—', tone: 'neutral' }
  const text = `${n > 0 ? '+' : ''}${fmtMetric(n, 1)}%`
  if (n < 0) return { label: 'P&L', value: text, tone: n <= -25 ? 'critical' : 'warn' }
  return { label: 'P&L', value: text, tone: 'up' }
}

/** §23 hover-chip subtitle — replaces the generic ring tag (BOT/MANUAL RING)
 *  with the live swap position details: a headline (direction with the
 *  drawer's ledger-truth fallback to engine state then ACTIVE), the engine
 *  state when it differs, then the P&L reusing fmtPnlCell so the feed-gap
 *  guard holds (unpriced ⇒ PARKED, never a fake percent). AMM cores return
 *  null so the chip keeps its AMM CORE family tag. */
function ringChipSubtitle(node: StellarNode): string | null {
  const meta = (node.metadata ?? {}) as Record<string, unknown>
  const str = (v: unknown): string | null =>
    typeof v === 'string' && v.length > 0 ? v : null
  const circle = str(meta.circle)
  if (circle !== 'bot-top' && circle !== 'manual-bottom') return null
  const direction = str(meta.direction)
  const engineState = str(meta.engineState)
  const headline = direction ?? engineState ?? 'ACTIVE'
  const parts: string[] = [headline]
  if (engineState && engineState.toUpperCase() !== headline.toUpperCase())
    parts.push(engineState)
  const pnl = fmtPnlCell(meta.grossProfitPercent, meta.priced).value
  if (pnl !== '—') parts.push(pnl)
  return parts.join(' · ')
}

/** Ring hover-chip detail lines — the Bot page's botRingChipDetail port
 *  (bot/page.tsx 2026-10-25 carbon-copy ruling), now on BOTH circles: the
 *  NODE DETAIL drawer's LATEST POSITION / REVERSE POSITION rows as
 *  glanceable hover lines with identical formatting per circle.
 *  · bot-top: engine watch-book ledger truth resolved at node build time
 *    (latestRecvAmount/latestSpentAmount/latestSourceAsset and the live
 *    flip-back estimate latestReverseAmount).
 *  · manual-bottom (2026-10-26 parity ruling): the same LATEST/REVERSE
 *    lines from the tracker legs (latestRecvAmount/latestSpentAmount,
 *    sourceAsset/targetAsset). No engine run exists, so reverse is
 *    computed radar-exact like the drawer's manual rows (2026-10-24
 *    full-pile-reset ruling): the tracked price (currentPriceXrp) is
 *    target-per-source ⇒ reverse (source-per-target) = recv ÷ current.
 *  AMM cores and unknown circles return null so their chips stay clean. */
function botTopChipDetail(node: StellarNode): string[] | null {
  const meta = (node.metadata ?? {}) as Record<string, unknown>
  const str = (v: unknown): string | null =>
    typeof v === 'string' && v.length > 0 ? v : null
  const num = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : NaN
  const circle = str(meta.circle)
  if (circle !== 'bot-top' && circle !== 'manual-bottom') return null
  const recv = num(meta.latestRecvAmount)
  if (!(recv > 0)) return null // no recorded pile yet — keep the chip clean
  const spent = num(meta.latestSpentAmount)
  const spentOk = spent > 0
  // radar shortPairLeg returns '' for missing legs — bot chip displays '—'.
  const disp = (leg: string | null | undefined): string => {
    const s = shortPairLeg(leg)
    return s.length > 0 ? s : '—'
  }
  const pairSrc = disp(str(meta.latestSourceAsset) ?? str(meta.sourceAsset))
  const pairHeld = disp(str(meta.targetAsset) ?? str(meta.symbol))
  const lines: string[] = [
    `LATEST ${spentOk ? `${fmtMetric(spent, 2)} ${pairSrc} → ` : ''}${fmtMetric(recv, 2)} ${pairHeld}${
      spentOk ? '' : ' · spend not recorded'
    }`,
  ]
  // REVERSE source per circle: bot-top reads the engine's live flip-back
  // estimate (latestReverseAmount); manual-bottom has no engine run —
  // radar-exact drawer math: tracked price is target-per-source ⇒
  // reverse = recv ÷ current, 0 ⇒ line hidden (unpriced/feed-gap rows).
  const cur = circle === 'manual-bottom' ? num(meta.currentPriceXrp) : 0
  const reverse =
    circle === 'bot-top'
      ? num(meta.latestReverseAmount)
      : Number.isFinite(cur) && cur > 0
        ? recv / cur
        : 0
  if (reverse > 0) {
    const revPct = spentOk ? ((reverse - spent) / spent) * 100 : null
    lines.push(
      `REVERSE ${fmtMetric(reverse, 2)} ${pairSrc !== '—' ? pairSrc : pairHeld}${
        revPct != null ? ` (${revPct >= 0 ? '+' : ''}${revPct.toFixed(2)}%)` : ''
      }`,
    )
  }
  return lines
}

function nodeFamilyLabel(node: StellarNode): string {
  const circle = (node.metadata as Record<string, unknown> | undefined)?.circle
  if (circle === 'bot-top') return 'TRADING BOT RING'
  if (circle === 'manual-bottom') return 'MANUAL WALLET RING'
  if (node.id.startsWith('amm-')) return 'AMM CORE · COLD'
  return 'NODE'
}

/** §22 pair-leg ticker — readable, issuer-stripped code for two-asset
 *  identity labels ("SGB", "XAH"): normalizeCurrency, but defensively
 *  splitting any "CUR:issuer" / "CUR|issuer" compound first; bare codes
 *  pass through untouched. */
function shortPairLeg(code: string | null | undefined): string {
  if (!code) return ''
  const sepIdx = code.search(/[:|]/)
  const head = sepIdx >= 0 ? code.slice(0, sepIdx) : code
  return normalizeCurrency(head).trim().toUpperCase()
}

// ── Types ──────────────────────────────────────────────────────────────────

interface BotData {
  trading_enabled: boolean
  engine_state: string
  uptime_seconds: number
  total_trades: number
  total_profit: number
  wallet_balance_xrp: number
  metrics: Array<{
    asset_sold: string
    asset_bought: string
    total_profit: number
    total_sold: number
    total_bought: number
    trade_count: number
  }>
}

/** Raw row from /api/trading-bot/amm-balances */
interface AmmBalanceRow {
  currency: string
  capital_partition: string
  balance: number
  wallet: string
  issuer: string
  wallet_category: string
  last_updated: string
}

/** Raw row from /api/trading-bot/mpt-state */
interface MptStateRow {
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
  // Trailing Stop Peak Detection fields
  peak_ratio: number
  profit_threshold_crossed: boolean
  pullback_from_peak: number
}

interface BotEvent {
  timestamp: string
  level: string
  message: string
  pair?: string
}

interface Guardrails {
  coreCapitalAllocation: number
  rotationalCapitalAllocation: number
  maxPositionSize: number
  maxDrawdown: number
  dailyLossLimit: number
}

interface MptPosition {
  asset: string
  issuer: string
  balance: number
  xrp_equivalent: number | null
  direction: string
  entry_price_xrp: number | null
  current_price_xrp: number | null
  pnl_pct: number | null
  is_reverse_swap: boolean
  // Extra fields provisioned by the /api/mpt mapping (beyond the legacy shape)
  pair_key?: string
  state?: string
  target_asset?: string
  target_issuer?: string
  peak_ratio?: number
  profit_threshold_crossed?: boolean
  pullback_from_peak?: number
  live_pool_depth?: number
  // Latest Position legs (2026-10-24 full-pile-reset ruling): the pair's
  // latest injected swap — delivered pile + the source units it spent.
  recv_amount?: number
  spent_amount?: number
  // Option-B wallet attribution (2026-10-20): the book whose keys executed
  // the position's LATEST leg — 'MPT_RPN' bot / 'TRADING_WALLET' manual.
  wallet?: string
  wallet_address?: string | null
}

interface MptData {
  positions: MptPosition[]
  summary: {
    total_positions: number
    reverse_swap_count: number
    total_xrp_equivalent: number
  } | null
  last_updated: string | null
}

// ── Constants ──────────────────────────────────────────────────────────────

const POLL_INTERVAL_MS = 5000
const EVENTS_POLL_INTERVAL_MS = 3000
const MPT_POLL_INTERVAL_MS = 10000

// Vertical separation of the two stacked node circles (Y-axis planes).
// Bot-mirror FlipFlop circle rides +OFFSET, manual MPT circle rides −OFFSET;
// the core AMM ball stays at origin as the shared mesh foundation.
// Tightened 2026-10-21 per operator rulings: initial halve 4.0 → 2.0, then
// final tighten to ±1.0 (gap 8.0 → 2.0) — same node radii, orbit rings, and
// fixed (0, 6, 10) camera; only the stack gap compressed.
const RING_PLANE_OFFSET_Y = 1.0

// ── FFE flop-back engine-truth mirrors (Part C mirrors of RightHudPanel) ────
// 2026-10-21 Radar TOP-circle PnL parity re-source (operator ruling): the
// TOP circle's radial PnL is the FFE flop-back position — the IN→HOLDING
// swap's entry price vs current price (grossProfitPercent) — the exact same
// join the Bot page ring runs. 2026-10-25 carbon-copy re-source: the TOP
// circle IS the Bot page ring now, so the ffeLegKey MPT-join mirror retired
// — ffeCurKey (leg identity everywhere) and the FlipFlopStatus type remain
// the shared vocabulary with RightHudPanel.

/** One flop-back run row from GET /api/trading-bot/flipflop-status — the
 *  engine watch-book run that now drives the TOP circle (Bot page parity). */
type FfeRun = FlipFlopStatus['positions'][number]

/** Advisory manual-book run row (Option A, 2026-11-05): the TRADING_WALLET
 *  ledger-truth mirror the §31 drawer already joins — and, since 2026-11-07,
 *  the bottom-circle hover chip's injected-pile source (manual wallet exact). */
type ManualBookRun = NonNullable<FlipFlopStatus['manualBook']>['positions'][number]

/** Mirror of RightHudPanel's curKey: normalize ANY leg currency to one
 *  canonical join token — hex → readable, empty/blank ("XRP" legs) → "XRP". */
const ffeCurKey = (c?: string | null): string => {
  const raw = (c ?? '').trim()
  if (!raw) return 'XRP'
  const norm = normalizeCurrency(raw).trim()
  return !norm || norm.toUpperCase() === 'XRP' ? 'XRP' : norm.toUpperCase()
}

/**
 * 2026-11-12 operator request ("make the radar look like the bot page"):
 * radar-parity port of the Bot page's ffeAmmNodeLabel — the Core AMM Ball's
 * balances include LP tokens whose currency code is XRPL's BINARY AMM
 * LP-token encoding — 40 hex chars starting with the reserved 0x03 byte
 * (pool identity bytes, NOT a printable ticker). hexToReadable byte-maps
 * those into control characters and mojibake (the funny hover-chip names).
 * There is no ticker to decode, so we name them honestly as LP tokens with
 * a short hex tail of the pool code: "LP-0DA981" etc. — unique per pool,
 * mono caps, and everything else passes through ffeCurKey untouched.
 */
const ffeAmmNodeLabel = (c?: string | null): string => {
  const raw = (c ?? '').trim()
  if (raw.length === 40 && /^[0-9A-Fa-f]+$/.test(raw) && /^03/i.test(raw)) {
    return `LP-${raw.substring(2, 8).toUpperCase()}`
  }
  return ffeCurKey(raw)
}

/** Mirror of RightHudPanel's legKey: canonical both-legs join token —
 *  "CUR1|ISS1~CUR2|ISS2", currencies via ffeCurKey, issuers trimmed+
 *  upper. Both orientations of a pair are pre-keyed with it. */
const ffeLegKey = (
  c1?: string | null,
  i1?: string | null,
  c2?: string | null,
  i2?: string | null,
): string =>
  `${ffeCurKey(c1)}|${(i1 ?? '').trim().toUpperCase()}~${ffeCurKey(c2)}|${(
    i2 ?? ''
  )
    .trim()
    .toUpperCase()}`






// ── Page ───────────────────────────────────────────────────────────────────

export default function BotPage() {
  const [botData, setBotData] = useState<BotData | null>({
    trading_enabled: true,
    metrics: [],
    engine_state: 'RUNNING',
    uptime_seconds: computeMockUptimeSeconds(MOCK_BOT_METRICS.botMetrics.uptime),
    total_trades: MOCK_BOT_METRICS.botMetrics.totalTrades,
    total_profit: 0,
    wallet_balance_xrp: 0,
  })
  const [events, setEvents] = useState<BotEvent[]>(
    MOCK_COMMS.comms.telemetryLogs.map((log) => ({
      timestamp: log.timestamp,
      level: log.level,
      message: log.message,
    })),
  )
  const [guardrails, setGuardrails] = useState<Guardrails | null>({
    coreCapitalAllocation: 0,
    rotationalCapitalAllocation: 0,
    maxPositionSize: MOCK_GUARDRAILS.guardrails.find((g) => g.ruleName === 'MAX_POSITION_SIZE')?.threshold ?? 0,
    maxDrawdown: Math.abs(MOCK_GUARDRAILS.guardrails.find((g) => g.ruleName === 'GLOBAL_STOP_LOSS')?.threshold ?? 0),
    dailyLossLimit: Math.abs(MOCK_GUARDRAILS.guardrails.find((g) => g.ruleName === 'DAILY_DRAWDOWN_LIMIT')?.threshold ?? 0),
  })
const [pondState, setPondState] = useState<PondState | null>(null)
const [mptData, setMptData] = useState<MptData | null>(null)
const [flipFlopStatus, setFlipFlopStatus] = useState<FlipFlopStatus | null>(null)
const [ammBalances, setAmmBalances] = useState<AmmBalanceRow[]>([])
const [mptStates, setMptStates] = useState<MptStateRow[]>([])
const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
const [showInjectionModal, setShowInjectionModal] = useState(false)
const [error, setError] = useState<string | null>(null)
const [ledgerIndex, setLedgerIndex] = useState<number | null>(null)
const [wsConnected, setWsConnected] = useState(false)
const wsRef = useRef<WebSocket | null>(null)
const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null)

// ── Profit threshold ↔ XRP Blue force field (operator ruling, 2026-11-06) ──
// Single source of truth: the slider value IS the flip-flop arm gate
// (FLIPFLOP_MIN_PROFIT_LOCK live knob) AND the XRP Blue force-field radius
// (field edge = pnlOrbitRadius(threshold), plane-corrected on the canvas).
// Defaults to the live engine knob (production +20%) on first feed; once the
// operator touches the slider it is the authority until reload.
const [flipFlopThresholdPct, setFlipFlopThresholdPct] = useState<number>(20)
const [engineLiveThresholdPct, setEngineLiveThresholdPct] = useState<number | null>(null)
const [thresholdSync, setThresholdSync] = useState<'idle' | 'pending' | 'ok' | 'failed'>('idle')
const thresholdTouchedRef = useRef(false)
const thresholdDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
const thresholdOkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
const latestRequestedPctRef = useRef<number>(20)

// Feed adoption: the live engine knob (flipflop-status minProfitLock) seeds the
// slider on first arrival and continuously drives the honest "engine live"
// readout; adoption only while the operator hasn't touched the slider.
useEffect(() => {
  const lock = flipFlopStatus?.minProfitLock
  if (typeof lock === 'number' && Number.isFinite(lock) && lock > 0) {
    const pct = Math.round((lock - 1) * 1000) / 10
    setEngineLiveThresholdPct(pct)
    if (!thresholdTouchedRef.current) setFlipFlopThresholdPct(pct)
  }
}, [flipFlopStatus])

// Slider → engine knob: debounced POST to /api/engine/config (proxied), with
// the applied value echoed back so the field snaps to engine truth. Stale
// echoes (a slower older POST landing after a newer one) are dropped.
const handleProfitThresholdChange = useCallback((pct: number) => {
  thresholdTouchedRef.current = true
  latestRequestedPctRef.current = pct
  setFlipFlopThresholdPct(pct)
  setThresholdSync('pending')
  if (thresholdDebounceRef.current) clearTimeout(thresholdDebounceRef.current)
  thresholdDebounceRef.current = setTimeout(async () => {
    try {
      const res = await fetch('/api/trading-bot/engine-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'flipflop_min_profit_lock_pct', value: pct }),
        signal: AbortSignal.timeout(6000),
      })
      const data: {
        success?: boolean
        applied?: Record<string, unknown>
        config?: Record<string, unknown>
      } | null = await res.json().catch(() => null)
      if (latestRequestedPctRef.current !== pct) return
      const appliedRaw = data?.applied?.flipflop_min_profit_lock_pct
      const cfgRaw = data?.config?.flipflop_min_profit_lock_pct
      if (res.ok && data?.success && typeof appliedRaw === 'number' && Number.isFinite(appliedRaw)) {
        setFlipFlopThresholdPct(appliedRaw)
        if (typeof cfgRaw === 'number' && Number.isFinite(cfgRaw)) setEngineLiveThresholdPct(cfgRaw)
        setThresholdSync('ok')
        if (thresholdOkTimerRef.current) clearTimeout(thresholdOkTimerRef.current)
        thresholdOkTimerRef.current = setTimeout(() => setThresholdSync('idle'), 2500)
      } else {
        setThresholdSync('failed')
      }
    } catch {
      if (latestRequestedPctRef.current === pct) setThresholdSync('failed')
    }
  }, 400)
}, [])

// ── MPT peak-pullback dial (operator option B, 2026-11-06) ────────────────
// Governs ONLY the ↻ PEAK REVERSAL notification trigger (bot MPT knob
// mpt_peak_pullback_pct, 0.5–5 %). The applied value ALSO fans out to
// trading-myxrpl's peak_pullback stage-alert dial via the force-field proxy
// (dashboard-only, zero myxrpl rebuild). Default 5 % = today's behavior.
const [mptPullbackPct, setMptPullbackPct] = useState<number>(5)
const [engineLiveMptPullbackPct, setEngineLiveMptPullbackPct] = useState<number | null>(null)
const [mptSync, setMptSync] = useState<'idle' | 'pending' | 'ok' | 'failed'>('idle')
const mptTouchedRef = useRef(false)
const mptDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
const mptOkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
const latestRequestedMptPctRef = useRef<number>(5)

// One-shot boot seed: GET the live engine-config snapshot and adopt the
// persisted knob (slider units) while untouched. Stale-jar honest fallback:
// the key is absent until the bot jar restarts → the slider rests on the 5 %
// default and the live readout stays '—'.
useEffect(() => {
  let cancelled = false
  ;(async () => {
    try {
      const res = await fetch('/api/trading-bot/engine-config', { signal: AbortSignal.timeout(5000) })
      const data: { mpt_peak_pullback_pct?: unknown } | null = await res.json().catch(() => null)
      if (cancelled || !res.ok || !data) return
      const pct = data.mpt_peak_pullback_pct
      if (typeof pct === 'number' && Number.isFinite(pct)) {
        setMptPullbackPct(pct)
        setEngineLiveMptPullbackPct(pct)
      }
    } catch {
      // non-fatal: the dial rests on the 5 % default until the next interaction
    }
  })()
  return () => { cancelled = true }
}, [])

// MPT dial → engine knob: debounced POST of mpt_peak_pullback_pct with the
// same stale-echo guard as the profit threshold, then a best-effort fan-out
// of the applied fraction to myxrpl's peak_pullback (failure never gates the
// bot knob).
const handleMptPullbackChange = useCallback((pct: number) => {
  mptTouchedRef.current = true
  latestRequestedMptPctRef.current = pct
  setMptPullbackPct(pct)
  setMptSync('pending')
  if (mptDebounceRef.current) clearTimeout(mptDebounceRef.current)
  mptDebounceRef.current = setTimeout(async () => {
    try {
      const res = await fetch('/api/trading-bot/engine-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'mpt_peak_pullback_pct', value: pct }),
        signal: AbortSignal.timeout(6000),
      })
      const data: {
        success?: boolean
        applied?: Record<string, unknown>
        config?: Record<string, unknown>
      } | null = await res.json().catch(() => null)
      if (latestRequestedMptPctRef.current !== pct) return
      const appliedRaw = data?.applied?.mpt_peak_pullback_pct
      const cfgRaw = data?.config?.mpt_peak_pullback_pct
      if (res.ok && data?.success && typeof appliedRaw === 'number' && Number.isFinite(appliedRaw)) {
        setMptPullbackPct(appliedRaw)
        if (typeof cfgRaw === 'number' && Number.isFinite(cfgRaw)) setEngineLiveMptPullbackPct(cfgRaw)
        setMptSync('ok')
        if (mptOkTimerRef.current) clearTimeout(mptOkTimerRef.current)
        mptOkTimerRef.current = setTimeout(() => setMptSync('idle'), 2500)
        // Fan-out (option B): mirror the applied fraction to the myxrpl
        // stage-alert dial. Fire-and-forget — clamped 0.001–0.95 upstream,
        // so 0.005–0.05 always lands.
        fetch('/api/radar/force-field-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: 'peak_pullback', value: appliedRaw / 100 }),
          signal: AbortSignal.timeout(5000),
        }).catch(() => console.warn('[radar] myxrpl peak_pullback fan-out unreachable'))
      } else {
        setMptSync('failed')
      }
    } catch {
      if (latestRequestedMptPctRef.current === pct) setMptSync('failed')
    }
  }, 400)
}, [])

  // ── Drawer collapsed states ─────────────────────────────────────────────
  const [isLeftOpen, setIsLeftOpen] = useState(false)
  const [isRightOpen, setIsRightOpen] = useState(false)
  // ── 3D auto-orbit toggle (HUD ⟳ chip ↔ StellarCanvas autoRotate, 2026-11-12)
  const [canvasAutoRotate, setCanvasAutoRotate] = useState(true)

  // ── Fetch bot data ──────────────────────────────────────────────────────

  const fetchBotData = useCallback(async () => {
    try {
      const res = await fetch('/api/trading-bot', {
        signal: AbortSignal.timeout(5000),
      })
      if (res.ok) {
        const data: BotData = await res.json()
        setBotData(data)
        setError(null)
      }
    } catch {
      // Silently retry on next poll
    }
  }, [])

  // ── Fetch events ────────────────────────────────────────────────────────

  const fetchEvents = useCallback(async () => {
    try {
      const res = await fetch('/api/trading-bot/events?limit=50', {
        signal: AbortSignal.timeout(5000),
      })
      if (res.ok) {
        const data: BotEvent[] = await res.json()
        setEvents(data)
      }
    } catch {
      // Silently retry
    }
  }, [])

  // ── Fetch guardrails ────────────────────────────────────────────────────

  const fetchGuardrails = useCallback(async () => {
    try {
      const res = await fetch('/api/trading-bot/guardrails', {
        signal: AbortSignal.timeout(5000),
      })
      if (res.ok) {
        const data = await res.json()
        setGuardrails({
          coreCapitalAllocation: data.coreCapitalAllocation ?? data.core_capital_allocation ?? 0,
          rotationalCapitalAllocation: data.rotationalCapitalAllocation ?? data.rotational_capital_allocation ?? 0,
          maxPositionSize: data.maxPositionSize ?? data.max_position_size ?? 0,
          maxDrawdown: data.maxDrawdown ?? data.max_drawdown ?? 0,
          dailyLossLimit: data.dailyLossLimit ?? data.daily_loss_limit ?? 0,
        })
      }
    } catch {
      // Silently retry
    }
  }, [])

  // ── Fetch pond state ────────────────────────────────────────────────────

  const fetchPondState = useCallback(async () => {
    try {
      const res = await fetch('/api/trading-bot/pond-state', {
        signal: AbortSignal.timeout(5000),
      })
      if (res.ok) {
        const data: PondState = await res.json()
        setPondState(data)
      }
    } catch {
      // Silently retry
    }
  }, [])

  // ── Derive per-book node counts for the StatusBar center badges ────────
  // (2026-10-26 operator ruling: the single bottom-bar "Active Swap
  // Positions" total is split into per-book glowing-dot badges —
  // "Manual ● 20  Bot ● 27" — so the bar names BOTH books and can never
  // disagree with the circles it mirrors.) Manual badge = BOTTOM-circle
  // count: TRADING_WALLET-book rows from the same /api/mpt book the canvas
  // draws (mptData). Bot badge = TOP-circle count: unique-pairKey runs from
  // the FlipFlopEvaluator watch book (/api/trading-bot/flipflop-status),
  // carbon-copy of the engine-watch dedupe inside the botNodes builder —
  // NOT the narrower MPT_RPN /api/mpt row count. (2026-11-12 follow-through:
  // the right drawer's bot book re-sourced to this same watch book and the
  // topCircleCount chip retired — the drawer list IS this engine-true count;
  // the badge still carries it while the drawer is collapsed.) Either feed
  // not yet landed → null → the badge renders '--', never a fake number.

  const manualNodeCount = useMemo(
    () =>
      mptData
        ? (mptData.positions ?? []).filter(
            (p) => (p.wallet ?? 'MPT_RPN (legacy lock)') === 'TRADING_WALLET'
          ).length
        : null,
    [mptData]
  )

  const botNodeCount = useMemo(() => {
    if (!flipFlopStatus) return null
    const seen = new Set<string>()
    for (const run of flipFlopStatus.positions ?? []) {
      const k = (run.pairKey ?? '').trim()
      if (k) seen.add(k)
    }
    return seen.size
  }, [flipFlopStatus])

  // ── Fetch MPT (Manual Position Tracker) reverse swap positions ─────────

  const fetchMptData = useCallback(async () => {
    try {
      const res = await fetch('/api/mpt', {
        signal: AbortSignal.timeout(5000),
      })
      if (res.ok) {
        const data: MptData = await res.json()
        setMptData(data)
      }
    } catch {
      // Silently retry
    }
  }, [])

  // ── Fetch FlipFlop engine live status (feeds the TOP-circle FFE flop-back
  //    ring-PnL join — 2026-10-21 parity re-source with the Bot page ring) ─

  const fetchFlipFlop = useCallback(async () => {
    try {
      const res = await fetch('/api/trading-bot/flipflop-status', {
        signal: AbortSignal.timeout(5000),
      })
      if (res.ok) {
        const data: FlipFlopStatus = await res.json()
        setFlipFlopStatus(data)
      }
    } catch {
      // Silently retry
    }
  }, [])

  // ── Fetch AMM Balances (live node mass) ─────────────────────────────────

  const fetchAmmBalances = useCallback(async () => {
    try {
      const res = await fetch('/api/trading-bot/amm-balances', {
        signal: AbortSignal.timeout(5000),
      })
      if (res.ok) {
        const json = await res.json()
        // API returns { success, data: [...], count } — unwrap the data array
        const rows = (json.data ?? []) as any[]
        const mapped: AmmBalanceRow[] = rows.map((r: any) => ({
          currency: r.currency,
          capital_partition: r.capital_partition,
          balance: r.balance,
          wallet: r.wallet ?? '',
          issuer: r.issuer ?? '',
          wallet_category: r.wallet_category ?? '',
          last_updated: r.last_updated ?? '',
        }))
        setAmmBalances(mapped)
      }
    } catch {
      // Silently retry
    }
  }, [])

  // ── Fetch MPT State Snapshots (live engine states) ─────────────────────

  const fetchMptStates = useCallback(async () => {
    try {
      const res = await fetch('/api/trading-bot/mpt-state', {
        signal: AbortSignal.timeout(5000),
      })
      if (res.ok) {
        const json = await res.json()
        // API returns { success, data: [...], count } — unwrap the data array
        const rows = (json.data ?? []) as any[]
        const mapped: MptStateRow[] = rows.map((r: any) => ({
          pair_key: r.pair_key,
          engine_state: r.engine_state,
          source_currency: r.source_currency ?? '',
          source_issuer: r.source_issuer ?? '',
          target_currency: r.target_currency ?? '',
          target_issuer: r.target_issuer ?? '',
          entry_price: r.entry_price ?? 0,
          current_price: r.current_price ?? 0,
          pnl_raw: r.pnl_raw ?? 0,
          cost_basis_xrp: r.cost_basis_xrp ?? 0,
          live_pool_depth: r.live_pool_depth ?? 0,
          consecutive_direction: r.consecutive_direction ?? 0,
          last_updated: r.last_updated ?? '',
          // Trailing Stop Peak Detection fields
          peak_ratio: r.peak_ratio ?? 0,
          profit_threshold_crossed: r.profit_threshold_crossed ?? false,
          pullback_from_peak: r.pullback_from_peak ?? 0,
        }))
        setMptStates(mapped)
      }
    } catch {
      // Silently retry
    }
  }, [])

  // ── WebSocket for live updates ──────────────────────────────────────────

  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/api/ws`

    const connect = () => {
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        setWsConnected(true)
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg.type === 'ledger') {
            setLedgerIndex(msg.ledger_index)
          } else if (msg.type === 'pond_state') {
            setPondState(msg.data)
          } else if (msg.type === 'bot_status') {
            setBotData(msg.data)
          }
        } catch {
          // Ignore malformed messages
        }
      }

      ws.onclose = () => {
        setWsConnected(false)
        // Reconnect after 3 seconds
        reconnectTimerRef.current = setTimeout(connect, 3000)
      }

      ws.onerror = () => {
        ws.close()
      }
    }

    connect()

    return () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current)
      wsRef.current?.close()
    }
  }, [])

  // ── Polling ─────────────────────────────────────────────────────────────

  useEffect(() => {
    fetchBotData()
    fetchEvents()
    fetchGuardrails()
    fetchPondState()
    fetchMptData()
    fetchFlipFlop()

    const botInterval = setInterval(fetchBotData, POLL_INTERVAL_MS)
    const eventsInterval = setInterval(fetchEvents, EVENTS_POLL_INTERVAL_MS)
    const guardrailsInterval = setInterval(fetchGuardrails, POLL_INTERVAL_MS)
    const pondInterval = setInterval(fetchPondState, POLL_INTERVAL_MS)
    const mptInterval = setInterval(fetchMptData, MPT_POLL_INTERVAL_MS)
    const ammBalancesInterval = setInterval(fetchAmmBalances, POLL_INTERVAL_MS)
    const mptStatesInterval = setInterval(fetchMptStates, POLL_INTERVAL_MS)
    const flipFlopInterval = setInterval(fetchFlipFlop, POLL_INTERVAL_MS)

    return () => {
      clearInterval(botInterval)
      clearInterval(eventsInterval)
      clearInterval(guardrailsInterval)
      clearInterval(pondInterval)
      clearInterval(mptInterval)
      clearInterval(ammBalancesInterval)
      clearInterval(mptStatesInterval)
      clearInterval(flipFlopInterval)
    }
  }, [fetchBotData, fetchEvents, fetchGuardrails, fetchPondState, fetchMptData, fetchAmmBalances, fetchMptStates, fetchFlipFlop])

  // ── Derive 3D nodes: core ball (origin) + stacked dual circles ───────────
  //   Wallet-wall layout (2026-10-20 operator ruling): TOP circle (+Y) =
  //   trading-bot active swap positions (MPT bot book); BOTTOM circle (−Y) =
  //   manual wallet (TRADING_WALLET book) active positions — your
  //   injected-swap pile. Both ONE node per active swap pair, orbit radius =
  //   price ratio (radial PnL gauge).

  const botNodes: StellarNode[] = useMemo(() => {
    const nodes: StellarNode[] = []

    const massToRadius = (xrpEquivalent: number | null | undefined): number => {
      if (xrpEquivalent == null || xrpEquivalent <= 0) return 0.10
      const logScale = Math.log10(xrpEquivalent + 1)
      const raw = 0.25 + logScale * 0.15
      return Math.max(0.10, Math.min(0.45, raw))
    }

    const engineStateByCurrency = new Map<string, string>()
    for (const row of mptStates) {
      const key = normalizeCurrency(row.source_currency ?? '').toUpperCase()
      if (key && !engineStateByCurrency.has(key)) {
        engineStateByCurrency.set(key, row.engine_state)
      }
    }

    const getEngineStateColor = (currency: string): string | null => {
      const normalized = normalizeCurrency(currency).toUpperCase()
      const state = engineStateByCurrency.get(normalized)
      if (!state) return null
      switch (state.toUpperCase()) {
        case 'EXPANDING': return '#00ff88'
        case 'APEX': return '#ffffff'
        case 'COMPRESSION': return '#ff8800'
        case 'DRAWDOWN': return '#ff4444'
        default: return null
      }
    }

    // 1. Central Core Spheres (Live AMM Balances)
    if (ammBalances.length > 0) {
      const deduped = new Map<string, AmmBalanceRow>()
      for (const row of ammBalances) {
        const key = row.currency.toUpperCase()
        const existing = deduped.get(key)
        if (!existing || (row.balance ?? 0) > (existing.balance ?? 0)) {
          deduped.set(key, row)
        }
      }

      const entries = Array.from(deduped.values())
      const count = entries.length
      // 2026-11-12 radar look-parity port (BotPage §17.1): central ball grown
      // to the bot page's living-ball size (1.0 → 1.76). Kiss math with the
      // 4×-scaled core nodes (radius 0.02–0.09 → 0.08–0.36 below): max radial
      // face 1.76 + 0.36 = 2.12 — safely inside BOTH stacked circles' inner
      // node faces (min orbit 2.5 − 0.28 × 0.8 render radius = 2.276); the
      // ball's cross-section at the ±1.0 ring planes tops at √(2.12² − 1²) ≈
      // 1.87, and the XRP Blue force field's worst-case edge √(2.5² + 1.0²) ≈
      // 2.69 still wraps the whole ball.
      const sphereRadius = 1.76  // Adjust this to make the living ball larger or smaller

      for (let i = 0; i < entries.length; i++) {
        const row = entries[i]
        const phi = Math.acos(1 - 2 * (i + 0.5) / count)
        const theta = Math.PI * (1 + Math.sqrt(5)) * i

        const x = Math.cos(theta) * Math.sin(phi) * sphereRadius
        const y = Math.sin(theta) * Math.sin(phi) * sphereRadius
        const z = Math.cos(phi) * sphereRadius

        const partition = row.capital_partition?.trim() ?? ''
        let category: string
        const partitionNum = parseInt(partition, 10)
        if (!isNaN(partitionNum) && partitionNum <= 30) category = 'xrp_core'
        else if (!isNaN(partitionNum) && partitionNum >= 70) category = 'volcanic'
        else if (!isNaN(partitionNum)) category = 'stratus'
        else category = 'isolated'

        // 2026-11-12 radar look-parity: the core spheres were dust-specks
        // (massToRadius clamps [0.10, 0.45], × 0.2 ⇒ 0.02–0.09) — multiply by
        // 4 (0.8) so they read as proper AMM cores (0.08–0.36), exact
        // bot-page parity. The multiplier is uniform per node, so true-mass
        // proportions (radius ⟵ xrp_equivalent cost basis — the operator's
        // North-Star rule) are untouched; see the sphereRadius note above
        // for the clearance math.
        const nodeRadius = massToRadius(row.balance) * 0.8 // Bot-page parity (2026-11-12 look pass)
        const baseColor = getCurrencyColor(row.currency)
        const engineColor = getEngineStateColor(row.currency)
        const color = engineColor ?? baseColor

        let visualState: 'idle' | 'active' | 'alert' | 'critical' = 'idle'
        const normalizedForState = normalizeCurrency(row.currency).toUpperCase()
        const engState = engineStateByCurrency.get(normalizedForState)
        if (engState) {
          switch (engState.toUpperCase()) {
            case 'EXPANDING':
            case 'APEX': visualState = 'active'; break
            case 'COMPRESSION': visualState = 'alert'; break
            case 'DRAWDOWN': visualState = 'critical'; break
            default: visualState = 'idle'
          }
        }

        nodes.push({
          id: `amm-${row.currency}-${row.capital_partition ?? 'unknown'}`,
          position: [x, y, z],
          category,
          state: visualState,
          value: row.balance ?? 0,
          radius: nodeRadius,
          color,
          // 2026-11-12 radar look-parity: tone down the center-core glow by
          // 50% — these Core AMM Ball Spheres share the galaxy glow shader
          // whose luminance (2.0 + fresnel × 1.6) feeds the UnrealBloom halo;
          // glowScale 0.5 halves it (≈ 1.0 + fresnel × 0.8), dimming sphere
          // face and halo together at the center. Opt-in per node: the TOP
          // and BOTTOM circle nodes carry the lighter 2026-11-12 circle
          // touch-down (0.85, see their pushes below) — only the matrix
          // canvas still rides the legacy hot glow (uGlowScale defaults 1.0).
          glowScale: 0.5,
          // 2026-11-12 radar look-parity: drop the raw address-looking strings
          // from the hover chip — amm-balances rows ship 40-hex currency blobs
          // (24545255…=$TRUMP, 4C4544…=LEDGERGUY) that read as r-addresses;
          // ffeAmmNodeLabel decodes those to the readable ticker and names
          // the 0x03 binary AMM LP-token codes honestly as LP-XXXXXX instead
          // of the control-character garbage hexToReadable produced. The
          // drawer header reads label too.
          label: ffeAmmNodeLabel(row.currency),
          metadata: {
            currency: row.currency,
            capitalPartition: row.capital_partition,
            balance: row.balance,
            xrpEquivalent: row.balance,
            engineState: engState ?? 'IDLE',
          },
        })
      }
    }

    // ── 2. TOP Circle: trading-bot active swap positions (engine watch book) ─
    // CARBON COPY of the Bot page ring (bot/page.tsx watch-book re-source,
    // 2026-10-25 operator ruling: "a carbon copy of the bot page's nodes as
    // the top circle of nodes on the radar page"): ONE node per position the
    // FlipFlopEvaluator engine ACTIVELY watches (GET
    // /api/trading-bot/flipflop-status ⇒ positions, deduped by pairKey) —
    // engine truth only; the MPT feed now drives ONLY the bottom circle, the
    // right HUD drawer and the status bar. Lifecycle: the manual injection
    // portal injects NEW active swap positions into the bot — the executed
    // swap joins the pile and SwapHistoryService dual-writes it into the bot
    // wallet's history, where the FFE evaluator opens a run for that pair ⇒
    // the position becomes active in the bot's watch book ⇒ node appears on
    // the next poll; flop executed or dust-retired ⇒ run leaves the book ⇒
    // node gone. Hover chip + NODE DETAIL drawer read the same metadata the
    // Bot page paints (botTopChipDetail above — now both circles — plus the
    // drawer's bot-top/manual-bottom branches).
    // Geometry stays radar-native: stacked circle at y = +RING_PLANE_OFFSET_Y
    // and metadata.circle 'bot-top' (this page's family vocabulary —
    // nodeFamilyLabel/ringChipSubtitle/drawer key on it).
    const seenRingIds = new Set<string>()
    const ffePositions: FfeRun[] = (flipFlopStatus?.positions ?? []).filter(
      (run) => {
        // Defensive: pairKey is the evaluator's unique run identity — dedup
        // so a duplicate status row can never mint two nodes for one
        // position.
        const k = (run.pairKey ?? '').trim()
        if (!k || seenRingIds.has(k)) return false
        seenRingIds.add(k)
        return true
      },
    )
    // Per-render uniqueness set shared by BOTH circles — the same asset
    // family keeps the same color top vs bottom. Top circle processes first,
    // so bot-top nodes win first-occurrence color purity.
    const seenRingColors = new Set<string>()
    if (ffePositions.length > 0) {
      const count = ffePositions.length

      for (let i = 0; i < count; i++) {
        const run = ffePositions[i]
        const angle = (2 * Math.PI * i) / count - Math.PI / 2

        // Dynamic PnL orbit: breakeven (0%) = 4.5 radius, max gain (≥100%)
        // = 2.5, max loss (≤-100%) = 6.5. Feed-gap guard: degenerate runs
        // (ratio ≤ 0 — the unpriced-feed artifact family) park at the
        // breakeven orbit and never paint a catastrophic −100% loss illusion
        // (slating only in bucket-color mode; unique-color mode keeps the
        // deterministic per-currency color, per the always-currency-color
        // contract).
        const priced = run.ratio > 0
        const pnl = priced ? (run.grossProfitPercent ?? 0) : 0
        const recvAmount = run.runRecvAmount ?? 0
        const spentAmount = run.runSpentAmount ?? 0

        const dynamicRadius = pnlOrbitRadius(pnl)

        // Per-held-unit price basis from the run (spent-leg currency): entry
        // = runSpent/runRecv, current = est. swap-back (reverse)/recv.
        const entryPriceXrp =
          priced && recvAmount > 0 && run.runSpentAmount != null
            ? run.runSpentAmount / recvAmount
            : null
        const currentPriceXrp =
          priced && recvAmount > 0 && run.reverseAmount != null
            ? run.reverseAmount / recvAmount
            : null

        const x = Math.cos(angle) * dynamicRadius
        const y = RING_PLANE_OFFSET_Y
        const z = Math.sin(angle) * dynamicRadius

        // 1. ALL NODES SHARE THE SAME PHYSICAL SIZE
        //    2026-11-10 operator ruling: 0.35 → 0.28 (80%) — parity with the
        //    Bot page ring; canvas consumes node.radius verbatim.
        const nodeRadius = 0.28

        // The node represents the HELD leg (what the swap delivered and the
        // position sits in) — same held-leg semantics as the bottom circle.
        const symbol = ffeCurKey(run.runRecvCurrency) || `FFE-${i}`
        // §22 two-asset identity (Bot ring parity): the node IS the active
        // swap run — source (entry/spent leg) over the held leg, "X/$TRUMP" —
        // the single hover-chip headline StellarCanvas draws from node.label.
        // Degrades to the held ticker alone when the spent leg is missing or
        // mirrors the held leg.
        const sourceLeg = ffeCurKey(run.runSpentCurrency)
        const heldLeg = symbol
        const pairLabel =
          sourceLeg && heldLeg && sourceLeg !== heldLeg
            ? `${sourceLeg}/${heldLeg}`
            : heldLeg
        // Bucket mode: pure vocabulary colors (duplicates intentional).
        // Unique mode: first occurrence keeps the pure currency color, every
        // collision rotates hue +45° until distinct — no two nodes share a color.
        let color = RING_PNL_BUCKET_COLORS
          ? getCurrencyColor(symbol)
          : resolveUniqueRingColor(symbol, seenRingColors)
        let visualState: 'idle' | 'active' | 'alert' | 'critical' = 'idle'
        if (!priced && RING_PNL_BUCKET_COLORS) {
          // Parked (unpriced), bucket-color mode ONLY: neutral slate, idle
          // breathing — the honest "awaiting live price" state, never a
          // −100% red illusion. In unique-color mode the node keeps its
          // deterministic per-currency color (the always-currency-color
          // contract) parked at the breakeven orbit instead — the run's own
          // ratio is the only price basis here (engine truth).
          color = '#94a3b8'
          visualState = 'idle'
        } else if (RING_PNL_BUCKET_COLORS) {
          // Profit-glance color vocabulary (matches the engine-state palette):
          //   ≥+100% white apex · ≥+25% emerald · positive = currency color ·
          //   small loss amber · ≤−25% tactical red
          // NOTE: readable because StellarCanvas lerps node color toward the
          // state palette for active/alert/critical.
          if (pnl >= 100) {
            color = '#ffffff'
            visualState = 'active'
          } else if (pnl >= 25) {
            color = '#00ff88'
            visualState = 'active'
          } else if (pnl >= 0) {
            // Winning / breakeven — keep the deterministic currency color
          } else if (pnl > -25) {
            color = '#ff8800'
            visualState = 'alert'
          } else {
            color = '#ff4444'
            visualState = 'critical'
          }
        }

        // ARMED positions are the bot's imminent auto-swaps: gross profit
        // crossed the live arm threshold (production +20%) and the engine is
        // riding the peak, waiting for the pullback to fire the reverse
        // swap — breathe at high activity regardless of color mode.
        if (run.armed) visualState = 'active'

        nodes.push({
          id: `ffe-top-${run.pairKey || `${symbol}-${i}`}`,
          position: [x, y, z],
          category: 'isolated',
          state: visualState,
          value: recvAmount,
          radius: nodeRadius,
          color: color,
          // 2026-11-12 circle touch-down: the TOP circle keeps its identity
          // glow but rides it 15% cooler (uGlowScale 1.0 → 0.85) so the two
          // stacked circles read calm beside the −50% core ball — the BOTTOM
          // circle below and the bot page's outer ring carry the same value.
          glowScale: 0.85,
          label: pairLabel || symbol,
          metadata: {
            pairKey: run.pairKey ?? null,
            symbol: symbol,
            circle: 'bot-top',
            wallet: flipFlopStatus?.wallet ?? 'MPT_RPN (bot watch book)',
            sourceAsset: ffeCurKey(run.runSpentCurrency),
            targetAsset: symbol,
            direction: run.armed ? 'ARMED' : 'WATCHING',
            engineState: run.armed ? 'ARMED' : 'WATCHING',
            entryPriceXrp: entryPriceXrp,
            currentPriceXrp: currentPriceXrp,
            priced: priced,
            grossProfitPercent: pnl,
            pnlSource: 'ffe-flop-back',
            // Bot-parity drawer rows + hover-chip lines: recv/spent pile,
            // source leg, and the engine's live flip-back estimate.
            latestRecvAmount: recvAmount > 0 ? recvAmount : null,
            latestSpentAmount: spentAmount > 0 ? spentAmount : null,
            latestSourceAsset: ffeCurKey(run.runSpentCurrency),
            latestReverseAmount: run.reverseAmount ?? null,
            balance: recvAmount > 0 ? recvAmount : null,
            isReverseSwap: false,
            ffeMatched: true,
            ffeRunSwapCount: run.runSwapCount ?? null,
            ffeEntrySpentAmount: spentAmount > 0 ? spentAmount : null,
            ffeEntrySpentCurrency: ffeCurKey(run.runSpentCurrency),
            ffeHeldRecvAmount: recvAmount > 0 ? recvAmount : null,
            ffeHeldXrpValue: run.heldXrpValue ?? null,
            ffeReverseAmount: run.reverseAmount ?? null,
            ffeReverseCurrency: ffeCurKey(
              run.reverseCurrency ?? run.runSpentCurrency,
            ),
            ffeEntryPricePerHeld: entryPriceXrp,
            ffeCurrentPricePerHeld: currentPriceXrp,
            peakRatio: run.peakRatio ?? null,
            pullbackFromPeak: run.pullbackFromPeak ?? null,
            profitThresholdCrossed: run.armed ?? false,
            animationBehavior: 'radial-breathe',
          },
        })
      }
    }

    // ── 3. MPT BOTTOM Circle: manual wallet active swap positions ────────────
    // One node per ACTIVE row in the Java MPT table whose book is the manual
    // wallet (TRADING_WALLET) — the pair-pile you build with injected swaps;
    // the trading-bot book lives on the TOP circle above. Lifecycle mirrors
    // position truth: inject → sign → execute → recordInjectedSwap ⇒ node
    // appears/updates on the next /api/mpt poll; exit/retire
    // (removePosition) ⇒ node gone.
    // Same instrument language as the top circle: radial PnL gauge (the pair
    // price ratio reads from radial position), fixed 0.35 size, shared
    // color-uniqueness set — on the −Y plane.
    const manualRows = (mptData?.positions ?? []).filter(
      (p) => (p.wallet ?? 'MPT_RPN (legacy lock)') === 'TRADING_WALLET'
    )
    // §25 FFE join index (both orientations) — carbon copy of the right
    // HUD's ffeRunsByPair memo: flipflop-status positions[] carries the
    // merged run's spent leg (what was swapped in) and recv leg (the pile
    // held). Pre-keyed in BOTH orientations so any manual row joins,
    // whatever direction it tracks. Built inline from the same
    // flipflop-status poll this node build already consumes (deps already
    // include it), so no extra data pass.
    const ffeRunsByPair = new Map<string, FfeRun>()
    for (const run of flipFlopStatus?.positions ?? []) {
      if (!run.runSpentCurrency || !run.runRecvCurrency) continue
      ffeRunsByPair.set(
        ffeLegKey(
          run.runSpentCurrency,
          run.runSpentIssuer,
          run.runRecvCurrency,
          run.runRecvIssuer,
        ),
        run,
      )
      ffeRunsByPair.set(
        ffeLegKey(
          run.runRecvCurrency,
          run.runRecvIssuer,
          run.runSpentCurrency,
          run.runSpentIssuer,
        ),
        run,
      )
    }
    // §31 chip-feed manual index (2026-11-07): the manual wallet's OWN
    // ledger-truth runs from the manualBook mirror (Option A) — wallet-exact
    // join for the bottom-circle hover chip. The bot-book map above stays
    // PnL-gauge-only so the two wallets' piles never cross-contaminate.
    const manualRunsByPair = new Map<string, ManualBookRun>()
    for (const run of flipFlopStatus?.manualBook?.positions ?? []) {
      if (!run.runSpentCurrency || !run.runRecvCurrency) continue
      manualRunsByPair.set(
        ffeLegKey(
          run.runSpentCurrency,
          run.runSpentIssuer,
          run.runRecvCurrency,
          run.runRecvIssuer,
        ),
        run,
      )
      manualRunsByPair.set(
        ffeLegKey(
          run.runRecvCurrency,
          run.runRecvIssuer,
          run.runSpentCurrency,
          run.runSpentIssuer,
        ),
        run,
      )
    }
    if (manualRows.length > 0) {
      const count = manualRows.length

      for (let i = 0; i < count; i++) {
        const pos = manualRows[i]
        // The node represents the HELD leg — what the swap delivered and we
        // sit in (same held-leg semantics as the top circle).
        const symbol =
          normalizeCurrency(pos.target_asset || pos.asset || '').toUpperCase() ||
          `MPT-${i}`
        // §22 two-asset identity: the node IS the active swap position —
        // source (entry/spent leg) over the held leg, "SGB/XAH" — the same
        // leg order the right-HUD row paints (asset → target_asset). Legacy
        // rows with no recorded target degrade to the single held ticker.
        const sourceLeg = shortPairLeg(pos.asset)
        const heldLeg = shortPairLeg(pos.target_asset || pos.asset)
        const pairLabel =
          sourceLeg && heldLeg && sourceLeg !== heldLeg
            ? `${sourceLeg}/${heldLeg}`
            : heldLeg
        const angle = (2 * Math.PI * i) / count - Math.PI / 2

        // Same radial PnL gauge as the bot ring.
        // §25 FFE-parity PnL re-source (2026-10-26 operator ruling, input
        // side only): the TOP circle's gauge reads the engine watch-book
        // run (grossProfitPercent, ratio-gated) — the manual circle now
        // joins the SAME run via the both-orientation FFE index above and
        // the same drawer template as the right HUD, so both circles of
        // one pair move as one. Rows with no matched-or-aligned run keep
        // the manual pnl_pct convention (pnlRaw × 100).
        // Feed-gap guard (unchanged): rows whose legs are not priced by
        // the live feed park neutral at 0 — a matched run never overrides
        // that honesty gate.
        const entryPriceXrp = pos.entry_price_xrp ?? 0
        const currentPriceXrp = pos.current_price_xrp ?? 0
        const isUnpriced = !(currentPriceXrp > 0) || !(entryPriceXrp > 0)
        const ffeRun =
          ffeRunsByPair.get(
            ffeLegKey(pos.asset, pos.issuer, pos.target_asset, pos.target_issuer),
          ) ??
          ffeRunsByPair.get(
            ffeLegKey(pos.target_asset, pos.target_issuer, pos.asset, pos.issuer),
          ) ??
          null
        // Head-orientation guard: the run must be HOLDING the manual row's
        // held leg (target_asset, degenerate to asset) to speak for it —
        // direction mismatches stay manual (same aligned rule the right
        // HUD drawer runs).
        const aligned =
          ffeRun &&
          ffeCurKey(ffeRun.runRecvCurrency) === ffeCurKey(pos.target_asset || pos.asset)
            ? ffeRun
            : null
        // §31 chip legs (2026-11-07): resolve the manual wallet's OWN
        // ledger-truth run from the manualBook mirror so the bottom chip
        // shows the TRADING_WALLET's injected pile — wallet-exact, never the
        // bot wallet's pile (the `aligned` bot run above stays PnL-gauge
        // only, untouched). Head guard keeps run.recv == this row's held leg.
        const manualAligned =
          manualRunsByPair.get(
            ffeLegKey(pos.asset, pos.issuer, pos.target_asset, pos.target_issuer),
          ) ??
          manualRunsByPair.get(
            ffeLegKey(pos.target_asset, pos.target_issuer, pos.asset, pos.issuer),
          ) ??
          null
        const manualChipRun =
          manualAligned &&
          ffeCurKey(manualAligned.runRecvCurrency) === ffeCurKey(pos.target_asset || pos.asset)
            ? manualAligned
            : null
        // Chip legs: the manualbook run wins when its pile/spend are
        // recorded; the legacy MPT columns stay the honest fallback when a
        // pair is tracked but not yet mirrored with run legs.
        const chipRecvAmount =
          manualChipRun && (manualChipRun.runRecvAmount ?? 0) > 0
            ? Number(manualChipRun.runRecvAmount)
            : (pos.recv_amount ?? 0)
        const chipSpentAmount =
          manualChipRun && (manualChipRun.runSpentAmount ?? 0) > 0
            ? Number(manualChipRun.runSpentAmount)
            : (pos.spent_amount ?? 0)
        const pnl =
          aligned && aligned.ratio > 0
            ? (aligned.grossProfitPercent ?? 0)
            : isUnpriced
              ? 0
              : (pos.pnl_pct ?? 0)
        const dynamicRadius = pnlOrbitRadius(pnl)

        const x = Math.cos(angle) * dynamicRadius
        const y = -RING_PLANE_OFFSET_Y
        const z = Math.sin(angle) * dynamicRadius

        // 2026-11-10 operator ruling: 0.35 → 0.28 (80%) — same size as the
        // top circle + bot ring; both stacked circles gain room as the
        // injected-swap pile grows.
        const nodeRadius = 0.28

        let color = RING_PNL_BUCKET_COLORS
          ? getCurrencyColor(symbol)
          : resolveUniqueRingColor(symbol, seenRingColors)
        let visualState: 'idle' | 'active' | 'alert' | 'critical' = 'idle'
        if (isUnpriced) {
          // Parked (unpriced): neutral slate, idle breathing — the honest
          // "awaiting live price" state, never a −100% red illusion.
          color = '#94a3b8'
          visualState = 'idle'
        } else if (RING_PNL_BUCKET_COLORS) {
          if (pnl >= 100) {
            color = '#ffffff'
            visualState = 'active'
          } else if (pnl >= 25) {
            color = '#00ff88'
            visualState = 'active'
          } else if (pnl >= 0) {
            // Winning / breakeven — keep the deterministic currency color
          } else if (pnl > -25) {
            color = '#ff8800'
            visualState = 'alert'
          } else {
            color = '#ff4444'
            visualState = 'critical'
          }
        }

        nodes.push({
          id: `mpt-man-${pos.pair_key || `${symbol}-${i}`}`,
          position: [x, y, z],
          category: 'isolated',
          state: visualState,
          value: pos.balance ?? 0,
          radius: nodeRadius,
          color,
          // 2026-11-12 circle touch-down: same 15% cooler glow as the TOP
          // circle above (uGlowScale 1.0 → 0.85) — both stacked circles and
          // the bot page's outer ring ride the identical touch-down value.
          glowScale: 0.85,
          label: pairLabel || symbol,
          metadata: {
            pairKey: pos.pair_key ?? null,
            symbol: symbol,
            circle: 'manual-bottom',
            wallet: pos.wallet ?? 'MPT_RPN (legacy lock)',
            sourceAsset: pos.asset,
            targetAsset: pos.target_asset ?? null,
            direction: pos.direction ?? null,
            engineState: pos.state ?? pos.direction ?? 'ACTIVE',
            entryPriceXrp: pos.entry_price_xrp,
            currentPriceXrp: pos.current_price_xrp,
            priced: !isUnpriced,
            grossProfitPercent: pnl,
            balance: pos.balance,
            isReverseSwap: pos.is_reverse_swap,
            peakRatio: pos.peak_ratio ?? null,
            pullbackFromPeak: pos.pullback_from_peak ?? null,
            profitThresholdCrossed: pos.profit_threshold_crossed ?? null,
            // Latest Position legs (2026-10-24 full-pile-reset ruling):
            // the LATEST injected swap's delivered pile + spent units.
            // 2026-11-07 §31 parity: manualBook ledger-truth run legs win
            // (manual wallet exact); legacy MPT columns remain the fallback.
            latestRecvAmount: chipRecvAmount,
            latestSpentAmount: chipSpentAmount,
            animationBehavior: 'radial-breathe',
          },
        })
      }
    }

    return nodes
  }, [ammBalances, mptStates, mptData, flipFlopStatus])


  // ── Derive 3D tracers from recent strikes ────────────────────────────────

  const botTracers: StellarTracer[] = useMemo(() => {
    const strikes = pondState?.recentStrikes ?? []
    if (strikes.length === 0 || botNodes.length === 0) return []

    // Build a lookup from node id → position
    const nodeMap = new Map<string, [number, number, number]>()
    for (const n of botNodes) {
      nodeMap.set(n.id, n.position)
    }

    const tracers: StellarTracer[] = []
    for (const strike of strikes) {
      // pathNodeIds is like ["ASSET_SOLD-ASSET_BOUGHT"]
      for (const pathId of strike.pathNodeIds) {
        const pos = nodeMap.get(pathId)
        if (pos) {
          tracers.push({
            id: strike.id,
            from: [0, 0, 0], // origin (core)
            to: pos,
            color: strike.success ? '#22d3ee' : '#ef4444',
            speed: strike.success ? 1.5 : 0.8,
          })
        }
      }
    }
    return tracers
  }, [pondState?.recentStrikes, botNodes])

  // ── Node selection (Option A click-to-identify) ─────────────────────────
  // Hover chips are handled by the canvas itself (showHoverChip DOM overlay).
  // Clicking a node toggles selection into the NODE DETAIL micro-drawer —
  // selectedNodeId existed since the first cut; this finally lights it up.
  // Deriving from botNodes means a retired position auto-dismisses.

  const handleNodeClick = useCallback((node: StellarNode) => {
    setSelectedNodeId((prev) => (prev === node.id ? null : node.id))
  }, [])

  const selectedNode = useMemo<StellarNode | null>(() => {
    if (!selectedNodeId) return null
    return botNodes.find((n) => n.id === selectedNodeId) ?? null
  }, [botNodes, selectedNodeId])

  // Family-aware detail rows for the selected node (AMM core / ring MPTs).
  const detailRows = useMemo<DetailRow[]>(() => {
    const node = selectedNode
    if (!node) return []
    const meta = (node.metadata ?? {}) as Record<string, unknown>
    const str = (v: unknown): string | null =>
      typeof v === 'string' && v.length > 0 ? v : null
    const circle = str(meta.circle)

    if (!circle && node.id.startsWith('amm-')) {
      const engineState = (str(meta.engineState) ?? 'IDLE').toUpperCase()
      return [
        { label: 'CURRENCY', value: node.label ?? '—', tone: 'neutral' },
        { label: 'PARTITION', value: str(meta.capitalPartition) ?? '—', tone: 'neutral' },
        { label: 'BALANCE (XRP)', value: fmtMetric(meta.balance), tone: 'neutral' },
        { label: 'ENGINE', value: engineState, tone: ENGINE_STATE_TONES[engineState] ?? 'neutral' },
      ]
    }

    const rows: DetailRow[] = []
    const direction = str(meta.direction)
    const engineState = str(meta.engineState)
    // §22 pair identity — the two assets this position binds: source
    // (entry/spent leg) → held leg, the same ordering the right-HUD row
    // paints (asset → target_asset). Legacy rows without a recorded
    // target degrade to the single held ticker.
    const pairSrc = shortPairLeg(str(meta.sourceAsset))
    const pairHeld =
      shortPairLeg(str(meta.targetAsset)) || shortPairLeg(str(meta.symbol))
    rows.push({
      label: 'PAIR',
      value:
        pairSrc && pairHeld && pairSrc !== pairHeld
          ? `${pairSrc} → ${pairHeld}`
          : pairHeld || pairSrc || '—',
      tone: 'neutral',
    })
    rows.push({
      label: 'DIRECTION',
      value: direction ?? engineState ?? 'ACTIVE',
      tone: engineState ? ENGINE_STATE_TONES[engineState.toUpperCase()] ?? 'neutral' : 'neutral',
    })
    // Bot watch-book drawer (bot-top) re-rows this vocabulary engine-first
    // in its own branch below (2026-10-25 carbon-copy ruling) — the MPT-row
    // order here stays for the manual-bottom circle only.
    if (circle !== 'bot-top') {
      rows.push({ label: 'ENTRY (XRP)', value: fmtMetric(meta.entryPriceXrp), tone: 'neutral' })
      rows.push({ label: 'CURRENT (XRP)', value: fmtMetric(meta.currentPriceXrp), tone: 'neutral' })
      rows.push(fmtPnlCell(meta.grossProfitPercent, meta.priced))
      rows.push({ label: 'PNL SRC', value: str(meta.pnlSource) ?? '—', tone: 'neutral' })
      rows.push({ label: 'BALANCE', value: fmtMetric(meta.balance), tone: 'neutral' })

      if (meta.ffeMatched === true) {
        const ffeSwaps = meta.ffeRunSwapCount
        rows.push({
          label: 'FFE RUN',
          value: typeof ffeSwaps === 'number' ? `×${ffeSwaps} MATCHED` : 'MATCHED',
          tone: 'up',
        })
      }
    }

    if (circle === 'manual-bottom') {
      // ── Latest Position / Reverse position (2026-10-24 full-pile-reset
      // ruling): the pair's latest injected swap legs + the flip-back pile
      // at the live ratio vs the injected spend (+20% swap-back bar). The
      // tracked price is target-per-source (recv-per-spent) ⇒ reverse =
      // recv ÷ current. The spend is ONLY the stored spent_amount — deriving
      // it from a legacy entry ratio would print garbage on pre-reset rows
      // (blended anchor ≠ the latest swap's ratio); those render
      // "spend not recorded". Hidden for rows without a recorded pile.
      const recv = Number(meta.latestRecvAmount)
      const spent = Number(meta.latestSpentAmount)
      const cur = Number(meta.currentPriceXrp)
      const recvOk = Number.isFinite(recv) && recv > 0
      const spentOk = Number.isFinite(spent) && spent > 0
      if (recvOk || spentOk) {
        if (recvOk) {
          rows.push({
            label: 'LATEST POSITION',
            value: spentOk && pairSrc
              ? `${fmtMetric(spent, 2)} ${pairSrc} → ${fmtMetric(recv, 2)} ${pairHeld || '—'}`
              : `→ ${fmtMetric(recv, 2)} ${pairHeld || '—'}${spentOk ? '' : ' · spend not recorded'}`,
            tone: 'neutral',
          })
        }
        const reverse = recvOk && Number.isFinite(cur) && cur > 0 ? recv / cur : 0
        if (reverse > 0) {
          const revPct = spentOk ? ((reverse - spent) / spent) * 100 : null
          rows.push({
            label: 'REVERSE POSITION',
            value: `${fmtMetric(reverse, 2)} ${pairSrc || pairHeld || '—'}${
              revPct != null ? ` (${revPct >= 0 ? '+' : ''}${revPct.toFixed(2)}%)` : ''
            }`,
            tone: revPct != null ? (revPct >= 0 ? 'up' : revPct <= -25 ? 'critical' : 'warn') : 'neutral',
          })
        }
        if (spent > 0 && pairSrc) {
          const target = spent * 1.2
          const toGo = reverse > 0 ? ((reverse - target) / target) * 100 : null
          rows.push({
            label: 'SWAP-BACK TARGET',
            value: `≥ ${fmtMetric(target, 2)} ${pairSrc} (+20%)${
              toGo != null ? ` · ${toGo >= 0 ? '+' : ''}${toGo.toFixed(1)}%` : ''
            }`,
            tone: toGo != null && toGo >= 0 ? 'up' : 'neutral',
          })
        }
      }
      // Trailing-stop readout (MPT table columns). Pile-truth ruler
      // (operator 2026-10-24 "we want truth"): rows with the latest swap's
      // ledger legs recorded track HEAP (best flip-back vs spend — the same
      // REVERSE ruler as the cards above); legacy rows keep the price
      // ratio. pullback_from_peak arrives as a fraction (0.05 = 5%), the
      // same scale the bot's own logs print — scale ×100 here like they do.
      const peak = Number(meta.peakRatio)
      const pileTruth = recvOk && spentOk
      if (Number.isFinite(peak)) {
        rows.push({
          label: pileTruth ? 'PEAK HEAP' : 'PEAK RATIO',
          value: pileTruth && peak > 0
            ? `×${fmtMetric(peak, 3)} · pile ${(peak - 1 >= 0 ? '+' : '')}${((peak - 1) * 100).toFixed(1)}%`
            : fmtMetric(peak, 4),
          tone: 'neutral',
        })
      }
      const pullback = Number(meta.pullbackFromPeak)
      if (Number.isFinite(pullback)) {
        rows.push({ label: 'PULLBACK', value: `${fmtMetric(pullback * 100, 2)}%`, tone: 'warn' })
      }
      const crossed = meta.profitThresholdCrossed === true
      rows.push({ label: 'THRESHOLD', value: crossed ? 'CROSSED' : 'ARMED', tone: crossed ? 'up' : 'neutral' })
    }

    if (circle === 'bot-top') {
      // ── Bot watch-book drawer — carbon copy of the Bot page drawer's
      //     bot-ring branch (2026-10-25 operator ruling: the TOP circle IS
      //     the bot page's ring). Engine-truth price basis (null → '—',
      //     never a fake 0), PARKED-guarded P&L, the live FFE RUN swap
      //     counter, ledger-leg LATEST/REVERSE POSITION rows, SWAP-BACK
      //     TARGET on the LIVE minProfitLock bar (never a hardcoded 20%),
      //     and the auto-flop THRESHOLD states.
      const liveLock = flipFlopStatus?.minProfitLock
      const armLock = liveLock != null && liveLock > 1 ? liveLock : 1.2
      const engineEntry = meta.entryPriceXrp
      const engineCur = meta.currentPriceXrp
      const entry =
        typeof engineEntry === 'number' && Number.isFinite(engineEntry)
          ? engineEntry
          : null
      const cur =
        typeof engineCur === 'number' && Number.isFinite(engineCur) ? engineCur : null
      rows.push({
        label: 'ENTRY (XRP)',
        value: entry == null ? '—' : fmtMetric(entry),
        tone: 'neutral',
      })
      rows.push({
        label: 'CURRENT (XRP)',
        value: cur == null ? '—' : fmtMetric(cur),
        tone: 'neutral',
      })
      rows.push(fmtPnlCell(meta.grossProfitPercent, meta.priced))
      rows.push({ label: 'PNL SRC', value: str(meta.pnlSource) ?? '—', tone: 'neutral' })
      const bal = meta.balance
      rows.push({
        label: 'BALANCE',
        value: typeof bal === 'number' && Number.isFinite(bal) ? fmtMetric(bal) : '—',
        tone: 'neutral',
      })
      if (meta.ffeMatched === true) {
        const ffeSwaps = meta.ffeRunSwapCount
        rows.push({
          label: 'FFE RUN',
          value:
            typeof ffeSwaps === 'number' && Number.isFinite(ffeSwaps)
              ? `×${fmtMetric(ffeSwaps, 0)} SWAPS · LIVE`
              : 'LIVE',
          tone: 'up',
        })
      }

      // ── Latest Position / Reverse position — the run's ledger legs
      //     (recv/spent pile + the engine's live flip-back estimate).
      //     Bot drawer math, not the manual circle's recv÷current ratio.
      const recvRaw = meta.latestRecvAmount
      const recv =
        typeof recvRaw === 'number' && Number.isFinite(recvRaw) ? recvRaw : NaN
      const spentRaw = meta.latestSpentAmount
      const spent =
        typeof spentRaw === 'number' && Number.isFinite(spentRaw) ? spentRaw : NaN
      const recvOk = recv > 0
      const spentOk = spent > 0
      const botSrc = shortPairLeg(str(meta.latestSourceAsset)) || pairSrc
      const botHeld = pairHeld
      if (recvOk) {
        rows.push({
          label: 'LATEST POSITION',
          value: spentOk && botSrc
            ? `${fmtMetric(spent, 2)} ${botSrc} → ${fmtMetric(recv, 2)} ${botHeld || '—'}`
            : `→ ${fmtMetric(recv, 2)} ${botHeld || '—'} · spend not recorded`,
          tone: 'neutral',
        })
      }
      const reverseRaw = meta.latestReverseAmount
      const reverse =
        typeof reverseRaw === 'number' && Number.isFinite(reverseRaw) && reverseRaw > 0
          ? reverseRaw
          : 0
      if (reverse > 0) {
        const revPct = spentOk ? ((reverse - spent) / spent) * 100 : null
        rows.push({
          label: 'REVERSE POSITION',
          value: `${fmtMetric(reverse, 2)} ${botSrc || botHeld || '—'}${
            revPct != null ? ` (${revPct >= 0 ? '+' : ''}${revPct.toFixed(2)}%)` : ''
          }`,
          tone:
            revPct != null
              ? revPct >= 0
                ? 'up'
                : revPct <= -25
                  ? 'critical'
                  : 'warn'
              : 'neutral',
        })
      }
      if (spentOk && botSrc) {
        const swapBackTarget = spent * armLock
        const armPct = ((armLock - 1) * 100).toFixed(1)
        const toGo =
          reverse > 0 ? ((reverse - swapBackTarget) / swapBackTarget) * 100 : null
        rows.push({
          label: 'SWAP-BACK TARGET',
          value: `≥ ${fmtMetric(swapBackTarget, 2)} ${botSrc} (+${armPct}%)${
            toGo != null ? ` · ${toGo >= 0 ? '+' : ''}${toGo.toFixed(1)}%` : ''
          }`,
          tone: toGo != null && toGo >= 0 ? 'up' : 'neutral',
        })
      }

      // ── Trailing-stop readout — pile-truth ruler (bot §"PEAK HEAP"):
      //     rows with the run's ledger legs recorded track HEAP (best
      //     flip-back vs spend — the same REVERSE ruler); pullback arrives
      //     as a fraction (0.05 = 5%) — ×100 like the bot's own logs print.
      const peakRaw = meta.peakRatio
      const peak =
        typeof peakRaw === 'number' && Number.isFinite(peakRaw) ? peakRaw : null
      const pileTruth = recvOk && spentOk
      if (peak != null) {
        rows.push({
          label: pileTruth ? 'PEAK HEAP' : 'PEAK RATIO',
          value: pileTruth && peak > 0
            ? `×${fmtMetric(peak, 3)} · pile ${(peak - 1 >= 0 ? '+' : '')}${((peak - 1) * 100).toFixed(1)}%`
            : fmtMetric(peak, 4),
          tone: 'neutral',
        })
      }
      const pullbackRaw = meta.pullbackFromPeak
      const pullback =
        typeof pullbackRaw === 'number' && Number.isFinite(pullbackRaw)
          ? pullbackRaw
          : null
      if (pullback != null) {
        rows.push({ label: 'PULLBACK', value: `${fmtMetric(pullback * 100, 2)}%`, tone: 'warn' })
      }
      const armedCrossed = meta.profitThresholdCrossed === true
      rows.push({
        label: 'THRESHOLD',
        value: armedCrossed
          ? 'CROSSED · AUTO-FLOP PENDING'
          : `WATCHING · ARM AT +${((armLock - 1) * 100).toFixed(0)}%`,
        tone: armedCrossed ? 'up' : 'neutral',
      })
    }

    return rows
  }, [selectedNode, flipFlopStatus])

  // ── Derive splash ripple data ───────────────────────────────────────────

  const splashRippleData = useMemo(() => {
    const splashes = pondState?.recentSplashes ?? []
    return splashes.map((s) => ({
      id: s.id,
      position: [0, 0, 0] as [number, number, number], // origin ripple
      radius: Math.min(s.impactSizeXrp * 0.5, 3),
      intensity: s.direction === 'SELL' ? 0.7 : 0.4,
      color: s.direction === 'SELL' ? '#ef4444' : '#22d3ee',
    }))
  }, [pondState?.recentSplashes])

  // ── Derive ghost trail data ─────────────────────────────────────────────

  const ghostTrailData = useMemo(() => {
    const ghosts = pondState?.ghostPaths ?? []
    return ghosts.map((g) => ({
      id: g.id,
      pathNodeIds: g.pathNodeIds,
      decayPhase: g.decayPhase,
      missedProfitXrp: g.missedProfitXrp,
      latencyGapMs: g.latencyGapMs,
    }))
  }, [pondState?.ghostPaths])

  // ── Derive data stream data ─────────────────────────────────────────────

  const dataStreamData = useMemo(() => {
    const metrics = botData?.metrics ?? []
    return metrics.map((m) => ({
      id: `${m.asset_sold}-${m.asset_bought}`,
      from: m.asset_sold,
      to: m.asset_bought,
      volume: m.total_sold + m.total_bought,
      tradeCount: m.trade_count,
    }))
  }, [botData?.metrics])

  // ── Derive alert beacon data ────────────────────────────────────────────

  const alertBeaconData = useMemo(() => {
    return events
      .filter((e) => e.level === 'WARN' || e.level === 'ERROR')
      .slice(0, 8)
      .map((e) => ({
        id: e.timestamp,
        level: e.level as 'WARN' | 'ERROR',
        message: e.message,
        pair: e.pair,
      }))
  }, [events])

  // ── Derive execution ring data ──────────────────────────────────────────

  const executionRingData = useMemo(() => {
    const strikes = pondState?.recentStrikes ?? []
    return strikes
      .filter((s) => s.success)
      .map((s) => ({
        id: s.id,
        profitXrp: s.profitXrp,
        pathNodeIds: s.pathNodeIds,
      }))
  }, [pondState?.recentStrikes])

  // ── Derive order book depth data ────────────────────────────────────────

  const orderBookDepthData = useMemo(() => {
    const metrics = botData?.metrics ?? []
    return metrics.map((m) => ({
      id: `${m.asset_sold}-${m.asset_bought}`,
      pair: `${m.asset_sold}/${m.asset_bought}`,
      volume: m.total_sold + m.total_bought,
      tradeCount: m.trade_count,
    }))
  }, [botData?.metrics])

  // ── Derive capital flow data ────────────────────────────────────────────

  const capitalFlowData = useMemo(() => {
    const metrics = botData?.metrics ?? []
    return metrics.map((m) => ({
      id: `${m.asset_sold}-${m.asset_bought}`,
      from: m.asset_sold,
      to: m.asset_bought,
      amount: Math.abs(m.total_profit),
      profit: m.total_profit,
    }))
  }, [botData?.metrics])

  // ── Comms: active rule monitors + telemetry logs ────────────────────────

  const commsRules = useMemo(() => {
    return MOCK_COMMS.comms.activeMonitors.map((m) => ({
      id: m.monitorId,
      name: m.monitorId,
      description: '',
      enabled: m.status === 'RUNNING',
      status: m.status,
    }))
  }, [])

  const commsLogEntries = useMemo(() => {
    return MOCK_COMMS.comms.telemetryLogs.map((l) => ({
      timestamp: l.timestamp,
      ruleName: l.id,
      triggerValue: l.level,
      status: l.level,
      message: l.message,
    }))
  }, [])

  const commsLoading = false

  // ── Engine state for pulse waves ────────────────────────────────────────

  const isEngineActive = pondState?.engineState === 'EXECUTING' || pondState?.engineState === 'ACTIVE_IDLE'

  // ── Gravity Well (Central Core/Nucleus) driven by TPM rate ─────────────

  const gravityWell = useMemo(() => {
    const uptime = botData?.uptime_seconds ?? 0
    const trades = botData?.total_trades ?? 0
    if (uptime <= 0 || trades <= 0) {
      return { active: false, intensity: 0, pulseRate: 0.5 }
    }
    const tpm = (trades / uptime) * 60 // trades per minute
    // Map TPM to intensity: 0 TPM → 0.05, 60 TPM → 1.0 (saturate)
    const intensity = Math.min(1.0, Math.max(0.05, tpm / 60))
    // Pulse rate in Hz: base 0.5 Hz + scaled by intensity
    const pulseRate = 0.5 + intensity * 1.5
    return { active: true, intensity, pulseRate }
  }, [botData?.uptime_seconds, botData?.total_trades])

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-screen bg-zinc-950 text-zinc-200 overflow-hidden">
      {/* Top Navigation Bar — minimal branding header */}
      <TopNavBar_R />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        {/* 3D Stellar Canvas — Bioluminescent Cyans theme (upper portion) */}
        <div className="flex-[3] relative min-h-0">
          <div className="absolute inset-0 z-0">
            <StellarCanvas
            nodes={botNodes}
            tracers={botTracers}
            theme={BOT_THEME}
            gravityWell={gravityWell}
            onNodeClick={handleNodeClick}
            showHoverChip={true}
            chipSubtitleOf={ringChipSubtitle}
            chipDetailOf={botTopChipDetail}
            // ── New 3D object data ──────────────────────────────────────────
            splashRippleData={splashRippleData}
            ghostTrailData={ghostTrailData}
            dataStreamData={dataStreamData}
            alertBeaconData={alertBeaconData}
            executionRingData={executionRingData}
            orderBookDepthData={orderBookDepthData}
            capitalFlowData={capitalFlowData}
            // ── Feature flags ──────────────────────────────────────────────
            showSplashRipples={splashRippleData.length > 0}
            showGhostPaths={false}
            showGhostTrails={ghostTrailData.length > 0}
            showDataStreams={dataStreamData.length > 0}
            showPulseWaves={isEngineActive}
            showAlertBeacons={alertBeaconData.length > 0}
            showExecutionRings={executionRingData.length > 0}
            // ── Data context (pass-through for future visual layers) ────────
            pondState={pondState}
            botData={botData}
            showMeshNebula={botNodes.length > 0}
            showQuantumFoam={true}
            showOrderBookDepth={orderBookDepthData.length > 0}
            showCapitalFlows={capitalFlowData.length > 0}
            // ── Core features ──────────────────────────────────────────────
            // 2026-11-12 radar look-parity: floor OFF — no light-blue polar
            // grid at y=-4; the canvas reads as a true small galaxy (same as
            // the bot page; supersedes the earlier "radar keeps showGrid"
            // note in the bot-page diff).
            showGrid={false}
            showAmbientParticles={true}
            showBloom={true}
            showOrbitControls={true}
            // 2026-11-12 radar look-parity: ⟳ HUD toggle controls the spin.
            autoRotate={canvasAutoRotate}
            showCoreLight={true}
            showRing={true}
            showPerimeterHud={true}
            showTracers={botTracers.length > 0}
            // ── Redline Bounding Sphere ────────────────────────────────────
            showRedlineSphere={true}
            // Profit-threshold force field: the sphere edge sits on the threshold
            // orbit circle (plane-corrected so the surface meets BOTH stacked
            // circles exactly where profit = the slider's flip-flop arm gate).
            redlineRadius={Math.sqrt(
              pnlOrbitRadius(flipFlopThresholdPct) ** 2 + RING_PLANE_OFFSET_Y ** 2,
            )}
            redlinePlaneOffsetY={RING_PLANE_OFFSET_Y}
            redlineForceFieldMode={true}
            rotationalCapitalAllocation={(guardrails?.rotationalCapitalAllocation ?? 0) / 100}
            // ── Extended features (off by default on bot page) ─────────────
            showSentinelSweepers={false}
            showGuardianShields={guardrails !== null}
            showMacroBaseline={false}
            showCalibrationGrid={false}
            showWalletAnchor={botData !== null}
            showLiquidityTide={false}
            showMomentumVectors={false}
            showFeeVortex={false}
            showArbitrageSkeleton={false}
            showPathfinderWeb={false}
            showReversionZones={false}
            showSplashStrikePipeline={false}
            showManualPositions={true}
            showWhitelistRegistry={false}
            showTrancheBoundaries={false}
            showAlertRules={false}
            showNotificationPulses={false}
            showStatusDigest={false}
            showMuteOverlay={false}
            showGotifyStream={false}
            showXamanSignals={false}
            showPiCvOverlay={false}
            showQuestDbTelemetry={false}
            showRippledHealth={false}
            showMeshStress={false}
            showAdaptiveLiquidity={false}
            showWindowCalibration={false}
            showOffshoreRig={false}
            showWalletSnapshot={false}
            showSystemHeartbeat={false}
            showConceptOverlay={false}
          />
        </div>

        {/* Node Detail micro-drawer (Option A click-to-identify) — sits above
            the collapsed left tab (left-14 clears the 40px w-10 rail); the
            left/right HUD drawers (z-30) outrank it when expanded. */}
        {selectedNode && (
          <div
            className="absolute bottom-3 left-14 z-20 w-80 max-w-[calc(100%_-_5rem)] bg-zinc-950/85 backdrop-blur-md
                       border border-zinc-700/80 rounded-lg shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-zinc-800/80 bg-zinc-900/50">
              <span className="text-[10px] font-mono tracking-widest text-cyan-400 font-semibold">
                NODE DETAIL
              </span>
              <button
                onClick={() => setSelectedNodeId(null)}
                className="text-zinc-500 hover:text-zinc-100 text-xs font-mono transition-colors"
                title="Dismiss"
              >
                ✕
              </button>
            </div>

            {/* Identity */}
            <div className="flex items-center gap-2.5 px-3 py-2.5 border-b border-zinc-800/60">
              <span
                className="w-3 h-3 rounded-sm shrink-0"
                style={{ backgroundColor: selectedNode.color ?? '#6b7280' }}
              />
              <span className="text-sm font-mono font-bold text-zinc-100 tracking-wider truncate">
                {selectedNode.label ?? selectedNode.id}
              </span>
              <span className="ml-auto shrink-0 text-[9px] font-mono tracking-widest text-zinc-500">
                {nodeFamilyLabel(selectedNode)}
              </span>
            </div>

            {/* Rows */}
            <div className="px-3 py-2.5 grid grid-cols-1 gap-y-1">
              {detailRows.map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-3">
                  <span className="text-[9px] font-mono tracking-widest text-zinc-500">{row.label}</span>
                  <span
                    className={`text-[11px] font-mono font-semibold truncate ${TONE_CLASSES[row.tone]}`}
                    title={row.value}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        </div>

        {/* ─────────────────────────────────────────────────────────────── */}
        {/* LEFT HUD DRAWER (Engine Params)                                */}
        {/* ─────────────────────────────────────────────────────────────── */}
        <div
          className={`absolute top-3 left-3 bottom-3 z-30 transition-all duration-300 ease-in-out flex ${
            isLeftOpen ? 'w-80' : 'w-10'
          }`}
        >
          {/* Collapsed Vertical Tab Button */}
          {!isLeftOpen && (
            <button
              onClick={() => setIsLeftOpen(true)}
              className="w-10 h-full bg-zinc-950/55 backdrop-blur-md border border-zinc-800/80 rounded-lg
                         flex flex-col items-center justify-between py-6 text-zinc-400 hover:text-emerald-400
                         hover:border-emerald-500/50 shadow-xl transition-all group"
              title="Open Engine Parameters"
            >
              <span className="text-sm font-mono text-emerald-500 font-bold group-hover:scale-125 transition-transform">
                ▶
              </span>
              <span className="text-[12px] font-mono tracking-widest text-zinc-400 group-hover:text-zinc-200 uppercase [writing-mode:vertical-lr] rotate-180">
                FORCE FIELD CONTROLS
              </span>
              <span className="text-sm text-emerald-500/60">⚙</span>
            </button>
          )}

          {/* Expanded Drawer Content */}
          {isLeftOpen && (
            <div className="w-full h-full bg-zinc-950/60 backdrop-blur-md border border-zinc-800 rounded-lg p-3 shadow-2xl flex flex-col overflow-y-auto relative">
              {/* Collapse Header Control */}
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-800/80">
                <span className="text-sm font-mono text-emerald-400 font-semibold tracking-wider flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  FORCE FIELD
                </span>
                <button
                  onClick={() => setIsLeftOpen(false)}
                  className="px-2 py-0.5 text-sm font-mono text-zinc-400 hover:text-zinc-100 bg-zinc-900 border border-zinc-700/60 rounded hover:border-zinc-500 transition-colors"
                >
                  ◀ COLLAPSE
                </button>
              </div>

              <LeftHudPanel_R
                onInjectTrade={() => setShowInjectionModal(true)}
                profitThresholdPct={flipFlopThresholdPct}
                onProfitThresholdChange={handleProfitThresholdChange}
                thresholdSync={thresholdSync}
                engineLiveThresholdPct={engineLiveThresholdPct}
                mptPullbackPct={mptPullbackPct}
                onMptPullbackChange={handleMptPullbackChange}
                mptSync={mptSync}
                engineLiveMptPullbackPct={engineLiveMptPullbackPct}
              />
            </div>
          )}
        </div>

        {/* ─────────────────────────────────────────────────────────────── */}
        {/* RIGHT HUD DRAWER (Active Swap Positions)                       */}
        {/* ─────────────────────────────────────────────────────────────── */}
        <div
          className={`absolute top-3 right-3 bottom-3 z-30 transition-all duration-300 ease-in-out flex justify-end ${
            isRightOpen ? 'w-96' : 'w-10'
          }`}
        >
          {/* Collapsed Vertical Tab Button */}
          {!isRightOpen && (
            <button
              onClick={() => setIsRightOpen(true)}
              className="w-10 h-full bg-zinc-950/55 backdrop-blur-md border border-zinc-800/80 rounded-lg
                         flex flex-col items-center justify-between py-6 text-zinc-400 hover:text-cyan-400
                         hover:border-cyan-500/50 shadow-xl transition-all group"
              title="Open Active Swap Positions"
            >
              <span className="text-sm text-cyan-500/60">◧</span>
              <span className="text-[12px] font-mono tracking-widest text-zinc-400 group-hover:text-zinc-200 uppercase [writing-mode:vertical-lr]">
                ACTIVE SWAP POSITIONS
              </span>
              <span className="text-sm font-mono text-cyan-500 font-bold group-hover:scale-125 transition-transform">
                ◀
              </span>
            </button>
          )}

          {/* Expanded Drawer Content */}
          {isRightOpen && (
            <div className="w-full h-full bg-zinc-950/60 backdrop-blur-md border border-zinc-800 rounded-lg p-3 shadow-2xl flex flex-col overflow-y-auto relative">
              {/* Collapse Header Control */}
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-800/80">
                <button
                  onClick={() => setIsRightOpen(false)}
                  className="px-2 py-0.5 text-sm font-mono text-zinc-400 hover:text-zinc-100 bg-zinc-900 border border-zinc-700/60 rounded hover:border-zinc-500 transition-colors"
                >
                  COLLAPSE ▶
                </button>
                <span className="text-sm font-mono text-cyan-400 font-semibold tracking-wider flex items-center gap-1.5">
                  ACTIVE SWAP POSITIONS
                  <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                </span>
              </div>

              <RightHudPanel_R
                // ⟳ Orbit chip moved onto the panel's "Position Monitor" line
                // (2026-11-12 operator layout ruling: one row down so the
                // drawer header doesn't stack it; page keeps the state).
                // topCircleCount prop retired same day (bot-book re-source:
                // the drawer's bot list renders the SAME flipflop-status feed
                // botNodeCount dedupes — list = engine count, one book;
                // botNodeCount still feeds the StatusBar_R BOT badge below).
                autoRotate={canvasAutoRotate}
                onToggleAutoRotate={() => setCanvasAutoRotate((v) => !v)}
              />
            </div>
          )}
        </div>
      </div>

      {/* Status Bar */}
      <StatusBar_R
        bottomCircleNodes={manualNodeCount}
        topCircleNodes={botNodeCount}
      />

      {/* Injection Modal */}
      <InjectionModal
        open={showInjectionModal}
        onClose={() => setShowInjectionModal(false)}
        executionEndpoint="/api/manual/inject-swap"
      />
    </div>
  )
}