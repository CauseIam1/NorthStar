'use client'

import { useState, useCallback, useRef } from 'react'

interface ForceFieldDials {
  targetThreshold: number // Target Yield Spread / Barrier (%)
  customVariance: number  // Variance Sensitivity (σ)
  liquidityFloor: number  // Liquidity Depth Floor (XRP)
}

interface LeftHudPanelProps {
  /** Opens the InjectionModal — the Radar page passes the modal opener. */
  onInjectTrade?: () => void
  /** Profit threshold (flip-flop arm gate, %). Controlled by the Radar page —
   *  the value is ALSO the XRP Blue force-field radius source there. Absent → the
   *  gate slider section is not rendered (defensive for other mounts). */
  profitThresholdPct?: number
  /** Slider change handler — the Radar page debounces + POSTs the engine knob. */
  onProfitThresholdChange?: (pct: number) => void
  /** Engine sync chip for the profit threshold. */
  thresholdSync?: 'idle' | 'pending' | 'ok' | 'failed'
  /** LIVE engine readout (flipflop minProfitLock − 1 × 100). Null → honest dash. */
  engineLiveThresholdPct?: number | null
  /** PEAK PULLBACK dial — the MPT ↻ PEAK REVERSAL notification trigger (%).
   *  Absent → the dial section is not rendered (defensive for other mounts). */
  mptPullbackPct?: number
  /** Slider change handler — the Radar page debounces + POSTs the bot knob
   *  and fans the applied value out to trading-myxrpl's peak_pullback dial. */
  onMptPullbackChange?: (pct: number) => void
  /** Engine sync chip for the PEAK PULLBACK dial. */
  mptSync?: 'idle' | 'pending' | 'ok' | 'failed'
  /** LIVE bot readout (MPT peakPullbackThreshold × 100). Null → honest dash. */
  engineLiveMptPullbackPct?: number | null
}

