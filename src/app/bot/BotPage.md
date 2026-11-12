# Bot Page — Complete Blueprint

**Document Status:** PRODUCTION ACTIVE
**Last Updated:** 2026-11-12 — watch book FULLY ARMED: the WATCH ALL (17) pass was executed and operator-confirmed 41/41 runs watched (receipt at tail); latest ship: 2026-11-12 Engine-Watch-Book WATCH Buttons (§43 operator-armed matrix watch seeding) — the ◌ NO WATCH dot became a functional ◌ WATCH button per card (auto-hiding to a static dot where a run is unseedable), plus a ◌ WATCH ALL (n) one-pass button on the section header: clicking seeds the asset_rotation_matrix pile row for THAT run's own orientation through the existing §23 `POST /api/rotation/register` → `ManualRotationEngine.registerInjection` path via a new dashboard proxy `POST /api/amm/watch` (anchorRatio = the run's own merged spend/delivered basis `runSpentAmount/runRecvAmount`, deliveredAmount = the run's held pile `runRecvAmount` — zero new capital, no injection, latest-wins re-arm; register acks `matrixSeeded:true` ⇒ optimistic ● WATCHED, the 10s matrix poll confirms durably; `matrixSeeded:false` ⇒ honest ◌ RETRY with the engine's seed error on title; radar-drawer parity mirrored in `RightHudPanel_R.tsx`); decoded live probe at ship: 24/41 runs already watched (the earlier "38 unwatched" was a hex illusion — 40-hex halves decode through the §41 readableCode join), 17 unwatched and ALL 17 seedable (ATM-SGB, Hand-XRP, TRUMP-404, LedgerGirl-XRP, SGB-XRP, LEDGERGUY-MELANIA, 404-XRP, 404-X, LedgerGirl-XAH, TRUMP-MELANIA, X-XRP, MELANIA-XRP, 404-LEDGERGUY, TRUMP-LEDGERGUY, TRUMP-XRP, 404-XAH, BEAR-XRP); §26 gate green (tsc 0 / lint clean) + live 400-contract probe, no rebuild; prior: 2026-11-12 Engine Watch Book §41 Look-Parity Re-Skin — the right-HUD position cards re-skinned to the radar-drawer Bot-Book anatomy (§42 operator "I love them" ruling: violet §41 cards, meme-name arrow titles, gross-% park-at-neutral chip, ARMED violet-pulse/WATCH chips, matrix ● WATCHED/◌ NO WATCH dots via a new self-contained `/api/amm/positions` 10s poll + `ffeWatchedKeys` join, `pile ≈ XRP · age` row, §31 FFE recipe box augmented with the Swapped in / Arm line+Δ / Peak·pullback extras, armed-first sort retained, `UnifiedPositionCard` family retired); §26 gate green (tsc 0 / lint clean) + `/bot` 200 hot-reload, no rebuild; prior: 2026-11-12 Force-Field Recolor — Redline Bounding Sphere → Canonical XRP Blue `#00A8FF` (was force-field purple `#cf06f7`; lineage began red → purple → XRP blue), one shared hex on the one force-field material in `src/components/StellarCanvas.tsx`, hue-only change with `/bot`+`/radar` look-parity by construction, HUD dial truth-ups (`LeftHudPanel`/`LeftHudPanel_R` "Purple Force Field" hints → XRP Blue); prior: 2026-11-12 Living-Ball Look Pass — readable `LP-XXXXXX`/ticker core-sphere labels (`ffeAmmNodeLabel`), `glowScale: 0.5` −50% center glow, central ball resize (`sphereRadius 1.76` + core `massToRadius ×0.8`), `showGrid={false}` grid-off galaxy, ⟳ auto-orbit HUD toggle, circle touch-down — outer bot ring + radar TOP/BOTTOM circles pass `glowScale: 0.85` (−15% identity glow, operator "just a touch" ruling); prior: 2026-11-09 NSTAGV1 engine-tag stamps line on the bottom StatusBar — divider-separated **EngineTagStrip** in the far-right cluster after the `BOT ● N` badge (per-engine swap-count chips `FFE01`/`4HA01`/`ROT01`/`MAN01`/`LEG01`/`NONE`/`UNK` folded from the `swap_history.engine_tag` QuestDB mirror via dashboard proxy `/api/trading-bot/enginetags` → bot `GET /api/enginetags/status`; 5s self-poll; emerald-pulse on a tag's first live stamp; `--` placeholders when the DB read is unavailable); prior: 2026-11-06 left-HUD slider parity — two new engine-config dials (**Ratio Threshold** → `flipflop_min_profit_lock_pct` 5–25 %, default 20; **Peak Roll-Over** → `mpt_peak_pullback_pct` 0.5–5 %, default 5) and the Redline Bounding Sphere mounted as `redlineRadius={pnlOrbitRadius(flipFlopGatePct)}` + `redlineForceFieldMode={true}` — the then-purple force field IS the live flip-flop arm gate (2026-11-12 follow-on: recolored Canonical XRP Blue `#00A8FF`); prior: 2026-11-04 Right-HUD dedupe (`d5fe627`) — **Engine Watch Book is THE single active-positions list; the ⚡ Injection Portal is the sole swap surface — no card-click swap path exists; do not re-add one unless asked**; the change-log chronicle (21 dated entries, 2026-09-17 → 2026-11-12) is heading-stubbed below, bodies in the archive.

## Change Log (Latest) — bodies archived

> 22 dated entries (2026-09-17 → 2026-11-12) — headings kept as lineage labels; pre-2026-11-09 bodies verbatim in `_archive/BotPage-2026-11-09.md`, the NSTAGV1 stub's full receipt in `trading-bot/trading-bot.md` Recent Additions (2026-11-09), post-diet 2026-11-09/11-12 entries carry inline stub bodies.

- **Current dial contract (2026-11-06 ship, operative):** `LeftHudPanel` drives the engine-config knobs in raw slider units — **Ratio Threshold** `flipflop_min_profit_lock_pct` (5–25 %, step 1, default 20; sets the force-field edge) and **Peak Roll-Over** `mpt_peak_pullback_pct` (0.5–5 %, step 0.1, default 5; notification-only trigger) — POST `/api/trading-bot/engine-config` `{key, value}` (400 ms debounce, 5 s abort; the SERVER applies all unit transforms — ratio multiplier = 1 + pct/100, peak fraction = pct/100; NEVER a client-side ÷10000 against percent-unit knobs); boot GET hydrates → chips ● SYNCED. Live gate: `flipFlopGatePct` = `(minProfitLock − 1) × 100` guarded fallback 1.2 → 20 %; Redline Bounding Sphere = `redlineRadius={pnlOrbitRadius(flipFlopGatePct)}` + `redlineForceFieldMode={true}` (mandatory — the legacy pulse branch ignores the live radius); the force-field occupancy loop includes `bot-ring`.

### 2026-11-12 — Engine-Watch-Book WATCH Buttons (+ WATCH ALL): Operator-Armed Matrix Watch Seeding From the Run's Own Legs

> Operator ask the same day: "make the WATCH button functional — non-watched nodes must be able to join the WATCHED list; it would be nice to have every node actively WATCHED, and injecting new swap positions just for the watch state would be the wrong price." Ruled: **arm from the run's own legs, zero new capital.** (1) New dashboard proxy `POST /api/amm/watch` (`src/app/api/amm/watch/route.ts`) → `trading-myxrpl:8085/api/rotation/register` — the §23 settle-tail contract verbatim (required: pairKey/sourceCurrency/targetCurrency/anchorRatio>0/deliveredAmount>0; issuer required only on issued legs; upstream 400 error text passes through verbatim; 10s timeout). (2) `RightHudPanel.tsx`: module-family `matrixSeedBodyOf` builds the body from a FlipFlopPosition's OWN merged-leg economics — pairKey halves decode through the §41 `readableCode` (40-hex byte-wise) + `canonKey` (dash alias), anchorRatio = `runSpentAmount/runRecvAmount` (source units per delivered target — the settle-tail register's spend/delivered shape), `deliveredAmount` = `runRecvAmount` (the honest flop SendMax cap); issuers prefer the typed `runSpentIssuer/runRecvIssuer` and fall back to the wire half; null ⇒ unseedable ⇒ static dot (never a fake arm). Per-card dot-button states: `◌ WATCH` → `◌ ARMING…` → `● WATCHED` (optimistic on ack `matrixSeeded:true`; the 10s `/api/amm/positions` poll confirms durably) / `◌ RETRY` (ack `matrixSeeded:false` or HTTP error — the engine's seed error rides the title; toasts announce the outcome). Header WATCH ALL: sequential 200ms-spaced seeds over the recomputed `armAllTargets` roster (unwatched ∧ seedable ∧ not-yet-armed), live `n/m` counter, summary toast. (3) `RightHudPanel_R.tsx` radar parity: the drawer Bot Book gains the identical dot-button + WATCH ALL (no toasts — inline dot states; `FfeRun` interface gains the wire-true optional `runSpentIssuer/runRecvIssuer`). After seeding, the MRE holds the watch at the run's seeded entry basis and stages the flop payload when the pull-back trips — the same restart-durable behavior every settle-tail watch already has (the seeded row's `current_ratio` freezes at the entry basis until the bot's ratio writer covers that pair — the standing trade-off, unchanged). Doc mirrors: radar doc §42; northstar footer stamp; `trading-myxrpl.md` §6 register source note. §26 gate green (tsc 0 / lint clean) + live 400-contract probe via the new proxy (no state change), `/bot` 200 hot-reload, no rebuild.

### 2026-11-12 — Engine Watch Book §41 Look-Parity Re-Skin: the Radar Drawer's Bot-Book Card Anatomy Comes Home to the Bot Page Right HUD

> Operator ruling the same day the §41 drawer landed: "Can we make the right hud list of positions look like the same as they do on the radar page right hud (I love them)." Ruled: **look parity with the Radar §41 Bot-Book cards, extra data kept, armed-first sort retained** (`src/components/RightHudPanel.tsx`, dashboard-only, bind-mount hot-reload, no rebuild). Each Engine Watch Book card now renders the drawer's anatomy: violet frame (`border-violet-900/30` on `bg-zinc-900/60`), `SRC → TGT` arrow titles on meme names only (`nameLeg` 40-hex decode — no r-addresses, 2026-11-06 law), the engine gross-% chip in the park-at-neutral color rule (`grossCls`/`fmtPct` — absent/zero never a fake red), ARMED violet-pulse vs WATCH zinc chips (PARKED kept for unpriced feed-gap rows in the radar chip family), the **matrix ● WATCHED / ◌ NO WATCH dot** — a new self-contained 10s `GET /api/amm/positions` poll inside the panel (last-good retention, mirror of `RightHudPanel_R`'s contract) feeding a verbatim `ffeWatchedKeys` principal>0 join on `ffeRunKey` "SRC-TGT" keys — the `pile ≈ heldXrpValue XRP · age` row, and the §31 **FFE recipe box augmented**: the radar rows (Swapped in leg, FFE RUN ×N held leg, flop-ready/live-ratio swap-back estimate with gross %) followed by the bot-card extras the drawer omits — **Arm line +Δ** (amber-400/80) and **Peak · pullback** (when peaked) — so the look costs nothing. The 2026-11-04 action-first sort (ARMED leads, profit-led inside tiers) is the §42-ruling-affirmed ordering; `UnifiedPositionCard`/`HudLegRow`/`HUD_CARD_STATUS_CHIP` retired (single call site), `HudCardStatus` + `HUD_CARD_STATUS_TIER` stay for the sort; section header, empty-honesty line, seeding-coverage strip and the ⚡ Injection Portal untouched. Radar drawer unchanged by design (the parity source). Verified: container `npx tsc --noEmit` → exit 0, `npm run lint` → ✔ clean, `/bot` → 200 hot-reload on :3000. Blueprint receipts: `northstar.md` §6 §42 bullet + Data-to-UI Bot Page (Outer Ring) row.

### 2026-11-12 — Force-Field Recolor: Tactical Purple `#cf06f7` → Canonical XRP Blue `#00A8FF` — the Redline Bounding Sphere Completes Its Lineage (began red → purple → XRP blue)

> Operator verdict on the same-day visual trial: "I love the blue and you're right it matches the other blues on the screen" — approved CANONICAL. A single-hex swap on the ONE shared force-field material in `src/components/StellarCanvas.tsx` (sphere-mount `color: '#00A8FF'`; trail comments carry the lineage) mounted with `redlineForceFieldMode={true}` on both `/bot` and `/radar` — look-parity holds by construction; the animate loop modulates opacity only, never color (behavior byte-identical, hue-only change). UI truth-ups: `LeftHudPanel` **Ratio Threshold** hint "Purple Force Field" → "XRP Blue Force Field" (+ description edge wording); radar sibling `LeftHudPanel_R` PROFIT THRESHOLD caption recolored. Doc truth-ups: §1.1 element row, §9.3, design-law 9 (Redline Guardrail), the 2026-11-06 chronicle heading; radar mirror receipt `../radar/RadarPage.md` §40. Untouched by design: dial chrome (incl. the fuchsia thumb glow `rgba(207,6,247,0.55)` — dial accent, not the field), page-accent Tactical Purple `#6C47FF` palettes, nebula "deep purple" particles (`#2d1b69`, separate system), matrix canvas + MatrixPage theme, `_archive/*` snapshots verbatim.

