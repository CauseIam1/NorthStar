import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import type {
  AuditEvent,
  ClusterStat,
  EdgeRow,
  GhostRow,
  LineageRow,
  NodeRow,
} from "@/app/lodestone/lodestone-types";

/* ── LODESTONE read-only bridge (Holodeck HUD → QuestDB) ─────────────────
   GET /api/lodestone?view=summary | graph | audit | metrics &token=<currency>&limit=n

   view=metrics is the Holodeck carousel micro-feed window: two
   count_distinct() aggregates only — never the summary row dump.

   Isolation Rule: the Lodestone walker / topology engine owns the ONLY
   write path to the lodestone tables. This handler never mutates anything —
   it is a pure read window for the HUD. Connection mirrors the established
   house pattern (api/trading-bot/bot-events): pg wire questdb:8812, qdb. */

export const dynamic = "force-dynamic";

const pool = new Pool({
  host: "questdb",
  port: 8812,
  database: "qdb",
  user: "admin",
  password: "quest",
});

const TOKEN_RE = /^[A-Za-z0-9$_]{1,64}$/;
const CLUSTER_RE = /^C[a-f0-9]{12}$/;

type Row = Record<string, any>;

const num = (v: any): number | null => {
  if (v === null || v === undefined) return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

const iso = (v: any): string | null => {
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "string") {
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }
  return null;
};

const str = (v: any): string => (v === null || v === undefined ? "" : String(v));