export default function LeftHudPanel({
  onInjectTrade,
  profitThresholdPct,
  onProfitThresholdChange,
  thresholdSync = 'idle',
  engineLiveThresholdPct = null,
  mptPullbackPct,
  onMptPullbackChange,
  mptSync = 'idle',
  engineLiveMptPullbackPct = null,
}: LeftHudPanelProps) {
  const [dials, setDials] = useState<ForceFieldDials>({
    targetThreshold: 0.25,
    customVariance: 0.05,
    liquidityFloor: 100,
  })

  const [syncedKey, setSyncedKey] = useState<string | null>(null)
  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const pushToBackend = useCallback((backendKey: string, value: number) => {
    if (debounceTimers.current[backendKey]) {
      clearTimeout(debounceTimers.current[backendKey])
    }

    setSyncedKey(null)
    debounceTimers.current[backendKey] = setTimeout(async () => {
      try {
        const res = await fetch('/api/radar/force-field-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: backendKey, value }),
          signal: AbortSignal.timeout(5000),
        })
        if (res.ok) {
          setSyncedKey(backendKey)
          setTimeout(() => setSyncedKey(null), 2000)
        }
      } catch {
        setSyncedKey(null)
      }
    }, 400)
  }, [])

  const handleDialChange = (
    key: keyof ForceFieldDials,
    value: number,
    backendKey: string,
  ) => {
    setDials((prev) => ({ ...prev, [key]: value }))
    pushToBackend(backendKey, value)
  }

  return (
    <div className="flex flex-col gap-3 h-full overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent">
      {/* ── Threshold Force Field Controls ───────────────────────────────── */}
      <div className="bg-zinc-950/70 border border-zinc-800/50 rounded-lg p-3 space-y-4">
        <div className="flex items-center justify-between border-b border-zinc-800/60 pb-2">
          <span className="text-[11px] font-mono text-cyan-400 tracking-wider uppercase font-semibold">
            🛡️ Force Field Thresholds
          </span>
          <span className="text-[9px] font-mono text-cyan-600/70 px-1 py-0.5 rounded bg-cyan-950/30 border border-cyan-900/30">
            Radar Active
          </span>
        </div>

        {/* Profit Threshold — THE force-field gate (Radar-page controlled; the
            value drives both the engine arm knob and the XRP Blue sphere radius) */}
        {profitThresholdPct !== undefined && onProfitThresholdChange && (
          <div>
            <div className="flex justify-between text-[10px] font-mono mb-1">
              <span className="text-fuchsia-400 uppercase tracking-wide">Profit Threshold</span>
              <span className="text-fuchsia-300 tabular-nums">
                +{profitThresholdPct.toFixed(1)}%
                {thresholdSync === 'ok' && (
                  <span className="ml-1 text-emerald-400">✓ SYNCED</span>
                )}
                {thresholdSync === 'pending' && (
                  <span className="ml-1 text-amber-400" title="Engine knob applying…">…</span>
                )}
                {thresholdSync === 'failed' && (
                  <span
                    className="ml-1 text-red-400"
                    title="Engine unreachable — field still live, knob not applied"
                  >
                    ✗ UNSYNCED
                  </span>
                )}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={profitThresholdPct}
              onChange={(e) => onProfitThresholdChange(parseFloat(e.target.value))}
              className="w-full h-1.5 appearance-none rounded-full bg-zinc-800/60 cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-fuchsia-400 [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(207,6,247,0.55)]"
            />
            <span className="block text-[9px] text-zinc-600 mt-1 leading-tight">
              XRP Blue force-field boundary — profit orbits inward, nodes cross IN here. Engine live:{' '}
              <span className="text-zinc-500 tabular-nums">
                {engineLiveThresholdPct !== null ? `+${engineLiveThresholdPct.toFixed(1)}%` : '—'}
              </span>
            </span>
          </div>
        )}

        {/* Peak Pullback — the MPT ↻ PEAK REVERSAL notification dial (Radar-page
            controlled; governs only WHEN the alert fires, not the exit latch) */}
        {mptPullbackPct !== undefined && onMptPullbackChange && (
          <div>
            <div className="flex justify-between text-[10px] font-mono mb-1">
              <span className="text-amber-400 uppercase tracking-wide">Peak Pullback</span>
              <span className="text-amber-300 tabular-nums">
                {mptPullbackPct.toFixed(1)}%
                {mptSync === 'ok' && (
                  <span className="ml-1 text-emerald-400">✓ SYNCED</span>
                )}
                {mptSync === 'pending' && (
                  <span className="ml-1 text-amber-400" title="Engine knob applying…">…</span>
                )}
                {mptSync === 'failed' && (
                  <span
                    className="ml-1 text-red-400"
                    title="Engine unreachable — knob not applied (slider is the authority)"
                  >
                    ✗ UNSYNCED
                  </span>
                )}
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={5}
              step={0.1}
              value={mptPullbackPct}
              onChange={(e) => onMptPullbackChange(parseFloat(e.target.value))}
              className="w-full h-1.5 appearance-none rounded-full bg-zinc-800/60 cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-amber-400 [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(251,191,36,0.55)]"
            />
            <span className="block text-[9px] text-zinc-600 mt-1 leading-tight">
              ↻ PEAK REVERSAL push fires when a tracked position pulls back this far from its peak. Engine live:{' '}
              <span className="text-zinc-500 tabular-nums">
                {engineLiveMptPullbackPct !== null ? `${engineLiveMptPullbackPct.toFixed(1)}%` : '—'}
              </span>
            </span>
          </div>
        )}

        {/* Target Yield / Force Field Barrier */}
        <div>
          <div className="flex justify-between text-[10px] font-mono mb-1">
            <span className="text-zinc-400">Target Yield Spread</span>
            <span className="text-cyan-400 tabular-nums">
              {dials.targetThreshold.toFixed(2)}%
              {syncedKey === 'target_threshold' && (
                <span className="ml-1 text-emerald-400">✓ SYNCED</span>
              )}
            </span>
          </div>
          <input
            type="range"
            min={0.01}
            max={2.0}
            step={0.01}
            value={dials.targetThreshold}
            onChange={(e) =>
              handleDialChange(
                'targetThreshold',
                parseFloat(e.target.value),
                'target_threshold',
              )
            }
            className="w-full h-1.5 appearance-none rounded-full bg-zinc-800/60 cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-cyan-400 [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(34,211,238,0.5)]"
          />
          <span className="block text-[9px] text-zinc-600 mt-1 leading-tight">
            Sets the minimum spread barrier before triggering active node alerts.
          </span>
        </div>

        {/* Variance Sensitivity Knob */}
        <div>
          <div className="flex justify-between text-[10px] font-mono mb-1">
            <span className="text-zinc-400">Variance Sensitivity</span>
            <span className="text-cyan-400 tabular-nums">
              {dials.customVariance.toFixed(3)}σ
              {syncedKey === 'custom_variance' && (
                <span className="ml-1 text-emerald-400">✓ SYNCED</span>
              )}
            </span>
          </div>
          <input
            type="range"
            min={0.001}
            max={0.15}
            step={0.001}
            value={dials.customVariance}
            onChange={(e) =>
              handleDialChange(
                'customVariance',
                parseFloat(e.target.value),
                'custom_variance',
              )
            }
            className="w-full h-1.5 appearance-none rounded-full bg-zinc-800/60 cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-cyan-400 [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(34,211,238,0.5)]"
          />
          <span className="block text-[9px] text-zinc-600 mt-1 leading-tight">
            Overrides rolling 60-ledger variance filter for sensitivity limits.
          </span>
        </div>

        {/* Liquidity Depth Floor */}
        <div>
          <div className="flex justify-between text-[10px] font-mono mb-1">
            <span className="text-zinc-400">Pool Liquidity Floor</span>
            <span className="text-cyan-400 tabular-nums">
              {dials.liquidityFloor} XRP
              {syncedKey === 'liquidity_floor' && (
                <span className="ml-1 text-emerald-400">✓ SYNCED</span>
              )}
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={1000}
            step={10}
            value={dials.liquidityFloor}
            onChange={(e) =>
              handleDialChange(
                'liquidityFloor',
                parseFloat(e.target.value),
                'liquidity_floor',
              )
            }
            className="w-full h-1.5 appearance-none rounded-full bg-zinc-800/60 cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-cyan-400 [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(34,211,238,0.5)]"
          />
          <span className="block text-[9px] text-zinc-600 mt-1 leading-tight">
            Minimum required depth in target AMM pool to maintain force field boundary.
          </span>
        </div>
      </div>

      {/* ── Liquidity Injection Handoff ──────────────────────────────────── */}
      {onInjectTrade && (
        <button
          onClick={onInjectTrade}
          className="w-full py-2.5 bg-emerald-950/40 border border-emerald-800/50
                     hover:bg-emerald-900/50 hover:border-emerald-600 text-emerald-400
                     text-[11px] font-mono rounded tracking-wider transition-all
                     shadow-[0_0_10px_rgba(16,185,129,0.15)] hover:shadow-[0_0_15px_rgba(16,185,129,0.35)]"
        >
          ⊕ INJECT SWAP
        </button>
      )}

      {/* ── Status Footer ────────────────────────────────────────────────── */}
      <div className="pt-1 px-1 pb-2">
        <div className="flex items-center gap-1.5 text-[9px] font-mono text-zinc-600">
          <div className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
          <span>Force-field parameters bound to radar sniper nodes</span>
        </div>
      </div>
    </div>
  )
}
