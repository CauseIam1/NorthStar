'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

// ── Types ──────────────────────────────────────────────────────────────────

interface SliderConfig {
  key: string
  label: string
  description: string
  min: number
  max: number
  step: number
  unit: string
  defaultValue: number
  backendKey: string // key sent to /api/trading-bot/engine-config
  visualHint?: string // e.g. "Emerald Force Field"
}

interface SliderState {
  [key: string]: number
}

// ── Slider Definitions ─────────────────────────────────────────────────────

const SLIDERS: SliderConfig[] = [
  {
    key: 'offshoreRigAllocation',
    label: 'Offshore Rig Allocation',
    description: 'Offshore rig cycle capital ceiling as a % of the Rotational Capital Pool (wallet XRP × 0.20).',
    min: 0,
    max: 100,
    step: 1,
    unit: '%',
    defaultValue: 50,
    backendKey: 'offshore_rig_allocation_pct',
    visualHint: 'Rotational Capital Pool',
  },
  {
    key: 'splashSensitivity',
    label: 'Splash Sensitivity',
    description: 'Mesh-variance splash gate: spread-widening triggers at μ + kσ of the rolling baseline.',
    min: 0.1,
    max: 5.0,
    step: 0.1,
    unit: 'σ',
    defaultValue: 2.0,
    backendKey: 'deviation_override',
    visualHint: 'Emerald Force Field',
  },
  {
    key: 'trancheStepSpacing',
    label: 'Tranche Step Spacing',
    description: 'Ladder-recovery dip — the price climb % that deploys the next ladder tranche (÷100 engine fraction).',
    min: 1,
    max: 10,
    step: 0.5,
    unit: '%',
    defaultValue: 3,
    backendKey: 'tranche_step_spacing_pct',
    visualHint: 'Laddering Grid',
  },
  {
    key: 'varianceDecay',
    label: 'Variance Decay',
    description: 'Early exit when rolling variance ≤ k × peak variance (mean-reversion sweep gate).',
    min: 0.01,
    max: 0.5,
    step: 0.01,
    unit: '×',
    defaultValue: 0.05,
    backendKey: 'variance_decay',
    visualHint: 'Decay Curve',
  },
  {
    key: 'gasThrottle',
    label: 'Gas Throttle',
    description: 'Fixed drops padding added over the computed dynamic fee (openLedger × 1.5).',
    min: 0,
    max: 5000,
    step: 50,
    unit: 'drops',
    defaultValue: 0,
    backendKey: 'gas_throttle_drops',
    visualHint: 'Fee Padding',
  },
  {
    key: 'flipFlopThreshold',
    label: 'Ratio Threshold',
    description:
      'Flip-flop arm gate: the price-ratio gain % a standing watch must hold before the swap-back arms — also sets the XRP Blue force-field edge.',
    min: 5,
    max: 25,
    step: 1,
    unit: '%',
    defaultValue: 20,
    backendKey: 'flipflop_min_profit_lock_pct',
    visualHint: 'XRP Blue Force Field',
  },
  {
    key: 'mptPeakPullback',
    label: 'Peak Roll-Over',
    description:
      'Peak pullback dial: the % retrace from the running peak of a held pile that fires the reversal alert (notification-only trigger).',
    min: 0.5,
    max: 5,
    step: 0.1,
    unit: '%',
    defaultValue: 5,
    backendKey: 'mpt_peak_pullback_pct',
    visualHint: 'Peak Reversal',
  },
]

// ── Component ──────────────────────────────────────────────────────────────

interface Guardrails {
  coreCapitalAllocation: number
  rotationalCapitalAllocation: number
  maxPositionSize: number
  maxDrawdown: number
  dailyLossLimit: number
}

interface SystemStatus {
  engineState: string
  uptimeSeconds: number
  totalTrades: number
  totalProfit: number
  walletBalanceXrp: number
  ledgerIndex: number | null
  wsConnected: boolean
}

