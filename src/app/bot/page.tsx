'use client'

import { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import StatusBar from '@/components/StatusBar'
import StellarCanvas from '@/components/StellarCanvas'
import type { StellarNode, StellarTracer } from '@/components/StellarCanvas'
import { BOT_THEME } from '@/components/StellarThemes'
import TopNavBar from '@/components/TopNavBar'
import LeftHudPanel from '@/components/LeftHudPanel'
import RightHudPanel from '@/components/RightHudPanel'
import InjectionModal from '@/components/InjectionModal'
import ForceExitModal from '@/components/ForceExitModal'
import ToastContainer from '@/components/ToastContainer'
import { useToast } from '@/hooks/useToast'
import type { PondState } from '@/app/api/trading-bot/pond-state/route'
import type { FlipFlopStatus } from '@/app/api/trading-bot/flipflop-status/route'
import { getCurrencyColor } from '@/utils/currencyColor'
import { RING_PNL_BUCKET_COLORS, pnlOrbitRadius, resolveUniqueRingColor } from '@/utils/ringColors'
import { normalizeCurrency } from '@/utils/currency-normalizer'
import {
  MOCK_ENGINE_PARAMS,
  MOCK_GUARDRAILS,
  MOCK_BOT_METRICS,
} from '@/mocks/mockData'

// ── FFE watch-book node helpers (mirror of RightHudPanel) ──────────────────
// 2026-10-25 watch-book ring re-source (operator ruling: "the nodes are the
// actual active positions of the bot"): the bot ring's nodes ARE the FlipFlop
// engine's watched positions — one node per flipflop-status positions row.
// ffeCurKey keeps the RIGHT HUD's same currency normalization (hex →
// readable, blank ⇒ "XRP") so both views key leg currencies identically.

/** Mirror of RightHudPanel's curKey: normalize ANY leg currency to one
 *  canonical readable token — hex → readable, empty/blank ("XRP" legs) → "XRP". */
const ffeCurKey = (c?: string | null): string => {
  const raw = (c ?? '').trim()
  if (!raw) return 'XRP'
  const norm = normalizeCurrency(raw).trim()
  return !norm || norm.toUpperCase() === 'XRP' ? 'XRP' : norm.toUpperCase()
}
/**
 * 2026-11-12 operator request ("fix the name of the amm nodes"): AMM balances
 * also include LP tokens whose currency code is XRPL's BINARY AMM LP-token
 * encoding — 40 hex chars starting with the reserved 0x03 byte (pool identity
 * bytes, NOT a printable ticker). hexToReadable byte-maps those into control
 * characters and mojibake (the funny hover-chip names). There is no ticker to
 * decode, so we name them honestly as LP tokens with a short hex tail of the
 * pool code: "LP-0DA981" etc. — unique per pool (0 collisions across the live
 * 48-code feed), mono caps, and everything else passes through ffeCurKey
 * untouched. */
const ffeAmmNodeLabel = (c?: string | null): string => {
  const raw = (c ?? '').trim()
  if (raw.length === 40 && /^[0-9A-Fa-f]+$/.test(raw) && /^03/i.test(raw)) {
    return `LP-${raw.substring(2, 8).toUpperCase()}`
  }
  return ffeCurKey(raw)
}



// ── Helpers ────────────────────────────────────────────────────────────────

function computeMockUptimeSeconds(uptimeIso: string): number {
  const uptime = new Date(uptimeIso).getTime()
  const now = Date.now()
  return Math.max(0, Math.floor((now - uptime) / 1000))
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
  peak_ratio: number
  profit_threshold_crossed: boolean
  pullback_from_peak: number
  recv_amount: number | null // raw units of target received by the LATEST injected swap (null for legacy rows)
}

// Raw row from GET /api/trading-bot/bot-events (QuestDB bot_events feed)
interface RawBotEvent {
  timestamp: string
  event_type: string
  asset: string
  message: string
  details: string
}
// ── Node Detail drawer vocabulary (ported from Radar's node-click drawer) ──
// Tone tables, row model and numeric/pnl formatters are shared vocabulary so
// the Bot page drawer reads identically to the Radar one (2026-10-25 port).
type TONE_CLASSES = Record<string, string>

type NodeRowTone = 'plain' | 'label' | 'good' | 'bad' | 'warn' | 'key'

const TONE_CLASSES: Record<NodeRowTone, string> = {
  plain: 'text-zinc-400',
  label: 'text-zinc-500',
  good: 'text-emerald-400',
  bad: 'text-red-400',
  warn: 'text-amber-400',
  key: 'text-cyan-300',
}

const ENGINE_STATE_TONES: Record<string, NodeRowTone> = {
  ACTIVE: 'good',
  WIN: 'good',
  EXPANDING: 'good',
  APEX: 'good',
  IDLE: 'plain',
  PARKED: 'plain',
  COMPRESSION: 'warn',
  LOSS: 'warn',
  DRAWDOWN: 'bad',
  'EXIT-IMMINENT': 'bad',
}

interface DetailRow {
  label: string
  value: string
  tone: NodeRowTone
}

/** Metric formatter — mirrors Radar's fmtMetric so drawer numerals match. */
function fmtMetric(value: unknown, digits = 6): string {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return String(value ?? '—')
  return n.toLocaleString('en-US', { maximumFractionDigits: digits })
}

/**
 * PnL cell — returns formatted percent plus tone for the sign. The PARKED
 * rule: unpriced positions (priced === false, the radar drawer's feed-gap
 * guard) render as PARKED, never as −100% (operator ruling: a parked row
 * is waiting on pricing, not a total loss). Priced-but-non-finite → '—'.
 */
function fmtPnlCell(
  pnl: number | null,
  priced: unknown = true,
): { text: string; tone: NodeRowTone } {
  if (priced === false) return { text: 'PARKED', tone: 'plain' }
  if (pnl == null || !Number.isFinite(pnl)) return { text: '—', tone: 'plain' }
  const sign = pnl > 0 ? '+' : ''
  return {
    text: `${sign}${fmtMetric(pnl, 2)}%`,
    tone: pnl > 0 ? 'good' : pnl < 0 ? 'bad' : 'plain',
  }
}

/** Family label — Bot mapping: ring nodes are positions, cores are AMM pools. */
function nodeFamilyLabel(node: StellarNode | null): string {
  const meta = (node?.metadata ?? {}) as Record<string, unknown>
  const circle = typeof meta.circle === 'string' ? meta.circle : null
  if (circle === 'bot-ring') return 'BOT RING POSITION'
  if (circle === 'bot-top') return 'BOT TOP CIRCLE'
  if (circle === 'manual-bottom') return 'MANUAL BOTTOM CIRCLE'
  return 'AMM POOL'
}

/** Compact pair leg display — mirrors Radar's leg shorthand (normalizeCurrency imported above). */
function shortPairLeg(currency: string | null | undefined): string {
  if (currency == null || currency.length === 0) return '—'
  const c = normalizeCurrency(currency)
  return c == null ? '—' : c === 'XRP' ? 'XRP' : c
}

/** Bot-ring hover-chip subtitle — radar ringChipSubtitle parity: headline
 *  (direction with the drawer's ledger-truth fallback), the engine state
 *  when it differs, then the P&L via fmtPnlCell so the feed-gap guard
 *  travels (unpriced ⇒ PARKED, never a fake percent). AMM cores return
 *  null so the chip keeps its AMM POOL family tag. */
function botRingChipSubtitle(node: StellarNode): string | null {
  const meta = (node.metadata ?? {}) as Record<string, unknown>
  const str = (v: unknown): string | null =>
    typeof v === 'string' && v.length > 0 ? v : null
  if (str(meta.circle) !== 'bot-ring') return null
  const direction = str(meta.direction)
  const engineState = str(meta.engineState)
  const headline = direction ?? engineState ?? 'ACTIVE'
  const parts: string[] = [headline]
  if (engineState && engineState.toUpperCase() !== headline.toUpperCase())
    parts.push(engineState)
  const pnlCell = fmtPnlCell(
    typeof meta.grossProfitPercent === 'number' ? meta.grossProfitPercent : null,
    meta.priced,
  )
  if (pnlCell.text !== '—') parts.push(pnlCell.text)
  return parts.join(' · ')
}

/** Bot-ring hover-chip detail lines — the radar NODE DETAIL drawer's
 *  LATEST POSITION / REVERSE POSITION rows as glanceable hover lines
 *  (operator ruling 2026-10-25: hovering a ring node should carry the
 *  position legs). Reads the legs resolved at node build time
 *  (latestRecvAmount/latestSpentAmount/latestSourceAsset/latestReverseAmount).
 *  AMM cores and legacy no-pile rows return null so the chip stays clean. */
function botRingChipDetail(node: StellarNode): string[] | null {
  const meta = (node.metadata ?? {}) as Record<string, unknown>
  const str = (v: unknown): string | null =>
    typeof v === 'string' && v.length > 0 ? v : null
  const num = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) ? v : NaN
  if (str(meta.circle) !== 'bot-ring') return null
  const recv = num(meta.latestRecvAmount)
  if (!(recv > 0)) return null // no recorded pile yet — keep the chip clean
  const spent = num(meta.latestSpentAmount)
  const spentOk = spent > 0
  const pairSrc = shortPairLeg(
    str(meta.latestSourceAsset) ?? str(meta.sourceAsset),
  ).toUpperCase()
  const pairHeld = shortPairLeg(str(meta.targetAsset) ?? str(meta.symbol)).toUpperCase()
  const heldDisp = pairHeld === '—' ? '—' : pairHeld
  const lines: string[] = [
    `LATEST ${spentOk ? `${fmtMetric(spent, 2)} ${pairSrc} → ` : ''}${fmtMetric(recv, 2)} ${heldDisp}${
      spentOk ? '' : ' · spend not recorded'
    }`,
  ]
  const reverse = num(meta.latestReverseAmount)
  if (reverse > 0) {
    const revPct = spentOk ? ((reverse - spent) / spent) * 100 : null
    lines.push(
      `REVERSE ${fmtMetric(reverse, 2)} ${pairSrc !== '—' ? pairSrc : heldDisp}${
        revPct != null ? ` (${revPct >= 0 ? '+' : ''}${revPct.toFixed(2)}%)` : ''
      }`,
    )
  }
  return lines
}

