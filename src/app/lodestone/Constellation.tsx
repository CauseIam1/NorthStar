"use client";

import { useMemo, useState } from "react";
import {
  GraphPayload,
  NodeRow,
  EdgeRow,
  EDGE_COLOR,
  EDGE_DASHED,
  EDGE_WIDTH,
  ROLE_DOT,
  ROLE_LABEL,
  shortAddr,
  shortHash,
  tokenAccent,
} from "./lodestone-types";

/* ── Constellation Matrix — issuer-centered provenance web. GHOST genesis
   wallet above (violet halo when shared across clusters → REPEAT-CREATOR),
   ISSUER core, AMM stack right, HOLDER ring below (overflow aggregates).
   Rendering is engine-vocabulary driven only.                             */

interface Placement { x: number; y: number }
interface LayoutNode { node: NodeRow; pos: Placement; shared: number }
interface LayoutEdge { edge: EdgeRow; a: Placement; b: Placement }
interface Layout { nodes: LayoutNode[]; edges: LayoutEdge[]; aggregate: number }

const W = 1200;
const H = 780;
const CX = 600;
const CY = 420;
const RX = 330;
const RY = 215;
const HOLDER_CAP = 40;
const VENUE_CAP = 10;

type TipRows = [string, string][];
interface TipState { x: number; y: number; rows: TipRows }

const EDGE_RANK: Record<string, number> = {
  TRUST: 0,
  ISSUANCE: 1,
  POOL_MESH: 2,
  AMM_CREATE: 3,
  GENESIS_FUNDING: 4,
  VENUE_LINK: 5,
};

function edgeStyle(edgeType: string) {
  return {
    color: EDGE_COLOR[edgeType] ?? "#71717a",
    width: EDGE_WIDTH[edgeType] ?? 1.4,
    dashed: EDGE_DASHED[edgeType] === true,
  };
}

function hashJitter(seedStr: string): number {
  let h = 0;
  for (let i = 0; i < seedStr.length; i++) h = (h * 31 + seedStr.charCodeAt(i)) % 997;
  return (h % 24) - 12;
}

function roleLabel(n: NodeRow): string {
  if (n.role === "GHOST" || n.role === "VENUE") return shortAddr(n.wallet_address);
  return ROLE_LABEL[n.role] ?? n.role;
}

function nodeTipRows(n: NodeRow, shared: number): TipRows {
  const rows: TipRows = [["ROLE", ROLE_LABEL[n.role] ?? n.role]];
  rows.push(["WALLET", shortAddr(n.wallet_address)]);
  if (n.currency) rows.push(["TOKEN", n.currency]);
  if (n.payload && typeof n.payload.venue_label === "string") {
    rows.push(["VENUE", n.payload.venue_label]);
  }
  if (n.payload && typeof n.payload.evidence_score === "number") {
    rows.push(["EVIDENCE", Math.round(n.payload.evidence_score * 100) + "%"]);
  }
  if (n.issuer) rows.push(["ISSUER", shortAddr(n.issuer)]);
  if (n.ledger_index !== null) rows.push(["LEDGER", String(n.ledger_index)]);
  if (n.internal) rows.push(["INTERNAL", "HOUSE WALLET"]);
  if (shared > 1) rows.push(["SHARED GHOST", shared + " CLUSTERS"]);
  return rows;
}

function edgeTipRows(e: EdgeRow): TipRows {
  const rows: TipRows = [["EDGE", e.edge_type.replace(/_/g, " ")]];
  rows.push(["CONF", Math.round(e.edge_confidence * 100) + "%"]);
  if (e.ledger_index !== null) rows.push(["LEDGER", String(e.ledger_index)]);
  if (e.tx_hash) rows.push(["TX", shortHash(e.tx_hash)]);
  const p = e.payload;
  if (p && typeof p.venue_label === "string") rows.push(["VENUE", p.venue_label]);
  if (p && typeof p.census === "object" && p.census !== null)
    rows.push(["CENSUS", JSON.stringify(p.census)]);
  if (p && typeof p.census === "string") rows.push(["CENSUS", p.census]);
  if (p && typeof p.drops === "string") rows.push(["DROPS", p.drops]);
  if (p && p.delivered && typeof p.delivered === "object") {
    const d = p.delivered as Record<string, unknown>;
    if (typeof d.drops === "string") rows.push(["DELIVERED", d.drops + " drops"]);
  }
  return rows;
}

