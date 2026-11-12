"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Constellation from "./Constellation";
import Constellation3D from "./Constellation3D";
import {
  AddressRow,
  AuditStream,
  ClusterChips,
  ConfidenceGauge,
  NotesChips,
  StatusChip,
  StreamEmpty,
} from "./panels";
import {
  AuditPayload,
  ClusterStat,
  GhostRow,
  GraphPayload,
  LineageRow,
  MEME_SEEDS,
  NodeRow,
  SeedToken,
  SummaryPayload,
  tokenAccent,
} from "./lodestone-types";

/* ── LODESTONE — forensic constellation matrix ────────────────────────────
   Zones (lodestone.md §5): seed rail · Constellation Matrix · Token Dossier
   (radial Confidence Meter) · Black Box audit stream. 15s live re-poll with
   AbortSignal.timeout — house telemetry pattern. Read-only bridge only.
   PERMANENT-MESH INVARIANT: Zone-2 graph + Zone-4 audit fetches stay
   token-less every poll — the Constellation is the whole-mesh view; token
   selection drives only the Zone-3 dossier + focusCurrency highlight.  */

function Chip({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "amber" | "emerald" | "rose" | "zinc";
}) {
  const tones: Record<string, string> = {
    zinc: "border-zinc-800 text-zinc-200",
    amber: "border-amber-700/60 text-amber-300",
    emerald: "border-emerald-700/60 text-emerald-300",
    rose: "border-rose-700/60 text-rose-300",
  };
  return (
    <span className={`rounded-sm border px-1.5 py-0.5 font-mono text-[9px] tracking-wider ${tones[tone ?? "zinc"]}`}>
      <span className="text-zinc-600">{label} </span>
      <span className="font-bold">{value}</span>
    </span>
  );
}

