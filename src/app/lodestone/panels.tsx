"use client";

import { useMemo, useState } from "react";
import {
  AuditPayload,
  ClusterStat,
  GhostRow,
  shortHash,
  statusStyle,
  txTint,
} from "./lodestone-types";

/* ── Lodestone panels: dossier widgets + Black Box audit stream ─────────── */

export function StatusChip({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-sm border px-1.5 py-0.5 font-mono text-[9px] tracking-wider ${statusStyle(status)}`}
    >
      {status || "QUEUED"}
    </span>
  );
}

function polar(cx: number, cy: number, r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function arcPath(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const p0 = polar(cx, cy, r, a0);
  const p1 = polar(cx, cy, r, a1);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
}

export function ConfidenceGauge({ value }: { value: number }) {
  const START = 135;
  const SWEEP = 270;
  const pct = Math.max(0, Math.min(1, value));
  const end = START + pct * SWEEP;
  return (
    <svg viewBox="0 0 140 140" className="h-24 w-24 shrink-0">
      <defs>
        <linearGradient id="ls-gauge" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <path d={arcPath(70, 70, 56, START, START + SWEEP)} fill="none" stroke="#27272a" strokeWidth={9} strokeLinecap="round" />
      {pct > 0.0001 ? (
        <path d={arcPath(70, 70, 56, START, end)} fill="none" stroke="url(#ls-gauge)" strokeWidth={9} strokeLinecap="round" />
      ) : null}
      <text x="70" y="68" textAnchor="middle" fontSize="21" fontWeight="700" fill="#f4f4f5">
        {Math.round(pct * 100)}%
      </text>
      <text x="70" y="86" textAnchor="middle" fontSize="7.5" fontFamily="monospace" fill="#71717a" letterSpacing="1.5">
        CREATOR CONVICTION
      </text>
    </svg>
  );
}

export function AddressRow({ label, addr }: { label: string; addr: string | null | undefined }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(addr || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* clipboard denied — no-op */
    }
  };
  return (
    <div className="flex items-center justify-between gap-2 rounded-sm border border-zinc-800/70 bg-zinc-950/70 px-2 py-1">
      <div className="min-w-0">
        <div className="font-mono text-[8px] uppercase tracking-widest text-zinc-500">{label}</div>
        <div className="truncate font-mono text-[10px] text-zinc-300">{addr || "—"}</div>
      </div>
      <button
        onClick={copy}
        className="shrink-0 rounded-sm border border-zinc-700/70 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider text-zinc-500 transition-colors hover:border-cyan-700/60 hover:text-cyan-300"
      >
        {copied ? "copied" : "copy"}
      </button>
    </div>
  );
}

/* notes are engine-written "k=v; k=v" strings — rendered as chips. Any chip
   carrying a shared_ghost / repeat signal lights amber: cross-token poison. */
export function NotesChips({ notes }: { notes: string }) {
  const pairs = useMemo(() => {
    return notes
      .split(";")
      .map((p) => p.trim())
      .filter((p) => p.length > 0)
      .map((p) => {
        const i = p.indexOf("=");
        return i === -1 ? { k: p, v: "" } : { k: p.slice(0, i).trim(), v: p.slice(i + 1).trim() };
      });
  }, [notes]);

  if (pairs.length === 0) {
    return (
      <div className="rounded-sm border border-zinc-800/70 bg-zinc-950/70 px-2 py-1.5 font-mono text-[9px] text-zinc-600">
        NO LINEAGE NOTES YET
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-1">
      {pairs.map((p) => {
        const k = p.k.toUpperCase();
        const lit = (k.indexOf("SHARED_GHOST") !== -1 || k.indexOf("REPEAT") !== -1) && p.v !== "0";
        return (
          <div key={p.k} className={`rounded-sm border px-1.5 py-1 ${lit ? "border-amber-500/40 bg-amber-950/20" : "border-zinc-800/70 bg-zinc-950/70"}`}>
            <div className={`font-mono text-[8px] uppercase tracking-widest ${lit ? "text-amber-400/90" : "text-zinc-500"}`}>
              {p.k.replace(/_/g, " ")}
            </div>
            <div className={`truncate font-mono text-[10px] ${lit ? "text-amber-200" : "text-zinc-300"}`}>
              {p.v || "—"}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ClusterChips({
  clusters,
  sharedGhosts,
  activeCurrency,
}: {
  clusters: ClusterStat[];
  sharedGhosts: GhostRow[];
  activeCurrency: string | null;
}) {
  if (clusters.length === 0) {
    return (
      <div className="rounded-sm border border-zinc-800/70 bg-zinc-950/70 px-2 py-1.5 font-mono text-[9px] text-zinc-600">
        NO CLUSTERS COMMITTED FOR TOKEN YET — WALK IN PROGRESS
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-1">
      {clusters.map((c) => {
        const multi = c.currencies.length > 1;
        const touched = activeCurrency ? c.currencies.indexOf(activeCurrency) !== -1 : false;
        return (
          <div
            key={c.cluster_id}
            className={`rounded-sm border px-1.5 py-1 font-mono text-[9px] ${
              multi ? "border-amber-500/40 bg-amber-950/20 text-amber-200" : "border-zinc-800/70 bg-zinc-950/70 text-zinc-400"
            } ${touched ? "ring-1 ring-cyan-500/40" : ""}`}
          >
            <span className="tracking-wider">{c.cluster_id}</span>
            <span className="text-zinc-600"> · {c.node_count}n/{c.edge_count}e</span>
            {multi ? <span className="text-amber-400"> · {c.currencies.join("+")}</span> : null}
          </div>
        );
      })}
      {sharedGhosts.length > 0 ? (
        <div className="rounded-sm border border-violet-500/40 bg-violet-950/20 px-1.5 py-1 font-mono text-[9px] tracking-wider text-violet-300">
          SHARED GHOST ×{sharedGhosts.length} — REPEAT-CREATOR SIGNAL
        </div>
      ) : null}
    </div>
  );
}

export function AuditStream({ data }: { data: AuditPayload | null }) {
  if (!data || data.events.length === 0) {
    return (
      <div className="flex min-h-[120px] flex-1 items-center justify-center rounded-sm border border-zinc-800/70 bg-zinc-950/70 font-mono text-[9px] text-zinc-600">
        BLACK BOX — NO AUDIT EVENTS SURFACED YET
      </div>
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto rounded-sm border border-zinc-800/70 bg-zinc-950/70">
      <table className="w-full border-collapse">
        <tbody>
          {data.events.map((e, i) => (
            <tr
              key={(e.tx_hash ?? "nolink") + "|" + (e.ledger_index ?? "") + "|" + String(i)}
              className="border-b border-zinc-900/80 hover:bg-zinc-900/40"
            >
              <td className="whitespace-nowrap px-1.5 py-1 font-mono text-[9px] text-zinc-500">
                {e.timestamp ? new Date(e.timestamp).toISOString().slice(11, 19) : "—"}
              </td>
              <td className={`px-1.5 py-1 font-mono text-[9px] font-bold ${txTint(e.tx_type)}`}>
                {e.tx_type || "—"}
              </td>
              <td className="px-1.5 py-1 font-mono text-[9px] text-zinc-300">{e.currency || "—"}</td>
              <td className="px-1 py-1 font-mono text-[9px] text-zinc-600" title={e.tx_hash ?? undefined}>
                {shortHash(e.tx_hash)}
              </td>
              <td className="whitespace-nowrap px-1.5 py-1 text-right font-mono text-[9px] text-zinc-500">
                {e.ledger_index ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function StreamEmpty({ text }: { text: string }) {
  return (
    <div className="flex h-full items-center justify-center">
      <span className="animate-pulse px-6 text-center font-mono text-[9px] uppercase tracking-widest text-zinc-600">
        {text}
      </span>
    </div>
  );
}