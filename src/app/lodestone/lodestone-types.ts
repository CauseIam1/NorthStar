/* ── Lodestone HUD vocabulary & payload contracts ─────────────────────────
   SOURCE OF TRUTH = the Lodestone engine itself:
   - roles / edge types: Lodestone/topology/graph.py (GraphBuilder)
     + Lodestone/topology/ghost_crossref.py (Phase G3: VENUE / VENUE_LINK)
   - seed roster:        Lodestone/walker/config.py SEED_TOKENS, mirrored
                         VERBATIM from trading-bot AssetWhitelist.java
   Nothing in this module is invented — the HUD renders engine truth only. */

export interface SeedToken {
  display: string;
  currency: string;
  issuer: string;
  category: "meme" | "other";
}

/* 12-meme forensic target set (the "other" stable/bridge roots exist in the
   engine roster but are pass-through settlement nodes, never capital). */
export const MEME_SEEDS: SeedToken[] = [
  { display: "404", currency: "404", issuer: "raHJ4Jz9PYk356wWaDMYw79B17iWtfsSMi", category: "meme" },
  { display: "$TRUMP", currency: "$TRUMP", issuer: "r3iM2Ffe9Krgn6n3qhHj2oe8kiJMKB63s7", category: "meme" },
  { display: "XAH", currency: "XAH", issuer: "rswh1fvyLqHizBS2awu1vs6QcmwTBd9qiv", category: "meme" },
  { display: "ATM", currency: "ATM", issuer: "raDZ4t8WPXkmDfJWMLBcNZmmSHmBC523NZ", category: "meme" },
  { display: "MELANIA", currency: "MELANIA", issuer: "rsqo1sPRFE2uXgAWWzoXiD35ZwRmHv78dC", category: "meme" },
  { display: "SGB", currency: "SGB", issuer: "rctArjqVvTHihekzDeecKo6mkTYTUSBNc", category: "meme" },
  { display: "X", currency: "X", issuer: "ruxT12tH2mrccHFDjnjqWyGfAxYxYMHLA", category: "meme" },
  { display: "BARRONTRUMP", currency: "BARRONTRUMP", issuer: "rLQjAd5o5XrzLTW1SxHDLL9pwLTyti159E", category: "meme" },
  { display: "LEDGERGUY", currency: "LEDGERGUY", issuer: "rEUo2P65TfnhksXuietsjxUFCyYiiK83F5", category: "meme" },
  { display: "BEAR", currency: "BEAR", issuer: "rBEARGUAsyu7tUw53rufQzFdWmJHpJEqFW", category: "meme" },
  { display: "Hand", currency: "Hand", issuer: "rssZy6J98oa9iYatGx5CcoTJPCnWTvL5Bg", category: "meme" },
  { display: "LedgerGirl", currency: "LedgerGirl", issuer: "r4h8BcTV9WkLWd1PqeHEhwPfHdBm7DinJ4", category: "meme" },
];

/* Engine vocabulary — graph.py roles */
export type NodeRole = "ISSUER" | "GHOST" | "HOLDER" | "AMM_CREATOR" | "AMM_POOL" | "VENUE" | string;
export const ROLE_LABEL: Record<string, string> = {
  ISSUER: "ISSUER",
  GHOST: "GHOST",
  HOLDER: "HOLDER",
  AMM_CREATOR: "AMM CREATOR",
  AMM_POOL: "AMM POOL",
  VENUE: "VENUE",
};
export const ROLE_DOT: Record<string, string> = {
  ISSUER: "#f59e0b",
  GHOST: "#8b5cf6",
  HOLDER: "#3f5f79",
  AMM_CREATOR: "#22d3ee",
  AMM_POOL: "#4ade80",
  VENUE: "#a78bfa",
};

/* Engine vocabulary — graph.py edge types */
export type EdgeKind = "GENESIS_FUNDING" | "ISSUANCE" | "TRUST" | "AMM_CREATE" | "POOL_MESH" | "VENUE_LINK" | string;
export const EDGE_COLOR: Record<string, string> = {
  GENESIS_FUNDING: "#fbbf24",
  ISSUANCE: "#a3e635",
  TRUST: "#52525b",
  AMM_CREATE: "#22d3ee",
  POOL_MESH: "#71717a",
  VENUE_LINK: "#a78bfa",
};
export const EDGE_WIDTH: Record<string, number> = {
  GENESIS_FUNDING: 2.2,
  ISSUANCE: 1.6,
  TRUST: 1.1,
  AMM_CREATE: 2.6,
  POOL_MESH: 2.2,
  VENUE_LINK: 2.0,
};
export const EDGE_DASHED: Record<string, boolean> = {
  GENESIS_FUNDING: false,
  ISSUANCE: false,
  TRUST: true,
  AMM_CREATE: false,
  POOL_MESH: true,
  VENUE_LINK: true,
};