export default function LodestonePage() {
  const [summary, setSummary] = useState<SummaryPayload | null>(null);
  const [graph, setGraph] = useState<GraphPayload | null>(null);
  const [audit, setAudit] = useState<AuditPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncedAt, setSyncedAt] = useState<string>("—");
  const [selected, setSelected] = useState<SeedToken | null>(null);

  // HUD drawers — Radar/Bot parity: the Constellation canvas is full-bleed and
  // the HUDs are absolute overlay drawers, DEFAULT COLLAPSED to w-10 tab rails
  // so the 3D view owns the whole viewport until summoned.
  const [isLeftOpen, setIsLeftOpen] = useState(false);
  const [isRightOpen, setIsRightOpen] = useState(false);

  const pullJson = useCallback(async (rel: string): Promise<any> => {
    const res = await fetch(rel, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!res.ok) throw new Error("BRIDGE_HTTP_" + res.status);
    return res.json();
  }, []);

  // Poll = pure data refresh. Fetches are ALWAYS token-less: viewGraph(null)
  // returns the whole mesh and viewAudit(null) the full mixed Black Box, so
  // the Constellation Matrix stays the permanent whole-mesh view. Token
  // selection drives nothing here — it only feeds the Zone-3 dossier and the
  // Constellation focusCurrency highlight.
  useEffect(() => {
    let dead = false;
    const run = async () => {
      try {
        const jobs: Promise<void>[] = [
          pullJson("/api/lodestone?view=summary").then((d) => {
            if (d && d.ok) setSummary(d);
          }),
          pullJson("/api/lodestone?view=graph").then((d) => {
            if (d && d.ok) setGraph(d);
          }),
          pullJson("/api/lodestone?view=audit").then((d) => {
            if (d && d.ok) setAudit(d);
          }),
        ];
        await Promise.all(jobs);
        if (!dead) {
          setError(null);
          setSyncedAt(new Date().toISOString().slice(11, 19) + "Z");
        }
      } catch (e) {
        if (!dead) setError(e instanceof Error ? e.message : "BRIDGE_OFFLINE");
      }
    };
    run();
    const t = window.setInterval(run, 15000);
    return () => {
      dead = true;
      window.clearInterval(t);
    };
  }, [pullJson]);

  useEffect(() => {
    if (selected !== null || !summary) return;
    let pick: SeedToken | null = null;
    for (const s of MEME_SEEDS) {
      if (summary.clusters.some((c) => c.currencies.indexOf(s.currency) !== -1)) {
        pick = s;
        break;
      }
    }
    if (!pick && summary.lineage.length > 0) {
      const first = summary.lineage[0];
      pick =
        MEME_SEEDS.filter((s) => s.currency === first.currency)[0] ?? {
          display: first.currency,
          currency: first.currency,
          issuer: first.issuer,
          category: "other" as const,
        };
    }
    if (!pick) pick = MEME_SEEDS[0];
    setSelected(pick);
  }, [summary, selected]);

  const rail = useMemo(() => {
    return MEME_SEEDS.map((s) => {
      const lin = summary ? (summary.lineage.find((l) => l.currency === s.currency) ?? null) : null;
      const cls = summary ? summary.clusters.filter((c) => c.currencies.indexOf(s.currency) !== -1) : [];
      const shared = summary
        ? summary.ghosts.filter((g) => g.cluster_ids.length > 1 && g.currencies.indexOf(s.currency) !== -1).length
        : 0;
      const nodes = cls.reduce((acc, c) => acc + c.node_count, 0);
      const status = lin ? lin.lineage_status : cls.length > 0 ? "PROCESSING" : "QUEUED";
      return { seed: s, lin, cls, shared, nodes, status };
    });
  }, [summary]);

  const selLin: LineageRow | null =
    selected && summary ? (summary.lineage.find((l) => l.currency === selected.currency) ?? null) : null;
  const selCls: ClusterStat[] =
    selected && summary ? summary.clusters.filter((c) => c.currencies.indexOf(selected.currency) !== -1) : [];
  const selShared: GhostRow[] =
    selected && summary
      ? summary.ghosts.filter((g) => g.cluster_ids.length > 1 && g.currencies.indexOf(selected.currency) !== -1)
      : [];
  // Zone-3 dossier fallbacks, scoped to the SELECTED token's cluster: the
  // Zone-2 graph is whole-mesh (token-less) now, so an unscoped find() would
  // return the first cluster's addresses. Anchor on the selected currency's
  // ISSUER node, then walk its cluster_id for the GHOST/AMM partners.
  const selIssuerNode: NodeRow | null =
    selected && graph
      ? graph.nodes.find((n) => n.role === "ISSUER" && n.currency === selected.currency) ?? null
      : null;
  const selClusterId: string | null = selIssuerNode ? selIssuerNode.cluster_id : null;
  const gIss: NodeRow | null = selIssuerNode;
  const gGhost: NodeRow | null =
    selected && graph
      ? graph.nodes.find((n) => n.role === "GHOST" && n.cluster_id === selClusterId) ?? null
      : null;
  const gAmm: NodeRow | null =
    selected && graph
      ? graph.nodes.find((n) => n.role === "AMM_POOL" && n.cluster_id === selClusterId) ?? null
      : null;

  const totalNodes = summary ? summary.clusters.reduce((a, c) => a + c.node_count, 0) : 0;
  const totalEdges = summary ? summary.clusters.reduce((a, c) => a + c.edge_count, 0) : 0;
  const multiClusters = summary ? summary.clusters.filter((c) => c.currencies.length > 1).length : 0;
  const sharedCount = summary ? summary.ghosts.filter((g) => g.cluster_ids.length > 1).length : 0;

  const pickToken = useCallback((cur: string) => {
    const s = MEME_SEEDS.filter((x) => x.currency === cur)[0];
    if (s) {
      setSelected(s);
      return;
    }
    setSelected({ display: cur, currency: cur, issuer: "", category: "other" as const });
  }, []);

  // Zone-2 lens: false → SVG plane matrix, true → WebGL constellation twin.
  const [show3d, setShow3d] = useState(false);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b border-zinc-800/80 px-3 py-1.5">
        <span
          className="text-[13px] font-black tracking-[0.35em] text-amber-400"
          style={{ textShadow: "0 0 8px rgba(251,191,36,0.35)" }}
        >
          LODESTONE
        </span>
        <span className="hidden font-mono text-[9px] uppercase tracking-widest text-zinc-600 md:inline">
          forensic constellation matrix — meme-pile origin truth
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <Chip label="clusters" value={String(summary ? summary.clusters.length : 0)} tone={multiClusters > 0 ? "amber" : "zinc"} />
          <Chip label="nodes/edges" value={String(totalNodes) + "/" + String(totalEdges)} />
          <Chip label="shared ghosts" value={String(sharedCount)} tone={sharedCount > 0 ? "amber" : "zinc"} />
          <Chip label="black box" value={String(summary ? summary.audit_total : 0)} />
          {error ? (
            <Chip label="bridge" value="DEGRADED" tone="rose" />
          ) : (
            <Chip label="sync" value={syncedAt} tone="emerald" />
          )}
        </div>
      </header>

      {/* Full-bleed Constellation canvas — HUDs are absolute overlay drawers
          (Radar/Bot pattern): no grid columns, the canvas owns the viewport. */}
      <div className="relative min-h-0 flex-1">
        {/* LEFT HUD DRAWER — AssetWhitelist seed rail. Collapsed: w-10
            vertical tab rail; expanded: 290px panel (original column width). */}
        <div
          className={`absolute inset-y-3 left-3 z-30 flex transition-all duration-300 ease-in-out ${
            isLeftOpen ? "w-[290px]" : "w-10"
          }`}
        >
          {/* collapsed tab — vertical label, Radar left-tab parity */}
          <button
            onClick={() => setIsLeftOpen(true)}
            className={`group flex h-full w-10 flex-col items-center justify-between rounded-sm border border-zinc-800 bg-zinc-950/80 py-3 font-mono text-zinc-500 backdrop-blur-md transition-colors hover:border-emerald-700/60 hover:text-emerald-400 ${
              isLeftOpen ? "pointer-events-none opacity-0" : "opacity-100"
            }`}
            aria-label="Open asset whitelist seed rail"
          >
            <span className="text-[10px] transition-colors group-hover:text-emerald-400">▶</span>
            <span className="rotate-180 font-mono text-[9px] uppercase tracking-widest [writing-mode:vertical-lr]">
              AssetWhitelist
            </span>
            <span className="text-[10px] transition-colors group-hover:text-emerald-400">◇</span>
          </button>
          {/* expanded content */}
          <div
            className={`h-full w-[calc(100%-2.5rem)] flex-col overflow-hidden rounded-sm border border-zinc-800 bg-zinc-950/80 p-2 backdrop-blur-md ${
              isLeftOpen ? "flex" : "hidden"
            }`}
          >
            <div className="mb-1 flex shrink-0 items-center justify-between border-b border-zinc-900 pb-1.5">
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                <span className="font-mono text-[9px] uppercase tracking-widest text-zinc-300">AssetWhitelist · meme pile</span>
              </div>
              <button
                onClick={() => setIsLeftOpen(false)}
                className="shrink-0 rounded-sm border border-zinc-800 px-1.5 py-0.5 font-mono text-[8px] tracking-widest text-zinc-500 transition-colors hover:border-emerald-700/60 hover:text-emerald-300"
              >
                ◀ COLLAPSE
              </button>
            </div>
            <div className="mb-1 shrink-0 px-0.5 font-mono text-[8px] text-zinc-600">
              {rail.filter((r) => r.nodes > 0).length}/12 live
            </div>
            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
            {rail.map((r) => (
              <button
                key={r.seed.currency}
                onClick={() => setSelected(r.seed)}
                title={r.seed.issuer}
                className={`flex w-full flex-col gap-0.5 rounded-sm border px-2 py-1.5 text-left transition-colors ${
                  selected?.currency === r.seed.currency
                    ? "border-cyan-700/70 bg-cyan-950/30"
                    : "border-zinc-800/60 bg-zinc-950/60 hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[11px] font-bold text-zinc-200">{r.seed.display}</span>
                  <span className="flex items-center gap-1">
                    {r.shared > 0 ? (
                      <span className="rounded-sm border border-violet-500/50 bg-violet-950/30 px-1 font-mono text-[8px] text-violet-300">
                        SHARED×{r.shared}
                      </span>
                    ) : null}
                    {r.nodes > 0 ? <span className="font-mono text-[8px] text-zinc-500">{r.nodes}n</span> : null}
                    <StatusChip status={r.status} />
                  </span>
                </div>
                <span className="truncate font-mono text-[8px] text-zinc-600">{r.seed.issuer}</span>
              </button>
            ))}
          </div>
            <p className="shrink-0 border-t border-zinc-900 pt-1 font-mono text-[7.5px] leading-relaxed text-zinc-600">
              Isolation Rule · HUD is a read-only window on QuestDB — the Lodestone walker/topology engine owns the only write path.
            </p>
          </div>
        </div>

        {/* Zone 2 — Constellation Matrix (full-bleed canvas) */}
        <section className="absolute inset-0 overflow-hidden bg-zinc-950/50">
          {graph && graph.nodes.length > 0 ? (
            <Suspense fallback={null}>
              {show3d ? (
                <Constellation3D
                  graph={graph}
                  onPickToken={pickToken}
                  focusCurrency={selected?.currency ?? null}
                />
              ) : (
                <Constellation
                  graph={graph}
                  onPickToken={pickToken}
                  focusCurrency={selected?.currency ?? null}
                />
              )}
              {/* Zone-2 lens toggle — SVG plane ↔ WebGL constellation.
                  right-14 clears the collapsed w-10 HUD tab rail (drawer
                  outranks it when the dossier drawer is open). */}
              <div className="absolute right-14 top-2 z-20 flex overflow-hidden rounded-sm border border-zinc-800/90 font-mono text-[8px] tracking-widest opacity-80 transition-opacity hover:opacity-100">
                <button
                  onClick={() => setShow3d(false)}
                  className={`px-2 py-1 transition-colors ${
                    show3d
                      ? "bg-zinc-950/90 text-zinc-500 hover:text-zinc-300"
                      : "bg-cyan-950/60 text-cyan-300"
                  }`}
                >
                  MATRIX
                </button>
                <button
                  onClick={() => setShow3d(true)}
                  className={`border-l border-zinc-800/90 px-2 py-1 transition-colors ${
                    show3d
                      ? "bg-cyan-950/60 text-cyan-300"
                      : "bg-zinc-950/90 text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  CONSTELLATION-3D
                </button>
              </div>
            </Suspense>
          ) : (
            <StreamEmpty
              text={
                selected
                  ? selected.display + " — constellation not committed yet · walker still walking"
                  : "establishing bridge …"
              }
            />
          )}
        </section>

        {/* RIGHT HUD DRAWER — Token Dossier + Black Box. Collapsed: w-10
            vertical tab rail; expanded: 330px panel (original column width). */}
        <div
          className={`absolute inset-y-3 right-3 z-30 flex justify-end transition-all duration-300 ease-in-out ${
            isRightOpen ? "w-[330px]" : "w-10"
          }`}
        >
          {/* collapsed tab — vertical label, Radar right-tab parity */}
          <button
            onClick={() => setIsRightOpen(true)}
            className={`group flex h-full w-10 flex-col items-center justify-between rounded-sm border border-zinc-800 bg-zinc-950/80 py-3 font-mono text-zinc-500 backdrop-blur-md transition-colors hover:border-cyan-700/60 hover:text-cyan-400 ${
              isRightOpen ? "pointer-events-none opacity-0" : "opacity-100"
            }`}
            aria-label="Open token dossier and black box"
          >
            <span className="text-[12px] transition-colors group-hover:text-cyan-400">◧</span>
            <span className="font-mono text-[9px] uppercase tracking-widest [writing-mode:vertical-lr]">
              Token Dossier
            </span>
            <span className="text-[10px] transition-colors group-hover:text-cyan-400">◀</span>
          </button>
          {/* expanded content */}
          <div
            className={`h-full w-[calc(100%-2.5rem)] flex-col overflow-hidden rounded-sm border border-zinc-800 bg-zinc-950/80 p-2 backdrop-blur-md ${
              isRightOpen ? "flex" : "hidden"
            }`}
          >
            <div className="mb-1 flex shrink-0 items-center justify-between border-b border-zinc-900 pb-1.5">
              <button
                onClick={() => setIsRightOpen(false)}
                className="shrink-0 rounded-sm border border-zinc-800 px-1.5 py-0.5 font-mono text-[8px] tracking-widest text-zinc-500 transition-colors hover:border-cyan-700/60 hover:text-cyan-300"
              >
                COLLAPSE ▶
              </button>
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
                <span className="font-mono text-[9px] uppercase tracking-widest text-zinc-300">Token Dossier · Black Box</span>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="rounded-sm border border-zinc-800/80 bg-zinc-950/70 p-2.5">
            <div className="mb-2 flex items-start justify-between">
              <div>
                <div
                  className="text-lg font-black leading-none tracking-wider"
                  style={{ color: selected ? tokenAccent(selected.currency) : "#94a3b8" }}
                >
                  {selected ? selected.display : "—"}
                </div>
                <div className="mt-1 font-mono text-[8px] uppercase tracking-widest text-zinc-500">token dossier</div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <StatusChip status={selLin ? selLin.lineage_status : "QUEUED"} />
                <span className="font-mono text-[8px] text-zinc-600">
                  {selLin && selLin.discovered_at ? new Date(selLin.discovered_at).toISOString().slice(0, 10) : "—"}
                </span>
              </div>
            </div>
            <div className="mb-2 flex items-center gap-2 border-y border-zinc-900/90 py-2">
              <ConfidenceGauge value={selLin ? selLin.creator_confidence : 0} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <AddressRow label="issuer" addr={selLin ? selLin.issuer : gIss ? gIss.wallet_address : null} />
                <AddressRow
                  label="ghost · genesis"
                  addr={selLin && selLin.funding_wallet ? selLin.funding_wallet : gGhost ? gGhost.wallet_address : null}
                />
                <AddressRow
                  label="amm pool"
                  addr={selLin && selLin.amm_account ? selLin.amm_account : gAmm ? gAmm.wallet_address : null}
                />
              </div>
            </div>
            <NotesChips notes={selLin ? selLin.notes : ""} />
            <div className="mt-2">
              <ClusterChips clusters={selCls} sharedGhosts={selShared} activeCurrency={selected ? selected.currency : null} />
            </div>
          </div>
          <div className="flex items-center justify-between px-0.5">
            <span className="font-mono text-[8px] uppercase tracking-widest text-zinc-500">Black Box · forensic audit stream</span>
            <span className="font-mono text-[8px] text-zinc-600">{audit ? audit.events.length : 0} recent</span>
          </div>
          <AuditStream data={audit} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}