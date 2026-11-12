Radar Page — Complete Blueprint
Document Status: PRODUCTION ACTIVE — radar ↔ trading-myxrpl control-stack mirror smoke-verified (smoke 3–5); STACKED DUAL-CIRCLE: TOP = trading-bot active swap positions (the engine watch-book, carbon copy of the Bot page ring), BOTTOM = manual TRADING_WALLET positions (§11 wallet-wall) · silent Xaman-QR staging + flop-only Gotify + mesh-discovered named-AMM synth chains (§14) · right drawer "Active Swap Positions" = the manual MPT book + the bot engine watch book (§41 re-source) in full, most-profitable-first with PARKED-last honesty + per-row matrix WATCH dots (§31, §41) · NODE DETAIL drawer + hover micro-tickers + two-asset identity (§21–§23) · build gate armed — ESLint `react-hooks/exhaustive-deps` as an error + `npx tsc --noEmit` before every rebuild (§26) · live dials: PROFIT THRESHOLD 0–100 % bound to the Flip-Flop arm knob (§33) + MPT PEAK-PULLBACK 0.5–5 % bound to the MPT alert trigger w/ `peak_pullback` fan-out (§34) · one node per pool (§35) · NSTAGV1 engine-tag stamps line on StatusBar_R — divider-separated `EngineTagStrip` mounted right of the Bot Positions badge (§38) · 2026-11-12 Living-Ball Look Parity: readable `LP-XXXXXX`/ticker core-ball labels + `glowScale: 0.5` −50% center glow + ball resize `1.76`/`×0.8` + `showGrid={false}` + ⟳ orbit chip + circle touch-down — TOP/BOTTOM circle nodes pass `glowScale: 0.85` −15% identity glow (§39) · 2026-11-12 force-field recolor: Tactical Purple `#cf06f7` → Canonical XRP Blue `#00A8FF` — the Redline Bounding Sphere's final hue; lineage began red → purple → XRP blue (§40). Receipts §11–§45: heading-stubbed below, bodies in the archive (§39–§45 inline). 2026-11-12 §41 clause: right-drawer ⟳ orbit chip re-homed onto the "Position Monitor" line (drawer-header row dropped, `· TRADING_WALLET` suffix gone) + the Bot Book re-sourced to the engine watch book — 1:1 with the bot page's Engine Watch Book, `topCircleCount` retired.
Last Updated: 2026-11-12 — §45 receipt: WATCH ALL pass executed — the engine watch book is at FULL coverage, operator-confirmed (41/41 runs watched; §42's 17-pair unwatched roster retired); §44 addendum: operator perfect-ruling on the top-nav divider-pipe spacing + the (BOTTOM)/(TOP) badge qualifiers — both parked cosmetic follow-ups retired, no change; prior: 2026-11-12 — §41 receipt: Right-HUD ⟳ Orbit chip onto the drawer's "Position Monitor" line + Bot Book re-sourced to the FFE engine watch book (bot-page Engine Watch Book parity; `topCircleCount` retired) — prior: 2026-11-12 — Force-Field Recolor receipt (§40): Tactical Purple `#cf06f7` → Canonical XRP Blue `#00A8FF` (began red) + HUD dial truth-ups; prior: 2026-11-12 — Living-Ball Look Parity receipt (§39) + circle touch-down (TOP/BOTTOM circles `glowScale: 0.85`, bot-ring parity); prior: 2026-11-09 (doc-diet pass 9) — NSTAGV1 engine-tag stamps line on StatusBar_R (§38)

## 1. Conceptual Vision: The Hunter (Tactical Grid)

The Radar page (`/radar`) is the primary Tactical Command Deck for manual asset-to-asset relative exchange momentum trading. It completely adheres to the Holodeck's "viewport" philosophy: the center of the screen is an unobstructed 3D glass window looking directly into the tactical grid. All operational controls are pinned to a cybernetic Perimeter HUD on the left and right edges. The user does not read this page; they look through it to execute high-intensity sniper targeting.

* **Theme**: Tactical Purple (page accents — dial/chrome `#6C47FF` family; the Redline bounding sphere itself recolored Canonical XRP Blue `#00A8FF` 2026-11-12, §40) — representing manual, high-intensity sniper targeting.
* **File**: `trading-dashboard/src/app/radar/page.tsx`
* **Route**: `/radar`
* **Rendering**: Client-side only (`'use client'`)
## 2. The Tactical Grid & Spatial Topography

The UI uses low-overhead ambient animations leveraging the local GPU, stripped of all automated "organism" noise.

**CRITICAL ARCHITECTURE 2026-10-18 — Fixed Sizing, Stacked Dual-Circle, Radial PnL Gauge**

The system abandons dynamic volumetric scaling: all 3D structures use fixed geometries to prevent visual overlap. The 2026-10-18 restage replaced the flat inner/outer rings and per-node altitude weights with **two stacked circles of identical size** on parallel Y-planes — the operator reads each pair's profit from its radial position at a glance (color = pair identity, radius = profit).

| Element | Description |
|---|---|
| **Core AMM Ball (origin)** | Fibonacci ball of AMM balance spheres at [0,0,0] — shared mesh foundation for both wallet groups (bot block copied verbatim, `massToRadius × 0.2` parity fix). |
| **Top Circle (y = +4) — Trading-Bot Active Swap Positions** | One node per ACTIVE row in the Java MPT table whose book is the bot wallet (MPT_RPN / legacy-locked rows) — the identical instrument to the Bot page ring (2026-10-20 wallet-wall ruling replaced the 2026-10-18 FlipFlop watch-universe mirror, which is retired from the canvas). inject → sign → execute → recordInjectedSwap ⇒ node appears on the next `/api/mpt` poll; exit/retire ⇒ node gone. Unpriced rows (feed-gap `currentPrice: 0.0`) park neutral slate at the breakeven orbit — never painted as −100% losses. |
| **Bottom Circle (y = −4) — Manual Wallet Active Swap Positions** | One node per ACTIVE MPT row whose book is `TRADING_WALLET` — the operator's injected-swap pile (InjectionModal → Xaman → settle → register fold). Node appears/updates on the next `/api/mpt` poll with real per-row `wallet` metadata (Option-B); exit/retire ⇒ node gone. Same gauge, size, and color-uniqueness machinery as the top circle. **Verified-correct EMPTY state 2026-10-21 (§13)**: live `/api/mpt` holds zero `TRADING_WALLET` rows — ring idle pending the operator's first manual injection, not a render bug. |
| **Radial PnL Gauge** | Orbit radius encodes the held leg's OWN gross profit — nothing else (balance/`value` never enters orbit math; ring spheres fixed 0.28 — 2026-11-10 operator ruling, 80% of the legacy 0.35). Compressive tanh gauge `4.5 − 2.0 · tanh(pnl% / 20)` clamped **[2.5, 6.5]** (breakeven 4.5 · ±5% → ±0.49 · ≥+100% saturates 2.5 · ≤−100% saturates 6.5) — 2026-11-06 rescale: the old linear `0.02 × pnl%` rendered the near-breakeven manual pile (−5.3%…+4.8%) as one flat 0.20-unit circle. Nodes glide (canvas lerp 0.08/frame) as PnL shifts between polls — "movement based on price ratio". |
| **Node Size & Color** | Fixed radius 0.28 (2026-11-10 operator ruling — 80% of the legacy 0.35); pure deterministic currency colors via `resolveUniqueRingColor()` — first occurrence keeps `getCurrencyColor()`, every collision rotates hue +45° in-band. One uniqueness set shared across BOTH circles, so the same asset family never changes color between them (top circle processes first). PnL-bucket vocabulary (white/emerald/amber/red + matching visualState) stays coded behind the shared `RING_PNL_BUCKET_COLORS: boolean = false` toggle. |
| **Tactical Force Fields** | Canonical XRP Blue force field (`#00A8FF`; 2026-11-12 operator-approved recolor — lineage began red, was Tactical Purple `#cf06f7`) — **LIVE-bound to the flip-flop arm threshold (2026-11-06, §33)**: the Redline Bounding Sphere's edge sits exactly on the threshold orbit circle (plane-corrected across the ±1.0 stacked planes) and the left-HUD `PROFIT THRESHOLD` slider (0–100 %, default = live engine knob +20 %) drives both the field size and the engine `minProfitLock` knob. Same force field construct as Bot Page — live-bound on both pages since 2026-11-06 radar parity; the one shared material color was recolored XRP Blue on both 2026-11-12. |
| **Mesh Nebula** | Ambient particle field representing the interconnected AMM mesh. |

*(Note: Automated elements like the TPM Gravity Well, Bot Tracers, Splash Ripples, and Ghost Trails are strictly disabled on this page. `RING_PLANE_OFFSET_Y = 4.0` is a module const in `radar/page.tsx` for live tuning; the default camera is unchanged — zoom out once via OrbitControls for full two-circle framing.)*
## 3. Radar & Data Mapping

The frontend hooks directly into the dynamic 60-ledger window ratio tracking streams, mapped to four distinct visual states:

| State | Visual | Meaning |
|---|---|---|
| **Outside Watch Zone** | Base Hex Color | Exchange rate is not high enough to enter our HOT zone. |
| **Expanding** | Vibrant Green Blip (`#00ff88`) | Exchange rate is actively widening in favor of a swap advantage. `peak_ratio < 1` |
| **Apex** | Flashing White / Cyan (`#ffffff`) | Exchange rate expansion has flattened at its local maximum. Maximum swap yield is active. `peak_ratio ≈ 1` |
| **Compression (FLOP staging — flop-only semantics, 2026-10-21)** | Warning Orange Flashing (`#ff8800`) | Ratio prints its first confirmed down-tick from the peak (`pullback_from_peak > 0.05`). The engine stages the reverse-swap payload **SILENTLY** (no stage-time Gotify — inverted ruling §14/§23): it lands in the right HUD bay with its scan-QR armed (`xamanUuid` ⇒ `xumm.app/sign/<uuid>_q.png`), and **Gotify rings FLOP-ONLY** with full executable details (pair, deliver pile, spend cap, ×mult over entry, peak, pullback %) so the operator walks straight into the portal and signs. |
| **Drawdown** | Red (`#ff4444`) | Price below entry or specific drawdown condition. |

**System Color Code Override**: Any node currently undergoing a manual override or staging sequence will bypass standard state coloration and glow **Tactical Magenta**.

**Trailing Stop Metrics Integration (2026-09-03, restaged 2026-10-18)**:
The bottom-circle MPT nodes carry the trailing stop metrics (provisioned in the `/api/mpt` mapping): `peak_ratio` tracks expansion vs apex, `pullback_from_peak` measures compression depth from peak, `profit_threshold_crossed` flags profit target achievement, and the row `engine_state` (EXPANDING / APEX / COMPRESSION / DRAWDOWN) — all live in node metadata for hover/labels while node colors stay pinned to the pure currency palette (the state vocabulary remains reachable through the `RING_PNL_BUCKET_COLORS` toggle + the §2 PnL buckets). `mpt_state_snapshot` (`/api/trading-bot/mpt-state`) now drives the core ball engine-state tint only.
## 4. Backend Control Stack & Database Integration

The Radar page is the human-in-the-loop manual execution deck. Its control surface talks to the **trading-myxrpl** engine (`:8085` on the compose network) through thin dashboard Next.js API proxies with hardcoded upstreams — verified end-to-end 2026-10-18 (§10):

| Dashboard proxy | Method | Upstream (trading-myxrpl) | Consumer |
|---|---|---|---|
| `/api/radar/force-field-config` | GET/POST | `/api/manual/config` | LeftHudPanel_R force-field dials → hot-reloadable `/app/shared/myxrpl_config.json` |
| `/api/manual/pending` | GET | `/api/manual/pending` | RightHudPanel_R Active Swap Positions bay — full `payloads[]` cards (10s poll) → durable `/app/shared/myxrpl_pending_payloads.json` |
| `/api/xaman/push-swap` | POST | `/api/manual/push-swap` | Retired from the UI 2026-10-18 (bare push form removed) — proxy + engine endpoint stay operational |
| `/api/xaman/flush-pending` | POST | `/api/manual/flush-pending` | Bay Controls "FLUSH ALL POSITIONS" |
| `/api/manual/inject-swap` | POST | `/api/manual/inject-swap` | InjectionModal execution endpoint (TRADING_WALLET Xaman funnel) |
| `/api/shared/mute-state` | GET/POST | `/api/manual/mute-state` | Global Push Mute toggle (shared circuit breaker) |

**Data-plane reads** (outside the control stack): `/api/trading-bot/flipflop-status` (Bot-mirror top circle, 5s), `/api/mpt` (manual bottom circle, 10s), `/api/trading-bot/mpt-state` (core ball engine-state tint), `/api/trading-bot/pond-state`, `/api/radar/validate-swap`, `/api/radar/route-probe`, `/api/radar/assets`. Retired from the page 2026-10-18: `/api/amm/positions` (asset_rotation_matrix ring removed; proxy route still operational), `/api/trading-bot/trading-balances` (`useRadarTelemetry` unmounted; table already absent since the 2026-10-02 migration).

**BotPage parity note (by design, do not "fix"):** `/api/xaman/pending` proxies **trading-bot:8080**, not trading-myxrpl. The Radar HUD's pending truth is `/api/manual/pending` → myxrpl:8085.

**Request contracts (smoke-learned 2026-10-18):**
* Config POST wants `{"key":"<snake_case>","value":<number>}` matching `EngineConfig.update` — the Radar dials use `custom_variance` and `target_threshold` (no camelCase aliases exist for those two); `liquidity_floor`/`liquidityFloor` and `peak_pullback`/`peakPullbackThreshold` are both accepted; unknown keys return 400. GET echoes the config in both vocabularies.
* Push-swap assets embed the issuer in the compact code string — `{"source":"SOLO:rSOUL…","target":"XRP","amount":…}`. Push-swap has **no** separate `inputIssuer` field (that form belongs to inject-swap); the pipe form `"CODE|ISSUER"` is tolerated but never emitted. Issuer-less tokens are rejected 400 with a format hint.

* **QuestDB Pivot**: The Radar Page specifically isolates manual trading assets. All live balance updates use `LATEST ON <timestamp> PARTITION BY ...` state collapses (QuestDB 8.x grammar — bare `LATEST BY` is rejected).
* **SQL Pattern**: `SELECT * FROM trading_balances LATEST ON timestamp PARTITION BY asset;` — **RETIRED 2026-10-18:** `trading_balances` is absent from QuestDB since the 2026-10-02 data-dir migration (no current bot write path recreates it) and its ring block is gone from the page; the manual bottom circle now builds from the Java MPT service via `/api/mpt`.
* **MPT State Integration**: `mpt_state_snapshot` (`/api/trading-bot/mpt-state`) feeds the core ball engine-state tint; the manual position circle reads the Java MPT service (`/api/mpt`) with full trailing stop metrics.
* **Execution**: Executes manual "flip-flops" via Xaman payloads — trading-myxrpl builds unsigned self-payment templates (SendMax + tfLimitQuality, AMM pathfinding, TRADING_WALLET legs) that never over-pay beyond operator intent; the operator signs on mobile. Never autonomous execution.
## 5. Feature Flags (StellarCanvas)

* **Always On**: `showGrid`, `showAmbientParticles`, `showBloom`, `showOrbitControls`, `showCoreLight`, `showRing`, `showPerimeterHud`, `showQuantumFoam`, `showRedlineSphere`, `showMeshNebula`, `showRadarForceFields`.
* **Always Off (Bot Elements)**: `showPulseWaves`, `showSplashRipples`, `showGhostTrails`, `showTracers`, `showExecutionRings`, `showAlertBeacons`, `showGravityWellTpm`.
## 6. Perimeter HUD Drawers (Left & Right Panels)

All tactical execution tools, sensitivity sliders, and tracking adjustments are fully visible on the side panels.

### 6.1 Left Drawer: Tactical Tracking (LeftHudPanel_R)

Controls custom tracking adjustments and sensitivity sliders for the force field HOT zones. Every dial persists through the `/api/radar/force-field-config` proxy (GET bootstraps, POST saves one dial) into the hot-reloadable `/app/shared/myxrpl_config.json` (mtime-based live reload, no container restart).

* **Target Yield Spread** → backend key `target_threshold`: minimum spread barrier before triggering active node alerts (engine ratio gate = 1 + spread; dial 0.25 ⇒ 25% profit lock).
* **Variance Sensitivity** → backend key `custom_variance`: overrides the rolling 60-ledger variance filter / FLIP arming band (arm when `|ratio − mean| / mean ≥ value`).
* **Liquidity Floor** → backend key `liquidity_floor`: minimum required depth (in XRP) a target AMM pool must possess to maintain the force field boundary.

**POST wire format** (`EngineConfig.update`): `{"key":"custom_variance","value":0.05}` — snake_case dashboard vocabulary; the response echoes the full config in both vocabularies.

### 6.2 Right Drawer: Position Bay (RightHudPanel_R)

The manual wallet's live swap bay — a pure read/monitor surface (retitled from "Sniper Console" 2026-10-18; staging moved entirely to the left drawer's ⊕ INJECT SWAP → InjectionModal). Every element rides the trading-myxrpl proxy table in §4:

