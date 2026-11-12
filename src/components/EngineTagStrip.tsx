'use client';

import { useState, useEffect, useCallback } from 'react';
import type { EngineTagStatus, EngineTagRow } from '@/app/api/trading-bot/enginetags/route';

/**
 * EngineTagStrip (2026-11-09 NSTAGV1): the per-engine swap-count stamps line
 * for the StatusBars. Self-polling (5s) against the dashboard proxy
 * /api/trading-bot/enginetags → the bot's GET /api/enginetags/status, which
 * folds the QuestDB swap_history.engine_tag mirror into per-tag counts.
 *
 * Chip semantics: `FFE01 ● 3` — gray code label, state dot, all-time swap
 * count. Emitting dot = emerald pulsing when the tag moved in the last 24h;
 * amber static for a historic tranche (all-time > 0, 24h = 0); gray for a
 * tag that has never fired. Pre-feed / degraded proxy / DB-down → '--',
 * never a fake number (LEG01's pre-standard tranche still renders once the
 * mirror answers, since a null engine_tag row IS ledger truth). Hover =
 * engine label + 24h/all-time counts + last hash.
 */
export default function EngineTagStrip() {
  const [status, setStatus] = useState<EngineTagStatus | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/trading-bot/enginetags', {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as EngineTagStatus & { degraded?: boolean };
      // Degraded proxy bodies ({ degraded: true, message }) carry no tags —
      // model them as pre-feed rather than rendering zeros as truth.
      setStatus(Array.isArray(data.tags) && data.tags.length > 0 ? data : null);
    } catch {
      // Transient fetch failure: keep the last good feed on screen (the
      // StatusBars keep last-known engine truth too) rather than blanking.
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  if (!status) {
    return (
      <div
        className="flex items-center gap-1.5"
        title="NSTAGV1 engine-tag stamps — feed not yet landed"
      >
        <span className="text-xs font-mono text-gray-500 uppercase">Engine Tags</span>
        <span className="text-xs font-mono text-gray-600">--</span>
      </div>
    );
  }

  const dbUp = status.dbAvailable !== false;

  return (
    <div
      className="flex items-center gap-3"
      title={
        `NSTAGV1 stamps — ${status.totals.last24h} swap(s) in 24h, ` +
        `${status.totals.all} all-time (QuestDB swap_history mirror)`
      }
    >
      <span className="text-xs font-mono text-gray-500 uppercase">Engine Tags</span>
      {status.tags.map((t: EngineTagRow) => {
        const fresh = dbUp && t.count24h > 0;
        const historic = dbUp && !fresh && t.count > 0;
        const dotClass = fresh
          ? 'bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.9)]'
          : historic
          ? 'bg-amber-500'
          : 'bg-gray-600';
        const countClass = fresh
          ? 'text-emerald-400'
          : historic
          ? 'text-amber-400'
          : 'text-gray-600';
        const title =
          `${t.label} — ${t.count24h} swap(s) in 24h, ${t.count} all-time` +
          (t.lastHash ? `; last: ${t.lastHash}` : '') +
          (dbUp ? '' : '; DB read unavailable — counts are placeholders');
        return (
          <div key={t.code} className="flex items-center gap-1.5" title={title}>
            <span className="text-xs font-mono text-gray-500 uppercase">{t.code}</span>
            <span className={`w-2 h-2 rounded-full ${dotClass}`} />
            <span className={`text-xs font-mono font-bold tabular-nums ${countClass}`}>
              {dbUp ? t.count : '--'}
            </span>
          </div>
        );
      })}
    </div>
  );
}
