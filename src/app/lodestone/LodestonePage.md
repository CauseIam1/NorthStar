# LodestonePage.md — Forensic Constellation Matrix HUD

Location: `src/app/lodestone/page.tsx` · Route: **/lodestone** · Nav ribbon: **LODESTONE**

## Purpose
A read-only window into the Lodestone forensic engine — the meme-pile origin
truth layer. No strategy claims, no loss-proof promises: it renders what the
walker/topology engine recorded from raw ledger truth.

## Architecture — Isolation Rule
- `page.tsx` polls **`/api/lodestone`** every 15s (`AbortSignal.timeout(8000)` per
  call — house telemetry pattern from `useHolodeckTelemetry.ts`).
- The route (`src/app/api/lodestone/route.ts`) is a **pure read-only** Next.js
  route handler → `pg` pool → `questdb:8812` (mirrors `bot-events` config).
- **The walker/topology engine owns the only write path.** This HUD can never
  mutate lodestone tables.

## Views (one endpoint, three lenses)
- `?view=summary` — latest `token_lineage` row per `(currency, issuer)` (JS-dedupe
  keeps the query grammar-proof), cluster stats folded from `topology_nodes` +
  `topology_edges`, and the **shared-ghost index**: any GHOST wallet in ≥2
  clusters = REPEAT-CREATOR signal.
- `?view=graph&token=<currency>` — full nodes+edges for every cluster containing
  the token; `committed: false` ⇒ "CONSTELLATION NOT COMMITTED" placeholder.
- `?view=audit&token=<currency>&limit=n` — `forensic_audit_events` newest-first
  (Black Box stream).

## Zones (lodestone.md §5)
1. **Seed rail (left)** — the 12-meme roster mirrored verbatim from
   `walker/config.py` / AssetWhitelist.java: status chips (FOUND_ISSUER /
   PROCESSING / QUEUED), live node counts, `SHARED×n` badges.
2. **Constellation Matrix (center)** — issuer-centered provenance web:
   GHOST genesis wallet at top (violet halo when shared across clusters),
   ISSUER column(s) at the core, AMM stack right, HOLDER ring below
   (>40 holders aggregate). Edge = engine vocabulary: GENESIS_FUNDING (amber,
   pulsing), ISSUANCE (lime), AMM_CREATE (cyan, heaviest), TRUST (dashed,
   faint), POOL_MESH (dashed grey). Click any node → focus its token.
   Hover any node/edge for the confidence/ledger/tx truth tooltip.
3. **Token Dossier (right)** — radial **Confidence Meter** (creator_confidence,
   amber→cyan radial arc), ISSUER / GHOST / AMM address rows with
   copy-buttons, lineage `notes` chip grid (shared/repeat signals in amber),
   cluster chips (multi-token clusters in amber = REPEAT-CREATOR clusters).
4. **Black Box stream (right, below)** — audit events (time · type · token ·
   tx · ledger), tinted by XRPL tx type.

## Vocabulary discipline
`lodestone-types.ts` mirrors engine enums exactly (roles: ISSUER/GHOST/
HOLDER/AMM_CREATOR/AMM_POOL; edges: GENESIS_FUNDING/ISSUANCE/TRUST/
AMM_CREATE/POOL_MESH). Roster issuers are copied character-for-character from
the source. If the engine vocabulary changes, change this file first.

## Live data
Tables: `token_lineage`, `topology_nodes` (timestamp column `mapped_at`),
`topology_edges` (`mapped_at`), `forensic_audit_events` (`timestamp`).
The HUD lights up progressively while the walker walk is in progress.