* **Active Swap Positions cards** (durable payload bay): one card per pending manual-wallet payload from GET `/api/manual/pending` (10s poll) against `/app/shared/myxrpl_pending_payloads.json` — including auto-generated payloads triggered by nodes entering the Orange Compression state. Card rows: `SRC → TGT` (issuer tail truncated, bare `XRP` passes through), amount in raw units, `×profitMultiplier · peakRatio`, live age (1s tick between 10s polls; falls back to the engine `ageSeconds` snapshot), and the durable `pairKey`. Status chip **PUSHED** (Xaman push delivered; per-card **OPEN SIGN PROMPT →** link when `signUrl` is present) vs **IMPORT** (fallback mode — import the payload in Xaman). Empty bay renders "◇ Bay Clear — stage one with ⊕ INJECT SWAP on the left HUD".
* **Operator-controlled lifecycle (honest guarantee)**: the engine applies no TTL — a card sits in the bay until the operator signs (Xaman) and clears it with FLUSH; executed-swap history for TRADING_WALLET is not tracked anywhere client-visible (the bot's `swap_history.json` records MPT_RPN wallet executions, not manual ones).
* **Bay Controls**: live PENDING count badge · **FLUSH ALL POSITIONS** (POST `/api/xaman/flush-pending`) empties the durable queue · **Global Push Mute** (GET/POST `/api/shared/mute-state`) toggles the shared `mute_state.json` circuit breaker (the exact file trading-bot's MuteStateManager owns); suppresses automated mobile alerts while the audit log continues silently.
## 7. Component Tree

```
RadarPage (page.tsx)
├── TopNavBar
├── Main Content Area (flex-1, relative)
│   ├── StellarCanvas (3D scene)
│   │   ├── Nodes (radial PnL gauge · fixed 0.28 ring nodes · stacked circles)
│   │   │   ├── MPT TOP Circle y=+4 (trading-bot active swap positions, MPT bot book `/api/mpt` — radial PnL = FFE flop-back `grossProfitPercent` for issuer-qualified matches via the Bot-page-identical join, MPT `pnl_pct` fallback; shared ringColors.ts)
│   │   │   ├── MPT BOTTOM Circle y=−4 (manual wallet TRADING_WALLET book `/api/mpt` — radial PnL = MPT `pnl_pct` only, MPT-only basis)
│   │   │   └── Core AMM Ball at origin (bot block copy, engine-state tint from mpt_state_snapshot)
│   │   ├── XRP Blue Force Field (Called Redline Bounding Sphere — 2026-11-12 recolor from Tactical Purple)
│   │   └── Feature-flagged layers (bot elements STRICTLY OFF)
│   ├── TacticalGridOverlay (absolute overlay)
│   ├── Left HUD Drawer (z-30)
│   │   └── Expanded: LeftHudPanel_R (Force Field Dials + onInjectTrade trigger)
│   ├── Right HUD Drawer (z-30)
│   │   └── Expanded: RightHudPanel_R (Active Swap Positions cards, per-card sign links, Bay Controls: Flush + Global Mute)
│   ├── Perimeter HUD Overlays (z-20, pointer-events-none)
│   └── InjectionModal (conditional, z-50 → execution endpoint `/api/manual/inject-swap`)
└── StatusBar (bottom)
```

## 8. Lifecycle Summary

Mount → Poll (`/api/trading-bot` bot-data · pond-state · mpt-state every 5s; `/api/mpt` every 10s; Position Bay `/api/manual/pending` every 10s in RightHudPanel_R) → Derive Memoized 3D Data (Stacked Dual-Circle + Radial PnL Gauge) → Unmount. 2026-10-18: amm-positions and trading-balances telemetry polls removed from the page. 2026-10-20: the now-consumer-free **flipflop-status** poll was dropped with the wallet-wall re-source. 2026-10-21: the poll returned (5 s cadence, same `POLL_INTERVAL_MS` family as the other feeds) to feed the TOP circle's FFE flop-back ring-PnL join — see §12.

## 9. Key Design Decisions

* **Complete Decoupling from Bot Actions**: Zero rendering waste on automated tracers, ripples, or engine sweeps.
* **Fixed Sizing, Radial Profit Position (restaged 2026-10-18)**: Abandons True-Mass volumetric scaling and per-node altitude weights in favor of hardcoded node sizing on stacked circles — profit (not weight) moves a node in space along the radial PnL gauge, ensuring maximum readability.
* **QuestDB Pivot (historical, 2026-09-03 era)**: isolated manual tactical exposure from cold/bot assets by querying `trading_balances` with `LATEST ON timestamp PARTITION BY asset`. **RETIRED 2026-10-18:** the table has been absent since the 2026-10-02 migration and the `mpt_state_snapshot` outer-ring fallback was retired with it in the Stacked Dual-Circle restage — manual exposure now renders as the bottom stacked circle from the Java MPT service (`/api/mpt`, one node per held `pairKey`).
* **Tactical Magenta Dominance**: Clear visual feedback during manual intervention; standard states are instantly overridden when the operator stages a flip-flop.
* **Automated Compression FLOP (flop-only, inverted 2026-10-21)**: When a registered injection's asset peaks and prints its first confirmed down-tick (Warning Orange), the engine stages the reverse-swap payload SILENTLY into the Radar bay (scan-QR armed on `xamanUuid` alone) and Gotify fires FLOP-ONLY with full executable details (pair / deliver pile / spend cap / ×mult entry / peak / pullback %) — the operator signs in the portal; nothing auto-executes (authority: `trading-myxrpl/trading-myxrpl.md` §23).
* **Single-Funnel Rule (2026-10-18)**: The InjectionModal (left drawer ⊕ INJECT SWAP) is the only manual staging/execution surface on Radar; the right drawer is a read-only "Active Swap Positions" payload bay (cards + Bay Controls). The former right-drawer bare push form ("Sniper Console" PUSH TO XAMAN) is retired.
* **Stacked Dual-Circle Architecture (2026-10-18, supersedes the 2026-09-03 Dual-Ring flat rings)**: 
  - **Top Circle (y = +4) — wallet-wall ruling (2026-10-20)** — trading-bot ACTIVE swap positions: one node per MPT row in the bot book (MPT_RPN + legacy lock; `/api/mpt`, Java MPT service) — the node-for-node identical instrument to the Bot page ring; orbit radius = price ratio on the radial PnL gauge; fixed 0.28 size (2026-11-10 80% shrink ruling); ids `mpt-bot-${pair_key}`, `circle: 'bot-top'`. Supersedes the 2026-10-18 FlipFlop watch-universe mirror AND the 2026-10-20 mid-day parity note — the watch-universe node view is retired from the canvas. 2026-10-21: the orbit's PnL basis re-sourced to the FFE flop-back `grossProfitPercent` for issuer-qualified matches (see §12).
  - **Bottom Circle (y = −4, same size) — manual wallet (2026-10-20)** — one node per ACTIVE MPT row whose book is `TRADING_WALLET` (the injected-swap pair-pile); ids `mpt-man-${pair_key}`, `circle: 'manual-bottom'`, real per-row `wallet` metadata (Option-B); the operator reads each pair's profit from radial position (color = pair identity, radius = profit) at a glance. A pair whose latest executing leg flips books hops rings by construction (book = latest leg).
  - **Shared color-uniqueness set** across both circles — same asset family keeps the same color top vs bottom; first-occurrence purity goes to the top circle.
  - Retired: flat `mpt_state_snapshot` ring (r 5.5), legacy `trading_balances` ring (r 6.0), `asset_rotation_matrix` ring (r 7.0), per-node altitude weights.
* **Trailing Stop Data Pipeline**: Complete integration from QuestDB → Next.js API route (`/api/trading-bot/mpt-state`) → React component → 3D canvas metadata, enabling real-time state visualization for bot positions.
* **Control-Stack Mirroring (2026-10-18)**: The Radar control surface mirrors the trading-myxrpl engine through thin Next.js proxies with hardcoded upstream URLs (`trading-myxrpl:8085`) — no direct operator-facing ports. `/api/xaman/pending` intentionally proxies trading-bot:8080 for BotPage parity; the Radar HUD's pending truth stays `/api/manual/pending`.
* **Issuer-in-Code Asset Contract**: Compact asset codes embed the issuer (`XRP` bare; `"CODE:rIssuer…"`; pipe form `"CODE|ISSUER"` tolerated). Engine-side validation rejects issuer-less tokens with 400 + a format hint.

## 10. Verification Receipt (2026-10-18 — smoke 3–5)

All executed through the dashboard proxy paths; no route fixes or rebuilds required.

| Smoke | Path exercised | Result |
|---|---|---|
| 3 — config round-trip | POST `/api/radar/force-field-config` (`custom_variance` 0.18, then `liquidity_floor`) → `shared/myxrpl_config.json` → GET echo | ✅ Green; both dials restored to defaults 0.05 / 100.0 |
| 4 — flush-pending | POST `/api/xaman/flush-pending` → upstream `/api/manual/flush-pending` | ✅ `flushed:2`, then `flushed:1`, clean `[]` |
| 5 — push-swap live | POST `/api/xaman/push-swap` via proxy → pending visible on `/api/xaman/pending` and `/api/manual/pending` → `engine/status` `payloadsAvailable` 0→2→0 | ✅ Green; `swap_history.json` untouched |

Handoff state after smoke: mute released (`isMuted:false`), pending queue flushed to empty, trading-bot untouched (Up since Oct 16 16:10).
## 11. Receipt: Wallet Attribution + Pending-Bay Auto-Clear (2026-10-20 — source landed, compile-gated, awaiting deploy)
**Receipt ledger — §11–§37 bodies archived** (doc-diet pass 9): every receipt heading below is kept verbatim as a lineage label; bodies live verbatim in `_archive/RadarPage-2026-11-09.md` (pre-diet whole-file snapshot). **§38 (2026-11-09, post-pass-9): NSTAGV1 engine-tag stamps line on StatusBar_R — stub-only, full receipt in `trading-bot/trading-bot.md` Recent Additions (2026-11-09).**

**Standing laws retained from the receipt era:** the shared radial gauge is compressive — `pnlOrbitRadius = 4.5 − 2.0·tanh(pnl% / 20)`, endpoints breakeven 4.5 / ±100 % → 2.5–6.5 (BotPage §6.1/§15.1 carry the same curve) — and pile-size independence comes from the ring nodes' explicit `radius: 0.28` (0.35 → 0.28, 2026-11-10 operator ruling; the mass-scaling fallback never applies; 2026-11-12 — the shared canvas `NODE_RADIUS_SCALE 0.8` multiplies the built geometry, so ring faces render at `0.224`); both Radar circles + the Bot page ring consume that ONE helper (one curve, three consumers), and §33's force-field geometry — Canonical XRP Blue `#00A8FF` since 2026-11-12 (§40) — rides the same output (`redlineRadius = √(pnlOrbitRadius(threshold)² + RING_PLANE_OFFSET_Y²)`); §34 fans `peak_pullback` out to the MPT mtime-hot-reloaded `myxrpl_config.json`.

## 12. Receipt: Radar TOP-Circle FFE Flop-Back PnL Parity (2026-10-21)

## 13. Receipt: BOTTOM-Ring Manual-Book Empty-State Verification (2026-10-21)

## 14. Receipt: Inverted Injection Flow — Silent Xaman-QR Staging + Flop-Only Gotify (2026-10-21)

## 15. Receipt: First Gated Settlement — temBAD_PATH Fix Live-Fire, BOTTOM Ring Born (2026-10-21)

## 16. Receipt: Reboot Recovery Verified — Manual Ring Restored & the Healed SGB/XAH Card (2026-10-21)

## 17. Receipt: Write-Path Orientation Gate Ships — the Bottom Ring Is Now Self-Healing at the Source (2026-10-21)

## 18. Receipt: Right-Drawer Re-Source — "Active Swap Positions" Now Reads the Live MPT Books; Bay Demoted (2026-10-21)

## 19. Receipt: Bottom-Bar Stat Rewired — "Active Trading Pairs" → Live "Active Swap Positions" (2026-10-21)

## 20. Receipt: Stacked-Circle Plane Geometry Tightened — ±4.0 → ±1.0 (2026-10-21)

## 21. Receipt: Node Identity Wired — Hover Micro-Ticker Chips + NODE DETAIL Drawer (2026-10-21)

## 22. Receipt: Two-Asset Node Identity — Labels/Chip/Drawer Carry the Full Swap Position (2026-10-21)

## 23. Receipt: Hover Chip Second Line — Swap Position Details Replace the Ring Tag (2026-10-21)

## 24. Receipt: Latest Position / Reverse Position on the Manual Ring (2026-10-24)

## 25. Receipt: PILE-TRUTH PnL — PEAK HEAP Relabel + the PULLBACK ×100 Scale Fix (2026-10-24)

## 26. Build Gate Armed — ESLint (exhaustive-deps = error) + tsc Pre-Flight Before Every Rebuild (2026-10-25)

## 27. Receipt: TOP Circle = Carbon Copy of the Bot Page Ring — Engine Watch-Book Re-Source (2026-10-25)

## 28. Receipt: StatusBar Center Split — "Manual ● N | Bot ● N" Per-Book Badges (2026-10-26)

## 29. Receipt: Run-Boundary Hook Live Receipt on the TOP Circle — Fresh-Run ×1, Ledger-Truth Legs (2026-10-31)

## 30. Receipt: Same-Session Cleanup — StatusBar_R Unreachable Panic Modal Retired + Pond Real-Feeds + Stress Fiction Retired (2026-10-31)

## 31. Receipt: Right Drawer "Active Swap Positions" Full-Book Upgrade — Both Books · Most-Profitable-First · Swap-Back Recipes · Matrix Watch Dots (2026-11-05)

## 32. Receipt: FLOP-v2 Engine Mirror — the Amber "Engine Watch · advisory" Strip + EXPIRED Chip Truth (2026-11-05)

## 33. Receipt: The Force Field IS the Profit Threshold — Left-HUD "PROFIT THRESHOLD" Slider (0–100 %) Bound to the Flip-Flop Arm Knob (2026-11-06 · recolored Tactical Purple `#cf06f7` → Canonical XRP Blue `#00A8FF` 2026-11-12, §40 — lineage began red → purple → XRP Blue)

## 34. Receipt: MPT PEAK-PULLBACK Notification Dial — Left-HUD amber "Peak Pullback" Slider (0.5–5 %) Bound to the MPT Alert Trigger + myxrpl peak_pullback Fan-Out (2026-11-06)

## 35. Receipt: One Node Per Pool — Right-Drawer Reciprocal Collapse + Meme-Name-Only Legs + the Injection-Portal Outage Forensics (2026-11-06)

## 36. Receipt: Injection-Portal Outage Closed E2E — First Post-Repair Injection ADOPTED (2026-11-06)

## 37. Receipt: tanh PnL-Gauge Node-Movement — Operator-Confirmed Perfect, Thread Closed (2026-11-06)

## 38. Receipt: NSTAGV1 Engine-Tag Stamps Line — EngineTagStrip Mounted Right of the "Bot Positions" Badge on StatusBar_R (2026-11-09)

## 39. Receipt: Living-Ball Look Parity — the Radar Core Ball Matches the Bot Page (2026-11-12)

> Operator ruling "make the Radar page look just like the bot page does now" — the bot page's 2026-11-12 Living-Ball Look Pass (BotPage.md §17 truth-ups) ported page-level; the shared `StellarCanvas` pieces (`NODE_RADIUS_SCALE 0.8` solid hot-core glow shader + `uGlowScale`/`glowScale` opt-in, `autoRotate`, redline dim) were already live here via the component. Implemented in `src/app/radar/page.tsx`: `ffeAmmNodeLabel` bot-port (40-hex `03…` binary AMM LP tokens → honest `LP-XXXXXX`, other 40-hex wire blobs → readable ticker via `ffeCurKey`) feeds the core-sphere `label`; core nodes pass `glowScale: 0.5` (shader luminance `(2.0 + fresnel·1.6)` → `(1.0 + fresnel·0.8)` — TOP/BOTTOM circle nodes keep the legacy hot glow at `?? 1.0`); core ball `sphereRadius` 1.0 → 1.76 + `massToRadius` multiplier ×0.2 → ×0.8 (faces 0.08–0.36, true-mass proportions intact — max radial reach 2.12 < ring inner faces 2.276, ball cross-section at the ±1.0 planes ≈ 1.87, force-field worst-case edge ≈ 2.69 still wraps the ball); `showGrid={false}` (supersedes the bot-page note's earlier "radar keeps showGrid={true}"); `canvasAutoRotate` → StellarCanvas `autoRotate` (ref-synced, no scene rebuild) + ⟳ Orbit ON/OFF chip in the right drawer's ACTIVE SWAP POSITIONS header (same chip classes as the bot page's Bot-Telemetry chip; re-homed one row down onto the drawer's "Position Monitor" line later the same day, drawer header back to title-only — §41). Circle touch-down follow-on (2026-11-12, operator request "tone down both circles of nodes, just a touch"): the TOP (`ffe-top-`) and BOTTOM (`mpt-man-`) circle node pushes pass `glowScale: 0.85` — uGlowScale 1.0 → 0.85, −15% of the legacy hot-glow luminance `(2.0 + fresnel·1.6)`, UnrealBloom halo cooling with it — and the bot page's outer ring (`ffe-ring-`) carries the identical value (BotPage.md §15.1) so the look-parity contract holds across both pages; the core balls stay at 0.5 and the matrix canvas stays untouched at `?? 1.0`.

## 40. Receipt: Force-Field Recolor — Tactical Purple `#cf06f7` → Canonical XRP Blue `#00A8FF` (2026-11-12)

> Operator verdict on the same-day visual trial: "I love the blue and you're right it matches the other blues on the screen" — approved CANONICAL, closing the lineage: began red (legacy red-illumination branch) → Tactical Purple `#cf06f7` → Canonical XRP Blue `#00A8FF`. One shared hex on the ONE force-field material in `src/components/StellarCanvas.tsx` (sphere-mount `color: '#00A8FF'`, trail-comment lineage) mounted with `redlineForceFieldMode={true}` on both pages — `/bot` mirror receipt in `../bot/BotPage.md` 2026-11-12 change-log; look-parity holds by construction, the animate loop modulates opacity only (never color), and the change is hue-only (behavior byte-identical). Truth-ups: §33 heading, §2 element row (including the stale "Bot Page keeps its legacy static 3.5" tail — live-bound on both pages since 2026-11-06), §14 topography tree, §11 standing-law pointer, and the `LeftHudPanel_R` PROFIT THRESHOLD caption "Purple force-field boundary" → "XRP Blue force-field boundary". Untouched by design: the dial's fuchsia chrome (`text-fuchsia-400` label/thumb + `rgba(207,6,247,0.55)` glow shadow — the old force-field hex living on as dial accent), the `#6C47FF` Tactical Purple page-accent family, matrix canvas/theme, `_archive/*` snapshots verbatim.

## 41. Receipt: Right-HUD ⟳ Orbit Chip onto the "Position Monitor" Line + Right-Drawer Bot Book Re-Sourced to the Engine Watch Book (2026-11-12)

> Two operator-approved changes shipped same session in `RightHudPanel_R.tsx` + `radar/page.tsx`; dashboard-only, bind-mount hot reload — **no container rebuild needed**. Verification (real output, container `trading-dashboard`): `npx tsc --noEmit` → exit 0; `npm run lint` → ✔ No ESLint warnings or errors (§26 gate); `GET /radar` → HTTP 200; compiled-chunk grep — `FFE Watch` + `Position Monitor` markers present in fresh hot-update chunks, the stale `Bot Book · MPT_RPN` label absent across all of `/app/.next`. Live feeds at probe time: `/api/trading-bot/flipflop-status` → 41 runs / 41 unique pairKeys (0 armed at that instant — honest, no fabricated flops), `manualBook` → 49 advisory rows intact.
>
> **Change 1 — the ⟳ Orbit chip re-home (operator layout ruling: "move the radar right-HUD ⟳ Orbit toggle onto the `Position Monitor` line, dropping the `· TRADING_WALLET` suffix").** The drawer's `ACTIVE SWAP POSITIONS` header row (page `:2120` block) is title + pulse dot again; the chip rides flush-right on the `Position Monitor` line inside `RightHudPanel_R` — title flush-left with its cyan dot — same chip classes as the bot page's RightHudPanel toggle, same `⟳ Orbit ON/OFF` label + `Auto-orbit: ON/OFF — click to (pause|resume) the spin` titles, guard-rendered (`onToggleAutoRotate` absent ⇒ no chip, so other consumers can never break it). `radar/page.tsx` passes the page-owned `canvasAutoRotate` state down as the new `autoRotate` / `onToggleAutoRotate` props; the panel stays render-only (§39's chip placement superseded — truth-up recorded there).
>
> **Change 2 — the drawer Bot Book re-source (operator ruling after the classified membership diff).** The drawer's bot section renders from `flipflop-status.positions` — the SAME feed the TOP circle and the bot page's Engine Watch Book render — no longer from `/api/mpt` `MPT_RPN` rows. The diff that prompted it: drawer bot book 22 collapsed tracker rows vs bot page 41 FFE runs — 21 matched, 14 surfaced in the drawer's manual book instead (latest leg executed by TRADING_WALLET keys, e.g. `$TRUMP→XAH`, `BEAR→LEDGERGUY`), 6 were XRP-bridge orientations with no tracker row, and 1 tracker row (`MELANIA→X`) had no watch run; percentages differed by design (entry-vs-now tracker economics vs the FFE run's own swap-back economics — e.g. `BEAR→XAH` +4.60% vs −4.40% on the same `recv_amount`). Ruled: **the engine's own book wins.** Implementation: a `botRuns` memo (deduped non-empty pairKeys; most-profitable-first on `grossProfitPercent`, engine order breaks ties) — per row: decoded legs (`nameLeg`, the 2026-11-06 meme-name-only law holds, no r-addresses), engine gross-% chip with the park-at-neutral color rule (new `grossCls`), ARMED (violet pulse) vs WATCH state chip, the durable matrix ● WATCHED / ◌ NO WATCH dot via the new `ffeWatchedKeys` canonical `SRC-TGT` join (principal > 0, the run's own orientation), `pile ≈ heldXrpValue XRP · age` from `lastEvaluatedEpochMs` (both added to the `FfeRun` interface — wire-verified present on every row), and the §31 FFE recipe box promoted to row truth (held leg + flop-ready swap-back estimate + the run's own gross %). Header: `Bot Book · FFE Watch · N runs · TOP circle`; the card-top count is now `positions.length + botRuns.length`; the both-books-clear empty gate names both feeds.
>
> **Retired with the change:** `botPositions` + `botPool`/`botHidden` (the MPT_RPN derivation and its reciprocal collapse — engine runs are already one row per pairKey), the `ffeByKey` best-effort join (rows ARE runs now — the wire keys are exact), and the Oct-26 `topCircleCount` prop on both files — list, header count and TOP circle read ONE feed, so feed gaps render the watch-book honesty line ("Engine watch book empty · 0 runs — the TOP ring mirrors this") instead of '--'; `botNodeCount` survives on the page solely for the StatusBar_R BOT badge (while the drawer is collapsed). Mechanical additions: `fmtSecs` (extracted from `fmtAge` — pending-bay ages byte-identical), `grossCls`, `ffeWatchedKeys`; the matrix drift strip's coverage widened to `allBookKeys` (MPT unordered keys ∪ FFE unordered keys) so a pile the engine covers but the tracker doesn't is book-truth, never a false ⚠ warn.
>
> **Deliberately unchanged:** the manual book (`/api/mpt` TRADING_WALLET rows — §31/§35 cards, pile legs, matrix dots, mirror chips), the amber `manualBook` advisory strip (§32), StatusBar_R badges, canvas circles/geometry, matrix and bot pages. Both feeds were fresh within the same minute at ship time.


## 42. Receipt: Bot-Book Matrix WATCH Buttons + WATCH ALL — Operator-Armed Watch Seeding From the Run's Own Legs (2026-11-12)

> Operator ask after the §41 dot machinery landed: "make the WATCH button functional — non-watched nodes must be able to join the WATCHED list; it would be nice to have every node actively WATCHED, and injecting new swap positions just for the watch state would be the wrong price." Ruled: **arm from each run's own legs, zero new capital.** The drawer Bot Book's amber `◌ NO WATCH` dot is now a functional `◌ WATCH` button (auto-hiding to a static dot where a run is unseedable) and the `Bot Book · FFE Watch` header gains a one-pass `◌ WATCH ALL (n)` — the bot page's Engine Watch Book carries the identical affordances (mirror family, `RightHudPanel.tsx`, its 2026-11-12 change-log §43). Clicking seeds THE run's own orientation into `asset_rotation_matrix` through the existing §23 `POST /api/rotation/register` → `ManualRotationEngine.registerInjection` path via the new dashboard proxy `POST /api/amm/watch`: anchorRatio = the run's own merged entry basis (`runSpentAmount / runRecvAmount` — source units per delivered target, the settle-tail register's spend/delivered shape), deliveredAmount = the run's held pile (`runRecvAmount` — the honest flop SendMax cap), legs decoded off the wire pairKey halves through the §41 `readableCode`/`canonKey` family with typed-issuer preference (`FfeRun` gained the wire-true optional `runSpentIssuer/runRecvIssuer`). Ack `matrixSeeded:true` ⇒ optimistic `● WATCHED` (the 10s matrix poll confirms durably); `matrixSeeded:false`/HTTP error ⇒ honest `◌ RETRY` with the failure on the title. The manual book's dots stay untouched (those rows carry their own register-seeded watches by construction). Decoded live probe at ship: 24/41 runs already watched, 17 unwatched — every one seedable (ATM-SGB, Hand-XRP, TRUMP-404, LedgerGirl-XRP, SGB-XRP, LEDGERGUY-MELANIA, 404-XRP, 404-X, LedgerGirl-XAH, TRUMP-MELANIA, X-XRP, MELANIA-XRP, 404-LEDGERGUY, TRUMP-LEDGERGUY, TRUMP-XRP, 404-XAH, BEAR-XRP) — so one WATCH ALL pass takes the book to full coverage with no injection and no capital movement. §26 gate green (`npx tsc --noEmit` exit 0, `npm run lint` clean) + live 400-contract probe via the new proxy (no state change); mirror receipts: `../bot/BotPage.md` 2026-11-12 change-log; `trading-myxrpl.md` §6 register source note; northstar footer stamp.