// Structural mirrors of RightHudPanel's local BotEvent / CommsMessage shapes
interface HudEvent {
  id: string
  timestamp: string
  type: string
  description: string
  assetPair?: string
  profit?: number
}

interface HudComms {
  id: string
  timestamp: string
  level: 'INFO' | 'WARN' | 'ALERT' | 'SUCCESS'
  message: string
  rule?: string
}

// ── bot_events classification ──────────────────────────────────────────────
// Events tab = executions only (swaps with tx hashes, flips, force-exits,
// stagnation exits, manual injections, mesh telemetry). Comms tab =
// failures / blocks / skips only — real tec/tef codes and skip reasons. The
// left-side alert beacon mirrors Comms (WARN/ERROR rows).

const FAILURE_EVENT_RE =
  /(_FAILED$|_ERROR$|SWAP_BLOCKED$|SWAP_SKIPPED$|WARNING$|SHORTFALL|CAPPED|GUARDRAIL)/

// ── Outer-ring color machinery (shared, 2026-10-18) ────────────────────────
// RING_PNL_BUCKET_COLORS / resolveUniqueRingColor() / pnlOrbitRadius() now
// live in src/utils/ringColors.ts — one source of truth shared with the
// Radar page's stacked dual-circle so ring node semantics can never drift.

// QuestDB may emit 6-digit fractional seconds; JS Date parses max 3 — trim.
function normalizeQdbTimestamp(ts: string): string {
  try {
    const m = ts.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3})\d+(Z.*)?$/)
    return m ? `${m[1]}${m[2] ?? 'Z'}` : ts
  } catch {
    return ts
  }
}

function commsLevelFor(eventType: string): HudComms['level'] {
  if (eventType === 'SWAP_BLOCKED' || eventType.endsWith('_FAILED') || eventType.endsWith('_ERROR')) {
    return 'ALERT'
  }
  return 'WARN' // skips, guardrails, warnings
}

