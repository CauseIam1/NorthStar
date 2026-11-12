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
   Top-right **MATRIX / CONSTELLATION-3D** toggle hot-swaps this SVG plane
   with its WebGL twin (see lens-toggle section below).
3. **Token Dossier (right)** — radial **Confidence Meter** (creator_confidence,
   amber→cyan radial arc), ISSUER / GHOST / AMM address rows with
   copy-buttons, lineage `notes` chip grid (shared/repeat signals in amber),
   cluster chips (multi-token clusters in amber = REPEAT-CREATOR clusters).
4. **Black Box stream (right, below)** — audit events (time · type · token ·
   tx · ledger), tinted by XRPL tx type.

## Zone-2 lens toggle — MATRIX ⇄ CONSTELLATION-3D (page.tsx)
- Pure client state `show3d` (default **false = MATRIX**, the 2-D SVG plane).
  The toggle is a segmented button pair pinned to Zone-2's top-right corner
  (`absolute right-2 top-2 z-20`, 8px mono, dimmed at rest → full opacity on
  hover); the active lens lights cyan, the idle one stays zinc.
- Hot-swap, not refetch: both lenses receive the identical props
  (`graph`, `onPickToken`, `focusCurrency`) from the one whole-mesh
  `?view=graph` payload — switching lenses re-renders on the data already in
  memory, and the 15s summary/graph/audit poll keeps running under either
  lens. The zone renders a lens only when `graph.nodes.length > 0`, else the
  empty-stream placeholder. `<Suspense fallback={null}>` wraps the zone body
  as an inert safety net — neither lens truly suspends (drei `Text`/troika
  loads its font without React suspense), so a swap never blanks the zone.
- CONSTELLATION-3D (`Constellation3D.tsx`, react-three-fiber + drei) is a
  2-D parity twin, not a re-derivation: one deterministically-sorted galaxy
  per `cluster_id` (`cluster_id` rides NodeRow/EdgeRow from `/api/lodestone`
  graph queries), shared `lodestone-types` edge vocabulary and colors
  (GENESIS_FUNDING amber / ISSUANCE lime / AMM_CREATE cyan heaviest / TRUST
  dashed faint / POOL_MESH dashed grey), same click-a-node → focus-token →
  Zone-3 dossier behavior.
  - Draw order follows a local `EDGE_RANK` map (GENESIS_FUNDING 0,
    AMM_CREATE 1, ISSUANCE 2, TRUST 3, VENUE_LINK 3, POOL_MESH 4, fallback
    2) — structural ranks render under inferential ones, matching 2-D
    stacking.
  - `GENESIS_FUNDING = true` keeps amber-breathing internal/ghost crown
    vertices, mirroring the 2-D pulsing amber.
  - WebGL ignores SVG dash arrays and linewidth, so edge weight is encoded
    as opacity, and dashed edges seed a manual `lineDistance` attribute
    (`[0, len]` per segment) — the `computeLineDistances()` equivalent for
    single-segment `LineSegments` geometry.
  - `Text` font discipline: troika's worker parses **.ttf/.otf/.woff only**
    and throws `woff2 fonts not supported` on .woff2 assets (the HTTP fetch
    still 200s, so the fault surfaces only in the browser). All drei `Text`
    mounts ship `/fonts/GeistMono-Regular.ttf` (geist-package copy in
    public/fonts) — Constellation3D, RadarCanvas3D and XrplGravityWell
    alike. The Canvas logs a `[Constellation3D] GL ready` breadcrumb and
    carries no `dpr`/`powerPreference` overrides — radar parity, since both
    are known black-canvas triggers on some Linux/Mesa browser stacks.

## Vocabulary discipline
`lodestone-types.ts` mirrors engine enums exactly (roles: ISSUER/GHOST/
HOLDER/AMM_CREATOR/AMM_POOL; edges: GENESIS_FUNDING/ISSUANCE/TRUST/
AMM_CREATE/POOL_MESH). Roster issuers are copied character-for-character from
the source. If the engine vocabulary changes, change this file first.

## Live data
Tables: `token_lineage`, `topology_nodes` (timestamp column `mapped_at`),
`topology_edges` (`mapped_at`), `forensic_audit_events` (`timestamp`).
The HUD lights up progressively while the walker walk is in progress.