/* Payload contracts (route → JSON). Column names = live-verified QDB schemas. */

export interface LineageRow {
  discovered_at: string | null;
  currency: string;
  issuer: string;
  funding_wallet: string | null;
  amm_account: string | null;
  amm_create_ledger: number | null;
  creator_confidence: number;
  lineage_status: string;
  notes: string;
}

export interface ClusterStat {
  cluster_id: string;
  currencies: string[];
  roles: Record<string, number>;
  node_count: number;
  edge_count: number;
  house_count: number;
}

export interface GhostRow {
  wallet: string;
  cluster_ids: string[];
  currencies: string[];
}

export interface SummaryPayload {
  ok: true;
  lineage: LineageRow[];
  clusters: ClusterStat[];
  ghosts: GhostRow[];
  audit_total: number;
  last_event_at: string | null;
}

export interface NodeRow {
  cluster_id: string;
  wallet_address: string;
  role: NodeRole;
  currency: string;
  issuer: string;
  ledger_index: number | null;
  internal: boolean;
  payload: Record<string, unknown> | null;
}

export interface EdgeRow {
  cluster_id: string;
  currency: string;
  issuer: string;
  edge_type: EdgeKind;
  from_address: string;
  to_address: string;
  ledger_index: number | null;
  tx_hash: string | null;
  edge_confidence: number;
  payload: Record<string, unknown> | null;
}

export interface GraphPayload {
  ok: true;
  token: string | null;
  committed: boolean;
  cluster_ids: string[];
  nodes: NodeRow[];
  edges: EdgeRow[];
  ghost_clusters: GhostRow[];
}

export interface AuditEvent {
  timestamp: string | null;
  currency: string;
  issuer: string;
  tx_hash: string | null;
  tx_type: string;
  actor_address: string | null;
  ledger_index: number | null;
  payload: Record<string, unknown> | null;
}

export interface AuditPayload {
  ok: true;
  events: AuditEvent[];
}

/* lineage_status chip styling — unknown statuses land on PROCESSING cyan. */
export const STATUS_STYLE: Record<string, string> = {
  FOUND_ISSUER: "border-emerald-600/50 bg-emerald-950/40 text-emerald-300",
  QUEUED: "border-zinc-700 bg-zinc-900/60 text-zinc-500",
  ABORTED: "border-rose-700/50 bg-rose-950/30 text-rose-300",
  FAILED: "border-rose-700/50 bg-rose-950/30 text-rose-300",
};

export const statusStyle = (s: string): string =>
  STATUS_STYLE[s] ?? (s === "QUEUED" ? STATUS_STYLE.QUEUED : "border-cyan-700/50 bg-cyan-950/30 text-cyan-300");

export const shortAddr = (a: string | null | undefined): string =>
  a ? (a.length > 14 ? a.slice(0, 7) + "…" + a.slice(-5) : a) : "—";

export const shortHash = (h: string | null | undefined): string =>
  h ? h.slice(0, 10) + "…" + h.slice(-6) : "—";

/* tx_type arrives as PascalCase XRPL names ("Payment", "AccountSet", …);
   classify by uppercase contains-matching so engine naming drift cannot lie. */
export const txTint = (t: string): string => {
  const u = t.toUpperCase();
  if (u.indexOf("GENESIS") !== -1) return "text-amber-300";
  if (u.indexOf("AMM") !== -1) return "text-cyan-300";
  if (u.indexOf("PAY") !== -1) return "text-emerald-300";
  if (u.indexOf("TRUST") !== -1) return "text-zinc-400";
  if (u.indexOf("OFFER") !== -1) return "text-amber-400";
  return "text-violet-300";
};

/* Deterministic per-token accent from the roster order (no randomness). */
export const tokenAccent = (currency: string): string => {
  const palette = [
    "#f59e0b", "#f43f5e", "#22d3ee", "#e879f9", "#fb7185", "#a3e635",
    "#60a5fa", "#f97316", "#34d399", "#ef4444", "#fbbf24", "#c084fc",
  ];
  for (let i = 0; i < MEME_SEEDS.length; i++) {
    if (MEME_SEEDS[i].currency === currency) return palette[i % palette.length];
  }
  return "#94a3b8";
};