### 2026-11-12 — Living-Ball Look Pass: LP-XXXXXX/Readable Node Labels · −50% Core Glow (`glowScale 0.5`) · Central Ball Resize (1.76 + ×0.8) · Grid-Off Galaxy · ⟳ Auto-Orbit HUD Toggle · Circle Touch-Down (Ring + Radar Circles `glowScale 0.85`)

> Implemented in `src/app/bot/page.tsx` (ffeAmmNodeLabel, node push, feature flags, HUD wiring) + shared `src/components/StellarCanvas.tsx` (`NODE_RADIUS_SCALE 0.8`, solid hot-core glow shader + `uGlowScale`, `autoRotate` prop) + `src/components/RightHudPanel.tsx` (⟳ chip). Radar look-parity port: `../radar/RadarPage.md` §39. Circle touch-down follow-on (same day): the outer bot ring push passes `glowScale: 0.85` (uGlowScale 1.0 → 0.85, −15% of the hot-glow luminance, bloom halo cooling with it) with the radar TOP/BOTTOM circle pushes carrying the identical value (operator "tone down both circles of nodes, just a touch" ruling); matrix untouched at `?? 1.0` (§15.1 truth-up). Section truth-ups below (§4.1, §7, §15.1, §17.1).
### 2026-11-09 — NSTAGV1 Engine-Tag Stamps Line on the Bottom StatusBar (EngineTagStrip far-right)

> Receipt pointer: full E2E receipt in `trading-bot/trading-bot.md` — Recent Additions (2026-11-09); radar sibling stub in `../radar/RadarPage.md` §38. Implemented in `src/components/StatusBar.tsx`: divider + `<EngineTagStrip />` far-right after the `BOT ● N` badge.

### 2026-11-06 — Left-HUD Slider Parity: "Ratio Threshold" + "Peak Roll-Over" Dials & the Purple Force Field Bound to the LIVE Flip-Flop Arm Gate (radar parity; field recolored Canonical XRP Blue `#00A8FF` 2026-11-12)
### 2026-11-04 — Right-HUD Deduplication: Engine Watch Book Is THE Single Active-Positions List + Injection Portal Is the Sole Swap Surface
### 2026-10-25 — Right HUD Active Positions = Engine Watch Book (ring-parity re-source)
### 2026-10-04 — CAPPED vs SHORTFALL Label Split (phase 2)
### 2026-10-04 — Right HUD Events/Comms Tabs Wired to Live QuestDB bot_events
### 2026-10-26 — Readability Pass (+1px HUD/Popup Ladder) + Bottom-Bar "Bot ● 27" Engine-True Badge
### 2026-10-25 — Build-Context Slim-Down: `.dockerignore` Added (Context 91.4 MB → 10.87 kB)
### 2026-10-25 — Watch-Book Ring Re-Source: Nodes ARE the Bot's Active Watch Positions + Live-Threshold Drawer
### 2026-10-25 — Radar-Parity Position Details: Drawer Re-Cut (Latest/Reverse/Swap-Back + Heap Ruler) + Hover-Chip Detail Lines + Tracked-Positions Cards
### 2026-10-25 — Build Gate Armed: ESLint + tsc Pre-Flight Before Every Rebuild
### 2026-10-18 — Outer-Ring FFE Re-Source: Live FlipFlop Watch Positions + Radial PnL Gauge
### 2026-10-08 — MPT Clean-Slate Boot Re-Anchor (uniform legacy pass — operator option b)
### 2026-10-08 — MPT Instrument Truth Pass (recv_amount · ENTRY_RE_ANCHORED · 20% arm · loader self-heal · ghost tombstones · Cancel-to-Ride retired)
### 2026-10-07 — Part C: Leg-Legible MPT Positions HUD + Pair-Scoped Injection Portal (⇅ Direction Flip & 7–20 XRP Band)
### 2026-10-05 — Right HUD Reorder (MPT Opps Leads) + InjectionModal Pre-Flight Review & 3s Hold-to-Confirm
### 2026-10-04 — Right HUD Events/Comms Tabs Wired to Live QuestDB bot_events
### 2026-09-17 — MPT Reverse Swap Integration Complete

> Full bodies + receipts: `_archive/BotPage-2026-11-09.md` (pre-diet whole-file snapshot, doc-diet pass 8).
---
## 1. Conceptual Vision: The Bioluminescent Pond (Tactical Command Deck)

The Bot page (`/bot`) is the primary **Tactical Command Deck** for the automated 24/7 execution engine. It completely adheres to the Holodeck's "viewport" philosophy: the center of the screen is a 3D glass window looking directly into the living ecosystem — **The Bioluminescent Pond**. All complex numerical data and dense metrics are banished to the perimeter, giving the visual core room to breathe. The user does not *read* this page; they look *through* it to monitor the automated organism's health and rhythm.

- **Theme:** Bioluminescent Cyans (`#22d3ee`), Purples, Teals, and Sea Greens — representing a living, automated organism.
- **File:** `trading-dashboard/src/app/bot/page.tsx`
- **Route:** `/bot`
- **Rendering:** Client-side only (`'use client'`)

### 1.1 The Bioluminescent Pond (3D Canvas MVP)

The UI uses low-overhead ambient animations leveraging the local GPU:

| Element | Description |
|---|---|
| **Central Core (Gravity Well)** | Pulsating sphere driven by the bot's TPM (Transactions Per Minute) rate. Pulse intensity [0.05, 1.0], pulse rate [0.5, 2.0] Hz. |
| **Bot Tracers** | Animated straight-line paths connecting nodes (strictly avoiding heavy Bezier curves to maintain stable frame rates). Cyan for successful strikes, red for failures. |
| **Execution Rings & Data Streams** | Lightweight animated expansion rings and particle arcs detailing active engine processing. |
| **Splash Ripples** | When an external transaction hits a whitelisted AMM pool, transparent ripples emanate precisely from the struck node. Red for SELL, cyan for BUY. |
| **Alert Beacons** | Pulse animations trigger near relevant nodes to highlight active execution (top 8 WARN/ERROR events). |
| **Ghost Trails (Missed Opportunities)** | If a swap bounces, fails, or is stolen by a competing bot, the UI triggers a high-contrast visual cue — an aggressive red flash or shattered ripple. Failed arbitrage routes leave a glowing red smoldering ember trail for exactly 1 minute. *(Replaces the legacy, rendering-heavy "Stolen Feast" sequences.)* |
| **XRP Blue Bounding Sphere** | Visualized as a Canonical XRP Blue force field (`#00A8FF`; 2026-11-12 operator-approved recolor — lineage began red, was Tactical Purple `#cf06f7`) — **2026-11-06 (radar parity): the radius is the LIVE flip-flop arm gate** (`redlineRadius = pnlOrbitRadius(flipFlopGatePct)` from `flipflop-status.minProfitLock` + `redlineForceFieldMode={true}`, dial it with the left-HUD **Ratio Threshold** slider) — was a hard-coded 3.5 with the legacy allocation-fade. | It's called Redline Bounding Sphere (by name only) — occupancy now includes this page's `bot-ring` nodes | Same force field as Radar Page (radar passes the same gate with a `RING_PLANE_OFFSET_Y = 1.0` hypotenuse; plane Y = 0 here, so the world edge ≡ the orbit radius directly)
| **Pulse Waves** | Visible when engine state is `EXECUTING` or `ACTIVE_IDLE`, indicating the organism is alive and processing. |
| **Mesh Nebula** | Ambient particle field representing the interconnected AMM mesh. Visible when nodes exist. |
| **Quantum Foam** | Low-level background particle system for depth and atmosphere. |

### 1.2 Bot-Radar & Data Mapping

The Bot-Radar tracks **asset-to-asset relative exchange ratios** directly rather than absolute fiat or standalone XRP spot prices, using XRP solely as a background normalization anchor. The frontend hooks into the bot's dynamic 60-ledger window ratio tracking streams, mapped to four distinct visual states:

| State | Visual | Meaning |
|---|---|---|
| **Outside Watch Zone** | Universal Hex Color (deterministic seed from currency code) | Exchange rate is below the HOT zone threshold. Nodes idle in their base color. |
| **Expanding** | Vibrant Green Blip | Exchange rate is actively widening; accumulating unrealized asset volume potential. |
| **Apex** | Flashing White / Cyan | Exchange rate expansion has flattened at its local maximum. Maximum swap yield is active. |
| **Compression** | Warning Orange Flashing | Ratio prints its first confirmed down-tick from the peak. The Bot triggers the transaction; node returns to universal base color. |

**System Color Code Override:** Any node currently undergoing a manual override, custom tracking adjustment, or tactical staging sequence bypasses standard state coloration and glows **Tactical Magenta**.

---

## 2. Backend Engine Integration

The Bot page visualizes the output of multiple Java backend engines running inside the `trading-bot` container:

| Engine | Role | Visual Mapping |
|---|---|---|
| **StreamProcessor** | Monitors XRPL for external swaps hitting our private AMM pools; executes "Splash and Strike" reverse swaps. | Splash Ripples, Bot Tracers, Ghost Trails |
| **MeanReversionEngine** | Tranche-based laddering with dual-window evaluation (Macro Baseline + Tactical Window), Pool-Tier adaptive weighting, and Mesh Stress Index gating. | Engine state, Pulse Waves, Alert Beacons |
| **ArbitragePathfinder** | DFS-based multi-hop arbitrage discovery with 10% quality boost for private pools. | Execution Rings, Capital Flows |
| **OffshoreRigEngine** | Macro swing engine with adaptive tranche sizing, zero-fiat routing guardrail, 500 XRP capital ceiling. | Left panel Offshore Rig Allocation Slider |
| **ManualPositionTrackerService** | Tracks manual trading PnL against cost basis with blended cost basis and execution flop size. | MPT reverse swap nodes on outer ring (radius 6) |
| **MeshStressIndex** | Cross-pool stress tracker with exponential decay (6-hour half-life). Gates new MeanReversionEngine entries at aggregate score > 0.70. | Stress Test warning overlay |
| **WindowCalibrationScheduler** | Periodically recalibrates tactical window size (15–120 ledgers) and macro baseline duration (4–12 hours). | (Background — no direct visual) |

---

## 3. Component Tree

```
BotPage (page.tsx)
├── TopNavBar
│   └── (static branding header — dials, params & comms retired to HUD drawers; see §6.10)
├── Main Content Area (flex-1, relative)
│   ├── StellarCanvas (3D scene, absolute inset-0, z-0)
│   │   ├── Nodes (AMM-balance core spheres + FFE FlipFlop watch positions — outer ring, radial PnL gauge)
│   │   ├── Tracers (strike paths from origin to nodes)
│   │   ├── Splash Ripples
│   │   ├── Ghost Trails
│   │   ├── Data Streams
│   │   ├── Alert Beacons
│   │   ├── Execution Rings
│   │   ├── Order Book Depth
│   │   ├── Capital Flows
│   │   ├── Gravity Well (central core, TPM-driven)
│   │   ├── Redline Bounding Sphere
│   │   ├── Pulse Waves (engine active indicator)
│   │   ├── Mesh Nebula
│   │   ├── Quantum Foam
│   │   ├── Grid, Ambient Particles, Bloom, Orbit Controls
│   │   ├── Core Light, Ring, Perimeter HUD
│   │   └── Feature-flagged layers (all off by default on bot page)
│   ├── BioluminescentPond (absolute overlay, z-10, pointer-events-none)
│   ├── Left HUD Drawer (Tactical Dials, z-30)
│   │   ├── Collapsed tab button (vertical text "Engine Params")
│   │   └── Expanded: LeftHudPanel
│   │       ├── Offshore Rig Allocation Slider
│   │       ├── Tranche Step Spacing
│   │       ├── Variance Decay Dial
│   │       └── Gas Throttle
│   ├── Right HUD Drawer (Swap, Telemetry & Injection, z-30)
│   │   ├── Collapsed tab button (vertical text "SWAP & LIQUIDITY INJECTION")
│   │   └── Expanded: RightHudPanel — Tab Selector:
│   │       ├── 🎯 MPT Opps — MPT reverse-swap list, hold-to-confirm execution (§16) — FIRST & DEFAULT
│   │       ├── ⚡ Events — executions feed from QuestDB bot_events (tx hashes, flips, force/stagnation exits, injections)
│   │       ├── 📡 Comms — failures/blocks/skips feed from QuestDB bot_events (WARN/ALERT levels)
│   │       └── 📊 Metrics — telemetry dials + FlipFlop Live P/L (flopSpendCapXrp / slippageTolerance) — LAST (dials unwired → placeholder card)
│   ├── Perimeter HUD Overlays (z-20, pointer-events-none)
│   │   ├── Top-Left: Engine Status (state + ticks)
│   │   ├── Top-Right: Wallet Balance + PnL + Trade Count
│   │   ├── Bottom-Left: Guardrails summary
│   │   ├── Bottom-Right: Stress Test warning (conditional)
│   │   └── Center-Top: Ledger Index + WebSocket indicator
│   └── InjectionModal (conditional, z-50)
└── StatusBar (bottom)
```

---

## 4. State Inventory

### 4.1 Core State (`useState`)

