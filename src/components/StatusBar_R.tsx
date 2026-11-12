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
  /** Live count of BOTTOM-circle nodes — manual TRADING_WALLET-book active
   *  swap positions, from the same /api/mpt book the canvas circles draw.
   *  null = /api/mpt feed not yet landed (renders '--', never a fake number). */
  bottomCircleNodes: number | null;

  /** Live count of TOP-circle nodes — FlipFlopEvaluator engine active watch
   *  book (unique pairKey runs from /api/trading-bot/flipflop-status), the
   *  same dedupe the botNodes builder applies to mint TOP-circle nodes.
   *  null = flipflop feed not yet landed (renders '--', never a fake number). */
  topCircleNodes: number | null;
}

export default function StatusBar({
  bottomCircleNodes,
  topCircleNodes,
}: StatusBarProps) {
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 2026-10-31: the panic-button modal block below was removed — this R bar
  // never even had a trigger button wired to it (unreachable dead code), and
  // the upstream POST /api/control/stop was never built at the bot (operator
  // ruling: the EMERGENCY HALT button is retired, not built). HALTED display
  // derives only from the live engine feed.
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
      {/* UPSCALED Status Bar — 2026-11-09: both bars compacted together one step (text-sm→text-xs, dividers text-lg→text-base) for the NSTAGV1 engine-tag-strip fit; sizes still carbon-copied to StatusBar.tsx (bot bar) */}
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

        {/* Center: per-book watch badges — "Manual ● N  Bot ● N" (2026-10-26
            operator ruling: the single "Active Swap Positions" total is
            split so the bar names BOTH books, glowing blue dots as
            separators). Each count is the exact node count of the circle it
            mirrors — Manual = BOTTOM (manual TRADING_WALLET book, /api/mpt),
            Bot = TOP (FlipFlopEvaluator watch book,
            /api/trading-bot/flipflop-status). Labels/dot style echo the
            left-cluster "Health:" stat; numbers pulse-blue so a frozen feed
            is as visible as a wrong one. null feeds → '--'. 2026-11-12
            operator relabel: "MyXRPL Positions (bottom)" /
            "Bot Positions (Top)" — feeds, dots, counts byte-untouched. */}
        <div className="flex items-center gap-4">
          <div
            className="flex items-center gap-1.5"
            title="MyXRPL wallet (TRADING_WALLET) active swap positions — BOTTOM circle"
          >
            <span className="text-xs font-mono text-gray-500 uppercase">MyXRPL Positions (bottom)</span>
            <span
              className="w-2 h-2 rounded-full bg-blue-400 animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.9)]"
            />
            <span className="text-xs font-mono text-blue-400 font-bold tabular-nums">
              {bottomCircleNodes ?? '--'}
            </span>
          </div>

          {/* Divider */}
          <span className="text-gray-700 text-base">|</span>

          <div
            className="flex items-center gap-1.5"
            title="Bot engine active watch book (FlipFlopEvaluator) — TOP circle"
          >
            <span className="text-xs font-mono text-gray-500 uppercase">Bot Positions (Top)</span>
            <span
              className="w-2 h-2 rounded-full bg-blue-400 animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.9)]"
            />
            <span className="text-xs font-mono text-blue-400 font-bold tabular-nums">
              {topCircleNodes ?? '--'}
            </span>
          </div>

          {/* NSTAGV1 engine-tag stamps (2026-11-09): per-engine swap counts
              from the swap_history mirror — divider + self-polling strip
              mounted right of the Bot Positions (Top) badge. */}
          <span className="text-gray-700 text-base">|</span>
          <EngineTagStrip />
        </div>
      </div>

    </>
  );
}