const esc = (s: string) => s.replace(/'/g, "''");

const payloadOf = (v: any): Record<string, unknown> | null => {
  if (!v) return null;
  try {
    return JSON.parse(String(v)) as Record<string, unknown>;
  } catch {
    return null;
  }
};

function foldClusters(nodes: any[], edges: any[]): ClusterStat[] {
  const acc = new Map<string, ClusterStat>();
  for (const r of nodes) {
    const cid = str(r.cluster_id);
    let c = acc.get(cid);
    if (!c) {
      c = { cluster_id: cid, currencies: [], roles: {}, node_count: 0, edge_count: 0, house_count: 0 };
      acc.set(cid, c);
    }
    c.node_count += 1;
    const role = str(r.role);
    c.roles[role] = (c.roles[role] || 0) + 1;
    const cur = str(r.currency);
    if (cur && c.currencies.indexOf(cur) === -1) c.currencies.push(cur);
    const p = payloadOf(r.payload_json);
    if (p && p.internal === true) c.house_count += 1;
  }
  for (const r of edges) {
    const c = acc.get(str(r.cluster_id));
    if (c) c.edge_count += 1;
  }
  return Array.from(acc.values());
}

async function viewSummary(): Promise<{
  lineage: LineageRow[];
  clusters: ClusterStat[];
  ghosts: GhostRow[];
  audit_total: number;
  last_event_at: string | null;
}> {
  const client = await pool.connect();
  try {
    const [lin, nodesRes, edgesRes, auditCnt, auditLast] = await Promise.all([
      client.query(
        "SELECT discovered_at, currency, issuer, funding_wallet, amm_account, amm_create_ledger, creator_confidence, lineage_status, notes FROM token_lineage ORDER BY discovered_at DESC LIMIT 5000"
      ),
      client.query(
        "SELECT cluster_id, wallet_address, role, currency, ledger_index, payload_json FROM topology_nodes LATEST ON mapped_at PARTITION BY cluster_id, wallet_address, role LIMIT 20000"
      ),
      client.query(
        "SELECT cluster_id, edge_type FROM topology_edges LATEST ON mapped_at PARTITION BY cluster_id, edge_type, currency, from_address, to_address LIMIT 20000"
      ),
      client.query("SELECT count() FROM forensic_audit_events"),
      client.query("SELECT timestamp FROM forensic_audit_events ORDER BY timestamp DESC LIMIT 1"),
    ]);

    // Engine truth: latest row per (currency, issuer) — the walker writes a
    // new row per scan attempt; only the newest is the token's verdict.
    const seen = new Set<string>();
    const lineage: LineageRow[] = [];
    for (const r of lin.rows) {
      const key = str(r.currency) + "|" + str(r.issuer);
      if (seen.has(key)) continue;
      seen.add(key);
      lineage.push({
        discovered_at: iso(r.discovered_at),
        currency: str(r.currency),
        issuer: str(r.issuer),
        funding_wallet: r.funding_wallet ? str(r.funding_wallet) : null,
        amm_account: r.amm_account ? str(r.amm_account) : null,
        amm_create_ledger: num(r.amm_create_ledger),
        creator_confidence: num(r.creator_confidence) ?? 0,
        lineage_status: str(r.lineage_status),
        notes: str(r.notes),
      });
    }

    const clusters = foldClusters(nodesRes.rows, edgesRes.rows);

    // Shared-ghost index: a GHOST wallet in ≥2 clusters = cross-token
    // REPEAT-CREATOR signal — the whole point of this forensic HUD.
    const ghostMap = new Map<string, GhostRow>();
    for (const r of nodesRes.rows) {
      if (str(r.role) !== "GHOST") continue;
      const w = str(r.wallet_address);
      let g = ghostMap.get(w);
      if (!g) {
        g = { wallet: w, cluster_ids: [], currencies: [] };
        ghostMap.set(w, g);
      }
      const cid = str(r.cluster_id);
      if (g.cluster_ids.indexOf(cid) === -1) g.cluster_ids.push(cid);
      const cur = str(r.currency);
      if (cur && g.currencies.indexOf(cur) === -1) g.currencies.push(cur);
    }

    return {
      lineage,
      clusters,
      ghosts: Array.from(ghostMap.values()),
      audit_total: num((auditCnt.rows[0] as Row | undefined)?.["count()"]) ?? 0,
      last_event_at: auditLast.rows.length ? iso(auditLast.rows[0].timestamp) : null,
    };
  } finally {
    client.release();
  }
}

async function viewGraph(token: string | null): Promise<{
  token: string | null;
  committed: boolean;
  cluster_ids: string[];
  nodes: NodeRow[];
  edges: EdgeRow[];
  ghost_clusters: GhostRow[];
}> {
  const client = await pool.connect();
  try {
    let clusterIds: string[] = [];
    if (token) {
      const cidRes = await client.query(
        `SELECT cluster_id FROM topology_nodes WHERE currency = '${esc(token)}' LATEST ON mapped_at PARTITION BY cluster_id, wallet_address, role LIMIT 4000`
      );
      const set = new Set<string>();
      for (const r of cidRes.rows) {
        const cid = str(r.cluster_id);
        if (CLUSTER_RE.test(cid)) set.add(cid);
      }
      clusterIds = Array.from(set);
    }

    // No token ⇒ whole-mesh view (every committed cluster).
    const where =
      clusterIds.length > 0
        ? ` WHERE cluster_id IN (${clusterIds.map((c) => `'${esc(c)}'`).join(",")})`
        : "";
    // §16 state collapse: topology tables are append-only (no DEDUP) and the
    // G4 census remap re-POSTed one legacy TEXT + one v1 object row per pair,
    // so a plain SELECT ships +9,021 stale rows that double-draw the
    // Constellation and double-count cluster stats. LATEST ON folds every key
    // to its newest version (northstar §7/§176 read discipline).
    const nodesRes = await client.query(
      `SELECT cluster_id, wallet_address, role, currency, issuer, ledger_index, payload_json FROM topology_nodes${where} LATEST ON mapped_at PARTITION BY cluster_id, wallet_address, role LIMIT 20000`
    );
    const edgesRes = await client.query(
      `SELECT cluster_id, currency, issuer, edge_type, from_address, to_address, ledger_index, tx_hash, edge_confidence, payload_json FROM topology_edges${where} LATEST ON mapped_at PARTITION BY cluster_id, edge_type, currency, from_address, to_address LIMIT 20000`
    );
    const gcRes = await client.query(
      "SELECT cluster_id, wallet_address, currency FROM topology_nodes WHERE role = 'GHOST' LATEST ON mapped_at PARTITION BY cluster_id, wallet_address, role LIMIT 20000"
    );

    const nodes: NodeRow[] = nodesRes.rows.map((r: any) => {
      const p = payloadOf(r.payload_json);
      return {
        cluster_id: str(r.cluster_id),
        wallet_address: str(r.wallet_address),
        role: str(r.role),
        currency: str(r.currency),
        issuer: str(r.issuer),
        ledger_index: num(r.ledger_index),
        internal: p ? p.internal === true : false,
        payload: p,
      } as NodeRow;
    });

    const edges: EdgeRow[] = edgesRes.rows.map((r: any) => {
      return {
        cluster_id: str(r.cluster_id),
        currency: str(r.currency),
        issuer: str(r.issuer),
        edge_type: str(r.edge_type),
        from_address: str(r.from_address),
        to_address: str(r.to_address),
        ledger_index: num(r.ledger_index),
        tx_hash: r.tx_hash ? str(r.tx_hash) : null,
        edge_confidence: num(r.edge_confidence) ?? 0,
        payload: payloadOf(r.payload_json),
      } as EdgeRow;
    });

    const gc = new Map<string, GhostRow>();
    for (const r of gcRes.rows) {
      const w = str(r.wallet_address);
      let g = gc.get(w);
      if (!g) {
        g = { wallet: w, cluster_ids: [], currencies: [] };
        gc.set(w, g);
      }
      const cid = str(r.cluster_id);
      if (g.cluster_ids.indexOf(cid) === -1) g.cluster_ids.push(cid);
      const cur = str(r.currency);
      if (cur && g.currencies.indexOf(cur) === -1) g.currencies.push(cur);
    }

    return {
      token,
      committed: token ? clusterIds.length > 0 : nodes.length > 0,
      cluster_ids: clusterIds,
      nodes,
      edges,
      ghost_clusters: Array.from(gc.values()),
    };
  } finally {
    client.release();
  }
}

async function viewAudit(
  token: string | null,
  limit: number
): Promise<{ events: AuditEvent[] }> {
  const client = await pool.connect();
  try {
    const where = token ? ` WHERE currency = '${esc(token)}'` : "";
    const res = await client.query(
      `SELECT timestamp, currency, issuer, tx_hash, tx_type, actor_address, ledger_index, payload_json FROM forensic_audit_events${where} ORDER BY timestamp DESC LIMIT ${limit}`
    );
    const events: AuditEvent[] = res.rows.map((r: any) => {
      return {
        timestamp: iso(r.timestamp),
        currency: str(r.currency),
        issuer: str(r.issuer),
        tx_hash: r.tx_hash ? str(r.tx_hash) : null,
        tx_type: str(r.tx_type),
        actor_address: r.actor_address ? str(r.actor_address) : null,
        ledger_index: num(r.ledger_index),
        payload: payloadOf(r.payload_json),
      } as AuditEvent;
    });
    return { events };
  } finally {
    client.release();
  }
}

/* ── view=metrics ─ Holodeck carousel micro-feed window ──────────────────
   Two count_distinct() aggregates + last-walk freshness. Returns O(1) rows:
   never pulls the 45k-node summary dump through the bridge. */
async function viewMetrics(): Promise<{
  ghosts: number;
  clusters: number;
  last_walk_ledger: number | null;
}> {
  const client = await pool.connect();
  try {
    const ghostRes = await client.query(
      "SELECT count(DISTINCT wallet_address) AS ghosts FROM topology_nodes WHERE role = 'GHOST'"
    );
    const clusterRes = await client.query(
      "SELECT count(DISTINCT cluster_id) AS clusters FROM topology_nodes WHERE role = 'GHOST'"
    );
    const walkRes = await client.query(
      "SELECT max(ledger_index) AS last_ledger FROM forensic_audit_events"
    );
    return {
      ghosts: num(ghostRes.rows[0]?.ghosts) ?? 0,
      clusters: num(clusterRes.rows[0]?.clusters) ?? 0,
      last_walk_ledger: num(walkRes.rows[0]?.last_ledger),
    };
  } finally {
    client.release();
  }
}

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const view = p.get("view") ?? "summary";
  const token = p.get("token");

  if (token && !TOKEN_RE.test(token)) {
    return NextResponse.json({ ok: false, error: "BAD_TOKEN_PARAM" }, { status: 400 });
  }

  try {
    // metrics first — cheapest query on the 5s HUD hot path
    if (view === "metrics") {
      return NextResponse.json({ ok: true, ...(await viewMetrics()) });
    }
    if (view === "summary") {
      return NextResponse.json({ ok: true, ...(await viewSummary()) });
    }
    if (view === "graph") {
      return NextResponse.json({ ok: true, ...(await viewGraph(token)) });
    }
    if (view === "audit") {
      let limit = 200;
      const raw = p.get("limit");
      if (raw) {
        const n = parseInt(raw, 10);
        if (Number.isFinite(n)) limit = Math.min(Math.max(n, 1), 500);
      }
      return NextResponse.json({ ok: true, ...(await viewAudit(token, limit)) });
    }
    return NextResponse.json({ ok: false, error: "UNKNOWN_VIEW" }, { status: 400 });
  } catch (err) {
    console.error("[lodestone] bridge failure:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "BRIDGE_FAILURE" },
      { status: 500 }
    );
  }
}