| State Variable | Type | Initial Value | Source |
|---|---|---|---|
| `botData` | `BotData \| null` | Mock-seeded object | `GET /api/trading-bot`, WebSocket `bot_status` |
| `rawEvents` | `RawBotEvent[]` | Empty `[]`; first rows within one poll cycle | `GET /api/trading-bot/bot-events` (QuestDB `bot_events`, 3 s) |
| `flipFlopStatus` | `FlipFlopStatus \| null` | `null` | `GET /api/trading-bot/flipflop-status` |
| `ammBalances` | `AmmBalanceRow[]` | `[]` | `GET /api/trading-bot/amm-balances` (QuestDB `amm_balances`) |
| `mptStates` / `mptOpportunities` | `MptStateRow[]` | `[]` | `GET /api/trading-bot/mpt-state` (QuestDB `mpt_state_snapshot`) |
| `showForceExitModal` | `boolean` | `false` | Toggled by Force Exit button on MPT Opps rows |
| `guardrails` | `Guardrails \| null` | Mock-seeded object | `GET /api/trading-bot/guardrails` |
| `pondState` | `PondState \| null` | `null` | `GET /api/trading-bot/pond-state`, WebSocket `pond_state` |
| `mptData` | `MptData \| null` | `null` | `GET /api/mpt` |
| `showInjectionModal` | `boolean` | `false` | Toggled by TopNavBar "Inject Trade" button |
| `error` | `string \| null` | `null` | Set on fetch failures |
| `ledgerIndex` | `number \| null` | `null` | WebSocket `ledger` message |
| `wsConnected` | `boolean` | `false` | WebSocket `onopen` / `onclose` |
| `isLeftOpen` | `boolean` | `false` | Left drawer toggle |
| `isRightOpen` | `boolean` | `false` | Right drawer toggle |
| `canvasAutoRotate` | `boolean` | `true` | ⟳ HUD toggle ↔ StellarCanvas `autoRotate` prop (2026-11-12) |

### 4.2 Refs

| Ref | Purpose |
|---|---|
| `wsRef` | Holds the active WebSocket instance for cleanup |
| `reconnectTimerRef` | Holds the reconnect timeout ID for cleanup |

---

## 5. Data Flow

### 5.1 Initialization (Mock-Seeded)

On first render, state is seeded from `@/mocks/mockData` so the UI is never blank:

- **botData:** `engine_state: 'RUNNING'`, `uptime_seconds` computed from `MOCK_BOT_METRICS.botMetrics.uptime`, `total_trades` from mock, `total_profit: 0`, `wallet_balance_xrp: 0`
- **rawEvents:** starts empty `[]`; populated within one poll cycle (~3 s) by `GET /api/trading-bot/bot-events` (the HUD event feed is live-only — no mock seeding; §14.4 `MOCK_COMMS` remains as legacy contract reference only)
- **guardrails:** Mapped from `MOCK_GUARDRAILS.guardrails` (MAX_POSITION_SIZE, GLOBAL_STOP_LOSS, DAILY_DRAWDOWN_LIMIT)

### 5.2 Polling (HTTP)

On mount, all fetchers fire immediately, then poll on intervals:

| Endpoint | Interval | Updates | Backend Source |
|---|---|---|---|
| `GET /api/trading-bot` | 5s | `botData` | TradingBotHttpServer `/api/trading-bot` |
| `GET /api/trading-bot/bot-events` | 3s | `rawEvents` | Next.js route handler → `pg` pool → QuestDB `bot_events` (last 200, newest-first) |
| `GET /api/trading-bot/flipflop-status` | 5s | `flipFlopStatus` | TradingBotHttpServer FlipFlop engine status (via Next.js route) |
| `GET /api/trading-bot/guardrails` | 5s | `guardrails` | TradingBotHttpServer guardrail state |
| `GET /api/trading-bot/pond-state` | 5s | `pondState` | Next.js route → bot `/api/engine/status` + QuestDB `transactions`/`bot_events` (2026-10-31 real-feed rebuild — the three phantom bot upstreams are dead) |
| `GET /api/trading-bot/amm-balances` | 5s | `ammBalances` | Queries QuestDB `amm_balances` |
| `GET /api/trading-bot/mpt-state` | 5s | `mptStates` | Queries QuestDB `mpt_state_snapshot` |
| `GET /api/mpt` | 10s | `mptData` | ManualPositionTrackerService via TradingBotHttpServer |

All fetches use `AbortSignal.timeout(5000)` and silently retry on failure.

### 5.3 QuestDB Data-to-UI Mapping

The following QuestDB tables drive the Bot page's data. Live balance/snapshot tables use standard `LATEST BY` state collapses to ensure historical snapshot rows do not duplicate active 3D nodes.

| UI Module / Target | QuestDB Table | SQL Pattern | Visual Engine Mapping |
|---|---|---|---|
| **Bot Page (3D Ring Nodes)** | `amm_balances` | `SELECT * FROM amm_balances LATEST ON timestamp PARTITION BY currency, capital_partition;` | Drives **True-Mass logarithmic scaling** and feeds currency codes into the **Hex-to-Color algorithm**. |
| **Bot Page (Engine States)** | `mpt_state_snapshot` | `SELECT * FROM mpt_state_snapshot LATEST ON timestamp PARTITION BY pair_key;` | Triggers **Expanding (Green)**, **Apex (White)**, and **Compression (Orange)** visual overrides + tracer lines. |
| **Bot Page (Events & Comms tabs)** | `bot_events` | `GET /api/trading-bot/bot-events` — Next.js route handler (:3000) → `pg` pool → QuestDB `questdb:8812` (last 200 rows, newest-first) | Splits client-side into **⚡ Events** (executions) and **📡 Comms** (failures/blocks/skips); left Alert Beacons mirror Comms WARN/ERROR rows. |
| **Matrix & Pulse HUDs** | `xrp_stack_snapshots` | `SELECT * FROM xrp_stack_snapshots ORDER BY timestamp DESC LIMIT 1;` | Feeds the **80/20 Redline visualizer** and proportion models across Cold, Trading, and Bot wallets. |

**Exception — event-log feeds:** `bot_events` is an append-only audit history, not a state snapshot — it is read newest-first (`ORDER BY timestamp DESC`) via the dashboard route handler (:3000, `pg` pool → QuestDB). Collapsing it behind a `LATEST ON ... PARTITION BY` state-collapse would erase the event trail the Events/Comms tabs exist to display.

### 5.4 WebSocket (Real-Time)

Connects to `ws://<host>/api/ws` (or `wss://` on HTTPS). Auto-reconnects after 3s on close.

**Message types handled:**

| `msg.type` | Effect |
|---|---|
| `ledger` | Sets `ledgerIndex` from `msg.ledger_index` |
| `pond_state` | Sets `pondState` from `msg.data` |
| `bot_status` | Sets `botData` from `msg.data` |

### 5.5 Write Operations

| Action | Endpoint | Method |
|---|---|---|
| Trade injection | Handled by `InjectionModal` component (calls `/api/trading-bot/inject-swap`) | POST |

---

## 6. Derived Data (`useMemo`)

All 3D visualization data is derived from raw state via memoized computations:

### 6.1 `botNodes: StellarNode[]`
**Dependencies:** `ammBalances`, `mptStates`, `flipFlopStatus` (2026-10-18 re-source — previously `botData?.metrics`, `mptData`)

**Logic:**
1. **Live AMM-Balance Core Spheres:** built from `ammBalances` (QuestDB `amm_balances`), deduplicated by currency (highest balance wins) into a Fibonacci-distributed solid ball (radius 1.0). Category from `capital_partition` (≤30 `xrp_core` / ≥70 `volcanic` / other numeric `stratus` / else `isolated`). Color = deterministic currency color, overridden by live MPT engine state via `engineStateByCurrency` (`mptStates`): EXPANDING→`#00ff88`, APEX→`#ffffff`, COMPRESSION→`#ff8800`, DRAWDOWN→`#ff4444`; `visualState` = active/alert/critical/idle follows the same map. Radius = log-mass compression `0.25 + log10(balance+1) × 0.15` clamped [0.10, 0.45] × 0.2.
2. **FFE FlipFlop Watch-Position Nodes (the outer ring, 2026-10-18):** one node per position in `flipFlopStatus.positions`; orbit radius is the **radial PnL gauge** — compressive `4.5 − 2.0 · tanh(grossProfitPercent / 20)` clamped [2.5, 6.5] (breakeven → 4.5, ±5% → ±0.49, ≥+100% saturates → 2.5, ≤−100% saturates → 6.5; 2026-11-06 rescale of the old linear `0.02 × grossProfitPercent` — same shared `pnlOrbitRadius()` as the Radar rings); fixed size `0.28` (80% shrink of the legacy 0.35, 2026-11-10 operator ruling); `y = 0` (orbital plane); colors: pinned deterministic `getCurrencyColor()` currency color with `state: 'idle'`, ring-wide uniqueness via `resolveUniqueRingColor()` (first occurrence keeps the pure currency color; collisions rotate hue +45° until distinct — no two ring nodes share a color string; pure test mode via `RING_PNL_BUCKET_COLORS = false`; the PnL bucket vocabulary — white/`#ffffff`, emerald/`#00ff88`, amber/`#ff8800`, red/`#ff4444` + active/alert/critical states — lives behind the toggle).
3. *(Retired 2026-10-18)* The MPT reverse-swap node block (`mptData` positions on the outer ring at radius 6) was removed from the ring; `mptData` still feeds the right-HUD `mptSummary`.

### 6.2 `botTracers: StellarTracer[]`
**Dependencies:** `pondState?.recentStrikes`, `botNodes`

Each successful/failed strike creates a tracer from origin `[0,0,0]` to the matching node position. Color: cyan (`#22d3ee`) for success, red (`#ef4444`) for failure.

### 6.3 `splashRippleData`
**Dependencies:** `pondState?.recentSplashes`

Maps splashes to ripple objects at origin. Radius = `min(impactSizeXrp * 0.5, 3)`. Red for SELL, cyan for BUY.

### 6.4 `ghostTrailData`
**Dependencies:** `pondState?.ghostPaths`

Passes through ghost path data (missed arbitrage opportunities). Rendered as glowing red smoldering ember trails lasting exactly 1 minute.

### 6.5 `dataStreamData`
**Dependencies:** `botData?.metrics`

Maps metrics to stream objects with volume and trade count.

### 6.6 `alertBeaconData`
**Dependencies:** `rawEvents` (QuestDB `bot_events` failure rows)

Filters to failure-class event types (`FAILURE_EVENT_RE`: `*_FAILED` / `*_ERROR` / `SWAP_BLOCKED` / `SWAP_SKIPPED` / `*WARNING` / `SHORTFALL` / `CAPPED` / `GUARDRAIL`), takes the top 8 newest, and maps the level via `commsLevelFor` (`ALERT` → beacon `ERROR`, everything else → beacon `WARN`). The left 3D alert beacon therefore mirrors the Right HUD **Comms** tab.

### 6.7 `executionRingData`
**Dependencies:** `pondState?.recentStrikes`

Filters to successful strikes, maps to ring objects with profit and path.

### 6.8 `orderBookDepthData`
**Dependencies:** `botData?.metrics`

Maps metrics to depth objects with pair, volume, trade count.

### 6.9 `capitalFlowData`
**Dependencies:** `botData?.metrics`

Maps metrics to flow objects with from/to, amount, profit.

### 6.10 `commsRules` & `commsLogEntries` — REMOVED
**Status:** Legacy (no longer present in `bot/page.tsx`)

The TopNavBar comms dropdown was retired — `TopNavBar` is now a static branding header (dials and controls were already routed to the HUD drawers). Comms telemetry lives in the Right HUD **📡 Comms tab**, fed live from QuestDB `bot_events` via the `hudComms` memo (§5.3). §14.4 `MOCK_COMMS` remains in the mock file as legacy contract reference only.

### 6.11 `gravityWell`
**Dependencies:** `botData?.uptime_seconds`, `botData?.total_trades`

Computes TPM (trades per minute) and maps to intensity [0.05, 1.0] and pulse rate [0.5, 2.0] Hz. Drives the central core pulsating sphere.

### 6.12 `isEngineActive`
**Dependencies:** `pondState?.engineState`

True when state is `'EXECUTING'` or `'ACTIVE_IDLE'`. Controls pulse wave visibility.

### 6.13 `botNodeCount`
**Dependencies:** `flipFlopStatus`

Feed-gap-honest unique non-empty `pairKey` set over `flipFlopStatus.positions` — the engine-true TOP-circle watch book (radar `botNodeCount` :506–514 dedupe verbatim). Feeds the bottom bar's `BOT ● N` badge via `<StatusBar botPositionCount={botNodeCount} />`; `null` (feed not landed) renders `--`.

---

## 7. Feature Flags (StellarCanvas)

The `StellarCanvas` component receives ~50 boolean feature flags. On the Bot page:

### Always On
- `showAmbientParticles`, `showBloom`, `showOrbitControls`, `autoRotate` (⟳ HUD toggle, default ON)
- `showCoreLight`, `showRing`, `showPerimeterHud`
- `showQuantumFoam`, `showRedlineSphere`
- `showMeshNebula` (when nodes exist)
- `showTracers` (when tracers exist)
- `showWalletAnchor` (when botData exists)
- `showGuardianShields` (when guardrails exist)

### Conditionally On
- `showPulseWaves` — when engine is active
- `showSplashRipples` — when splash data exists
- `showGhostTrails` — when ghost trail data exists
- `showDataStreams` — when data stream data exists
- `showAlertBeacons` — when alert beacon data exists
- `showExecutionRings` — when execution ring data exists
- `showOrderBookDepth` — when order book depth data exists
- `showCapitalFlows` — when capital flow data exists
- `showStressTestZone` — dormant optional prop (default `false`, never passed on either page since the 2026-10-31 stress-test-fiction retirement; a REAL stress overlay would need engine truth from MeshStressIndex)

