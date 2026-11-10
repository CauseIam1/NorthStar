Radar Page — Complete Blueprint
Document Status: PRODUCTION ACTIVE — radar ↔ trading-myxrpl control-stack mirror smoke-verified (smoke 3–5); STACKED DUAL-CIRCLE: TOP = trading-bot active swap positions (the engine watch-book, carbon copy of the Bot page ring), BOTTOM = manual TRADING_WALLET positions (§11 wallet-wall) · silent Xaman-QR staging + flop-only Gotify + mesh-discovered named-AMM synth chains (§14) · right drawer "Active Swap Positions" = BOTH MPT books in full, most-profitable-first with PARKED-last honesty + per-row matrix WATCH dots (§31) · NODE DETAIL drawer + hover micro-tickers + two-asset identity (§21–§23) · build gate armed — ESLint `react-hooks/exhaustive-deps` as an error + `npx tsc --noEmit` before every rebuild (§26) · live dials: PROFIT THRESHOLD 0–100 % bound to the Flip-Flop arm knob (§33) + MPT PEAK-PULLBACK 0.5–5 % bound to the MPT alert trigger w/ `peak_pullback` fan-out (§34) · one node per pool (§35) · NSTAGV1 engine-tag stamps line on StatusBar_R — divider-separated `EngineTagStrip` mounted right of the Bot Positions badge (§38). Receipts §11–§38: heading-stubbed below, bodies in the archive.
Last Updated: 2026-11-09 (doc-diet pass 9) — NSTAGV1 engine-tag stamps line on StatusBar_R (§38)

## 1. Conceptual Vision: The Hunter (Tactical Grid)

The Radar page (`/radar`) is the primary Tactical Command Deck for manual asset-to-asset relative exchange momentum trading. It completely adheres to the Holodeck's "viewport" philosophy: the center of the screen is an unobstructed 3D glass window looking directly into the tactical grid. All operational controls are pinned to a cybernetic Perimeter HUD on the left and right edges. The user does not read this page; they look through it to execute high-intensity sniper targeting.

* **Theme**: Tactical Purple — representing manual, high-intensity sniper targeting.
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
| **Radial PnL Gauge** | Orbit radius encodes the held leg's OWN gross profit — nothing else (balance/`value` never enters orbit math; ring spheres fixed 0.35). Compressive tanh gauge `4.5 − 2.0 · tanh(pnl% / 20)` clamped **[2.5, 6.5]** (breakeven 4.5 · ±5% → ±0.49 · ≥+100% saturates 2.5 · ≤−100% saturates 6.5) — 2026-11-06 rescale: the old linear `0.02 × pnl%` rendered the near-breakeven manual pile (−5.3%…+4.8%) as one flat 0.20-unit circle. Nodes glide (canvas lerp 0.08/frame) as PnL shifts between polls — "movement based on price ratio". |
| **Node Size & Color** | Fixed radius 0.35; pure deterministic currency colors via `resolveUniqueRingColor()` — first occurrence keeps `getCurrencyColor()`, every collision rotates hue +45° in-band. One uniqueness set shared across BOTH circles, so the same asset family never changes color between them (top circle processes first). PnL-bucket vocabulary (white/emerald/amber/red + matching visualState) stays coded behind the shared `RING_PNL_BUCKET_COLORS: boolean = false` toggle. |
| **Tactical Force Fields** | Tactical Purple force field — **LIVE-bound to the flip-flop arm threshold (2026-11-06, §33)**: the Redline Bounding Sphere's edge sits exactly on the threshold orbit circle (plane-corrected across the ±1.0 stacked planes) and the left-HUD `PROFIT THRESHOLD` slider (0–100 %, default = live engine knob +20 %) drives both the field size and the engine `minProfitLock` knob. Same force field construct as Bot Page (which keeps its legacy static 3.5 + allocation fade). |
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
│   │   ├── Nodes (radial PnL gauge · fixed 0.35 ring nodes · stacked circles)
│   │   │   ├── MPT TOP Circle y=+4 (trading-bot active swap positions, MPT bot book `/api/mpt` — radial PnL = FFE flop-back `grossProfitPercent` for issuer-qualified matches via the Bot-page-identical join, MPT `pnl_pct` fallback; shared ringColors.ts)
│   │   │   ├── MPT BOTTOM Circle y=−4 (manual wallet TRADING_WALLET book `/api/mpt` — radial PnL = MPT `pnl_pct` only, MPT-only basis)
│   │   │   └── Core AMM Ball at origin (bot block copy, engine-state tint from mpt_state_snapshot)
│   │   ├── Tactical Purple Force Field (Called Redline Bounding Sphere)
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
  - **Top Circle (y = +4) — wallet-wall ruling (2026-10-20)** — trading-bot ACTIVE swap positions: one node per MPT row in the bot book (MPT_RPN + legacy lock; `/api/mpt`, Java MPT service) — the node-for-node identical instrument to the Bot page ring; orbit radius = price ratio on the radial PnL gauge; fixed 0.35 size; ids `mpt-bot-${pair_key}`, `circle: 'bot-top'`. Supersedes the 2026-10-18 FlipFlop watch-universe mirror AND the 2026-10-20 mid-day parity note — the watch-universe node view is retired from the canvas. 2026-10-21: the orbit's PnL basis re-sourced to the FFE flop-back `grossProfitPercent` for issuer-qualified matches (see §12).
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

**Standing laws retained from the receipt era:** the shared radial gauge is compressive — `pnlOrbitRadius = 4.5 − 2.0·tanh(pnl% / 20)`, endpoints breakeven 4.5 / ±100 % → 2.5–6.5 (BotPage §6.1/§15.1 carry the same curve) — and pile-size independence comes from the ring nodes' explicit `radius: 0.35` (the mass-scaling fallback never applies); both Radar circles + the Bot page ring consume that ONE helper (one curve, three consumers), and §33's purple force-field geometry rides the same output (`redlineRadius = √(pnlOrbitRadius(threshold)² + RING_PLANE_OFFSET_Y²)`); §34 fans `peak_pullback` out to the MPT mtime-hot-reloaded `myxrpl_config.json`.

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

## 33. Receipt: The Purple Force Field IS the Profit Threshold — Left-HUD "PROFIT THRESHOLD" Slider (0–100 %) Bound to the Flip-Flop Arm Knob (2026-11-06)

## 34. Receipt: MPT PEAK-PULLBACK Notification Dial — Left-HUD amber "Peak Pullback" Slider (0.5–5 %) Bound to the MPT Alert Trigger + myxrpl peak_pullback Fan-Out (2026-11-06)

## 35. Receipt: One Node Per Pool — Right-Drawer Reciprocal Collapse + Meme-Name-Only Legs + the Injection-Portal Outage Forensics (2026-11-06)

## 36. Receipt: Injection-Portal Outage Closed E2E — First Post-Repair Injection ADOPTED (2026-11-06)

## 37. Receipt: tanh PnL-Gauge Node-Movement — Operator-Confirmed Perfect, Thread Closed (2026-11-06)

## 38. Receipt: NSTAGV1 Engine-Tag Stamps Line — EngineTagStrip Mounted Right of the "Bot Positions" Badge on StatusBar_R (2026-11-09)