## 43. Receipt: Top-Nav Bar Label Renamed — "MANUAL TRADING WALLET" → "TRADING BOT ENGINE | MYXRPL BOT ENGINE" (2026-11-12)

> Operator rebrand, `TopNavBar_R.tsx` L18 — text-only swap; everything else byte-preserved (span classes `text-[18px] font-mono text-cyan-400/80 tracking-[0.15em] uppercase` intact, left cyan pulse dot untouched, right `BIOLUMINESCENT POND & MANUAL SWAP NODES` cluster untouched). Left label grew 21 → 41 chars (~+270px at 18px mono + 0.15em tracking) — fits the terminal layout against the right cluster. The bot page nav (`TopNavBar.tsx`) was rebranded the same session: "MYXRPL BOT ENGINE" → "TRADING BOT ENGINE". Verify: in-container `npx tsc --noEmit` → exit 0; `GET /radar` → HTTP 200; bind-mount hot reload carried the text live — no container rebuild needed.



## 44. Receipt: Top-Nav `|` Divider Split + Bottom-Bar Badge Relabel — "MyXRPL Positions (bottom) ● 25 | Bot Positions (Top) ● 41" (2026-11-12)

> Operator follow-up to §43, same session, two asks in one reply: (a) the top-nav `|` divider should "sit dimmer (like the StatusBar dividers do with their own softer span)"; (b) bottom-bar labels become `MyXRPL Positions (bottom) 25 | Bot Positions (Top) 41`. Both landed as label/piping-only edits — bind-mount hot reload, no container rebuild.