### Always Off (Bot Page)
`showGrid` is OFF since the 2026-11-12 galaxy ruling — no light-blue polar grid floor at y=-4; the canvas reads as a true small galaxy. All extended feature layers are disabled: `showSentinelSweepers`, `showMacroBaseline`, `showCalibrationGrid`, `showLiquidityTide`, `showMomentumVectors`, `showFeeVortex`, `showArbitrageSkeleton`, `showPathfinderWeb`, `showReversionZones`, `showSplashStrikePipeline`, `showManualPositions`, `showWhitelistRegistry`, `showTrancheBoundaries`, `showAlertRules`, `showNotificationPulses`, `showStatusDigest`, `showMuteOverlay`, `showGotifyStream`, `showXamanSignals`, `showPiCvOverlay`, `showQuestDbTelemetry`, `showRippledHealth`, `showMeshStress`, `showAdaptiveLiquidity`, `showWindowCalibration`, `showOffshoreRig`, `showWalletSnapshot`, `showSystemHeartbeat`, `showConceptOverlay`.

---

## 8. TopNavBar Integration

The `TopNavBar` receives all data needed for its four dropdown menus:

| Dropdown | Data Prop | Description |
|---|---|---|
| Engine Params | (handled internally by TopNavBar) | Slippage, gas limit, routing preference |
| Guardrails | `guardrails`, `stressTestConfig`, `onStressTestChange` | Rule thresholds, stress test toggles |
| Bot Metrics | `botMetrics`, `botEvents` | Trade stats, event log |
| Comms | `commsRules`, `commsLogEntries`, `commsLoading` | Active monitors, telemetry history |

It also receives:
- `onInjectTrade` — opens the InjectionModal
- `engineState`, `uptimeSeconds`, `totalTrades`, `totalProfit`, `walletBalanceXrp` — for the status display

---

## 9. HUD Drawers (Perimeter Control Architecture)

To keep the central canvas empty and breathable, all dials and execution parameters are strictly partitioned to the sides. **These controls are not hidden in top navigation dropdowns; they remain visible for immediate tweaking.**

### 9.1 Left Drawer — Tactical Dials (Engine Parameters)
- **Collapsed:** 40px wide vertical tab with "Engine Params" text (vertical writing mode), expand arrow (▶), and gear icon (⚙)
- **Expanded:** 320px wide panel containing `LeftHudPanel` with collapse button (◀ COLLAPSE) and header with pulsing green dot
- **Controls:**
  - **Offshore Rig Allocation Slider** — Controls capital allocation to the OffshoreRigEngine macro swing strategy
  - **Tranche Step Spacing** — Adjusts the price step percentage between MeanReversionEngine tranche ladder rungs
  - **Variance Decay Dial** — Sets the variance decay threshold for early exit sweeps
  - **Gas Throttle** — Controls transaction submission rate limiting
- **Theme:** Emerald accent, zinc-950/60 backdrop with blur

### 9.2 Right Drawer — Swap, Telemetry & Injection Console

- **Collapsed:** 40px wide vertical tab with "SWAP & LIQUIDITY INJECTION" text (title tooltip: "Open Liquidity Injection Console"), expand arrow (◀)
- **Expanded:** 384px wide panel containing `RightHudPanel` with collapse button (COLLAPSE ▶) and header ("Bot Telemetry") with pulsing cyan dot
- **Tab Selector:** 🎯 MPT Opps · ⚡ Events · 📡 Comms · 📊 Metrics — default tab is MPT Opps (2026-10-05 operator reorder); selecting a tab clears any open MPT detail panel
- **📊 Metrics tab:** Bot telemetry dials (active pools, arb paths, 24h volume/profit, fee recycle) + the **FlipFlop Live P/L** card — per-pair gross P/L %, LIVE/FROZEN/IDLE badge, and a Cap/Tolerance row rendering `flopSpendCapXrp` (the `FLIPFLOP_FLOP_SPEND_CAP_XRP` knob) and slippage tolerance
- **⚡ Events tab:** Live executions from QuestDB `bot_events` — swaps with tx hashes, FlipFlop/Rotation flips, `MPT_FORCE_EXIT`, `STAGNATION_EXIT`, `MANUAL_INJECTION`, mesh telemetry (§5.3)
- **📡 Comms tab:** Failures/blocks/skips only — real tec/tef codes and skip reasons rendered as `WARN`/`ALERT` entries with the raw event-type rule badge; the left 3D alert beacon mirrors this tab (§6.6)
- **🎯 MPT Opps tab:** MPT Profit Opportunities List + manual swap execution
  - Scrollable list of MPT reverse-swap positions, sorted by profitability (highest PnL % at top)
  - Each list item shows: Asset pair, PnL %, position size (XRP equivalent), duration
  - Clicking a list item expands an inline detail panel
  - **Position Detail Panel** (inline expansion):
    - Full position summary: entry price, current price, unrealized PnL, time in position
    - **Execute Reverse Swap Button** — Triggers the flip-flop swap to close the position
    - **3-Second Hold-to-Confirm** — Button must be held for 3 seconds before execution (safety mechanism)
      - Progress ring animates around button during hold
      - Releases without executing if hold is interrupted
    - Visual confirmation toast on successful execution
- **Manual Liquidity Injection:** Handled by the `InjectionModal` (`/api/trading-bot/inject-swap`), opened from the Left HUD "Inject Trade" control — the old in-panel injection console is retired from `RightHudPanel`
- **Theme:** Cyan accent, zinc-950/60 backdrop with blur
- **Data Source:** ⚡/📡 tabs ← `/api/trading-bot/bot-events` (QuestDB `bot_events`, split client-side by `FAILURE_EVENT_RE` in `bot/page.tsx`); 📊 tab ← bot metrics + `flipFlopStatus`; 🎯 tab ← `mptStates` from `/api/trading-bot/mpt-state`, filtered to positions with an active engine state

### 9.3 Tactical Override & Sliding Scales
- **Visual Force Fields:** The sliding scale controls the HOT zone threshold for the trading bot. This is visualized as a **Canonical XRP Blue force field** (`#00A8FF`, 2026-11-12 operator-approved recolor — began red, was Tactical Purple `#cf06f7`). Nodes entering this transparent boundary shift to green (Expanding state).
- **Emerald Force Field Dial:** The Bot page integrates an Emerald force field dial allowing dynamic tweaking of `deviation_override` thresholds for slippage calibration.
- **Tactical Controls:** All left and right sidebar dials and bars connect to the trading bot backend, allowing on-the-fly value changes without restarts.

---

## 10. Perimeter HUD Overlays

Non-interactive (`pointer-events-none`) data displays overlaid on the 3D canvas:

| Position | Content | Visibility |
|---|---|---|
| Top-Left (left: 14) | Engine state dot + label + tick count | Always |
| Top-Right (right: 14) | XRP balance, PnL (colored), trade count | Always |
| Center-Top | Ledger index + WebSocket connected dot | When `ledgerIndex` exists |
| Bottom-Left (left: 14) | Guardrails: Core%, Rotational%, Max Pos%, Drawdown% | When `guardrails` exists |
| Bottom-Right (right: 14) | ⚠ STRESS TEST ACTIVE warning with active flags | When any stress test flag is on |

---

## 11. StatusBar

Rendered at the very bottom of the page (`<StatusBar botPositionCount={botNodeCount} />`). Engine-status fetching stays internal (`/api/trading-bot`, 5s poll). The **`BOT ● N`** badge (2026-10-26) takes the engine-true watch-book count as a prop — `botNodeCount` (§6.13), unique `pairKey` runs from `/api/trading-bot/flipflop-status` — pulsing blue glow dot + bold blue count in Radar `StatusBar_R` parity; `--` on feed gap. It sits at the bar's **far-right edge** — no longer the last element, after the `DRY RUN` badge and `EMERGENCY HALT` button, divider-separated (2026-10-26 operator ruling "move the Bot ● 27 to the right all the way" — change-log Change 4; born in the center slot, moved the same session the Last Ping stat vacated it). The **NSTAGV1 engine-tag stamps line** (2026-11-09) now closes the far-right cluster as the bar's newest last element — divider-separated `<EngineTagStrip />` mounted right of the badge: a self-polling (5s) strip against the dashboard proxy `/api/trading-bot/enginetags` → the bot's `GET /api/enginetags/status`, which folds the QuestDB `swap_history.engine_tag` mirror into per-tag counts (`FFE01` / `4HA01` / `ROT01` / `MAN01` / `LEG01` / `NONE` / `UNK`) with engine label + 24 h + all-time counts + last hash. A chip flips emerald-pulse on its tag's first live stamp (at deploy every mirrored row sat LEG01 — FFE legs fired unstamped between go-live and the jar restart — and chips flip as each producer stamps first); a `dbAvailable: false` QuestDB read renders `--` placeholders — counts zeroed, NOT truth; transient fetch failures keep the last good feed on screen rather than blanking (the strip holds last-known engine truth like the rest of the bar). Optional prop: a bare `<StatusBar />` (no badge, no divider — but the NSTAGV1 `EngineTagStrip` plus its leading divider mount unconditionally, 2026-11-09) remains valid. The former **`Last Ping:`** stat is retired (2026-10-26 operator ruling — change-log Change 3); the 5s `/api/trading-bot` poll still runs for Connection / Operational State / Health / Dry Run.

---

## 12. InjectionModal

A modal dialog for manual trade injection. Controlled by `showInjectionModal` state. Opened via:
- TopNavBar "Inject Trade" button
- LeftHudPanel inject button

