'use client';

import { useState, useEffect, useCallback } from 'react';
import EngineTagStrip from './EngineTagStrip';

interface EngineStatus {
  windowSize: number;
  activeSnipes: number;
  wsConnected: boolean;
  dryRun: boolean;
  operationalState: string;
  healthScore: number;
}

interface StatusBarProps {
  /** Live count of the bot's active positions — the engine-true watch book:
   *  unique pairKey runs from /api/trading-bot/flipflop-status (the
   *  FlipFlopEvaluator active book), the SAME dedupe the botNodes ring
   *  builder applies — NOT the narrower MPT_RPN /api/mpt row count
   *  (2026-10-26 operator echo of Radar's per-book-badge ruling). null =
   *  feed not yet landed (renders '--', never a fake number); omitted
   *  (bare <StatusBar />) = badge never renders. */
  botPositionCount?: number | null;
}

export default function StatusBar({ botPositionCount }: StatusBarProps) {
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 2026-10-31 operator ruling: the EMERGENCY HALT panic button is retired —
  // its upstream (POST /api/control/stop at the bot) was never built, so the
  // button was a dead wire since start-of-build (the "just in case" that
  // never came). HALT display now derives only from the live engine feed.
  const [halted, setHalted] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/trading-bot', { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setStatus(data.engine);
      setError(null);
      if (data.operationalState === 'HALTED') {
        setHalted(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fetch failed');
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, [fetchStatus]);



  // Derive connection state
  const wsConnected = status?.wsConnected ?? false;
  const connectionLabel = wsConnected ? 'Connected' : error ? 'Disconnected' : 'Reconnecting';
  const connectionColor = wsConnected
    ? 'bg-emerald-500 shadow-emerald-500/50'
    : error
    ? 'bg-red-500 shadow-red-500/50'
    : 'bg-amber-500 shadow-amber-500/50';

  const operationalLabel = halted
    ? 'HALTED'
    : status?.operationalState === 'HALTED'
    ? 'HALTED'
    : status?.operationalState || 'IDLE';

  const healthScore = status?.healthScore ?? 0;
  const healthLabel =
    healthScore >= 100 ? 'SYSTEM NORMAL' : healthScore >= 50 ? 'GUARDRAILS ACTIVE' : 'DISCONNECTED';
  const healthColor =
    healthScore >= 100
      ? 'text-emerald-400'
      : healthScore >= 50
      ? 'text-amber-400'
      : 'text-red-400';

  return (
    <>
      {/* UPSCALED Status Bar (2026-11-06 operator parity ruling) — sizes carbon-copied verbatim from StatusBar_R.tsx (Radar); 2026-11-09: both bars compacted together one step (text-sm→text-xs, DRY RUN text-xs→text-[10px], dividers text-lg→text-base) for the NSTAGV1 engine-tag-strip fit; content/logic unchanged */}
      <div className="w-full bg-[#0a0e14] border-b border-gray-800 px-6 py-4 min-h-[4rem] flex items-center justify-between gap-6 flex-shrink-0">
        {/* Left: Connection + Operational State */}
        <div className="flex items-center gap-5">
          {/* Connection Indicator */}
          <div className="flex items-center gap-3">
            <span
              className={`inline-block w-3.5 h-3.5 rounded-full ${connectionColor} shadow-[0_0_8px]`}
            />
            <span className="text-xs font-mono text-gray-300 uppercase tracking-wider">
              {connectionLabel}
            </span>
          </div>

          {/* Divider */}
          <span className="text-gray-700 text-base">|</span>

          {/* Operational State */}
          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-bold font-mono uppercase tracking-widest px-2 py-1 rounded ${
                halted || status?.operationalState === 'HALTED'
                  ? 'bg-red-900/60 text-red-400 border border-red-700'
                  : 'bg-emerald-900/40 text-emerald-400 border border-emerald-700'
              }`}
            >
              {operationalLabel === 'ACTIVELY TRADING' ? 'ACTIVELY TRADING' : operationalLabel}
            </span>
          </div>

          {/* Divider */}
          <span className="text-gray-700 text-base">|</span>

          {/* Health Score */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-gray-500 uppercase">Health:</span>
            <span className={`text-xs font-bold font-mono ${healthColor}`}>
              {healthLabel}
            </span>
            <span className="text-xs font-mono text-gray-600">({healthScore})</span>
          </div>
        </div>

        {/* Right: DRY RUN badge (panic button retired 2026-10-31) +
            far-right Bot watch-book badge */}
        <div className="flex items-center gap-4">
          {/* Dry Run badge — 2026-11-06 upscale to Radar StatusBar_R parity (text-[10px]→text-xs, one-size bump; no Radar-native DRY RUN badge exists to copy); 2026-11-09: compacted back down one step (text-xs→text-[10px]) with the rest of the bar for the NSTAGV1 strip fit */}
          {status?.dryRun && (
            <span className="text-[10px] font-mono uppercase text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
              DRY RUN
            </span>
          )}

          {/* Far-right: BOT watch-book badge (2026-10-26 operator echo of
              Radar's per-book badges: "Bot ● N" — pulsing glowing blue dot,
              pulse-blue bold count; N = the bot's active positions, unique
              pairKey runs from flipflop-status via page's botNodeCount prop.
              Feed gap → '--', never a fake number. The badge was born in the
              bar's center slot (Last Ping removed beside it the same day),
              then moved here — past the DRY RUN badge + the (since-retired)
              button, to the bar's far-right edge — under the operator
              ruling: "move the Bot ● 27 to the right all the way". Prop
              omitted → no badge and no divider, bare <StatusBar /> stays
              legal.) */}
          {botPositionCount !== undefined && (
            <>
              <span className="text-gray-700 text-base">|</span>
              <div
                className="flex items-center gap-1.5"
                title="Bot engine active watch book (FlipFlopEvaluator) — the bot's active positions"
              >
                <span className="text-xs font-mono text-gray-500 uppercase">Bot&apos;s Active Swap Positions</span>
                <span
                  className="w-2 h-2 rounded-full bg-blue-400 animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.9)]"
                />
                <span className="text-xs font-mono text-blue-400 font-bold tabular-nums">
                  {botPositionCount ?? '--'}
                </span>
              </div>
            </>
          )}

          {/* NSTAGV1 engine-tag stamps (2026-11-09): per-engine swap counts
              from the swap_history mirror — divider + self-polling strip
              appended to the bot bar's far-right cluster. */}
          <span className="text-gray-700 text-base">|</span>
          <EngineTagStrip />
        </div>
      </div>

    </>
  );
}