function rawToHudEvent(e: RawBotEvent): HudEvent {
  return {
    id: `${e.timestamp}-${e.event_type}`,
    timestamp: normalizeQdbTimestamp(e.timestamp),
    type: e.event_type,
    description: e.message,
    assetPair: e.asset,
  }
}

function rawToHudComms(e: RawBotEvent): HudComms {
  return {
    id: `${e.timestamp}-${e.event_type}`,
    timestamp: normalizeQdbTimestamp(e.timestamp),
    level: commsLevelFor(e.event_type),
    message: e.message,
    rule: e.event_type,
  }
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
  // Option-B wallet attribution (2026-10-20): the book whose keys executed
  // the position's LATEST leg — 'MPT_RPN' bot / 'TRADING_WALLET' manual.
  wallet?: string
  wallet_address?: string | null
  // Latest Position legs (operator full-pile-reset ruling 2026-10-24):
  // recv_amount = delivered target pile; spent_amount = raw source units
  // the LATEST injection spent (0.0 on legacy rows until their next
  // measured injection). /api/mpt ships both for both books.
  recv_amount?: number
  spent_amount?: number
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
  // ── Live bot_events feed (QuestDB): one feed, split client-side ─────────
  // Events tab = executions only; Comms tab = failures/blocks/skips only.
  const [rawEvents, setRawEvents] = useState<RawBotEvent[]>([])
  const [guardrails, setGuardrails] = useState<Guardrails | null>({
    coreCapitalAllocation: 0,
    rotationalCapitalAllocation: 0,
    maxPositionSize: MOCK_GUARDRAILS.guardrails.find((g) => g.ruleName === 'MAX_POSITION_SIZE')?.threshold ?? 0,
    maxDrawdown: Math.abs(MOCK_GUARDRAILS.guardrails.find((g) => g.ruleName === 'GLOBAL_STOP_LOSS')?.threshold ?? 0),
    dailyLossLimit: Math.abs(MOCK_GUARDRAILS.guardrails.find((g) => g.ruleName === 'DAILY_DRAWDOWN_LIMIT')?.threshold ?? 0),
  })
  const [pondState, setPondState] = useState<PondState | null>(null)
  const [flipFlopStatus, setFlipFlopStatus] = useState<FlipFlopStatus | null>(null)
  const [mptData, setMptData] = useState<MptData | null>(null)
  const [ammBalances, setAmmBalances] = useState<AmmBalanceRow[]>([])
  const [mptStates, setMptStates] = useState<MptStateRow[]>([])
  const [mptOpportunities, setMptOpportunities] = useState<MptStateRow[]>([])
  const [showInjectionModal, setShowInjectionModal] = useState(false)
  const [showForceExitModal, setShowForceExitModal] = useState(false)
  const [forceExitPairKey, setForceExitPairKey] = useState<string | undefined>(undefined)
  const [forceExitPnl, setForceExitPnl] = useState<number | undefined>(undefined)
  // ── 3D auto-orbit toggle (HUD ⟳ chip ↔ StellarCanvas autoRotate, 2026-11-12)
  const [canvasAutoRotate, setCanvasAutoRotate] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [ledgerIndex, setLedgerIndex] = useState<number | null>(null)
  const [wsConnected, setWsConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null)
  const { toasts, success, error: showError, dismissToast } = useToast()

  // ── Drawer collapsed states ─────────────────────────────────────────────
  const [isLeftOpen, setIsLeftOpen] = useState(false)
  const [isRightOpen, setIsRightOpen] = useState(false)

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
      // Real feed: QuestDB bot_events via /api/trading-bot/bot-events
      // (last 200 rows, newest first) — one feed, split client-side.
      const res = await fetch('/api/trading-bot/bot-events', {
        signal: AbortSignal.timeout(5000),
      })
      if (res.ok) {
        const data: { events: RawBotEvent[] } = await res.json()
        setRawEvents(data.events ?? [])
      }
    } catch {
      // Silently retry on next poll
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

  // ── Fetch FlipFlop engine live status (peak-ride P/L) ───────────────────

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

  // ── Bottom-bar BOT badge count (2026-10-26 operator echo of Radar's
  // per-book-badge ruling): the bot's active positions = the engine-true
  // watch book — unique-pairKey runs from flipflop-status, the SAME dedupe
  // the botNodes ring builder applies (NOT the narrower MPT_RPN /api/mpt
  // row count). Feed not yet landed → null → the bar badge renders '--',
  // never a fake number.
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
          peak_ratio: r.peak_ratio ?? 0,
          profit_threshold_crossed: r.profit_threshold_crossed ?? false,
          pullback_from_peak: r.pullback_from_peak ?? 0,
          recv_amount: r.recv_amount ?? null,
        }))
        setMptStates(mapped)
        setMptOpportunities(mapped)
      }
    } catch {
      // Silently retry
    }
  }, [])

  // ── Handle Force Exit ─────────────────────────────────────────────────────

  const handleForceExit = useCallback((pairKey: string, pnl: number) => {
    setForceExitPairKey(pairKey)
    setForceExitPnl(pnl)
    setShowForceExitModal(true)
  }, [])

  // ── Injection Portal (the ONE free-form portal) ─────────────────────────
  // 2026-10-07 operator redesign: a single portal screen replaces pair-seeded
  // launches. Both legs are operator-picked from the whitelisted meme
  // dropdowns, the size is raw operator units (pile truth — no band, no dust
  // floor; legacy dust legs stay folded on their pair cards until their FFE
  // run resolves), and execution needs the three check-offs (pair & direction
  // → live quote → position preview) plus the 3s hold.
  const openInjection = useCallback(() => setShowInjectionModal(true), [])
  const closeInjection = useCallback(() => setShowInjectionModal(false), [])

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

  // ── NODE DETAIL drawer state (ported from Radar's node-click drawer) ───────
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)

  const handleNodeClick = useCallback((nodeId: string | null) => {
    // Radar-style toggle: clicking a live node opens its drawer; clicking the
    // same node again, the canvas backdrop, or the ✕ button closes it.
    setSelectedNodeId((cur) => (nodeId !== null && cur === nodeId ? null : nodeId))
  }, [])

  // ── Derive 3D nodes from live AMM balances + engine FFE watch book ──────

  // Live bot-book MPT tracker rows (memo hoist, 2026-10-24): as of the
  // 2026-10-25 watch-book ring re-source this feed drives ONLY the
  // right-HUD active-position cards (the ring moved to flipflop-status) —
  // TRADING_WALLET manual swaps are still excluded here (2026-10-20
  // wallet-wall ruling).
  const mptPositions = useMemo<MptPosition[]>(
    () =>
      (mptData?.positions ?? []).filter(
        (p) => (p.wallet ?? 'MPT_RPN (legacy lock)') !== 'TRADING_WALLET',
      ),
    [mptData],
  )

  const botNodes: StellarNode[] = useMemo(() => {

    const nodes: StellarNode[] = []

    // ── True-Mass Scaling: logarithmic normalization ──────────────────────
    // Logarithmic scale compresses large values so nodes appear as tactical
    // UI elements, not giant overlapping planets. A 100× larger balance only
    // appears ~2× larger visually, preserving the ring layout's readability.
    const massToRadius = (xrpEquivalent: number | null | undefined): number => {
      if (xrpEquivalent == null || xrpEquivalent <= 0) return 0.10
      // log10(1) = 0, so +1 ensures a positive floor; log10 compression for tactical proportions
      const logScale = Math.log10(xrpEquivalent + 1)
      const raw = 0.25 + logScale * 0.15
      // Clamp to [0.10, 0.45] — tight tactical nodes with breathing room
      return Math.max(0.10, Math.min(0.45, raw))
    }

    // ── Build engine state lookup from mpt_state_snapshot ─────────────────
    // Keyed by normalized currency (readable form), maps to engine_state string.
    // mpt_state_snapshot uses readable names (e.g. "$TRUMP") while amm_balances
    // may return raw hex (e.g. "245452554D50..."), so we normalize both sides.
    const engineStateByCurrency = new Map<string, string>()
    for (const row of mptStates) {
      const key = normalizeCurrency(row.source_currency ?? '').toUpperCase()
      if (key && !engineStateByCurrency.has(key)) {
        engineStateByCurrency.set(key, row.engine_state)
      }
    }

    // ── Engine state → color override mapping ─────────────────────────────
    const getEngineStateColor = (currency: string): string | null => {
      const normalized = normalizeCurrency(currency).toUpperCase()
      const state = engineStateByCurrency.get(normalized)
      if (!state) return null
      switch (state.toUpperCase()) {
        case 'EXPANDING':
          return '#00ff88' // Vibrant Green
        case 'APEX':
          return '#ffffff' // Flashing White
        case 'COMPRESSION':
          return '#ff8800' // Warning Orange
        case 'DRAWDOWN':
          return '#ff4444' // Tactical Red — drawdown alert
        default:
          return null // Use base color
      }
    }

    // ── Live AMM balance nodes (Central Core Spheres) ─────────────────────────────
    if (ammBalances.length > 0) {
      // Deduplicate by currency, keeping the row with the highest balance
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
      // 2026-11-12 operator follow-up: shrink the central cluster ~20%
      // (2.2 × 0.8 ≈ 1.76) for breathing room. Kiss math with the 4×-scaled
      // core nodes (radius 0.02–0.09 → 0.08–0.36 below): the outermost core
      // face tops out at 1.76 + 0.36 = 2.12 — still shy of the ring's inner
      // faces (min orbit 2.5 − 0.28 ring node radius = 2.22), so a +100% ring
      // node still clears the ball, and the whole cluster keeps well inside
      // the XRP Blue force-field edge (pnlOrbitRadius(gate) ≈ 2.98 at the +20%
      // gate).
      const sphereRadius = 1.76  // Adjust this to make the living ball larger or smaller 

      for (let i = 0; i < entries.length; i++) {
        const row = entries[i]
        
        // 3D Fibonacci Sphere Math (Evenly distributes nodes into a solid ball)
        const phi = Math.acos(1 - 2 * (i + 0.5) / count)
        const theta = Math.PI * (1 + Math.sqrt(5)) * i

        const x = Math.cos(theta) * Math.sin(phi) * sphereRadius
        const y = Math.sin(theta) * Math.sin(phi) * sphereRadius
        const z = Math.cos(phi) * sphereRadius

        // Categorize by capital_partition for visual categories.
        const partition = row.capital_partition?.trim() ?? ''
        let category: string
        
        const partitionNum = parseInt(partition, 10)
        if (!isNaN(partitionNum) && partitionNum <= 30) {
          category = 'xrp_core'
        } else if (!isNaN(partitionNum) && partitionNum >= 70) {
          category = 'volcanic'
        } else if (!isNaN(partitionNum)) {
          category = 'stratus'
        } else {
          category = 'isolated'
        }

        // True-mass radius from balance (raw token quantity). 2026-11-12
        // operator request: the core spheres were dust-specks (massToRadius
        // clamps [0.10, 0.45], × 0.2 ⇒ 0.02–0.09) — multiply by 4 (0.8) so
        // they read as proper AMM cores (0.08–0.36). The multiplier stays
        // uniform per node, so true-mass proportions (radius ⟵ xrp_equivalent
        // cost basis — the operator's North-Star rule) are untouched; worst
        // case outer face 1.76 + 0.36 = 2.12 still clears the ring's inner
        // faces at 2.22 (see sphereRadius note above).
        const nodeRadius = massToRadius(row.balance) * 0.8


        // Base color from currency code, overridden by engine state if active
        const baseColor = getCurrencyColor(row.currency)
        const engineColor = getEngineStateColor(row.currency)
        const color = engineColor ?? baseColor

        // Determine visual state from engine state
        let visualState: 'idle' | 'active' | 'alert' | 'critical' = 'idle'
        const normalizedForState = normalizeCurrency(row.currency).toUpperCase()
        const engState = engineStateByCurrency.get(normalizedForState)
        if (engState) {
          switch (engState.toUpperCase()) {
            case 'EXPANDING':
            case 'APEX':
              visualState = 'active'
              break
            case 'COMPRESSION':
              visualState = 'alert'
              break
            case 'DRAWDOWN':
              visualState = 'critical'
              break
            default:
              visualState = 'idle'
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
          // 2026-11-12 operator request: tone down the center-core glow by
          // 50%. These Central Core Spheres share the galaxy glow shader whose
          // luminance (2.0 + fresnel × 1.6) is pushed over 1.0 so the bloom
          // pass casts their halo — glowScale 0.5 halves that luminance
          // (≈ 1.0 + fresnel × 0.8), dimming the sphere face and its bloom
          // halo together at the center of the ball. Opt-in per node: the
          // outer bot ring carries the lighter 2026-11-12 circle touch-down
          // (0.85, see its push below) — only the matrix canvas still rides
          // the legacy glow (uGlowScale defaults to 1.0).
          glowScale: 0.5,
          // 2026-11-12 operator request: drop the raw address-looking strings
          // from the hover chip — amm-balances rows ship 40-hex currency blobs
          // (24545255…=$TRUMP, 4C4544…=LEDGERGUY) that read as r-addresses.
          // ffeAmmNodeLabel decodes those to the readable ticker, and names
          // the 0x03 binary AMM LP-token codes honestly as LP-XXXXXX instead
          // of the control-character garbage hexToReadable produced (the
          // funny names). Readable codes and XRP pass through untouched (same
          // normalization family the ring symbols and the drawer's
          // shortPairLeg already use; the drawer header reads label too).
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

    // ── Active bot watch-book nodes (the outer ring) ────────────────────────
    // One node per position the FlipFlopEvaluator engine is ACTIVELY watching
    // (GET /api/trading-bot/flipflop-status ⇒ positions — 2026-10-25 operator
    // ruling: "the nodes are the actual active positions of the bot").
    // Lifecycle: the manual injection portal injects NEW active swap
    // positions into the bot — the executed swap joins the pile and
    // SwapHistoryService dual-writes it into the bot wallet's history, where
    // the FFE evaluator opens a run for that pair ⇒ the position becomes
    // active in the bot's watch book ⇒ node appears on the next poll. The
    // bot then watches the position by itself going forward and auto-swaps
    // it back for that asset pair on its own once gross profit crosses the
    // arm threshold (live minProfitLock — production +20%) after riding the
    // peak — flop executed or dust-retired ⇒ run leaves the book ⇒ node
    // gone. Every per-node value below IS the engine's live run row: the
    // ring paints engine truth only (the MPT feed now drives ONLY the
    // right-HUD active-position cards).
    const seenRingIds = new Set<string>()
    const ffePositions = (flipFlopStatus?.positions ?? []).filter((run) => {
      // Defensive: pairKey is the evaluator's unique run identity — dedup so
      // a duplicate status row can never mint two nodes for one position.
      const k = (run.pairKey ?? '').trim()
      if (!k || seenRingIds.has(k)) return false
      seenRingIds.add(k)
      return true
    })
    if (ffePositions.length > 0) {
      const count = ffePositions.length
      // Per-render uniqueness set — every ring node gets a distinct color string
      const seenRingColors = new Set<string>()
      for (let i = 0; i < count; i++) {
        const run = ffePositions[i]
        const angle = (2 * Math.PI * i) / count - Math.PI / 2

        // Dynamic PnL orbit: breakeven (0%) = 4.5 radius, max gain (≥100%)
        // = 2.5, max loss (≤-100%) = 6.5. Feed-gap guard: degenerate runs
        // (ratio ≤ 0 — the unpriced-feed artifact family) park at the
        // breakeven orbit and never paint a catastrophic −100% loss illusion
        // (slating only in bucket-color mode; test mode keeps the
        // deterministic currency color, per the always-currency-color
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
        const z = Math.sin(angle) * dynamicRadius

        // 1. ALL NODES SHARE THE SAME PHYSICAL SIZE
        //    2026-11-10 operator ruling: 0.35 → 0.28 (80%) — more ring room
        //    as the swap-node count grows. Canvas consumes node.radius
        //    verbatim; the orbit gauge (pnlOrbitRadius) is untouched.
        const nodeRadius = 0.28

        // 2. ALTITUDE — pinned to the orbital plane (centered at Y = 0)
        const y = 0

        // The node represents the HELD leg (what the swap delivered and the
        // position sits in) — same held-leg semantics as the Radar circles.
        const symbol = ffeCurKey(run.runRecvCurrency) || `FFE-${i}`
        // §22 two-asset identity (Radar ring parity, radar/page.tsx:850-854):
        // the node IS the active swap run — source (entry/spent leg) over the
        // held leg, "X/$TRUMP" — the single hover-chip headline StellarCanvas
        // draws from node.label. Degrades to the held ticker alone when the
        // spent leg is missing or mirrors the held leg.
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
          // −100% red illusion. In test mode the node keeps its
          // deterministic per-currency color (always-currency-color
          // contract) parked at the breakeven orbit instead.
          color = '#94a3b8'
          visualState = 'idle'
        } else if (RING_PNL_BUCKET_COLORS) {
          // Profit-glance color vocabulary (matches the engine-state palette):
          //   ≥+100% white apex · ≥+25% emerald · positive = currency color ·
          //   small loss amber · ≤−25% tactical red
          // NOTE: the bucket colors are only readable because StellarCanvas
          // lerps node color toward the state palette for active/alert/critical.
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
          id: `ffe-ring-${run.pairKey || `${symbol}-${i}`}`,
          position: [x, y, z],
          category: 'isolated',
          state: visualState,
          value: recvAmount,
          radius: nodeRadius,
          color: color,
          // 2026-11-12 circle touch-down (operator raised on the radar
          // circles): the outer ring keeps its identity glow but rides it
          // 15% cooler (uGlowScale 1.0 → 0.85) — same value as the radar
          // page's TOP + BOTTOM circles (look-parity contract); the matrix
          // canvas keeps the legacy glow.
          glowScale: 0.85,
          label: pairLabel || symbol,
          metadata: {
            pairKey: run.pairKey ?? null,
            symbol: symbol,
            circle: 'bot-ring',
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
            // Radar-parity drawer rows + hover-chip lines: recv/spent pile,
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

    return nodes
  }, [ammBalances, mptStates, flipFlopStatus])

  // ── Drawer selection + detail rows (Radar node-click drawer port) ──────────
  const selectedNode: StellarNode | null = useMemo(
    () =>
      selectedNodeId
        ? (botNodes.find((n) => n.id === selectedNodeId) ?? null)
        : null,
    [botNodes, selectedNodeId],
  )

  const detailRows: DetailRow[] = useMemo(() => {
    const node: StellarNode | null = selectedNode
    if (!node) return []
    const meta: Record<string, unknown> = ((node.metadata ?? {}) as
      | Record<string, unknown>
      | undefined) ?? {}
    const str = (k: string): string | null =>
      typeof meta[k] === 'string' && (meta[k] as string).length > 0
        ? (meta[k] as string)
        : null
    const num = (k: string): number | null =>
      typeof meta[k] === 'number' && Number.isFinite(meta[k] as number)
        ? (meta[k] as number)
        : null
    const bool = (k: string): boolean | null => {
      const v = meta[k]
      return typeof v === 'boolean' ? v : v === true || v === false ? Boolean(v) : null
    }
    const rows: DetailRow[] = []
    const push = (label: string, value: string, tone: NodeRowTone = 'plain') =>
      rows.push({ label, value, tone })

    // Engine's LIVE arm threshold (flipflop-status minProfitLock — the
    // production env pins 1.20 = +20% gross): the bar the bot auto-swaps a
    // watched position over on its own. Never hardcode the UI's 20% — read
    // the running evaluator's knob, fall back to the production default.
    const liveLock = flipFlopStatus?.minProfitLock
    const armLock = liveLock != null && liveLock > 1 ? liveLock : 1.2

    // ── Shared KEY rows: pair identity. Radar parity for ring positions
    //     (label 'PAIR', value `SRC → HELD` — the family lives in the
    //     drawer header); AMM cores keep the 2026-10-25 port's ASSET key
    //     row with the family label as its value, plus radar's ENGINE row.
    const src = str('symbol') ?? str('sourceAsset') ?? str('currency')
    const target = str('targetAsset')
    const engine = str('engineState') ?? 'ACTIVE'
    if (meta.circle === 'bot-ring') {
      const pairSrc = shortPairLeg(src).toUpperCase()
      const pairHeld = shortPairLeg(target).toUpperCase()
      const pairTail = pairHeld !== '—' ? pairHeld : pairSrc
      push(
        'PAIR',
        pairSrc !== '—' && pairHeld !== '—' && pairSrc !== pairHeld
          ? `${pairSrc} → ${pairHeld}`
          : pairTail,
        'key',
      )
    } else {
      push(
        src != null && target != null
          ? `PAIR ${shortPairLeg(src)} → ${shortPairLeg(target)}`
          : src != null
            ? `ASSET ${shortPairLeg(src)}`
            : 'ASSET —',
        nodeFamilyLabel(node),
        'key',
      )
      push('ENGINE', engine, ENGINE_STATE_TONES[engine.toUpperCase()] ?? 'plain')
    }

    if (meta.circle === 'bot-ring') {
      // ── Bot ring position rows — Radar NODE DETAIL parity (2026-10-25
      //     parity ruling): the exact row set and pile-truth math the
      //     Radar manual-bottom drawer paints. DIRECTION folds the engine
      //     state (radar's fallback chain), PNL SRC is its own row, and
      //     the FFE ledger rows (ENTRY SPENT / HELD RECEIVED / REVERSE
      //     LEG / ...) retire in favor of the standard vocabulary.
      const direction = str('direction')
      const engineState = str('engineState')
      push(
        'DIRECTION',
        (direction ?? engineState ?? 'ACTIVE').toUpperCase(),
        engineState ? ENGINE_STATE_TONES[engineState.toUpperCase()] ?? 'plain' : 'plain',
      )
      const entry = num('entryPriceXrp')
      const cur = num('currentPriceXrp')
      push(
        'ENTRY (XRP)',
        entry == null ? '—' : fmtMetric(entry),
        entry == null ? 'plain' : 'key',
      )
      push(
        'CURRENT (XRP)',
        cur == null ? '—' : fmtMetric(cur),
        cur == null ? 'plain' : 'key',
      )
      const pnl = num('grossProfitPercent')
      const pnlSrc = str('pnlSource')
      const cell = fmtPnlCell(pnl, meta.priced)
      push('P&L', cell.text, cell.tone)
      push('PNL SRC', pnlSrc ?? '—')
      const bal = num('balance')
      push('BALANCE', bal == null ? '—' : fmtMetric(bal), 'key')

      const runCount = num('ffeRunSwapCount')
      if (bool('ffeMatched') === true) {
        push(
          'FFE RUN',
          runCount == null ? 'LIVE' : `×${fmtMetric(runCount, 0)} SWAPS · LIVE`,
          'good',
        )
      }

      // ── Latest Position / Reverse position (2026-10-24 full-pile-reset
      //     ruling, radar manual-bottom parity): the pair's latest swap
      //     legs + the flip-back pile at the live ratio vs the injected
      //     spend (+20% swap-back bar). Legs resolve FFE-run-first at node
      //     build (engine live truth, priced even on MPT feed-gap rows);
      //     reverse = recv ÷ current. Hidden for rows without a recorded
      //     pile.
      const recv = num('latestRecvAmount')
      const spent = num('latestSpentAmount')
      const recvOk = recv != null && recv > 0
      const spentOk = spent != null && spent > 0
      if (recvOk || spentOk) {
        const pairSrc = shortPairLeg(
          str('latestSourceAsset') ?? str('sourceAsset'),
        ).toUpperCase()
        const pairHeld = shortPairLeg(str('targetAsset') ?? str('symbol')).toUpperCase()
        const heldDisp = pairHeld === '—' ? '—' : pairHeld
        if (recvOk) {
          push(
            'LATEST POSITION',
            spentOk && pairSrc !== '—'
              ? `${fmtMetric(spent, 2)} ${pairSrc} → ${fmtMetric(recv, 2)} ${heldDisp}`
              : `→ ${fmtMetric(recv, 2)} ${heldDisp} · spend not recorded`,
          )
        }
        const reverse = num('latestReverseAmount')
        if (reverse != null && reverse > 0) {
          const revPct = spentOk ? ((reverse - spent) / spent) * 100 : null
          push(
            'REVERSE POSITION',
            `${fmtMetric(reverse, 2)} ${pairSrc !== '—' ? pairSrc : heldDisp}${
              revPct != null ? ` (${revPct >= 0 ? '+' : ''}${revPct.toFixed(2)}%)` : ''
            }`,
            revPct != null ? (revPct >= 0 ? 'good' : revPct <= -25 ? 'bad' : 'warn') : 'plain',
          )
        }
        if (spentOk && pairSrc !== '—') {
          // The bar now comes from the ENGINE's live threshold (armLock —
          // production +20%), not a hardcoded constant.
          const swapBackTarget = spent * armLock
          const armPct = ((armLock - 1) * 100).toFixed(1)
          const toGo =
            reverse != null && reverse > 0
              ? ((reverse - swapBackTarget) / swapBackTarget) * 100
              : null
          push(
            'SWAP-BACK TARGET',
            `≥ ${fmtMetric(swapBackTarget, 2)} ${pairSrc} (+${armPct}%)${
              toGo != null ? ` · ${toGo >= 0 ? '+' : ''}${toGo.toFixed(1)}%` : ''
            }`,
            toGo != null && toGo >= 0 ? 'good' : 'plain',
          )
        }
      }

      // ── Trailing-stop readout (MPT columns) — pile-truth ruler
      //     (operator 2026-10-24 "we want truth"): rows with the latest
      //     swap's ledger legs recorded track HEAP (best flip-back vs
      //     spend — the same REVERSE ruler as the rows above); legacy rows
      //     keep the price ratio. pullback_from_peak arrives as a fraction
      //     (0.05 = 5%) — ×100 here like the bot's own logs (radar §24
      //     scale fix, now bot-side too).
      const peak = num('peakRatio')
      const pileTruth = recvOk && spentOk
      if (peak != null) {
        push(
          pileTruth ? 'PEAK HEAP' : 'PEAK RATIO',
          pileTruth && peak > 0
            ? `×${fmtMetric(peak, 3)} · pile ${(peak - 1 >= 0 ? '+' : '')}${((peak - 1) * 100).toFixed(1)}%`
            : fmtMetric(peak, 4),
        )
      }
      const pullback = num('pullbackFromPeak')
      if (pullback != null) {
        push('PULLBACK', `${fmtMetric(pullback * 100, 2)}%`, 'warn')
      }
      const crossed = bool('profitThresholdCrossed')
      push(
        'THRESHOLD',
        crossed == null
          ? '—'
          : crossed
            ? 'CROSSED · AUTO-FLOP PENDING'
            : `WATCHING · ARM AT +${((armLock - 1) * 100).toFixed(0)}%`,
        crossed === true ? 'good' : 'plain',
      )
    } else {
      // ── AMM core rows (bot AMM metadata vocabulary) ──
      const partition = meta.capitalPartition
      if (partition != null) push('PARTITION', String(partition))
      const balance = num('balance')
      push('BALANCE', balance == null ? '—' : fmtMetric(balance), 'key')
      const xrpEq = num('xrpEquivalent')
      push('XRP-EQUIVALENT', xrpEq == null ? '—' : fmtMetric(xrpEq))
    }

    return rows
  }, [selectedNode, flipFlopStatus])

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
    return rawEvents
      .filter((e) => FAILURE_EVENT_RE.test(e.event_type))
      .slice(0, 8)
      .map((e) => ({
        id: `${e.timestamp}-${e.event_type}`,
        level: (commsLevelFor(e.event_type) === 'ALERT' ? 'ERROR' : 'WARN') as 'WARN' | 'ERROR',
        message: e.message,
        pair: e.asset,
      }))
  }, [rawEvents])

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

  // ── Derive HUD event feeds from live bot_events ─────────────────────────
  // Events: executions only — swaps with tx hashes, flips, force-exits,
  // stagnation exits, manual injections, mesh telemetry.
  // Comms: failures / blocks / skips only — real tec/tef reasons + numbers.
  const hudEvents = useMemo<HudEvent[]>(() => {
    return rawEvents
      .filter((e) => !FAILURE_EVENT_RE.test(e.event_type))
      .map(rawToHudEvent)
  }, [rawEvents])

  const hudComms = useMemo<HudComms[]>(() => {
    return rawEvents
      .filter((e) => FAILURE_EVENT_RE.test(e.event_type))
      .map(rawToHudComms)
  }, [rawEvents])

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

  // ── Flip-flop arm gate (pct) — drives the XRP Blue force-field edge ──────────
  // Radar parity (operator ruling, 2026-11-06): the LIVE engine knob
  // (flipflop-status minProfitLock multiplier — 1.2 = +20%) sets the gate,
  // identical to the radar slider seeding. Guard the number: backend error
  // payloads omit minProfitLock entirely even though the type says number.
  const flipFlopGatePct = useMemo(() => {
    const lock = flipFlopStatus?.minProfitLock
    const mult =
      typeof lock === 'number' && Number.isFinite(lock) && lock > 0 ? lock : 1.2
    return Math.round((mult - 1) * 1000) / 10
  }, [flipFlopStatus])

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-screen bg-zinc-950 text-zinc-200 overflow-hidden">
      {/* Top Navigation Bar — minimal branding header */}
      <TopNavBar />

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
            onNodeClick={(n) => handleNodeClick(n.id)}
            // ── Radar-parity hover identity (2026-10-25): DOM chip with the
            // ring subtitle (direction · state · P&L) plus the drawer's
            // LATEST POSITION / REVERSE POSITION rows as stacked detail
            // lines. Opt-in props — AMM cores keep the family tag.
            showHoverChip={true}
            chipSubtitleOf={botRingChipSubtitle}
            chipDetailOf={botRingChipDetail}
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
            // 2026-11-12 operator request: floor OFF on the bot page — no
            // light-blue polar grid at y=-4, the canvas reads as a true small
            // galaxy. Radar keeps showGrid={true} (page.tsx:1854).
            showGrid={false}
            showAmbientParticles={true}
            showBloom={true}
            showOrbitControls={true}
            autoRotate={canvasAutoRotate}
            showCoreLight={true}
            showRing={true}
            showPerimeterHud={true}
            showTracers={botTracers.length > 0}
            // ── Redline Bounding Sphere ────────────────────────────────────
            showRedlineSphere={true}
            // ── Profit threshold ↔ XRP Blue force field (operator ruling,
            // 2026-11-06, radar parity): the field edge IS the LIVE flip-flop
            // arm gate. FF mode is required — the legacy pulse branch ignores
            // the live radius entirely. Y-offset is 0 on this page, so the
            // world edge = pnlOrbitRadius(gate): bot-ring nodes (y=0 plane,
            // orbit = pnlOrbitRadius(pnl)) pierce the boundary exactly when
            // their PnL% reaches the gate.
            redlineRadius={pnlOrbitRadius(flipFlopGatePct)}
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
            showManualPositions={false}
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

        </div>

        {/* NODE DETAIL micro-drawer (Radar port, 2026-10-24; glass tile +
            node-color swatch for Radar parity, 2026-10-25): Option A
            click-to-identify. Anchored to the canvas's bottom-left, shifted
            right (left-14) to clear the 40px w-10 collapsed tab rail —
            left-14 starts precisely at the rail's right edge (14 = 3.5rem =
            56px = 40px slot + 16px gap). The expanded left/right HUD drawers
            outrank it when open. */}
        {selectedNode && (
          <div
            className="absolute left-14 bottom-3 z-20 max-w-72 w-max rounded-lg border border-zinc-700/80 bg-zinc-950/85 backdrop-blur-md shadow-2xl pointer-events-auto overflow-hidden"
          >
            <div className="px-3 py-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  {/* Node-color swatch (Radar identity-row parity, 2026-10-25):
                      the tile went glass — the 12px swatch keeps click-to-
                      identify without the old solid node-color paint. */}
                  <span
                    className="w-3 h-3 rounded-sm shrink-0 mt-0.5"
                    style={{ backgroundColor: selectedNode.color ?? '#6b7280' }}
                  />
                  <div className="min-w-0">
                    <div className="text-[9px] font-mono text-zinc-400 tracking-wider uppercase">
                      {nodeFamilyLabel(selectedNode)}
                    </div>
                    <div className="text-xs font-semibold text-zinc-100 font-mono truncate">
                      {selectedNode.label ?? selectedNode.id}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  className="text-zinc-500 hover:text-zinc-100 transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="mt-1.5 space-y-1 border-t border-zinc-800/80 pt-1.5">
                {detailRows.map((row) => (
                  <div key={row.label} className="flex items-baseline justify-between gap-3">
                    <span className="text-[10px] font-mono tracking-widest text-zinc-500">{row.label}</span>
                    <span
                      className={`text-[12px] font-mono font-semibold truncate ${TONE_CLASSES[row.tone]}`}
                      title={row.value}
                    >
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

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
              <span className="text-xs font-mono text-emerald-500 font-bold group-hover:scale-125 transition-transform">
                ▶
              </span>
              <span className="text-[11px] font-mono tracking-widest text-zinc-400 group-hover:text-zinc-200 uppercase [writing-mode:vertical-lr] rotate-180">
                SYSTEM & ENGINE CONTROLS
              </span>
              <span className="text-xs text-emerald-500/60">⚙</span>
            </button>
          )}

          {/* Expanded Drawer Content */}
          {isLeftOpen && (
            <div className="w-full h-full bg-zinc-950/60 backdrop-blur-md border border-zinc-800 rounded-lg p-3 shadow-2xl flex flex-col overflow-y-auto relative">
              {/* Collapse Header Control */}
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-800/80">
                <span className="text-xs font-mono text-emerald-400 font-semibold tracking-wider flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  SYSTEM & ENGINE
                </span>
                <button
                  onClick={() => setIsLeftOpen(false)}
                  className="px-2 py-0.5 text-xs font-mono text-zinc-400 hover:text-zinc-100 bg-zinc-900 border border-zinc-700/60 rounded hover:border-zinc-500 transition-colors"
                >
                  ◀ COLLAPSE
                </button>
              </div>

              <LeftHudPanel onInjectTrade={openInjection} />
            </div>
          )}
        </div>

        {/* ─────────────────────────────────────────────────────────────── */}
        {/* RIGHT HUD DRAWER (Liquidity Injection Console)                 */}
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
              title="Open Liquidity Injection Console"
            >
              <span className="text-xs text-cyan-500/60">◧</span>
              <span className="text-[11px] font-mono tracking-widest text-zinc-400 group-hover:text-zinc-200 uppercase [writing-mode:vertical-lr]">
                SWAP & LIQUIDITY INJECTION
              </span>
              <span className="text-xs font-mono text-cyan-500 font-bold group-hover:scale-125 transition-transform">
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
                  className="px-2 py-0.5 text-xs font-mono text-zinc-400 hover:text-zinc-100 bg-zinc-900 border border-zinc-700/60 rounded hover:border-zinc-500 transition-colors"
                >
                  COLLAPSE ▶
                </button>
                <span className="text-xs font-mono text-cyan-400 font-semibold tracking-wider flex items-center gap-1.5">
                  SWAP & LIQUIDITY INJECTION
                  <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                </span>
              </div>

              <RightHudPanel
                events={hudEvents}
                comms={hudComms}
                mptOpportunities={mptOpportunities}
                flipFlopStatus={flipFlopStatus}
                positions={mptPositions}
                onOpenInjection={openInjection}
                autoRotate={canvasAutoRotate}
                onToggleAutoRotate={() => setCanvasAutoRotate((v) => !v)}
                mptSummary={mptData?.summary ?? null}
                onToastSuccess={success}
                onToastError={showError}
              />
            </div>
          )}
        </div>
      </div>

      {/* Status Bar — botPositionCount: the engine-true TOP-circle watch book
          (unique pairKey runs from flipflop-status), '--' until the feed lands */}
      <StatusBar botPositionCount={botNodeCount} />

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Injection Modal */}
      <InjectionModal
        open={showInjectionModal}
        onClose={closeInjection}
      />

      {/* Force Exit Modal */}
      <ForceExitModal
        open={showForceExitModal}
        onClose={() => setShowForceExitModal(false)}
        pairKey={forceExitPairKey}
        pnl={forceExitPnl}
      />
    </div>
  )
}