**Pre-Flight Review & Hold-to-Confirm (2026-10-05; simplified to raw-units sizing 2026-10-08):** before confirming, the modal renders an always-visible **Pre-Flight Review** panel — From (sell) / To (buy) issuer-aware labels, Spend (raw units of the sell asset — typed by hand per first swap of each pair), ≈ XRP value (direct sell→XRP pool quote at the typed size), **Est. receive (approximation only)**, price source (`GRAPH`/`ORACLE`), and the validate-swap safety status. A quote that is not `VALID` renders a non-blocking amber caution (the backend re-prices the full route at execution and may refuse/skip — skips burn no fee). Confirmation is a **3s hold-to-confirm** (mouse + touch, emerald progress fill, same pattern as the MPT Opps reverse-swap hold); the old single-click deploy and its `Ctrl+Enter` instant-execute bypass are removed. **Retired 2026-10-08:** the XRP-budget mode, the 7–20 XRP hard band, and the **sizing chips** (`6/7.5/10/12/25/50 XRP` presets) — the operator now sizes every shot by hand in raw sell-units against the live charts. The **Est. impact (approx)** row stays (same-pair micro-probe quote at 0.1% of the size → `1 − effective/marginal`; emerald ≤3% / amber 3–5% / red >5% — the operator's measured meme→meme slippage boundary); the deploy payload is `amountType: 'raw'` with `swapAmount` in sell-asset units. Quote rows render tiny/large-aware (zero-padded expansion + scientific aside; bare E-notation eliminated).

Closed via the modal's own close handler. On execution, calls `POST /api/trading-bot/inject-swap` which:
1. Parses `inputCurrency`, `inputIssuer`, `outputCurrency`, `outputIssuer`, `swapAmount` (+ `amountType`: `'raw'` from the simplified portal — raw sell units; `'xrp'` legacy budget mode), optional `customVariance`/`targetThreshold`
2. Performs pre-flight balance + AMM pool verification
3. Executes swap via `TransactionExecutionService.executeSwapAndGetHash()`
4. Registers manual anchor with `MeanReversionEngine.registerManualAnchor()` forcing `IDLE → ANCHOR_MONITORING`
5. Logs to QuestDB via `DatabaseService.logBotEvent()`
6. Returns JSON with `status: "ANCHOR_MONITORING"`, `pairKey`, `ledgerHash`

---

## 13. API Contract

### 13.1 Endpoints Consumed

| Method | Path | Response Type | Poll Interval | Backend Handler |
|---|---|---|---|---|
| GET | `/api/trading-bot` | `BotData` | 5s | `TradingBotHttpServer` |
| GET | `/api/trading-bot/bot-events` | `{ events: RawBotEvent[] }` | 3s | Next.js route handler → `pg` pool → QuestDB `bot_events` (last 200, newest-first) |
| GET | `/api/trading-bot/guardrails` | Guardrails JSON | 5s | `TradingBotHttpServer` |
| GET | `/api/trading-bot/pond-state` | `PondState` | 5s | Next.js route → bot `/api/engine/status` + QuestDB `transactions`/`bot_events` |
| GET | `/api/trading-bot/flipflop-status` | `FlipFlopStatus` | 5s | TradingBotHttpServer (proxied by Next.js route) |
| GET | `/api/trading-bot/amm-balances` | `AmmBalance[]` | 5s | Queries QuestDB `amm_balances` |
| GET | `/api/trading-bot/mpt-state` | `MptStateSnapshot[]` | 5s | Queries QuestDB `mpt_state_snapshot` |
| GET | `/api/mpt` | `MptData` | 10s | `ManualPositionTrackerService` |
| POST | `/api/trading-bot/inject-swap` | Injection result | On inject | `TransactionExecutionService` |
| WS | `/api/ws` | Mixed messages | Persistent | WebSocket broker |

### 13.2 Key Type Definitions

```typescript
interface BotData {
  metrics: BotMetric[]
  engine_state: string
  uptime_seconds: number
  total_trades: number
  total_profit: number
  wallet_balance_xrp: number
}

interface BotMetric {
  asset_sold: string
  asset_bought: string
  total_sold: number
  total_bought: number
  total_profit: number
  trade_count: number
}

// Raw row from GET /api/trading-bot/bot-events (QuestDB bot_events feed)
interface RawBotEvent {
  timestamp: string
  event_type: string  // SWAP_EXECUTED | SWAP_FAILED | SWAP_BLOCKED | SWAP_SKIPPED |
                      // FLIPFLOP_* | ROTATION_* | MPT_FORCE_EXIT | STAGNATION_EXIT |
                      // MANUAL_INJECTION | MESH_* | ...
  asset: string       // "SRC/TGT" pair label
  message: string
  details: string
}

// HUD mirrors (bot/page.tsx → RightHudPanel props); split by FAILURE_EVENT_RE
interface HudEvent { id: string; timestamp: string; type: string; description: string; assetPair?: string }   // ⚡ Events tab (executions)
interface HudComms { id: string; timestamp: string; level: 'INFO'|'WARN'|'ALERT'|'SUCCESS'; message: string; rule?: string } // 📡 Comms tab (failures; ALERT = SWAP_BLOCKED/*_FAILED/*_ERROR, else WARN)

interface Guardrails {
  coreCapitalAllocation: number
  rotationalCapitalAllocation: number
  maxPositionSize: number
  maxDrawdown: number
  dailyLossLimit: number
}

interface PondState {
  recentSplashes: SplashEvent[]
  recentStrikes: StrikeEvent[]
  ghostPaths: GhostPath[]
  engineState: string
}

interface MptData {
  positions: MptPosition[]
  summary: { total_positions: number; reverse_swap_count: number; total_xrp_equivalent: number } | null
  last_updated: string | null
}

interface MptPosition {
  asset: string
  issuer: string
  balance: number
  xrp_equivalent: number | null
  direction: string
  entry_price_xrp: number | null
  current_price_xrp: number | null
  pnl_pct: number | null
  is_reverse_swap: boolean
}
```

---

## 14. Mock Data Contract

All mock payloads live in `trading-dashboard/src/mocks/mockData.ts` and are imported as:

```typescript
import {
  MOCK_ENGINE_PARAMS,
  MOCK_GUARDRAILS,
  MOCK_BOT_METRICS,
  MOCK_COMMS,
} from '@/mocks/mockData'
```

### 14.1 MOCK_ENGINE_PARAMS
```json
{
  "engineParams": {
    "slippageTolerance": 0.5,
    "gasLimit": 3000000,
    "routingPreference": "OPTIMIZED_FEE"
  }
}
```

### 14.2 MOCK_GUARDRAILS
```json
{
  "guardrails": [
    { "ruleId": "g_001", "ruleName": "MAX_POSITION_SIZE", "threshold": 50000, "isActive": true },
    { "ruleId": "g_002", "ruleName": "GLOBAL_STOP_LOSS", "threshold": -5.0, "isActive": true },
    { "ruleId": "g_003", "ruleName": "DAILY_DRAWDOWN_LIMIT", "threshold": -10.0, "isActive": false }
  ]
}
```

### 14.3 MOCK_BOT_METRICS
```json
{
  "botMetrics": {
    "totalTrades": 1432,
    "successRate": 68.4,
    "uptime": "2026-08-01T12:00:00Z"
  }
}
```

### 14.4 MOCK_COMMS
```json
{
  "comms": {
    "activeMonitors": [
      { "monitorId": "LIQUIDITY_SNIPER", "status": "RUNNING" },
      { "monitorId": "MEV_PROTECTION", "status": "RUNNING" },
      { "monitorId": "ORACLE_VERIFIER", "status": "STANDBY" }
    ],
    "telemetryLogs": [
      { "id": "log_8492A", "timestamp": "2026-08-03T19:01:12Z", "level": "INFO", "message": "Engine initialization sequence complete. Web3 provider connected." },
      { "id": "log_8492B", "timestamp": "2026-08-03T19:01:45Z", "level": "WARN", "message": "Elevated latency detected on primary RPC node. Monitoring." },
      { "id": "log_8492C", "timestamp": "2026-08-03T19:02:10Z", "level": "ERROR", "message": "Transaction reverted: INSUFFICIENT_OUTPUT_AMOUNT." }
    ]
  }
}
```

---

## 15. FlipFlop Watch-Position Nodes (Outer Ring) & Right HUD Integration

### 15.1 Conceptual Overview

**FFE FlipFlop watch-position nodes** (2026-10-18 re-source) represent the live meme-to-meme swap positions the autonomous FlipFlop engine is tracking — **one node per entry in `flipFlopStatus.positions`**, so the outer ring always shows the TRUE number of active runs and their PnL at a glance. These nodes provide **visual awareness only** — all interactions occur through the Right HUD Panel.

**Key Characteristics:**
- **Visual Identity:** Bioluminescent spheres on the **outer ring**, orbit radius = radial PnL gauge (`4.5 − 2.0 · tanh(grossProfitPercent / 20)`, clamped [2.5, 6.5] — 2026-11-06 compressive rescale of the old linear `0.02 ×` formula; endpoints unchanged)
- **Orbital Mechanics:** Evenly distributed around the ring (`(2π·i)/n − π/2`, first node at −90°)
- **Altitude:** Pinned to the orbital plane (`y = 0` — the radial PnL gauge replaced the vertical channel)
- **Uniform Size:** All ring nodes render at fixed radius `0.28` (0.35 → 0.28, 80% of the legacy size — 2026-11-10 operator ruling) for tactical clarity; 2026-11-12: the shared canvas `NODE_RADIUS_SCALE 0.8` multiplies the built geometry, so ring faces render at `0.224` — the page-level `0.28` value is unchanged
- **Glow (2026-11-12 circle touch-down):** ring nodes pass `glowScale: 0.85` — uGlowScale 1.0 → 0.85, −15% of the hot-glow luminance `(2.0 + fresnel·1.6)`, the UnrealBloom halo cooling with it — operator's "tone down both circles of nodes, just a touch" ruling (raised on the radar circles, the ring rides the identical value for look parity; matrix canvas untouched at the `?? 1.0` default)
- **Color Identity:** pinned deterministic `getCurrencyColor()` currency color, `state: 'idle'` (no tint/pulse), ring-wide color uniqueness — the first occurrence of a currency keeps its pure color, duplicates (same held leg in multiple runs / hash-colliding symbols) rotate hue +45° until distinct — currently in pure-color test mode via `RING_PNL_BUCKET_COLORS = false`; the PnL bucket vocabulary (≥+100% white `#ffffff` · ≥+25% emerald `#00ff88` · >−25% amber `#ff8800` · ≤−25% red `#ff4444`) returns by flipping the toggle to `true`
- **Identity/Metadata:** id `ff-${pairKey}` where `pairKey` = `spentC-issuer→recvC-issuer`; label = held-leg symbol (`runRecvCurrency`, hex-normalized); metadata carries `armed / ratio / peakRatio / pullbackFromPeak / runSwapCount / heldXrpValue / runSpentCurrency / runRecvCurrency / engineState`
- **Animation:** Glide-lerp to refreshed targets (factor 0.08/frame) — positions drift, never teleport on the 5s flipflop-status poll; carry-over map survives mesh rebuilds and is pruned for gone nodes
- **Truthful by construction:** unreachable bot / zero tracked positions ⇒ empty ring

### 15.2 Interaction Model (HUD-Only)

**CRITICAL:** MPT nodes on the 3D canvas are **visual-only** and do not trigger any actions when clicked. All MPT position interactions are handled exclusively through the **Right HUD MPT Opportunities Panel** (Section 16):

- ❌ **Disabled:** Canvas node clicks, hover interactions, modal popups
- ✅ **Enabled:** Right HUD Panel → Select opportunity → Hold-to-confirm → Execute swap

This architecture ensures:
1. Reliable mouse/touch interaction (no 3D camera interference)
2. Quick scanning of all opportunities by profitability
3. Consistent UX pattern across all trading operations
4. Reduced 3D canvas complexity and rendering overhead

### 15.3 Data Structure: `mptPosition`

The `StellarNode` interface extends to include an optional `mptPosition` property:

```typescript
export interface StellarNode {
  id: string
  position: [number, number, number]
  category: string
  value?: number
  label?: string
  state?: NodeState
  radius?: number
  color?: string
  metadata?: Record<string, unknown>
  /** MPT position data for reverse swap nodes */
  mptPosition?: {
    asset: string
    issuer: string
    balance: number
    xrp_equivalent: number | null
    direction: string
    entry_price_xrp: number | null
    current_price_xrp: number | null
    pnl_pct: number | null
    is_reverse_swap: boolean
  }
}
```

This structure matches the `MptOpportunity` interface expected by the Right HUD MPT Opportunities Panel, ensuring type-safe data flow from canvas → HUD panel.

### 15.3 Node Generation Logic (`bot/page.tsx`)

**IMPORTANT:** MPT nodes on the 3D canvas are **visual-only** and do not trigger any actions when clicked. All MPT position interactions (viewing details, executing reverse swaps) are handled exclusively through the Right HUD MPT Opportunities Panel (Section 16).

MPT nodes are generated in the `botNodes` useMemo hook after AMM balance nodes. Each node is placed on a dynamic PnL orbit with angle distributed evenly around the core:

```typescript
// Dynamic PnL orbit
const pnl = pos.pnl_pct ?? 0
let dynamicRadius = 4.5 - (pnl * 0.02)
dynamicRadius = Math.max(2.5, Math.min(6.5, dynamicRadius))

const x = Math.cos(angle) * dynamicRadius
const z = Math.sin(angle) * dynamicRadius

// Fixed tactical size (2026-11-10 operator ruling: 0.35 → 0.28, 80%)
const nodeRadius = 0.28 

// True-mass altitude (Y-axis)
const safeXrp = Math.max(0, pos.xrp_equivalent ?? 0)
const ceilingXrp = 3 
const y = baseAltitude + (Math.min(safeXrp / ceilingXrp, 1.0) * maxAltitudeRange)
```

The node object includes both the `mptPosition` property for HUD panel data display and enriched `metadata` for logging/debugging:

```typescript
nodes.push({
  id: `mpt-${pos.asset}-${pos.issuer}`,
  position: [x, y, z],
  category: 'isolated',
  state: 'idle',
  value: pos.balance,
  radius: nodeRadius, 
  color: getCurrencyColor(pos.asset), 
  label: `${pos.asset} (${pos.direction})`,
  mptPosition: {
    asset: pos.asset,
    issuer: pos.issuer,
    balance: pos.balance,
    xrp_equivalent: pos.xrp_equivalent,
    direction: pos.direction,
    entry_price_xrp: pos.entry_price_xrp,
    current_price_xrp: pos.current_price_xrp,
    pnl_pct: pos.pnl_pct,
    is_reverse_swap: true,
  },
  metadata: {
    asset: pos.asset,
    issuer: pos.issuer,
    balance: pos.balance,
    xrpEquivalent: pos.xrp_equivalent,
    direction: pos.direction,
    entryPriceXrp: pos.entry_price_xrp,
    currentPriceXrp: pos.current_price_xrp,
    pnlPct: pos.pnl_pct,
    isReverseSwap: true,
    engineState: engState ?? 'IDLE',
    animationBehavior: 'radial-breathe' 
  },
})
```

---
## 16. Right HUD MPT Opportunities Panel

### 16.1 Component Overview

**Location:** `trading-dashboard/src/components/RightHudPanel.tsx` (extended)

**Purpose:** Provides a scrollable list of all active MPT reverse swap positions sorted by profitability, with inline execution capability via hold-to-confirm button.

**Why HUD Instead of Modal:**
- In a 3D environment, mouse/touch is used for camera navigation, making node clicking unreliable for selection
- Right HUD provides a stable, always-accessible interface without breaking 3D immersion
- Scrollable list allows quick scanning of all opportunities by profitability
- Hold-to-confirm prevents accidental executions in high-pressure trading scenarios

**Tab Architecture (2026-10-05):** `RightHudPanel` renders four tabs — 🎯 **MPT Opps** (first & default), ⚡ **Events**, 📡 **Comms**, 📊 **Metrics** (last; the `metrics` prop is not passed by `bot/page.tsx`, so the dials render an "Engine metrics feed not yet wired" placeholder). Events/Comms are fed by the live QuestDB `bot_events` route (`/api/trading-bot/bot-events`, last 200 rows newest-first, 3 s poll) and split client-side by `FAILURE_EVENT_RE` in `bot/page.tsx`: **Events = executions only** (tx hashes, flips, force/stagnation exits, manual injections); **Comms = failures/blocks/skips only** (real tec/tef codes, 60 s per-(event_type, pair) flood-throttled on the Java write path). This section (§16) documents the 🎯 MPT Opps tab.

### 16.2 Data Structure

**MPT Opportunity Item:**
```typescript
interface MptOpportunity {
  pair_key: string                 // Unique identifier: "XRP:ISSUER:ASSET:ISSUER"
  engine_state: string             // 'EXPANDING' | 'APEX' | 'COMPRESSION'
  source_currency: string          // e.g., "FLX"
  source_issuer: string            // Issuer address
  target_currency: string          // e.g., "XRP"
  target_issuer: string            // Usually empty for XRP
  entry_price: number              // Entry price in XRP terms
  current_price: number            // Current price in XRP terms
  pnl_raw: number                  // Raw PnL amount
  cost_basis_xrp: number           // Position value in XRP
  live_pool_depth: number          // Available liquidity in XRP
  consecutive_direction: number    // Positive for LONG, negative for SHORT
  last_updated: string             // ISO timestamp
  peak_ratio: number               // Peak price ratio
  profit_threshold_crossed: boolean // true if ≥20% gain (MIN_PROFIT_LOCK, Oct 8 2026)
  pullback_from_peak: number       // Percentage pullback from peak
  recv_amount: number | null       // raw units of target received by the LATEST injected swap
}
```

**Sorted List Logic:**
```typescript
// MPT opportunities come pre-filtered from /api/trading-bot/mpt-state
// Only positions with engine_state !== 'IDLE' are shown
const mptOpportunities = useMemo(() => {
  return (mptStates ?? [])
    .filter(state => state.profit_threshold_crossed === true)
    .sort((a, b) => b.pnl_raw - a.pnl_raw)  // Highest raw PnL first
}, [mptStates])
```

### 16.3 UI Features

**Collapsible Right Drawer:**
- **Collapsed State:** 40px vertical tab with "SWAP & LIQUIDITY INJECTION" label, expand arrow (◀)
- **Expanded State:** 384px wide panel with full MPT opportunities list

**MPT Opportunities List:**
- Scrollable container (max-height ~60vh, overflow-y-auto)
- Each item displays:
  - Asset name (colored by currency code via `getCurrencyColor()`)
  - Direction badge (LONG/SHORT)
  - PnL % (large, color-coded: green ≥0%, red <0%)
  - Position size (XRP equivalent)
  - Duration (e.g., "2h 34m")
- Click to expand inline detail panel

**Position Detail Panel (Inline Expansion):**
- Full position summary:
  - Entry Price vs Current Price (XRP terms)
  - Unrealized PnL (both raw amount and percentage)
  - Peak ratio and pullback from peak
  - Live pool depth (available liquidity)
  - Engine state (EXPANDING/APEX/COMPRESSION)
  - Direction (LONG/SHORT based on consecutive_direction sign)
- **Execute Reverse Swap Button:**
  - Large, prominent button with asset pair label (e.g., "FLX → XRP")
  - **Hold-to-Confirm Mechanism:**
    - User must hold button for 3 seconds before execution
    - Animated progress bar fills button background (0-100%)
    - Visual feedback: button scales up slightly, glows emerald during hold
    - Releases without executing if hold is interrupted (mouse up / touch end early)
    - Timer display shows remaining hold time
  - On hold complete:
    - Calls `/api/mpt/execute-swap` with pair_key, direction, balance, asset, issuer
    - Shows loading state ("Executing...") during API call
    - Displays success toast on completion via centralized ToastContainer
    - Displays error toast if backend rejects or network fails
    - Auto-collapses detail panel on success

**Manual Liquidity Injection Console:**
- Positioned below MPT list (legacy feature preserved)
- Same functionality as before: asset selector, valuation toggle, manual execution switch

### 16.4 Hold-to-Confirm Implementation

**State Management:**
```typescript
const [isHolding, setIsHolding] = useState(false)
const [holdProgress, setHoldProgress] = useState(0)
const [isExecuting, setIsExecuting] = useState(false)
const holdTimerRef = useRef<NodeJS.Timeout | null>(null)
const animationFrameRef = useRef<number | null>(null)
const holdStartTimeRef = useRef<number | null>(null)

const HOLD_DURATION_MS = 3000
```

**Hold Handlers:**
```typescript
const onStartHold = useCallback(() => {
  if (isHolding || isExecuting) return
  
  setIsHolding(true)
  holdStartTimeRef.current = Date.now()
  
  const animateHold = () => {
    if (!holdStartTimeRef.current) return
    
    const elapsed = Date.now() - holdStartTimeRef.current
    const progress = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100)
    setHoldProgress(progress)
    
    if (progress < 100) {
      animationFrameRef.current = requestAnimationFrame(animateHold)
    } else {
      // Hold complete - execute swap
      executeSwap(selectedOpportunity!)
      setIsHolding(false)
      setHoldProgress(0)
    }
  }
  
  animationFrameRef.current = requestAnimationFrame(animateHold)
}, [isHolding, isExecuting, selectedOpportunity])

const onCancelHold = useCallback(() => {
  if (animationFrameRef.current) {
    cancelAnimationFrame(animationFrameRef.current)
    animationFrameRef.current = null
  }
  setIsHolding(false)
  setHoldProgress(0)
  holdStartTimeRef.current = null
}, [])
```

**Execute Swap Function:**
```typescript
const executeSwap = useCallback(async (opportunity: MptOpportunity) => {
  setIsExecuting(true)
  try {
    const res = await fetch('/api/mpt/execute-swap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pair_key: opportunity.pair_key,
        direction: opportunity.engine_state, // LONG or SHORT
        balance: opportunity.cost_basis_xrp,
        asset: opportunity.source_currency,
        issuer: opportunity.source_issuer,
      }),
      signal: AbortSignal.timeout(30000),
    })

    if (!res.ok) {
      const errorText = await res.text()
      throw new Error(`Backend rejected: ${res.status} — ${errorText}`)
    }

    const result = await res.json()
    onToastSuccess?.(`Reverse swap executed: ${opportunity.cost_basis_xrp} ${opportunity.source_currency} → XRP`)
    setSelectedOpportunity(null)
  } catch (err) {
    onToastError?.(err instanceof Error ? err.message : 'Failed to execute reverse swap')
  } finally {
    setIsExecuting(false)
  }
}, [onToastSuccess, onToastError])
```

**Button Component:**
```typescript
<button
  onMouseDown={onStartHold}
  onMouseUp={onCancelHold}
  onMouseLeave={onCancelHold}
  onTouchStart={onStartHold}
  onTouchEnd={onCancelHold}
  disabled={isHolding && holdProgress < 100}
  className={`w-full py-3 rounded-lg border-2 font-mono text-[9px] uppercase tracking-widest
              transition-all relative overflow-hidden ${
                isHolding
                  ? holdProgress >= 100
                    ? 'bg-emerald-500 border-emerald-400 text-white shadow-[0_0_12px_rgba(16,185,129,0.6)]'
                    : 'bg-amber-500/20 border-amber-500 text-amber-400'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:border-emerald-500/50 hover:text-emerald-400'
              }`}
>
  {/* Progress overlay */}
  {isHolding && (
    <div
      className="absolute inset-0 bg-emerald-500 transition-all duration-75"
      style={{ width: `${holdProgress}%` }}
    />
  )}
  {/* Text overlay (always on top) */}
  <span className="relative z-10">
    {isHolding
      ? holdProgress >= 100
        ? '✓ Executing...'
        : `Holding... ${Math.round(holdProgress)}%`
      : 'Hold to Confirm'}
  </span>
</button>
```

### 16.5 Execution Flow Diagram

```
┌─────────────────────────────────┐
│     Right HUD Panel (Expanded)  │
│                                 │
│  MPT OPPORTUNITIES (sorted):    │
│  ┌───────────────────────────┐  │
│  │ 1. FLX  APEX   +5.67%  Ξ3.4│ │◄── User scrolls list
│  │ 2. NODE COMP   -2.31%  Ξ1.2│ │    (most profitable top)
│  │ 3. TBLK APEX   +12.4%  Ξ8.9│ │
│  └───────────────────────────┘  │
│                                 │
│  [▼ Expand FLX Position]        │◄── User clicks item
└─────────────────────────────────┘
           │
           ▼
┌─────────────────────────────────┐
│  FLX Position Detail (Expanded) │
│                                 │
│  Entry:  0.002736 XRP           │
│  Current: 0.002891 XRP          │
│  PnL:    +5.67% (+Ξ0.194)       │
│  Engine: APEX                   │
│  Pool Depth: 45.2 XRP           │
│  Direction: LONG                │
│                                 │
│  ┌─────────────────────────┐    │
│  │   Hold to Confirm       │    │◄── User holds button
│  │   (FLX → XRP)           │    │    for 3 seconds
│  │   [████████░░] 67%      │    │    (progress bar fill)
│  └─────────────────────────┘    │
└─────────────────────────────────┘
           │
           │ Hold complete (3s)
           ▼
┌─────────────────────────────────┐
│  POST /api/mpt/execute-swap     │
│                                 │
│  Payload:                       │
│  {                              │
│    pair_key: "XRP:...:FLX:...", │
│    direction: "APEX",           │
│    balance: 3.4,                │
│    asset: "FLX",                │
│    issuer: "GLO...USD:G..."     │
│  }                              │
└─────────────────────────────────┘
           │
           │ Frontend API route proxies to:
           │ POST http://trading-bot:8080/api/trading-bot/inject-swap
           │
           │ Backend executes via
           │ TransactionExecutionService
           ▼
┌─────────────────────────────────┐
│  ✓ Success Toast                │
│                                 │
│  Reverse swap executed!         │
│  3.4 FLX → XRP                  │
│                                 │
│  [Detail panel auto-closes]     │
└─────────────────────────────────┘
```

### 16.6 Toast Notification System

**Location:** `trading-dashboard/src/components/ToastContainer.tsx` and `trading-dashboard/src/hooks/useToast.ts`

**Purpose:** Centralized, non-blocking notification system for user feedback across the Bot page.

**Architecture:**
```typescript
// Toast types
type ToastType = 'success' | 'error' | 'info'

interface Toast {
  id: string
  type: ToastType
  message: string
  timestamp: number
}

// useToast hook
const { toasts, success, showError, info, dismissToast } = useToast()

// ToastContainer component (rendered once in bot/page.tsx)
<ToastContainer toasts={toasts} onDismiss={dismissToast} />
```

**Usage in RightHudPanel:**
```typescript
// Passed as props from bot/page.tsx
<RightHudPanel 
  mptOpportunities={mptOpportunities}
  onToastSuccess={success}
  onToastError={showError}
/>

// Called in executeSwap function
onToastSuccess?.(`Reverse swap executed: ${balance} ${asset} → XRP`)
onToastError?.(err instanceof Error ? err.message : 'Failed to execute reverse swap')
```

**Visual Design:**
- **Success Toast:** Emerald green (`#22c55e`), checkmark icon, auto-dismiss after 5 seconds
- **Error Toast:** Red (`#ef4444`), X icon, auto-dismiss after 8 seconds
- **Info Toast:** Cyan (`#22d3ee`), info icon, auto-dismiss after 4 seconds
- **Position:** Fixed bottom-right corner, stacked vertically with slide-in animation
- **Dismiss:** Manual close button (×) or auto-dismiss timer

### 16.7 Visual Design

- **Dark Theme:** `bg-zinc-900/95` with backdrop blur
- **Emerald Accents:** `#22c55e` for action buttons, positive PnL
- **Red Accents:** `#ef4444` for negative PnL, error states
- **Monospace Fonts:** `font-mono` for all numerical data
- **List Item Styling:**
  - Hover highlight: `hover:bg-zinc-800/50`
  - Expanded state: `bg-zinc-800/80`
  - Smooth transitions: `transition-all duration-200`
- **Hold Button Animation:**
  - Scale up: `scale-105` during hold
  - Progress bar: Width-based fill animation (0-100%)
  - Glow effect: `shadow-lg shadow-emerald-500/50` during hold
  - Color transition: amber (holding) → emerald (ready/complete)

### 16.8 Edge Cases & Safety

| Scenario | Handling |
|---|---|
| **Interrupted Hold** | Button releases without execution, progress resets to 0 |
| **Network Error** | Toast displays error message, button returns to idle state |
| **Backend Rejects Swap** | Error toast shows reason (e.g., "Insufficient liquidity"), no state change |
| **Multiple Rapid Clicks** | Prevented by hold-to-confirm mechanism (button disabled during hold) |
| **Position Already Closed** | List item removed on next data refresh, detail panel shows "Position no longer available" |
| **Hold During Data Refresh** | Hold state preserved, execution proceeds if backend still has position |
| **API Timeout (>30s)** | AbortSignal cancels request, error toast displayed, button resets |
| **Concurrent Swap Execution** | isExecuting flag prevents multiple simultaneous calls |
| **Insufficient Pool Depth** | Backend validation rejects swap, error toast shows "Insufficient liquidity" |
| **Wallet Balance Mismatch** | Backend validates balance before execution, rejects if stale data |

### 16.9 Legacy Cleanup (Completed)

**Removed Components:**
- `FlipFlopModal.tsx` — Deleted (replaced by RightHudPanel inline execution)
- Canvas node-click handlers for MPT positions — Disabled (interactions moved to HUD)
- Legacy modal state management — Removed from `bot/page.tsx`

**Deprecated Patterns:**
- Modal-based swap confirmation — Replaced by hold-to-confirm button
- Direct canvas interaction for trading — Replaced by HUD-based workflow
- Inline error messages — Replaced by centralized ToastContainer

**Type Updates:**
- `MptStateRow` → `MptOpportunity` — Updated to match backend API response
- Removed `is_reverse_swap` flag — Now inferred from `engine_state` and `profit_threshold_crossed`

---

## 17. 3D Scene Architecture

### 17.1 Coordinate System
- **Origin [0,0,0]:** The gravitational center / XRP core (Gravity Well)
- **Ring Radius 4:** Bot metric pair nodes (inner ring)
- **Ring Radius 6:** MPT reverse swap nodes (outer ring)
- **Central Core Ball (Fibonacci @ origin):** `sphereRadius 1.76`, core sphere faces 0.08–0.36 (`massToRadius × 0.8`), `glowScale: 0.5` — −50% center glow (face + bloom halo together), max radial reach 2.12; labels ship readable tickers / honest `LP-XXXXXX` (2026-11-12 Living-Ball Look Pass)
- **Redline Sphere Radius:** live — `pnlOrbitRadius(flipFlopGatePct)` off the flip-flop arm gate (20 % gate → orbit ≈ 2.98 inside the static base-3.5 wireframe mesh; 2026-11-06 radar parity; was flat 3.5 "20% capital guardrail" — that story is retired)

### 17.2 Y-Axis Stratum (Vertical Layers)
| Layer | Y Range | Category |
|---|---|---|
| Ocean Floor | [-1.5, -0.5] | Volcanic (high-volume non-XRP) |
| Gravitational Center | 0.0 | XRP Core |
| Mid-Water | [+0.5, +1.5] | Stratus (mid-volume non-XRP) |
| Staggered | varies | Isolated (low-volume, outer ring) |

### 17.3 Visual Theme
- **Theme:** `BOT_THEME` — Bioluminescent Cyans, Teals, and Sea Greens
- **Background:** zinc-950 (near-black) for maximum QD-OLED contrast
- **Accent Colors:** Cyan (`#22d3ee`), Emerald (`#22c55e`), Red (`#ef4444`), Amber (`#f59e0b`), Tactical Purple (`#6C47FF`), Tactical Magenta (override state)

### 17.4 Universal Node Identity (Hex-to-Color Engine)
- **Idle/Base State:** All idle asset nodes derive their color strictly from a deterministic Hex-to-Color algorithm based on their unique XRPL currency code. This ensures every whitelisted asset retains a permanent, universal visual identity across all modules (Radar, Bot, and Matrix).
- **The Anchor:** XRP is permanently hardcoded to Canonical Blue (`#00A8FF`) as the ecosystem's core gravity well.
- **Action States:** Dynamically override the node's base hex color — Vibrant Green for Expanding, Flashing White/Cyan for Apex, Warning Orange for Compression, Tactical Magenta for Override/Manual.

---

## 18. Lifecycle Summary

1. **Mount:** State seeded from mocks → all fetchers fire → WebSocket connects → intervals start
2. **Polling Loop:** Each endpoint polls on its own interval, silently updating state on success
3. **WebSocket:** Real-time updates for ledger index, pond state, and bot status; auto-reconnects on disconnect
4. **Derivation:** On every state change, `useMemo` hooks recompute 3D node positions, tracers, and all visual layer data
5. **Unmount:** All intervals cleared, WebSocket closed, reconnect timer cleared

---

## 19. Key Design Decisions

1. **Mock-Seeded Initialization:** The UI never shows a blank/loading state. Mock data provides immediate visual feedback while real data loads.
2. **Silent Failure:** All HTTP fetches fail silently — the UI simply retains the last known good state. No error toasts for transient network issues.
3. **True-Mass Scaling:** Core-sphere node radii use logarithmic compression (`0.25 + log10(balance+1) × 0.15`, clamped [0.10, 0.45]) so a 100× larger balance reads only ~2× larger; the outer FFE FlipFlop ring is uniform-size (`0.28`, 80% ruling 2026-11-10) and communicates magnitude through the **radial PnL gauge** instead (orbit radius 2.5–6.5 by gross profit %). 3D structures derive their physical mass strictly from real-time balance metrics, not hardcoded ratios.
4. **Stratified Y-Axis:** Nodes are placed at different Y elevations based on their category (volcanic, xrp_core, stratus, isolated), creating a natural 3D depth hierarchy.
5. **Feature Flag Architecture:** The StellarCanvas supports ~50 feature flags, allowing different pages (bot, holodeck, matrix, pulse, radar) to enable different visual layers without code duplication.
6. **Collapsible Drawers:** Left and right HUD panels start collapsed (40px tabs) to maximize 3D canvas real estate. They expand on click with smooth transitions.
7. **Dual Data Path:** HTTP polling provides reliable baseline data; WebSocket provides low-latency real-time updates. Both update the same state variables.
8. **Viewport Philosophy:** The center of the screen is reserved exclusively for the 3D Bioluminescent Pond. All static numbers, tables, and controls are pushed to the perimeter HUD or collapsible drawers.
9. **Redline Guardrail Visualization:** *Amended 2026-11-06 (radar parity):* the holographic bounding sphere is no longer a fixed radius-3.5 "20 % rotational capital allocation" symbol — its radius is the LIVE flip-flop arm gate (`redlineRadius = pnlOrbitRadius(flipFlopGatePct)`, `redlineForceFieldMode={true}`) plus the left-HUD **Ratio Threshold** dial bound to `flipflop_min_profit_lock_pct`; a node crossing the field boundary — Canonical XRP Blue since 2026-11-12 (began red, was Tactical Purple `#cf06f7`) — IS a run reaching the arm-gate profit threshold, and the true-mass proportions remain undistorted.
10. **Hex-to-Color Identity:** Every whitelisted asset has a permanent, deterministic color derived from its XRPL currency code, building instant operator muscle memory across all modules.
11. **MPT Integration:** Right HUD MPT Opportunities Panel provides scrollable list with hold-to-confirm reverse swap execution for manual positions, with type-safe data flow from canvas → HUD panel via `mptPosition` property.
12. **Append-Only Event Feed, Split Client-Side:** One QuestDB `bot_events` feed (`/api/trading-bot/bot-events`, 3 s poll, last 200 newest-first) drives both HUD tabs — non-failure rows → ⚡ Events (executions), `FAILURE_EVENT_RE` rows → 📡 Comms (failures/blocks/skips), whose rows also mirror onto the left 3D alert beacons. The feed is audit history (`ORDER BY timestamp DESC`, never `LATEST BY`-collapsed); flood control (60 s per `(event_type, pair)` on failure-class rows) lives on the Java write path, keeping the UI a faithful mirror of backend truth.

---

## 20. Related Documents

| Document | Purpose |
|---|---|
| `concept.md` | Overarching vision, theoretical framework, and operational rules (Project North Star) |
| `trading-bot.md` | Backend engine architecture, algorithm details, and complete walkthrough (`trading-bot/trading-bot.md`) |
| `RadarPage.md` | Manual trading Radar page blueprint — stacked viewing-unity wall: TOP circle = verbatim carbon copy of this page's engine watch-book ring, BOTTOM = manual TRADING_WALLET ring (receipt §27, 2026-10-25 operator sign-off) |
| `MatrixPage.md` | Cold Wallet Matrix page blueprint |
| `PulsePage.md` | Growth telemetry Pulse page blueprint |
| `CommsPage.md` | Notification Control Center Comms page blueprint |
| `mockpayloads.md` | Mock data payload specifications |

All four items are verified complete. Here's the summary:

**Bot page (`bot/page.tsx`)** — `massToRadius` now uses the log10 formula:
- `raw = 0.25 + Math.log10(xrpEquivalent + 1) * 0.15`
- Clamped to `[0.10, 0.45]`

**Radar page (`radar/page.tsx`)** — Already had correct log10 math with `[0.10, 0.45]` clamp.

**PondCanvas3D** — Already had `Math.max(0.10, Math.min(0.45, rawSize))` clamp.

**RadarCanvas3D** — Already had `Math.max(0.10, Math.min(0.45, rawScale))` clamp.

The nodes will now render as tight tactical data spheres (max diameter 0.9 units) with plenty of breathing room between them on the 4.0/6.0 radius rings. No more balloon pit.


## Changes Applied
All four QuantumFoam (central cluster) changes have been applied successfully. Here's a summary of what was modified in `StellarCanvas.tsx`:

| Parameter | Before | After | Change |
|---|---|---|---|
| **Particle size** | `0.04` | `0.014` | ~65% reduction (micro-stardust) |
| **Static opacity** | `0.3` | `0.25` | Reduced density layering |
| **Animation pulse** | `0.3 + sin*0.15` | `0.25 + sin*0.10` | Tighter shimmer range |
| **Distribution radius** | `0.5–6.0` | `0.3–2.0` | Clamped to R < 2.0 (breathing room from outer ring at R=6) |
| **Color palette** | 6 colors incl. `#ffffff` (white-hot) & `#00d4ff` (electric cyan) | 5 colors, strictly desaturated teals/cyans (`#22d3ee`, `#60a5fa`, `#93c5fd`, `#38bdf8`, `#7dd3fc`) | Color temperature contrast — no white-hot specks, no violet |

The outer MeshNebula (background layer at R=8-20) was left untouched since it's a separate visual layer and wasn't part of the central cluster crowding issue.

## Changes Applied — Central Element Resize Fix
Node-size clamps stay the operative contract (fix narrative archived): Gravity Well core radius 0.10; accretion torus rings tightened; Pond + Radar node canvases already clamped at `Math.max(0.10, Math.min(0.45, raw))`; nodes render as tight tactical data spheres (max diameter 0.9 units) with breathing room on the 4.0/6.0 radius rings — no more balloon pit.
## Changes Applied — Bot ↔ Radar Viewing Unity Carbon Copy (2026-10-25)

Operator ruling (post visual sign-off: "That is a work of art!"): this page's engine watch-book ring is the CANONICAL ring of the ecosystem. The Radar page's TOP circle now renders it verbatim — the two pages share the exact same look and feel, and the Radar page additionally stacks the manual TRADING_WALLET circle beneath, so the operator watches the bot ring and the manual wallet ring in a single view. Hence the name: Radar.

| Surface | Ring | Source | Status |
|---|---|---|---|
| **Bot page (this page)** | Outer ring — engine watch-book | `GET /api/trading-bot/flipflop-status` (`ffePositions`, per this page's 2026-10-25 ring re-source — "the nodes are the actual active positions of the bot") | Canonical — unchanged today |
| **Radar page — TOP circle** | Verbatim carbon copy of the ring above | Same `flipflop-status` feed | 13 edits in `radar/page.tsx` — receipt `radar/RadarPage.md` §27, operator sign-off 2026-10-25 |
| **Radar page — BOTTOM circle** | Manual wallet ring | `GET /api/mpt` (TRADING_WALLET MPT rows) | Deliberately untouched by the port |

What the carbon copy carries (full parity): one node per engine watch-book run with the §22-style two-asset pair label, `pnlOrbitRadius()` radial PnL gauge on the shared radial gauge, deterministic per-currency ring colors + `resolveUniqueRingColor()` collision rotation (`src/utils/ringColors.ts` — the single source of truth both pages read), ARMED→WATCHING engine vocabulary + high-activity breathing, hover chips with LATEST POSITION / REVERSE POSITION lines (`botTopChipDetail()` = port of this page's `botRingChipDetail()`), and the full NODE DETAIL drawer row set (ENTRY/CURRENT/P&L/PNL SRC/BALANCE/FFE RUN + SWAP-BACK TARGET on the LIVE `minProfitLock` + PEAK HEAP/PULLBACK/THRESHOLD pile-truth ruler — never a fake 0/−100% where the feed is silent).

Radar-native deltas kept (geometry + family vocabulary only, no behavior drift): the TOP circle rides the +`RING_PLANE_OFFSET_Y` stack plane, `metadata.circle: 'bot-top'`, ids prefixed `ffe-top-`; the BOTTOM circle math, §18 right drawer, AMM cores, and the radar-wide 1-decimal `fmtPnlCell` formatting convention are untouched (content parity, page conventions preserved).

Verification 2026-10-25 (compact): in-container `npx tsc --noEmit` exit 0 + `npm run lint` clean (Oct-25 build gate); grep audit clean (`botRows`/`ffeRunsByPair`/`mpt-bot-`/`ffeLegKey` remnants zero); rebuild `docker compose up -d --build --no-deps trading-dashboard` → BUILD_EXIT 0; `/`, `/bot`, `/radar` all HTTP 200; operator eyeball of `/radar` vs `/bot` passed with sign-off. No code changes to this page today — recorded for the unity of record.

## Changes Applied — Run-Boundary Hook Live Receipt + Engine-Parameters Phantom-Contract Trace (2026-10-31)

 - **Run-boundary hook live-verified on this page (2026-10-31, ledger + engine probes — full receipt narrative archived):** the Oct-31 trading-bot run-boundary hook (northstar §4.6) verified live on the 3D ring + HUD surfaces — a portal injection re-opens a FRESH run (`swapCount = 1`, headHash = the injected tx hash; the in-memory injection registry re-arms at the next injection); post-injection state showed the pair's run re-folded to ×2 arithmetic-exact (recv = the prior legs' sum).
 - **Sibling phantom audit (same probe round — live curl evidence, full trace archived):** eleven :8080 candidates returned 404 "No context found for request" (none exist in the 22-context registry): `POST /api/control/stop` (the EMERGENCY HALT button's upstream — ⚠ halt-at-the-bot is dead wire), `POST/GET /api/mpt/recalibrate` + `/api/wallet/cold-transfer` (proxy leftovers), `/api/telemetry` + `/api/transactions?limit=20` + `/api/events?limit=5` (pond-state's then-upstreams), `/api/mpt/webhook`, `/api/xaman/pending`, `/api/mpt/trigger` (also cited by a STALE javadoc at `ManualPositionTrackerService.java:2784` — doc-vs-code rot), plus `page.tsx:504` fetching `/api/trading-bot/stress-test-config` where only `stress-test/` exists. Every one dispositioned the same day (~15:35 UTC, operator ruling "remove the panic button, fix the upstreams") — dispositions section below.

## Changes Applied — Phantom Upstream Dispositions: Panic Button Removed, Pond Rebuilt on Real Feeds, Pending + Webhook Made True (2026-10-31)

Operator ruling on the sibling phantom audit above: **remove the button; fix the rest engine-config style.** Every confirmed wire dispositioned — no fake 200s, no new fiction:

- **EMERGENCY HALT panic button — REMOVED (operator decree).** Upstream `POST /api/control/stop` was never built at the bot (dead wire from day one — the operator's "just in case" that never came): `StatusBar.tsx` (bot page) is cut of the red button, the confirm modal, `handlePanic`, and the showConfirm/halting/haltError states; `StatusBar_R.tsx` (radar) was even deader — its confirm modal never had a trigger button wired (unreachable since birth) — removed too. HALTED display still derives ONLY from the live `/api/trading-bot` feed (`operationalState`). The always-404 `api/trading-bot/panic/` proxy route is deleted, and the stray `// Global Panic Button endpoint` comment rotting above the guardrails handler in `TradingBotHttpServer` is removed.
- **Pond-state rebuilt on real feeds** (`api/trading-bot/pond-state/route.ts` full rewrite; full as-built archived): the three phantom bot upstreams (`/api/telemetry`, `/api/transactions?limit=20`, `/api/events?limit=5`) are retired — the SAME `PondState` UI contract now composes from (1) bot `GET /api/engine/status` (live 200 → operationalState: ACTIVELY TRADING → ACTIVE_IDLE, HALTED → WARMING_UP; EXECUTING never fabricated), (2) QuestDB `transactions` (executed-swap truth, deduped newest-first; profit≠0 → strikes, profit-0 rows e.g. `MANUAL-INJECT` → splashes), and (3) QuestDB `bot_events` for `lastLedgerUpdate`; `BioluminescentPond`/`PondCanvas3D` untouched — contract unchanged, source made true.
- **`/api/xaman/pending` re-pointed to the REAL pending truth:** the proxy fetched a never-built bot route (404 every poll — the Comms pending bay sat at its empty `{pending: []}` degradation forever). The durable `XamanPayloadStore` in **trading-myxrpl** (`GET /api/manual/pending` — the SAME store the Radar HUD's `/api/manual/pending` proxy reads) is the pending truth; the route now proxies THAT and maps rows to the PayloadBay `PendingPayload` shape (id/asset/targetAsset/amount/createdAt/description derived from real payload fields — nothing invented; store entries are staged-pending by definition: the sweeper purges expired, clear-matched clears signed).
- **`POST /api/mpt/webhook` BUILT at the bot** (registry 23→24 contexts): restores the Oct-8 operator-decline loop the registry refactor dropped — signed → `mptService.clearEscalation(pairKey)`, declined → `mptService.bumpThreshold(pairKey)` (5%-rung escalation bump + `ESCALATION_CANCELLED` bot-event inside MPT), missing uuid → 400, and an unresolvable pairKey → **honest 200 no-op** `{resolved:false, action:"none", reason:"pairKey not resolvable — escalation state untouched"}` (no escalation truth touched without evidence). The dashboard `/api/xaman/webhook` callback now resolves `pairKey` FIRST — matching the Xaman callback uuid against the myxrpl pending store (`payloads[] → xamanUuid → pairKey`) — then forwards `{payloadUuid, signed, txHash, pairKey, customMeta}`; Xaman still always receives its 200 ack.

- **`mpt/recalibrate` + `wallet/cold-transfer` — proxy routes DELETED** (cancel-to-ride precedent): both dashboard proxies had ZERO UI callers (grep-verified) — unwired routes, not broken UI; the bot registry never had either route.
- **`stress-test-config` fiction — RETIRED end-to-end:** the dashboard `stress-test/` route was an in-memory overrides store that drove NOTHING upstream, and both pages fetched the WRONG path (`stress-test-config` ≠ `stress-test/`) → forever-404 — that store was never even reached; further, the LeftHudPanel stress card could never render because `<LeftHudPanel />` is mounted with only `onInjectTrade` (its `stressConfig && onStressTestChange` guard always failed). Full retirement: card + `StressTestConfig` interface + props cut from `LeftHudPanel`, state/`handleStressTestChange`/`fetchStressConfig` + 5 s poll + the `showStressTestZone` prop pass cut from `bot/page.tsx` and `radar/page.tsx`, `stress-test/` route deleted; `showStressTestZone` stays a dormant `StellarCanvas` optional prop (default false). The REAL deviation σ-gate slider lives in the same panel (persisted at the bot via `/api/engine/config`). Current-state contract tables above now agree (stress rows dropped).
- **Bonus phantom caught by the residual sweep — `POST /api/mpt` (→ bot `/api/mpt/trigger`):** the dashboard route's POST handler fetched the stale-javadoc route on :8080 (404 forever). Retired on SAFETY grounds, not just honesty: `triggerManualCheck()` would force `evaluatePositions()` concurrently with the tracker's unsynchronized poll loop (double-evaluation risk on live positions). The `POST /api/mpt` handler is deleted (zero UI callers — all three consumers GET); the route header records the reasoning; the bot `triggerManualCheck()` javadoc (:2784) is corrected honest — never built, retained unused-but-available.
- **Clock amendments (operator ruling):** all one-day-forward stamps in this file, `northstar.md`, and `RadarPage.md` (+ the `(2026-11-01 sync fix)` code comments on the 33 hardened route files) are amended to the machine-verified UTC **2026-10-31** — receipts from here on follow the machine-verified clock.
- **Live-verify ACHIEVED (2026-10-31 15:38–15:41 UTC — trading-bot + trading-dashboard restarted on operator go):** the 15:32Z jar live — `GET /api/mpt/webhook` → 405 method-gate; the honest-200 no-op + webhook probes green; the dashboard's first-hit ~12.5 s compile per new route (dev server on-demand) explained the round-one timeouts — both recorded, not faults. (Full probe transcript in the archive.)
## Changes Applied — Injection-Disarm HUD Event (2026-11-04)

- **New Events-feed type `FLIPFLOP_DISARMED_BY_INJECTION` (emerald):** a portal/manual injection on a pair cancels the engine's live armed flop — **the operator's injection always wins** (operator ruling after the 2026-11-04 MELANIA/404 double-fire: portal injection `EA2174E1…` and still-armed flop `2DC6C9C2…` executed seconds apart, the flop winning by scan cadence on the pre-injection basis). Single-file change `RightHudPanel.tsx`: new emerald case group beside `SWAP_EXECUTED`/`MANUAL_INJECTION` (operator-control moments). Drop-risk audit passed: the Events/Comms split is the `FAILURE_EVENT_RE` failure-regex (`_FAILED|_ERROR|SWAP_BLOCKED|SWAP_SKIPPED|WARNING|SHORTFALL|CAPPED|GUARDRAIL`) — the new type matches nothing, so it natively routes to the **Events** tab; `BotEvent['type']` is an open `string` so no union change was needed; the engine side carries the discipline (`rebasePending` latch — no re-arm/flop until the injected legs land as a fresh run head).
## Changes Applied — Bot StatusBar Upscale to Radar Parity (2026-11-06)

- **Bot Page `StatusBar.tsx` upscaled to Radar `StatusBar_R.tsx` text/size parity (operator ruling: Radar is the source of truth; `StatusBar_R.tsx` itself untouched).** Container `px-4 py-2 gap-4` → `px-6 py-4 min-h-[4rem] gap-6` (radar-exact class-for-class); left cluster `gap-4` → `gap-5`; connection dot `w-2.5 h-2.5 shadow-[0_0_6px]` → `w-3.5 h-3.5 shadow-[0_0_8px]`; connection label / Health label / health value / health score text `text-xs` → `text-sm`; all three `|` dividers +`text-lg` (including the bot-badge divider inside the `botPositionCount` conditional); ACTIVELY TRADING chip `text-xs px-2 py-0.5` → `text-sm px-3 py-1.5` (conditional red `bg-red-900/60/… `border`red-700` / emerald `bg-emerald-900/40/…border-emerald-700` palette byte-identical to Radar's chip); DRY RUN badge `text-[10px]` → `text-xs` (proportional one-size bump — no Radar-native DRY RUN badge exists to copy; px/py kept). **`Bot ● N` badge untouched — already at exact Radar parity** (`text-sm` gray-500 uppercase label, `w-2 h-2 bg-blue-400` pulse dot `shadow-[0_0_8px_rgba(59,130,246,0.9)]`, `text-sm` bold tabular-nums count). Zero logic/value changes: all props (`botPositionCount` conditional, `dryRun` conditional, `HALTED` conditional, `--` feed-gap rule) byte-preserved; class-only diff.
- **Verification:** in-container `npx tsc --noEmit` clean (exit 0); `GET :3000/bot` → **200** (0.6 s — dev-server on-demand compile already warm, bind-mount hot-reload carried the edit live, **no container rebuild needed**); operator visual confirm vs Radar pending.
- **Follow-up same day — top nav bar (`TopNavBar.tsx`) upscaled to Radar `TopNavBar_R.tsx` size parity (Radar untouched):** left cyan dot `w-2 h-2` → `w-3 h-3`; "MYXRPL BOT ENGINE" `text-[10px]` → `text-[18px]`; "BIOLUMINESCENT POND" `text-[8px]` → `text-[16px]`; right emerald dot `w-1.5 h-1.5` → `w-3 h-3` + glow `shadow-[0_0_4px]` → `[0_0_6px]`. Bot's own text (ENGINE vs WALLET / POND vs POND & MANUAL SWAP NODES) and colors kept — size/geometry only. Operator's follow-up go — Radar's `animate-pulse` copied onto the right dot: it is now byte-identical to `TopNavBar_R.tsx`'s (`w-3 h-3 rounded-full bg-emerald-500/60 … shadow-[0_0_6px_rgba(16,185,129,0.3)] animate-pulse`) — fully uniform with the Radar nav. Verify: tsc clean; `GET :3000/bot` → **200**.




## Changes Applied — Top-Nav Bar Label Rename (2026-11-12)

- **Operator rebrand — bot top nav (`TopNavBar.tsx` L18): "MYXRPL BOT ENGINE" → "TRADING BOT ENGINE".** Text-only swap; size/color/geometry untouched (span keeps `text-[18px] font-mono text-cyan-400/80 tracking-[0.15em] uppercase`, so the bar stays structurally byte-identical to Radar's `TopNavBar_R.tsx`). Radar's own nav was renamed the same session: "MANUAL TRADING WALLET" → "TRADING BOT ENGINE | MYXRPL BOT ENGINE" (RadarPage.md §43). Verify: in-container `npx tsc --noEmit` → exit 0; `GET :3000/bot` → 200 (bind-mount hot reload carried the text live — no container rebuild needed).


## Changes Applied — Engine Watch Book Fully Armed: WATCH ALL (17) Pass Executed, Operator-Confirmed (2026-11-12)

- **The §43 WATCH ALL pass was executed and the operator confirmed the arm live** ("I watched it go through the list, it was awesome! I just checked the bot page right hud right now and it shows all positions being watched and they look cool!") — this retires the earlier session's ambiguous arm-status record (one said the click fired; that session's closing note said it hadn't): operator confirmation + the on-record probe settle it as FIRED and DURABLE. All 17 §43 unwatched-but-seedable roster pairs (ATM-SGB, Hand-XRP, TRUMP-404, LedgerGirl-XRP, SGB-XRP, LEDGERGUY-MELANIA, 404-XRP, 404-X, LedgerGirl-XAH, TRUMP-MELANIA, X-XRP, MELANIA-XRP, 404-LEDGERGUY, TRUMP-LEDGERGUY, TRUMP-XRP, 404-XAH, BEAR-XRP) are now seeded — every seed rode its own run legs through the §23 register (anchorRatio = the run's own merged spend/delivered basis, deliveredAmount = the run's held pile — zero new capital, no injection, latest-wins re-arm, restart-durable flop staging at the run's own entry basis).
- **Post-arm probe (on record, 2026-11-12):** `GET :3000/api/amm/positions` → **137 matrix rows / 99 with principal > 0 / 69 unique canonical SRC-TGT watch keys**; `GET :3000/api/trading-bot/flipflop-status` → **41 runs / 41 unique pairKeys**; the §43 `ffeRunKey`/`ffeWatchedKeys` canonical join re-computed off the wire data (`RightHudPanel.tsx` L170–176 / L420–434 math: 40-hex byte-wise decode + alnum-strip dash keys, principal > 0 filter) ⇒ **41/41 runs watched · 0 unwatched · 0 unparseable** — right-HUD cards all light `● WATCHED` from durable matrix truth; the `◌ WATCH ALL (n)` header button auto-hides at zero remaining `armAllTargets` by construction (no `◌ NO WATCH` dots remain).
- **Docs-only pass:** zero code change, no rebuild; §26 gate not re-run (no source touched). Mirrors: `../radar/RadarPage.md` §45; northstar footer stamp trued ("so one WATCH ALL pass ≈ full coverage" → full coverage achieved).