export default function LeftHudPanel({
  onInjectTrade,
  guardrails,
  systemStatus,
}: {
  onInjectTrade: () => void
  guardrails?: Guardrails | null
  systemStatus?: SystemStatus | null
}) {
  const [sliders, setSliders] = useState<SliderState>(() => {
    const initial: SliderState = {}
    SLIDERS.forEach((s) => {
      initial[s.key] = s.defaultValue
    })
    return initial
  })
  const [synced, setSynced] = useState<Record<string, boolean>>({})
  const [fetching, setFetching] = useState(true)
  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  // ── Fetch current config from backend on mount ─────────────────────────
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const res = await fetch('/api/trading-bot/engine-config', {
          signal: AbortSignal.timeout(5000),
        })
        if (res.ok) {
          const data = await res.json()
          const updated: SliderState = { ...sliders }
          SLIDERS.forEach((s) => {
            if (data[s.backendKey] !== undefined) {
              updated[s.key] = Number(data[s.backendKey])
            }
          })
          setSliders(updated)
        }
      } catch {
        // Use defaults if backend is unreachable
      } finally {
        setFetching(false)
      }
    }
    fetchConfig()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Push slider change to backend with debounce ────────────────────────
  const pushToBackend = useCallback((configKey: string, value: number) => {
    // Clear existing debounce for this key
    if (debounceTimers.current[configKey]) {
      clearTimeout(debounceTimers.current[configKey])
    }

    debounceTimers.current[configKey] = setTimeout(async () => {
      setSynced((prev) => ({ ...prev, [configKey]: false }))
      try {
        const res = await fetch('/api/trading-bot/engine-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: configKey, value }),
          signal: AbortSignal.timeout(5000),
        })
        if (res.ok) {
          setSynced((prev) => ({ ...prev, [configKey]: true }))
          // Auto-clear synced indicator after 2s
          setTimeout(() => {
            setSynced((prev) => {
              const next = { ...prev }
              delete next[configKey]
              return next
            })
          }, 2000)
        }
      } catch {
        setSynced((prev) => ({ ...prev, [configKey]: false }))
      }
    }, 400)
  }, [])

  const handleSliderChange = useCallback(
    (sliderKey: string, backendKey: string, value: number) => {
      setSliders((prev) => ({ ...prev, [sliderKey]: value }))
      pushToBackend(backendKey, value)
    },
    [pushToBackend],
  )

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-3 h-full overflow-y-auto pr-1
                    scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 px-1 pt-1">
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-400
                        shadow-[0_0_6px_rgba(52,211,153,0.5)]" />
        <span className="text-[10px] font-mono text-emerald-400/80
                         tracking-[0.15em] uppercase">
          Engine Parameters
        </span>
      </div>

      {/* ── Sliders ─────────────────────────────────────────────────────── */}
      {SLIDERS.map((slider) => {
        const value = sliders[slider.key] ?? slider.defaultValue
        const pct = ((value - slider.min) / (slider.max - slider.min)) * 100
        const isSynced = synced[slider.key]

        return (
          <div
            key={slider.key}
            className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg
                       p-3 hover:border-zinc-700/60 transition-colors
                       group"
          >
            {/* Label row */}
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono text-zinc-300
                                 tracking-wider">
                  {slider.label}
                </span>
                {slider.visualHint && (
                  <span className="text-[8px] font-mono text-emerald-600/70
                                   px-1 py-0.5 rounded bg-emerald-950/30
                                   border border-emerald-900/30">
                    {slider.visualHint}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {isSynced !== undefined && (
                  <span
                    className={`text-[8px] font-mono transition-colors duration-300 ${
                      isSynced
                        ? 'text-emerald-400'
                        : 'text-amber-400 animate-pulse'
                    }`}
                  >
                    {isSynced ? '● SYNCED' : '◉ PENDING'}
                  </span>
                )}
                <span className="text-[11px] font-mono text-cyan-400
                                 tabular-nums min-w-[50px] text-right">
                  {slider.step < 1 ? value.toFixed(1) : value}
                  <span className="text-zinc-600 ml-0.5">{slider.unit}</span>
                </span>
              </div>
            </div>

            {/* Description */}
            <p className="text-[8px] text-zinc-600 leading-relaxed mb-2
                          opacity-0 group-hover:opacity-100
                          transition-opacity duration-200">
              {slider.description}
            </p>

            {/* Slider track */}
            <div className="relative">
              <input
                type="range"
                min={slider.min}
                max={slider.max}
                step={slider.step}
                value={value}
                onChange={(e) =>
                  handleSliderChange(
                    slider.key,
                    slider.backendKey,
                    parseFloat(e.target.value),
                  )
                }
                disabled={fetching}
                className="w-full h-1.5 appearance-none rounded-full
                           bg-zinc-800/60 cursor-pointer
                           [&::-webkit-slider-thumb]:appearance-none
                           [&::-webkit-slider-thumb]:w-3.5
                           [&::-webkit-slider-thumb]:h-3.5
                           [&::-webkit-slider-thumb]:rounded-full
                           [&::-webkit-slider-thumb]:bg-cyan-400
                           [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(34,211,238,0.5)]
                           [&::-webkit-slider-thumb]:cursor-pointer
                           [&::-webkit-slider-thumb]:transition-shadow
                           [&::-webkit-slider-thumb]:hover:shadow-[0_0_16px_rgba(34,211,238,0.7)]
                           disabled:opacity-30 disabled:cursor-not-allowed"
                style={{
                  background: `linear-gradient(to right, #0891b2 ${pct}%, #27272a ${pct}%)`,
                }}
              />
              {/* Min/Max labels */}
              <div className="flex justify-between mt-0.5">
                <span className="text-[8px] font-mono text-zinc-600">
                  {slider.min}{slider.unit}
                </span>
                <span className="text-[8px] font-mono text-zinc-600">
                  {slider.max}{slider.unit}
                </span>
              </div>
            </div>
          </div>
        )
      })}

      {/* ── Guardrails ──────────────────────────────────────────────────── */}
      {guardrails && (
        <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-3">
          <div className="flex items-center gap-1.5 mb-2">
            <span className="text-[9px] font-mono text-amber-400/80 tracking-wider uppercase">
              🛡 Guardrails
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Core Allocation</span>
              <span className="text-zinc-300">{guardrails.coreCapitalAllocation.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Rotational</span>
              <span className="text-zinc-300">{guardrails.rotationalCapitalAllocation.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Max Position</span>
              <span className="text-zinc-300">{guardrails.maxPositionSize.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Max Drawdown</span>
              <span className="text-red-400">{guardrails.maxDrawdown.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Daily Loss Limit</span>
              <span className="text-red-400">{guardrails.dailyLossLimit.toFixed(1)}%</span>
            </div>
          </div>
        </div>
      )}

      {/* ⚠ Stress Test Controls — REMOVED 2026-10-31 (operator ruling, engine-config
          style disposition): the card never rendered (no page ever passed
          stressConfig/onStressTestChange to this panel) and its fetch target was a
          double phantom — `/api/trading-bot/stress-test-config` 404'd on the Next
          side AND its supposed bot upstream doesn't exist; the leftover dashboard
          route was an in-memory store that drove nothing. The REAL deviation σ
          gate lives in the Engine Parameters slider below (persisted at the bot
          via /api/engine/config). */}

      {/* ── System Status ────────────────────────────────────────────────── */}
      {systemStatus && (
        <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-3">
          <div className="flex items-center gap-1.5 mb-2">
            <span className="text-[9px] font-mono text-cyan-400/80 tracking-wider uppercase">
              ⚡ System Status
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Engine</span>
              <span className={`${
                systemStatus.engineState === 'EXECUTING'
                  ? 'text-emerald-400'
                  : systemStatus.engineState === 'ACTIVE_IDLE'
                  ? 'text-cyan-400'
                  : 'text-amber-400'
              }`}>
                {systemStatus.engineState}
              </span>
            </div>
            <div className="flex justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Uptime</span>
              <span className="text-zinc-300">
                {Math.floor(systemStatus.uptimeSeconds / 3600)}h{' '}
                {Math.floor((systemStatus.uptimeSeconds % 3600) / 60)}m
              </span>
            </div>
            <div className="flex justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Total Trades</span>
              <span className="text-zinc-300">{systemStatus.totalTrades.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Total Profit</span>
              <span className={`${
                systemStatus.totalProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}>
                {systemStatus.totalProfit >= 0 ? '+' : ''}
                {systemStatus.totalProfit.toFixed(4)} XRP
              </span>
            </div>
            <div className="flex justify-between text-[9px] font-mono">
              <span className="text-zinc-500">Wallet</span>
              <span className="text-cyan-300">{systemStatus.walletBalanceXrp.toFixed(2)} XRP</span>
            </div>
            {systemStatus.ledgerIndex && (
              <div className="flex justify-between text-[9px] font-mono">
                <span className="text-zinc-500">Ledger</span>
                <span className="text-zinc-400">
                  #{systemStatus.ledgerIndex.toLocaleString()}
                  {systemStatus.wsConnected && (
                    <span className="ml-1 inline-block w-1 h-1 rounded-full bg-emerald-400" />
                  )}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Inject Trade Trigger ─────────────────────────────────────────── */}
      <div className="pt-2 px-1">
        <button
          onClick={onInjectTrade}
          className="w-full py-2 rounded-lg
                     border border-cyan-800/40
                     bg-cyan-950/20 hover:bg-cyan-950/40
                     text-[10px] font-mono text-cyan-400
                     tracking-wider
                     transition-all duration-200
                     hover:border-cyan-700/60
                     hover:shadow-[0_0_12px_rgba(34,211,238,0.15)]
                     active:scale-[0.98]"
        >
          ◧ INJECT BOT TRADE
        </button>
      </div>

      {/* ── Stagnation Check Trigger ─────────────────────────────────────── */}
      <div className="pt-2 px-1">
        <StagnationCheckButton />
      </div>

      {/* ── Footer status ───────────────────────────────────────────────── */}
      <div className="pt-2 px-1">
        <div className="flex items-center gap-1.5 text-[8px] font-mono text-zinc-600">
          <div className={`w-1 h-1 rounded-full ${
            fetching ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
          }`} />
          <span>
            {fetching ? 'Fetching engine config...' : 'Engine config live'}
          </span>
        </div>
      </div>
    </div>
  )
}

// ── Stagnation Check Button Component ──────────────────────────────────────

function StagnationCheckButton() {
  const [checking, setChecking] = useState(false)
  const [lastCheck, setLastCheck] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleCheck = async () => {
    setChecking(true)
    setError(null)
    try {
      const res = await fetch('/api/stagnation/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(10000),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Check failed')
      }

      setLastCheck(Date.now())
      console.log('[StagnationCheck] Manual check completed:', data)
    } catch (err: any) {
      console.error('[StagnationCheck] Failed:', err.message)
      setError(err.message)
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="space-y-1">
      <button
        onClick={handleCheck}
        disabled={checking}
        className={`w-full py-2 rounded-lg
                   border text-[10px] font-mono tracking-wider
                   transition-all duration-200
                   active:scale-[0.98]
                   ${checking
                     ? 'border-amber-800/40 bg-amber-950/20 text-amber-400 cursor-wait'
                     : 'border-amber-800/40 bg-amber-950/20 hover:bg-amber-950/40 text-amber-400 hover:border-amber-700/60 hover:shadow-[0_0_12px_rgba(251,191,36,0.15)]'
                   }`}
      >
        {checking ? '⏳ CHECKING...' : '⚡ RUN STAGNATION CHECK'}
      </button>
      {error && (
        <div className="text-[8px] font-mono text-red-400 text-center">
          {error}
        </div>
      )}
      {lastCheck && (
        <div className="text-[8px] font-mono text-zinc-500 text-center">
          Last: {new Date(lastCheck).toLocaleTimeString()}
        </div>
      )}
    </div>
  )
}