> **Change 1 — `TopNavBar_R.tsx` (nav divider split, now L16–28).** The §43 merged label span is three children: `TRADING BOT ENGINE` span, the divider span, `MYXRPL BOT ENGINE` span. The pipe is carbon-copied from the StatusBar divider family — `className="text-gray-700 text-base"`, the exact class of all four `StatusBar_R.tsx` dividers — so the merged cyan label no longer carries the pipe inside its `text-cyan-400/80 tracking-[0.15em]` styling. Both label spans keep `text-[18px] font-mono text-cyan-400/80 tracking-[0.15em] uppercase` byte-for-byte; spacing is carried by the parent's `flex items-center gap-2` either side of the pipe; cyan pulse dot and the right `BIOLUMINESCENT POND & MANUAL SWAP NODES` cluster untouched. The bot nav (`TopNavBar.tsx`) keeps its single label by design (its §43 rename left no inline pipe to split) — untouched.

> **Change 2 — `StatusBar_R.tsx` center per-book badges relabeled** to the operator's exact quote: `Manual Positions` → `MyXRPL Positions (bottom)` (L148 badge — the `bottomCircleNodes` prop: `/api/mpt` TRADING_WALLET manual book → BOTTOM circle; hover title now "MyXRPL wallet (TRADING_WALLET) …") and `Bot Positions` → `Bot Positions (Top)` (L164 badge — the `topCircleNodes` prop: §27 unique-pairKey flipflop-status FFE watch book → TOP circle). The badge labels render inside their span-level `uppercase` class, so the parentheticals read `(BOTTOM)` / `(TOP)` on the bar. Whole file diff: two label spans, one hover title, and two comment blocks (the §38-cite comment now names the "Bot Positions (Top) badge"). Feeds, pulse dots, bold blue tabular-nums counts, `--` feed-gap rule, and the trailing `|` + `EngineTagStrip` stamps cluster byte-untouched — the 25/41 in the ask are these badges' existing live feeds (probes on record at ship: `/api/mpt` → 47 rows, **25 TRADING_WALLET rows** = the operator's bottom number; `flipflop-status` → **41 rows / 41 unique pairKeys** = the top number).

> **Deliberately unchanged:** bot-page `StatusBar.tsx` (its `Bot ● N` badge stays — the bot page has no BOTTOM circle to qualify, so a `(Top)` suffix would be meaningless there; the stand-alone Nov-06 parity receipt holds), `RightHudPanel_R` drawer counts (`positions.length + botRuns.length`, §41), canvas circles/geometry, matrix page.

> **Verify (on record — retires the §43 pass's unrecorded-transcript gap):** in-container `npx tsc --noEmit` → `TSC_EXIT=0`; `GET :3000/radar` → HTTP 200 (0.67 s), `GET :3000/bot` → HTTP 200. Served-HTML greps — radar: `>MyXRPL Positions (bottom)</span>` ×1, `>Bot Positions (Top)</span>` ×1, old `>Manual Positions</span>` ×0, exact old `>Bot Positions</span>` ×0, merged `TRADING BOT ENGINE | MYXRPL BOT ENGINE` ×0, `>TRADING BOT ENGINE</span>` ×1 + `>MYXRPL BOT ENGINE</span>` ×1 (own spans now), `text-gray-700 text-base">|</span>` ×5 = 4 StatusBar_R dividers + 1 nav divider; bot: `>TRADING BOT ENGINE</span>` ×1, `>MYXRPL BOT ENGINE</span>` ×0, `>MyXRPL Positions` ×0 (no radar badge bleed across pages).


> **Operator ruling (2026-11-12, on record):** reviewing the shipped §44 labels, the operator ruled both parked cosmetic threads **PERFECT as-is** ("You got it PERFECT!") — the top-nav divider pipe (a `|` span of its own, spacing carried by the parent `flex items-center gap-2` on both sides) and the `MyXRPL Positions (bottom)` / `Bot Positions (Top)` badge qualifiers are approved verbatim; no tweak requested, both follow-up offers retired, zero code change.


## 45. Receipt: WATCH ALL Pass Executed — Engine Watch Book at Full Coverage, Operator-Confirmed (2026-11-12)

> The §42 mechanism is now an executed operation: the operator ran the WATCH ALL pass and confirmed the arm live ("I watched it go through the list, it was awesome! I just checked the bot page right hud right now and it shows all positions being watched and they look cool!"). This retires the ship-session arm-status ambiguity left over from the §42 WATCH-buttons pass (one session record had the arm click operator-confirmed; the bot's closing note said it hadn't) — operator confirmation + the on-record probe settle it as FIRED and DURABLE. The §42 17-pair unwatched roster (ATM-SGB, Hand-XRP, TRUMP-404, LedgerGirl-XRP, SGB-XRP, LEDGERGUY-MELANIA, 404-XRP, 404-X, LedgerGirl-XAH, TRUMP-MELANIA, X-XRP, MELANIA-XRP, 404-LEDGERGUY, TRUMP-LEDGERGUY, TRUMP-XRP, 404-XAH, BEAR-XRP) is fully retired — every seed rode its own run legs through the §23 register (anchorRatio = the run's own merged spend/delivered basis, deliveredAmount = the run's held pile — zero new capital, no injection, restart-durable flop staging at the run's own entry basis).
>
> Post-arm probe (2026-11-12, both feeds live): `GET :3000/api/amm/positions` → **137 matrix rows / 99 with principal > 0 / 69 unique canonical SRC-TGT watch keys**; `GET :3000/api/trading-bot/flipflop-status` → **41 runs / 41 unique pairKeys**; the §42 `ffeRunKey`/`ffeWatchedKeys` canonical join re-computed off the wire (`RightHudPanel.tsx` L170–176 / L420–434 math: 40-hex byte-wise decode + alnum-strip dash keys, principal > 0 filter) ⇒ **41/41 runs watched · 0 unwatched · 0 unparseable**. Both watch books read the same durable matrix truth (bot `RightHudPanel.tsx` + radar drawer `RightHudPanel_R.tsx` — one feed), so every Bot-Book card lights `● WATCHED` and the §42 `◌ WATCH ALL (n)` header button auto-hides at zero remaining `armAllTargets` by construction (no `◌ NO WATCH` dots remain anywhere in the book). Docs-only receipt — zero code change, no rebuild. Mirror: `../bot/BotPage.md` tail entry; northstar footer stamp trued ("≈ full coverage" → full coverage achieved).