export default function Constellation({
  graph,
  onPickToken,
  focusCurrency = null,
}: {
  graph: GraphPayload;
  onPickToken: (currency: string) => void;
  focusCurrency?: string | null;
}) {
  const [tip, setTip] = useState<TipState | null>(null);

  // Focus dimming: the Matrix NEVER swaps views. A selected currency lights
  // its whole cluster cell (nodes + edges); everything else stays visible at
  // ~18% opacity. focusSet collects every wallet of the focused cluster_id.
  const focusSet = useMemo(() => {
    const wallets = new Set<string>();
    if (!focusCurrency) return wallets;
    const clusters = new Set<string>();
    graph.nodes.forEach((n) => {
      if (n.currency === focusCurrency) {
        wallets.add(n.wallet_address);
        clusters.add(n.cluster_id);
      }
    });
    graph.nodes.forEach((n) => {
      if (clusters.has(n.cluster_id)) wallets.add(n.wallet_address);
    });
    return wallets;
  }, [graph, focusCurrency]);

  // Multi-cluster cell frame (one per cluster when the mesh is a grid).
  type LayoutCellFrame = {
    x: number;
    y: number;
    w: number;
    h: number;
    currencies: string;
    shared: number;
  };
  type MeshLayout = Layout & { multi: boolean; frames: LayoutCellFrame[] };

  // ── PERMANENT WHOLE-MESH LAYOUT: one grid cell per cluster_id — every
  //    constellation in the mesh renders simultaneously as a mini skeleton
  //    (ghost crest, issuer row, AMM/venue columns, holder arc). Shared
  //    ghost repeat-creators keep ONE placement (reuse-first) and every
  //    referencing cell threads to it across the grid via its own edges.
  //    Single-cluster graphs keep the original full-bleed skeleton (s = 1).
  const layout = useMemo<MeshLayout | null>(() => {
    if (graph.nodes.length === 0) return null;

    const sharedCounts = new Map<string, number>();
    graph.ghost_clusters.forEach((g) => {
      sharedCounts.set(g.wallet, g.cluster_ids.length);
    });
    const sharedOf = (n: NodeRow) => sharedCounts.get(n.wallet_address) ?? 1;

    // Grid geometry: one cell per cluster, ~square packing.
    const clusterIds = Array.from(new Set(graph.nodes.map((n) => n.cluster_id))).sort();
    const multi = clusterIds.length > 1;
    const COLS = Math.ceil(Math.sqrt(clusterIds.length));
    const ROWS = Math.ceil(clusterIds.length / COLS);
    const cellW = W / COLS;
    const cellH = H / ROWS;
    const CELL_HOLDER_CAP = 14;
    const frames: LayoutCellFrame[] = [];

    const byCluster = new Map<string, NodeRow[]>();
    graph.nodes.forEach((n) => {
      const arr = byCluster.get(n.cluster_id);
      if (arr) arr.push(n);
      else byCluster.set(n.cluster_id, [n]);
    });

    const placements = new Map<string, Placement>();
    const nodes: LayoutNode[] = [];
    const edges: LayoutEdge[] = [];
    let aggregate = 0;

    // Reuse-first vertex registry: the first (role,wallet) row wins its
    // cell; later rows for the same shared ghost are skipped and instead
    // referenced by edge from their other clusters.
    const registered = new Set<string>();
    const place = (n: NodeRow, pos: Placement, shared: number) => {
      const k = n.role + "|" + n.wallet_address;
      if (registered.has(k)) return;
      registered.add(k);
      placements.set(n.wallet_address, pos);
      nodes.push({ node: n, pos, shared });
    };

    clusterIds.forEach((cid, idx) => {
      const col = idx % COLS;
      const row = Math.floor(idx / COLS);
      const s = multi ? Math.max(0.24, Math.min((cellW - 60) / 940, (cellH - 50) / 680)) : 1;
      const cx = multi ? col * cellW + cellW / 2 : CX;
      const cy = multi ? row * cellH + cellH / 2 : CY;
      const rows = byCluster.get(cid) ?? [];

      const issuers = rows.filter((n) => n.role === "ISSUER");
      const ghosts = rows.filter((n) => n.role === "GHOST");
      const amm = rows.filter((n) => n.role === "AMM_CREATOR" || n.role === "AMM_POOL");
      const venues = rows.filter((n) => n.role === "VENUE");
      const holders = rows
        .filter((n) => n.role === "HOLDER")
        .slice()
        .sort(
          (a, b) =>
            (a.ledger_index ?? Number.MAX_SAFE_INTEGER) - (b.ledger_index ?? Number.MAX_SAFE_INTEGER)
        );
      const cap = multi ? Math.min(holders.length, CELL_HOLDER_CAP) : Math.min(holders.length, HOLDER_CAP);

      if (multi) {
        const currencies = Array.from(
          new Set(
            rows
              .filter((n) => n.role === "ISSUER" || n.role === "HOLDER")
              .map((n) => n.currency)
              .filter((c): c is string => !!c)
          )
        )
          .slice(0, 4)
          .join(" · ");
        frames.push({
          x: col * cellW,
          y: row * cellH,
          w: cellW,
          h: cellH,
          currencies,
          shared: ghosts.filter((g) => sharedOf(g) > 1).length,
        });
      }

      ghosts.forEach((g) => place(g, { x: cx, y: cy - 220 * s }, sharedOf(g)));
      issuers.forEach((iss, i) =>
        place(iss, { x: cx + (i - (issuers.length - 1) / 2) * 200 * s, y: cy - 45 * s }, 0)
      );
      amm.forEach((m, i) => place(m, { x: cx + 258 * s, y: cy - 140 * s + i * 58 * s }, 0));
      // G3 venue attributions — mirrored column on the ghost's far side.
      // Bounded viewport like CELL_HOLDER_CAP: engine rows are complete; the
      // canvas draws only the strongest attributions and drops the rest.
      venues
        .slice()
        .sort(
          (a, b) =>
            ((typeof b.payload?.evidence_score === "number" ? (b.payload.evidence_score as number) : 0) -
              (typeof a.payload?.evidence_score === "number" ? (a.payload.evidence_score as number) : 0))
        )
        .slice(0, VENUE_CAP)
        .forEach((v, i) => place(v, { x: cx - 258 * s, y: cy - 150 * s + i * 58 * s }, 0));
      for (let i = 0; i < cap; i++) {
        const h = holders[i];
        const t = cap > 1 ? i / (cap - 1) : 0.5;
        const angle = ((195 + t * 150) * Math.PI) / 180;
        place(
          h,
          {
            x: cx + RX * s * Math.cos(angle),
            y: cy + 30 * s - RY * s * Math.sin(angle) + hashJitter(h.wallet_address) * Math.max(s, 0.4),
          },
          0
        );
      }
      aggregate += holders.length - cap;
    });

    // Edges resolve through the registry — a shared ghost's cell threads
    // every referencing cluster together as faint cross-cell lines.
    graph.edges.forEach((e) => {
      const a = placements.get(e.from_address) ?? placements.get(e.issuer);
      const b = placements.get(e.to_address);
      if (!a || !b) return;
      edges.push({ edge: e, a, b });
    });
    edges.sort(
      (x, y) => (EDGE_RANK[x.edge.edge_type] ?? 2) - (EDGE_RANK[y.edge.edge_type] ?? 2)
    );

    return { nodes, edges, aggregate, multi, frames };
  }, [graph]);

  if (!layout) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="max-w-xs text-center font-mono">
          <div className="mb-1 text-[11px] font-bold tracking-widest text-zinc-400">
            CONSTELLATION NOT COMMITTED
          </div>
          <div className="text-[9px] leading-relaxed text-zinc-600">
            NO topology_nodes RETURNED — THE LODESTONE WALKER IS MID-WALK; THE HUD
            LIGHTS UP PROGRESSIVELY AS CLUSTERS COMMIT.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden" onMouseLeave={() => setTip(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="h-full w-full">
        <defs>
          <radialGradient id="ls-core" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#1c2433" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
          </radialGradient>
        </defs>
        {!layout.multi ? (
          <>
            <rect x={CX - 450} y={CY - 310} width={900} height={660} fill="url(#ls-core)" />
            <ellipse cx={CX} cy={CY + 30} rx={RX} ry={RY} fill="none" stroke="rgba(113,113,122,0.15)" strokeDasharray="3 8" />
          </>
        ) : null}
        {layout.multi
          ? layout.frames.map((f) => (
              <g key={"frame|" + f.x + "x" + f.y}>
                <rect
                  x={f.x + 6}
                  y={f.y + 6}
                  width={f.w - 12}
                  height={f.h - 12}
                  fill="none"
                  stroke="rgba(82,82,91,0.45)"
                  strokeDasharray="4 6"
                />
                <text x={f.x + 14} y={f.y + 22} fontSize="8" fontFamily="monospace" fill="#71717a" letterSpacing="1.2">
                  {f.currencies.toUpperCase()}
                </text>
                {f.shared > 0 ? (
                  <text
                    x={f.x + f.w - 14}
                    y={f.y + 22}
                    textAnchor="end"
                    fontSize="7.5"
                    fontFamily="monospace"
                    fill="#8b5cf6"
                    opacity={0.9}
                  >
                    SHARED GHOST ×{f.shared}
                  </text>
                ) : null}
              </g>
            ))
          : null}

        {layout.edges.map((le, i) => {
          const s = edgeStyle(le.edge.edge_type);
          const mx = (le.a.x + le.b.x) / 2;
          const my = (le.a.y + le.b.y) / 2;
          const lit = !focusCurrency || (focusSet.has(le.edge.from_address) && focusSet.has(le.edge.to_address));
          return (
            <g key={le.edge.edge_type + (le.edge.tx_hash ?? "") + String(le.edge.ledger_index) + String(i)} opacity={lit ? 1 : 0.18}>
              <line
                x1={le.a.x} y1={le.a.y} x2={le.b.x} y2={le.b.y}
                stroke={s.color} strokeWidth={s.width} strokeOpacity={lit ? (s.dashed ? 0.7 : 0.9) : 0.18}
                strokeDasharray={s.dashed ? "5 7" : undefined}
              >
                {le.edge.edge_type === "GENESIS_FUNDING" ? (
                  <animate attributeName="stroke-opacity" values="0.5;1;0.5" dur="2.8s" repeatCount="indefinite" />
                ) : null}
              </line>
              <line
                x1={le.a.x} y1={le.a.y} x2={le.b.x} y2={le.b.y}
                stroke="transparent" strokeWidth={12} pointerEvents="stroke"
                onMouseEnter={() => setTip({ x: mx, y: my, rows: edgeTipRows(le.edge) })}
              />
            </g>
          );
        })}

        {layout.nodes.map((ln) => {
          const n = ln.node;
          const lit = !focusCurrency || focusSet.has(n.wallet_address);
          const accent =
            n.role === "ISSUER" ? tokenAccent(n.currency || "") : ROLE_DOT[n.role] ?? "#94a3b8";
          const r = n.role === "ISSUER" ? 9 : n.role === "GHOST" ? 8 : n.role === "VENUE" ? 7 : n.role === "HOLDER" ? 3.4 : 6;
          const label = n.role !== "HOLDER" ? roleLabel(n) : "";
          return (
            <g key={n.cluster_id + "|" + n.wallet_address + "|" + n.role} opacity={lit ? 1 : 0.18}>
              {n.role === "GHOST" && ln.shared > 1 ? (
                <>
                  <circle cx={ln.pos.x} cy={ln.pos.y} r={16 + Math.min(ln.shared, 4) * 2.5} fill="none" stroke="#8b5cf6" strokeOpacity={0.55} strokeWidth={1.5} strokeDasharray="4 4" />
                  <text x={ln.pos.x} y={ln.pos.y - 26} textAnchor="middle" fontSize="7.5" fontFamily="monospace" fill="#c4b5fd" letterSpacing="1">
                    SHARED ×{ln.shared}
                  </text>
                </>
              ) : null}
              {n.internal ? (
                <circle cx={ln.pos.x} cy={ln.pos.y} r={r + 4.5} fill="none" stroke="#a78bfa" strokeOpacity={0.85} strokeWidth={1.1} strokeDasharray="2 3" />
              ) : null}
              <circle
                cx={ln.pos.x} cy={ln.pos.y} r={r}
                fill={accent} stroke={n.role === "ISSUER" ? "#fde68a" : "none"} strokeWidth={n.role === "ISSUER" ? 1.3 : 0}
              />
              {label ? (
                <text
                  x={ln.pos.x} y={ln.pos.y + r + 11} textAnchor="middle"
                  fontSize="8" fontFamily="monospace" letterSpacing="0.5"
                  fill={n.role === "ISSUER" ? accent : "#a1a1aa"} fontWeight="700"
                >
                  {label}
                </text>
              ) : null}
              <circle
                cx={ln.pos.x} cy={ln.pos.y} r={r + 7} fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setTip({ x: ln.pos.x, y: ln.pos.y, rows: nodeTipRows(n, ln.shared) })}
                onClick={() => {
                  if (n.currency) onPickToken(n.currency);
                }}
              />
            </g>
          );
        })}
      </svg>

      {layout.aggregate > 0 ? (
        <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 rounded-sm border border-zinc-800/70 bg-zinc-950/85 px-2 py-1 font-mono text-[8px] tracking-widest text-zinc-500">
          +{layout.aggregate} HOLDERS (AGGREGATED)
        </div>
      ) : null}

      <div className="pointer-events-none absolute bottom-1.5 left-2 flex flex-col gap-1 rounded-sm border border-zinc-800/70 bg-zinc-950/85 px-2 py-1.5">
        <span className="font-mono text-[7.5px] uppercase tracking-widest text-zinc-500">edges</span>
        <div className="flex flex-wrap gap-x-2.5 gap-y-0.5">
          {Object.keys(EDGE_COLOR).map((k) => (
            <span key={k} className="flex items-center gap-1 font-mono text-[7.5px] text-zinc-500">
              <span className="inline-block h-[2px] w-3.5" style={{ background: EDGE_COLOR[k] }} />
              {k.replace(/_/g, " ")}
            </span>
          ))}
        </div>
        <span className="mt-1 font-mono text-[7.5px] uppercase tracking-widest text-zinc-500">roles</span>
        <div className="flex flex-wrap gap-x-2.5 gap-y-0.5">
          {Object.keys(ROLE_DOT).map((k) => (
            <span key={k} className="flex items-center gap-1 font-mono text-[7.5px] text-zinc-500">
              <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: ROLE_DOT[k] }} />
              {ROLE_LABEL[k] ?? k}
            </span>
          ))}
        </div>
        <span className="mt-1 font-mono text-[7.5px] text-zinc-700">click any node → focus its token</span>
      </div>

      {tip ? (
        <div
          className="pointer-events-none absolute z-10 min-w-[170px] rounded-sm border border-cyan-900/70 bg-zinc-950/95 px-2 py-1.5"
          style={{
            left: (tip.x / W) * 100 + "%",
            top: (tip.y / H) * 100 + "%",
            transform: tip.y < 160 ? "translate(-50%, 14px)" : "translate(-50%, calc(-100% - 14px))",
          }}
        >
          {tip.rows.map((row) => (
            <div key={row[0]} className="flex gap-2 font-mono text-[9px] leading-snug">
              <span className="w-16 shrink-0 text-zinc-500">{row[0]}</span>
              <span className="text-zinc-200">{row[1]}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}