# Bot Page — Complete Blueprint

**Document Status:** PRODUCTION ACTIVE
**Last Updated:** 2026-11-04 (Right-HUD deduplication + polish — operator ruling: the legacy MPT canonical-fold list was a DUPLICATE active-positions list with an orphaned card-click swap chain; deleted the `sortedOpportunities`/`enriched` join, the `canonicalPairs` fold render, `selectedOpportunity` + `OpportunityDetailPanel`, and the hold-3s `executeSwap` reverse-swap path — single file `RightHudPanel.tsx`, 1629 → 1015 lines, +205/−645, commit `d5fe627`, sibling dirty monorepo files not swept in; **Engine Watch Book is THE single active-positions list; the ⚡ Injection Portal is the sole swap surface — no card-click swap path exists; do not re-add one unless asked**; same commit: action-first card sort (ARMED → WATCHING → PARKED, profit-led inside tiers), shared `UnifiedPositionCard` skeleton with `#N` chips + BOTH-asset titles + single gross % chip (redundant `+x.x%` echo removed) + ARM LINE row, emerald-ARMED / sky-blue-WATCHING glow chips, watch-book comments rewritten in-code; verified `/bot` → 200, engine `ACTIVELY TRADING`, stream age 1 s); prior: 2026-10-25 (Right-HUD engine watch-book re-source — the /bot right-HUD 🎯 tab now leads with **ACTIVE POSITIONS — ENGINE WATCH BOOK**: one card per FlipFlopEvaluator live run from the SAME `flipflop-status` poll as the Outer Ring, deduped by `pairKey` in API order ⇒ count/names/arm semantics ≡ ring nodes by construction; cards carry ARMED/WATCHING/PARKED chips (PARKED = unpriced `ratio ≤ 0`, mirrors the ring feed-gap guard), engine gross % vs the live `minProfitLock` arm line (+20.0%) with Δ-to-arm, and PILE / SPENT LEG / SWAP-BACK strips incl. peak + pullback; drift receipt quantified pre-edit — engine 27 runs · 0 armed vs MPT book 32 settled legacy rows, divergent membership (`#TRUMP→X`, `LEDGERGIRL→404`, `MELANIA→404`, `BEAR→404`, `XRP→MELANIA` engine-only) — ruling: **engine truth drives the Outer Ring + the right-HUD active-positions list; MPT drives only the pairs fold + seeding strip**; single-file change `RightHudPanel.tsx`, `flipFlopStatus` prop was already passed, zero new polling/fetches; prior: Build-context slim-down: `trading-dashboard/.dockerignore` — node_modules/.next/.git/logs excluded; context 91.4 MB → 10.87 kB, image 2.8 GB → 419.8 MB, rebuild ~30 s; runtime untouched — deps from the cached npm-install layer + `-V` volume reseed, bind-mounted src hot-reload intact, `/` `/bot` `/radar` → 200, flipflop-status 27 positions post-recreate; prior: Watch-Book Ring Re-Source — operator ruling "the nodes are the actual active positions of the bot": the outer ring is now ONE node per position the FlipFlopEvaluator engine ACTIVELY watches from `flipflop-status` — engine truth only, MPT feed drives ONLY the right-HUD; hover chips pop the current swap position; drawer SWAP-BACK TARGET + THRESHOLD read the LIVE `minProfitLock`; prior: Radar-parity position details — node drawer re-cut to the Radar row set: LATEST POSITION / REVERSE POSITION / SWAP-BACK TARGET / PEAK HEAP ruler, hover chips now carry the pile legs, Tracked-Position rows gained the radar §24 card box; prior: Build gate armed — ESLint on the Base preset with `react-hooks/exhaustive-deps` as an error gate + `tsc --noEmit` pre-flight before every rebuild; prior: Outer-Ring FFE Re-Source — outer node ring now one node per live FlipFlop watch position from `/api/trading-bot/flipflop-status`, radial PnL gauge · glide animation · ring color uniqueness)

### 2026-11-04 — Right-HUD Deduplication: Engine Watch Book Is THE Single Active-Positions List + Injection Portal Is the Sole Swap Surface
**Status:** ✅ SHIPPED — commit `d5fe627`, exactly 1 file (`RightHudPanel.tsx`, +205/−645, 1629 → 1015 lines)

- **Operator ruling (2026-11-04):** the 🎯 tab was rendering TWO active-positions lists on one screen — the **Engine Watch Book** (engine truth, added 2026-10-25) vs the **legacy MPT canonical-fold list** (the 2026-10-07 "canonical single-listing fold": MPT rows collapsed into one unordered-pair listing with head row + `folded` legacy/dust orientation chips). The fold duplicated the watch book while carrying a THIRD list's membership logic, and its card-click chain (`selectedOpportunity` → `OpportunityDetailPanel` → hold-3s → `executeSwap`) was the only pre-portal swap surface. Ruling: the fold is a duplicate — remove it and its orphaned click-chain.
- **Deleted, all in `trading-dashboard/src/components/RightHudPanel.tsx`:** the `sortedOpportunities` + `enrichedOpportunities` memos (FFE-joined sort/enrich pipeline), the `canonicalPairs` fold memo + its render loop (head rows + `folded: n …` chips), the `selectedOpportunity` state, the `OpportunityDetailPanel` drawer component, and the hold-3s reverse-swap `executeSwap` path. Net −440 lines off the HUD.
- **Behavioral contract (do not regress):** **Engine Watch Book is the single active-positions list; the ⚡ Injection Portal is the sole swap surface — no card-click swap path exists anymore. Do not re-add one unless asked.** The source-of-truth split stands: engine `flipflop-status` truth → Outer Ring + Watch Book; MPT book → Tracked MPT Positions context strip + seeding coverage only.
- **Same-commit HUD polish (2026-11-04 operator rulings — the +205):** action-first sort on `enginePositions` — ARMED (the flop swap is crossable NOW) tops the list, WATCHING queues behind, PARKED sinks; profit-leads inside each tier. New shared `UnifiedPositionCard` skeleton formats every active-position card identically: `#N` identity chip, BOTH-asset title `AA/BB` (r-addresses hidden) with the live gross % chip beside it, rows reading top-to-bottom as the flop story — SWAPPED IN / HELD NOW (+ XRP-equiv) / SWAP-BACK (+ peak · pullback) / ARM LINE (`+20.0% · Δ ±x.x%`, hidden when no engine join). Attention hierarchy: `◆ ARMED` glows emerald (swap-back crossable NOW), WATCHING glows sky-blue (held + monitored, below the arm line), PARKED stays slate. Redundant `+x.x%` echo removed — gross renders exactly once per card (the title chip). Watch-book comments rewritten: ring-parity rationale + the removal date now live in the code itself.
- **No data/prop change:** still the ONE `flipflop-status` poll (prop pass, zero new polling/fetches); tab bar, InjectionModal flow, Outer Ring, QuestDB feeds all untouched.
- **Verification:** `docker compose build trading-dashboard` → exit 0 in seconds (service bind-mounts `./trading-dashboard:/app` onto a live Next dev server — image rebuilds are near-instant); recreated with `docker compose up -d --no-deps trading-dashboard` (questdb/rippled/ollama untouched); gates — `/bot` → 200, engine status `ACTIVELY TRADING`, flipflop stream age 1 s; `git status` shows exactly the one committed file clean — sibling dirty monorepo files deliberately not swept into the commit.
- **Files:** commit `d5fe627` — `trading-dashboard/src/components/RightHudPanel.tsx`; this document (`BotPage.md`) updated alongside.

### 2026-10-25 — Right HUD Active Positions = Engine Watch Book (ring-parity re-source)
**Status:** ✅ SHIPPED

- Drift receipt quantified live before the edit: `flipflop-status` (ring source) = **27 runs, 0 armed, minProfitLock 1.20**; `/api/mpt` book + `mpt-state` (then-HUD source) = **32 settled legacy MPT rows**. Membership sets diverge — engine-only runs include `#TRUMP→X`, `LEDGERGIRL→404`, `MELANIA→404`, `BEAR→404`, `XRP→MELANIA` (legacy probes/dust rows the tracker carries that the engine already resolved, plus engine runs the tracker never opened). HUD count/names could never match the ring from MPT data.
- Fix (single file, `src/components/RightHudPanel.tsx`): `flipFlopStatus` was ALREADY a prop (bot/page.tsx prop pass) — zero new polling/fetches. New `enginePositions` memo mirrors the ring's `seenRingIds` dedup (trim pairKey, reject empties, keep API order) ⇒ HUD rows ≡ ring nodes by construction (27/27).
- New default-tab lead section **◆ ACTIVE POSITIONS — ENGINE WATCH BOOK**: header `{n} nodes · {armed} ARMED` + `arm at +{(minProfitLock−1)×100}%`; per card — ARMED (emerald) / WATCHING (zinc) / PARKED (slate, `ratio ≤ 0` unpriced, mirrors the ring's feed-gap guard), engine identity (`pairKey`) for by-eye ring diffing, route + run count, gross % (unpriced ⇒ honest `unpriced`, never a −100% illusion), Δ-to-arm, and the ENGINE RUN box: PILE (recv + heldXrpValue ≈) / SPENT LEG / SWAP-BACK (reverse est. + peak ratio + pullback%).
- MPT pairs fold + injection portal untouched below (retitled context only); tab gate widened to render on engine rows alone if the MPT book were ever empty; no execution-flow changes.
- Files: `src/components/RightHudPanel.tsx`, `src/app/bot/BotPage.md`

### 2026-10-04 — CAPPED vs SHORTFALL Label Split (phase 2)
**Status:** ✅ SHIPPED (0.5 XRP spend-cap era)

- `FlipFlopEvaluator` now emits `FLIPFLOP_CAPPED` when the flop spend cap trims the input (policy pacing — WARN in Comms via `FAILURE_EVENT_RE`), while `FLIPFLOP_SHORTFALL` remains reserved for genuine partial holdings (`balance < recorded recvAmount`)
- `FAILURE_EVENT_RE` gains `CAPPED` (matching rows keep routing to Comms; historical `SHORTFALL` rows keep routing via the unchanged literal — no data migration)
- Phase-3 count reconciliation (Oct 4, 2026): all 307 historical `FLIPFLOP_SHORTFALL` rows predate the phase-2 jar — one pre-boot window 22:06:46–23:03:08Z (~11 s scan cadence); `FLIPFLOP_CAPPED` = 0 until the first post-boot cap-trimmed flop fires; historical rows stay `SHORTFALL`-labeled (no data migration). Lifetime: `FLIPFLOP_FLOP_FAILED` 55,005 · `DUST_SKIPPED` 160 · `ESCALATION_EXIT_SUPPRESSED` 66 · `SWAP_SKIPPED` 52 · `FLIPFLOP_ARMED` 38 · `PEAK_REVERSAL` 12 — and log-line greps never equal SQL counts by design (per-scan FlipFlop emission vs 60 s throttled TES failure-class rows)
- Files: `src/app/bot/page.tsx` (regex), trading-bot `FlipFlopEvaluator.java` + `trading-bot.md`

### 2026-10-04 — Right HUD Events/Comms Tabs Wired to Live QuestDB bot_events
## Change Log (Latest)

### 2026-10-26 — Readability Pass (+1px HUD/Popup Ladder) + Bottom-Bar "Bot ● 27" Engine-True Badge
**Status:** ✅ SHIPPED & LIVE (dashboard-only, `npm run dev` hot-reload — no rebuild; in-container `tsc --noEmit` EXIT=0, `npm run lint` → "✔ No ESLint warnings or errors"; `/bot` + `/radar` → 200; flipflop-status 27 rows = **27 unique pairKey**)

- **Trigger:** operator ask — "Now let's look at the Bot page. Let's increase the font sizes in the left and right huds and the (click) pop up tiles. Let's also add the Bot (blue dot) 27 — the bot's active positions — to the bottom bar."
- **Change 1 (font ladder, class-only, ~150 spots):** flat **+1px single-pass bump** of every arbitrary micro size — `LeftHudPanel.tsx` (7→8, 8→9, 9→10, 10→11; 30 spots), `RightHudPanel.tsx` (6→7, 7→8, 8→9, 9→10, 10→11, 11→12; 92 spots), `InjectionModal.tsx` (6→7 … 10→11; 22), `ForceExitModal.tsx` (10→11; 1), and `bot/page.tsx`'s node-click NODE DETAIL tile + both collapsed-drawer rail labels (8→9, 9→10, 10→11 ×2, 11→12; 5). Zero markup/prop/logic changes; drawer widths unchanged (`w-80`/`w-96`, tile `max-w-72`) — existing `truncate` guards absorb the extra width. Applied via one-pass `perl s/text-\[(\d+)px\]/{+1}/ge` (no 9→10→11 cascade). Radar's `_R` panels untouched (this page's siblings only).
- **Change 2 (`bot/page.tsx` + `StatusBar.tsx` — bottom-bar badge):** new `botNodeCount` memo (Radar page.tsx :506–514 dedupe verbatim): feed-gap-honest (null until `flipflop-status` lands) unique non-empty `pairKey` set over `flipFlopStatus.positions` — the **engine-true TOP-circle watch book** (same dedupe as the botNodes ring builder), NOT the narrower MPT_RPN `/api/mpt` 12-row count. `StatusBar` gained optional `botPositionCount?: number | null`; its center cluster now renders the **`BOT ● N`** badge in exact Radar `StatusBar_R` parity (gray `Bot` label, pulsing `bg-blue-400` glow dot `shadow-[0_0_8px_rgba(59,130,246,0.9)]`, bold blue `tabular-nums` `text-sm` count, hover title "Bot engine active watch book (FlipFlopEvaluator) — the bot's active positions") before the existing Last Ping stat (retired later the same day — Change 3). `--` until the feed lands, never a fake number; prop omitted → badge never renders (bare `<StatusBar />` stays legal). Call site: `<StatusBar botPositionCount={botNodeCount} />`.
- **Change 3 (follow-on, same day — `StatusBar.tsx`):** operator ruling on the live bar — "let's get rid of this text" (the `Last Ping: 11:26:47 (25m ago)` block). Removed outright: the center cluster is now the **`BOT ● N`** badge alone (its trailing `|` divider dropped with the stat), the dead `formatTimestamp`/`formatUptime` helpers + `lastPing` field retired from the local `EngineStatus` interface, and radar `StatusBar_R`'s long-orphaned twins — dead since the radar §28 per-book-badge rewrite made that bar badges-only — retired too (zero UI change on `/radar`; both twins stay symmetric). The stream-liveness glance remains owned by the left cluster's Connection/Health pair and the engine HUD; the `/api/trading-bot` payload still carries `lastPing` — only the bottom-bar consumer dropped it. Verified: in-container `tsc --noEmit` **EXIT=0**, `npm run lint` → **✔ No ESLint warnings or errors**, `/bot` + `/radar` → **200**, served `/bot` HTML greps `Last Ping` = **0** while the badge hover title is still served. (Location superseded still this session — the badge moved to the bar's far-right edge — Change 4.)
- **Change 4 (follow-on, same session — `StatusBar.tsx`):** operator ruling on the live bar — "move the Bot (blue dot) 27 to the right all the way". The **`Bot ● N`** badge left the center slot — which Change 3's Last Ping removal had already emptied — and is now the bar's **last element**: the right cluster renders `[DRY RUN?] [EMERGENCY HALT] | [Bot ● 27]`, with the house `|` divider (the left cluster's `text-gray-700` style) reintroduced inside the `botPositionCount !== undefined` guard so a bare `<StatusBar />` still renders no divider; the now-empty center cluster div is deleted and the root bar is a plain two-child `justify-between` spread (left cluster ↔ right cluster). Zero data/prop change on the badge itself: same `botNodeCount` feed (§6.13 — unique `pairKey` FFE dedupe), same Radar-parity internals (gray label, pulsing `bg-blue-400` glow dot, bold blue `tabular-nums` count), same `--` feed-gap honesty, same hover title; radar bar untouched (its `MANUAL ● 20 | BOT ● 27` pair stays center). Verified: in-container `npx tsc --noEmit` → **exit 0**; `npm run lint` → **✔ No ESLint warnings or errors**; `/bot` + `/radar` → **200** (hot-reload, no rebuild); served `/bot` HTML: `Last Ping` greps **0**, badge hover title served exactly once and **after** the `EMERGENCY HALT` markup (byte offsets 7323 HALT < 7428 badge, divider between).
- **Receipts:** northstar.md §4.6 bullet appended + tsc-cache-untracked bullet; this file §6.13 added + §11 rewritten ("Receives no props" → prop'ed badge) + §11 amended (Last Ping retired — Change 3) + §11 re-amended (badge moved to the bar's far-right edge — Change 4).

### 2026-10-25 — Build-Context Slim-Down: `.dockerignore` Added (Context 91.4 MB → 10.87 kB)
**Status:** ✅ SHIPPED & LIVE (build hygiene only — page behavior unchanged; no source file touched → §26 lint/tsc gate n/a)

- **Trigger:** operator loose-end sweep found `trading-dashboard/.dockerignore` did not exist — every build shipped the whole folder as context (`node_modules` 685 MB + `.next` 206 MB vs real source `src` 2 MB + `public` 1 MB; prior build log: `transferring context: 91.4MB`).
- **Change (`.dockerignore`):** `node_modules`, `.next`, `.git`, `.gitignore`, `npm-debug.log*`, `yarn-error.log*`, `*.log`, `.DS_Store` excluded; `package*.json`, `src/`, `public/` stay in context (Dockerfile COPY paths intact). Runtime safety: whole folder bind-mounts over `/app`, container deps live in the anonymous `/app/node_modules` volume seeded from the **cached `npm install` layer** (`package-lock.json` pins the tree — zero drift), `.next` is `next dev`-generated.
- **First-payoff rebuild receipt:** recreated with `up -d --build -V trading-dashboard` per the 2026-10-25 Build-Gate volume-pitfall rule → context transfer 91.4 MB → **10.87 kB**; image `sha256:3ffb7f2940d0` **419.8 MB** (was `705a2e14be6d` 2.8 GB); wall **30 s**; `/` `/bot` `/radar` → 200, engine `ACTIVELY TRADING` healthScore 100, `flipflop-status` enabled/running `minProfitLock=1.2` **27 positions = 27 ring nodes** post-recreate (1:1 node-per-position parity holds after the rebuild).

### 2026-10-25 — Watch-Book Ring Re-Source: Nodes ARE the Bot's Active Watch Positions + Live-Threshold Drawer
**Status:** ✅ SHIPPED & LIVE (dashboard-only, `npm run dev` hot-reload; src + docs bind-mounted — no rebuild; in-container `tsc --noEmit` EXIT=0; GET 200 on `/bot`, `/radar`, `/`)

- **Trigger:** operator ruling: "We want the nodes to be the actual active positions of the bot. We use the manual injection portal to inject NEW active swap positions into the bot (they join the pile) and they also become active in the positions the bot is watching... when I hover my mouse over any of the nodes (the actual positions), the text will pop up with the current position of that node (swap position). The bot then watches the active positions and auto swaps when we are over the 20% threshold... by itself going forward."
- **Change (`src/app/bot/page.tsx` — outer ring re-source):** the `mptPositions`-driven ring block (formerly :912–1151, MPT rows + FFE PnL join) is replaced by an FFE-native watch-book block: one node per `flipFlopStatus.positions` row — the FlipFlopEvaluator's sole-autonomous-swap engine's live book. `botNodes` memo deps drop `mptPositions` → `[ammBalances, mptStates, flipFlopStatus]` (mptData/mptPositions fetches remain for RightHudPanel only). Lifecycle comment documents the portal flow: inject → sign → execute → pile join → SwapHistoryService dual-write → FFE run opens ⇒ node appears on next poll; flop executed or dust-retired ⇒ run leaves the book ⇒ node gone. Node internals: id `ffe-ring-${pairKey}` (pairKey dedup guard), `circle: 'bot-ring'` (drawer + chip branches unchanged), label = `ffeCurKey(runRecvCurrency)` held leg, `pnlOrbitRadius()` gauge + unique/bucket ring-color machinery unchanged, degenerate `ratio ≤ 0` rows park slate at breakeven, **ARMED rows force `active` breathing** (imminent auto-swaps), metadata fully FFE-native: `direction`/`engineState` = `ARMED`|`WATCHING`, per-held-unit `entryPriceXrp` = runSpent/runRecv and `currentPriceXrp` = reverse/runRecv, real `peakRatio`/`pullbackFromPeak`, `profitThresholdCrossed` = `armed`, plus the legs the drawer/chip consume. `ffeLegKey` + `FfeRun` type removed (MPT join retired); `ffeCurKey` kept and module header re-worded.
- **Hover = the node's current position (zero new hover code):** the pre-existing `showHoverChip` + `botRingChipSubtitle`/`botRingChipDetail` stack consumed the run legs at node build — hovering a ring node pops the headline (`ARMED · +34.2%`) plus `LATEST 20,000 XRP → 1.25M SGB` / `REVERSE 24,500 XRP (+22.50%)` glance lines: the current swap position of that node.
- **Change (drawer):** `SWAP-BACK TARGET` bar now computes from the ENGINE's live `minProfitLock` (`armLock = flipFlopStatus.minProfitLock`, 1.2 fallback; `flipFlopStatus` added to the `detailRows` `react-hooks/exhaustive-deps` gate), label renders the live percent; `THRESHOLD` row re-worded for FFE semantics: `CROSSED · AUTO-FLOP PENDING` when armed, `WATCHING · ARM AT +20%` (live) otherwise; `FFE RUN` row now `×N SWAPS · LIVE` (the node IS the run — no more "MATCHED").
- **Engine truth (verified from source):** `FlipFlopEvaluator.java` — arms at `ratio >= MIN_PROFIT_LOCK` (env `FLIPFLOP_MIN_PROFIT_LOCK`, production 1.20 = +20% gross; code default 1.25), flops on the `PEAK_PULLBACK_THRESHOLD` pullback (env, default 5%); status serializes both live (`minProfitLock`/`peakPullbackThreshold`) — the UI never hardcodes the 20%.

### 2026-10-25 — Radar-Parity Position Details: Drawer Re-Cut (Latest/Reverse/Swap-Back + Heap Ruler) + Hover-Chip Detail Lines + Tracked-Positions Cards
**Status:** ✅ SHIPPED & LIVE (dashboard-only, `npm run dev` hot-reload; src + docs bind-mounted — no rebuild)

- **Trigger:** operator compared this page's active-position surfaces against the Radar NODE DETAIL drawer for the `404/SGB` manual-ring node — `LATEST POSITION 118000000 404 → 10009.21 SGB`, `REVERSE POSITION 114018191.25 404 (-3.37%)`, `SWAP-BACK TARGET ≥ 141600000 404 (+20%) · -19.5%` — and ruled: identical details in the node drawer, the same legs on hover, and the same details in the Active positions list. (The Oct-25-morning drawer port had shipped FFE vocabulary — `ENTRY SPENT / HELD RECEIVED / HELD XRP VALUE / REVERSE LEG / REVERSE BASIS` — plus `ENGINE`/`WALLET`/`SIZE` rows; this ruling retires those for Radar's exact row set.)
- **Change (`src/app/bot/page.tsx` — drawer + node metadata):**
  - Ring-node metadata gains resolved latest-swap legs — `latestRecvAmount / latestSpentAmount / latestSourceAsset / latestReverseAmount` — resolved once in the `botNodes` memo: **FFE flop-back run legs first** (the engine's live truth, priced even when the MPT feed gap-parks), else the MPT tracker legs (`pos.recv_amount/spent_amount` from `/api/mpt`, full-pile-reset ruling 2026-10-24). REVERSE = `recv ÷ current` on the MPT path (radar-exact); an aligned FFE run ships its own live-quote `reverseAmount`.
  - Drawer rows (bot ring) now render Radar parity: `PAIR` (label/value form, `404 → SGB`), `DIRECTION` (radar's fallback chain `direction ?? engineState ?? 'ACTIVE'` + engine-state tone), `ENTRY (XRP)`, `CURRENT (XRP)`, `P&L` (priced-aware PARKED guard — `fmtPnlCell` gained the `priced` param), `PNL SRC` (own row), `BALANCE` (renamed from SIZE), `FFE RUN ×N MATCHED` (kept, radar-bot-top style), `LATEST POSITION`, `REVERSE POSITION`, `SWAP-BACK TARGET`, `PEAK HEAP` (`×mult · pile +X%` when ledger legs recorded) / `PEAK RATIO` (legacy), `PULLBACK` (×100 — the §24 scale fix now bot-side too), `THRESHOLD` (`CROSSED` / `ARMED`). `ENGINE`, `WALLET`, `SIZE` and the five FFE leg rows retired. AMM-core block unchanged (PARTITION / BALANCE / XRP-EQUIVALENT), now including radar-parity `ENGINE`.
- **Change (`src/components/StellarCanvas.tsx` — shared, opt-in):** new `chipDetailOf?: (node) => string[] | null` prop renders a stacked pre-line detail block under the hover chip (bordered zinc block, one line per entry); resolved through `chipDetailOfRef` refreshed in the `[nodes]` sync effect — the §21/§23 stale-closure hardening pattern. Default off: matrix page unchanged; radar page unchanged (its §23 chip subtitle is an operator ruling — can opt in later on request).
- **Bot page hover wiring:** `showHoverChip={true}` + `chipSubtitleOf={botRingChipSubtitle}` (radar-parity `direction · state · P&L` — PARKED-guarded) + `chipDetailOf={botRingChipDetail}` — ring nodes hover as `LATEST 118000000 404 → 10009.21 SGB` / `REVERSE 114018191.25 404 (-3.37%)`; AMM cores keep their family tag.
- **Change (`src/components/RightHudPanel.tsx` — Active positions list):** each Tracked-Position row gained the Radar §24 card box — `Latest Position` / `Reverse position` / `Swap-back target` with identical labels and math. Legs: orientation-matched FFE join first (the run's RECEIVED leg must equal the row's held pile — an inverse row keeps its own tracker legs), else the row's own MPT tracker legs; `reverse = recv ÷ current`; box gated on `latestRecv > 0` so legacy no-pile rows stay clean one-liners. `TrackedMptPosition` typed up with `issuer / target_issuer / recv_amount / spent_amount` for the join. PARKED rows and percentages stay honest (no fake −100%).
- **Verification (2026-10-25, §26 gate):** container `npm run lint` → `✔ No ESLint warnings or errors`; `npx tsc --noEmit` → exit 0; `/bot` → 200, `/radar` → 200 (shared-canvas regression), `/` → 200. Hot-reload only — no rebuild.

### 2026-10-25 — Build Gate Armed: ESLint + tsc Pre-Flight Before Every Rebuild
**Status:** ✅ SHIPPED & LIVE (image rebuilt on a renewed `-V` volume; gate proven self-consistent inside the container)

- **ESLint armed (zero behavior change):** trading-dashboard stood up ESLint on the Base preset (`next/core-web-vitals` via `.eslintrc.json`; `npm run lint` = `next lint`) with `react-hooks/exhaustive-deps` at **error** severity — the build gate — while cosmetic Next rules remain **warnings**. Remediation lint-true'd `InjectionModal.tsx` (this page's injection funnel — the QR preview `<img>` carries a targeted `@next/next/no-img-element` annotation), `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/gev/page.tsx`, and `src/components/RadarCanvas3D.tsx`; the intentional mount-once hook contracts (StellarCanvas/MatrixMesh/LeftHudPanel effects) keep their scoped disable annotations.
- **Operating rule going forward (project-wide — also recorded in `northstar.md` §6 Holodeck build-gate bullet + `RadarPage.md` §26):** every future change passes `npm run lint` + `npx tsc --noEmit` BEFORE any rebuild — that two-line pre-flight covers every correctness class the earlier sessions had to audit by hand. Only `react-hooks/exhaustive-deps` fails builds; cosmetic Next rules stay warnings.
- **Verification (2026-10-25):** image rebuilt clean (`docker-containers-trading-dashboard:latest`, npm-install layer ~143 s, zero errors); in-container `npm run lint` → `✔ No ESLint warnings or errors`; `tsc --noEmit` exit 0; all five routes `/ /bot /radar /gev /matrix` → 200. **Volume pitfall closed:** plain `docker compose up -d` reused the stale anonymous `/app/node_modules` volume (shadowing the newly-baked ESLint packages while the container sat on the new image) — dependency-adding rebuilds MUST recreate with `docker compose up -d -V trading-dashboard` (stale `50449e0e…` → fresh `4d807386…`).

### 2026-10-18 — Outer-Ring FFE Re-Source: Live FlipFlop Watch Positions + Radial PnL Gauge
**Status:** ✅ SHIPPED & LIVE (trading-bot pile-truth jar re-deploy verified same session)

- `bot/page.tsx` `botNodes` **outer ring re-sourced from `flipFlopStatus.positions`** (GET `/api/trading-bot/flipflop-status`, 5s poll) — **one node per live meme-to-meme swap position the engine is tracking**; the `mptData` reverse-swap node block is retired from the ring (the `mptData` fetch is retained — still feeds the right-HUD `mptSummary`). Memo deps now `[ammBalances, mptStates, flipFlopStatus]`.
- **Radial PnL gauge:** node orbit radius encodes the held leg's gross profit — `4.5 − 0.02 × grossProfitPercent` clamped **[2.5, 6.5]** (≥+100% pulls to dia 2.5, breakeven ~4.5, ≤−100% pushes to 6.5). All ring nodes render at fixed size `0.35`, `y = 0` (orbital plane — the altitude block's dead `pos.xrp_equivalent` MPT reference was removed).
- **Color mode — deterministic-pin test toggle (2026-10-18, operator request):** `RING_PNL_BUCKET_COLORS: boolean = false` (module const in `page.tsx`) pins every ring node to its deterministic `getCurrencyColor()` currency color in `visualState` `'idle'` — no tint/pulse, always (StellarCanvas lerps node color toward the state palette for active/alert/critical, so `idle` is required for a pure-color read). The PnL bucket vocabulary (≥+100% white `#ffffff` apex · ≥+25% emerald `#00ff88` · positive = currency color · >−25% amber `#ff8800` · ≤−25% tactical red `#ff4444` + matching `visualState`) stays fully coded behind the toggle — flip it to `true` to restore.
- **2026-10-20 — Outer-ring MPT parity re-source (operator parity ruling):** `botNodes` outer ring re-sourced from `flipFlopStatus.positions` back to the Java MPT table via `GET /api/mpt` — **one node per ACTIVE tracked swap position**, node-for-node identical to the Radar bottom circle: inject → sign → execute → `recordInjectedSwap` ⇒ node appears on the next poll, exit/retire ⇒ node gone. Held-leg symbol = `target_asset` (falls back to `asset`); unpriced feed-gap rows (`currentPrice: 0.0`) park at the breakeven orbit in neutral slate `idle` — never painted as −100% losses. `flipFlopStatus` fetch retained (feeds RightHudPanel FROZEN/LIVE + coverage gauges; also feeds the ring PnL join per the re-source bullet below); memo deps now `[ammBalances, mptStates, mptData, flipFlopStatus]`.
- **2026-10-20 — Ring PnL re-source to FFE flop-back (operator ruling, third pass):** the radial PnL input for ring nodes is no longer the MPT row's `pnl_pct` — for rows with an issuer-qualified match in the FFE flop-back table (`flipFlopStatus.positions`, joined in BOTH orientations via the mirrored RightHudPanel helpers `ffeCurKey`/`ffeLegKey` at module level in page.tsx) it is now the flop-back run's `grossProfitPercent`: the IN→HOLDING swap position (entry price vs current price) — ring placement mirrors the HUD's existing MPT↔FFE join. Acceptance is head-orientation-guarded (the row's held leg `target_asset`/`target_issuer` must equal the run's `runRecvCurrency`/`runRecvIssuer` — inverse rows never borrow the opposite pile's PnL) and degenerate runs (`ratio ≤ 0`, unpriced-feed artifact) never re-source; unmatched rows keep the MPT `pnl_pct` fallback basis. Node metadata gains `pnlSource` (`ffe-flop-back` | `mpt-pnl-pct`), `ffeMatched` + run fields (`runSwapCount`, `runSpentAmount/Currency`, `runRecvAmount`, `heldXrpValue`, `reverseAmount/Currency`, per-held-unit entry price = spent/recv and current price = reverse/recv), and `priced` = `ffeMatched || !isUnpriced`. The parked-slate unpriced guard is unchanged for unmatched rows but now gated `!ffeMatched && isUnpriced && RING_PNL_BUCKET_COLORS` so an FFE-priced row with dead MPT prices is never slated. Radius formula untouched (`4.5 − 0.02 × grossProfitPercent`, clamp [2.5, 6.5]).
- **2026-10-20 — Wallet-attribution truth pass (Option B):** the ring node's `wallet` metadata is no longer a static placeholder — it is the per-position book from the Java MPT (`pos.wallet ?? 'MPT_RPN (legacy lock)'`, where `book` = the wallet whose keys executed the position's LATEST leg: `MPT_RPN` bot / `TRADING_WALLET` operator manual portal). `/api/mpt` maps `book`/`walletAddress` through as `wallet`/`wallet_address`; `MptPosition` gains optional `wallet`/`wallet_address`. Node ids unchanged (`mpt-ring-${pair_key}`). In-container `tsc --noEmit` EXIT=0.
- **2026-10-20 — Wallet-wall filter (operator ruling, second pass):** the outer ring now renders ONLY bot-book rows — `(p.wallet ?? 'MPT_RPN (legacy lock)') !== 'TRADING_WALLET'` — so the Bot page is the trading-bot's EXCLUSIVE canvas: manual-adopted pairs are excluded here (they live on the Radar BOTTOM circle; under the previous unfiltered parity ruling they would have leaked onto this page). The identical-instrument pairing is now Bot page ring ↔ Radar TOP circle (both bot book — ids distinct per page: `mpt-ring-` vs `mpt-bot-`); Radar BOTTOM circle = manual book. flipflop-status fetch + right-HUD FROZEN/LIVE + coverage gauges untouched.
- **Ring color uniqueness (2026-10-18, operator request):** the held-leg symbol repeats across runs (multiple pairs can sit in the same currency) and two different symbols can FNV-hash to identical HSL bands — both produced exact duplicate ring colors. With the toggle `false`, ring colors now resolve through `resolveUniqueRingColor()` (module-level helper in `page.tsx`): the first occurrence of a color keeps the pure `getCurrencyColor()` value; every collision rotates its hue +45° (same sat/lightness band via `getCurrencyColorHSL`, new import) until the color string is unused, with a lightness-step fallback for the unreachable fully-saturated case. Deterministic per render pass; bucket mode (`true`) is untouched.
- **Identity:** node id `ff-${pairKey}` where `pairKey` = `spentC-issuer→recvC-issuer`; label = held-leg symbol (`runRecvCurrency`, hex-normalized via `normalizeCurrency`, e.g. `404` / `XAH`); metadata carries `armed / ratio / peakRatio / pullbackFromPeak / runSwapCount / heldXrpValue / runSpentCurrency / runRecvCurrency`.
- **Glide animation (StellarCanvas):** shared lerped glide (factor 0.08/frame — nodes drift to refreshed targets instead of teleporting on each 5s poll), a glide-carry-over map so positions keep their visual position through mesh removal/rebuild, and a prune pass dropping carry-over entries for nodes that no longer exist. No-op unless a target actually moved.
- **Truthful by construction:** an unreachable bot or zero tracked positions renders an empty ring — no mock ring nodes. Radar page untouched (still MPT/`asset_rotation_matrix`).
- Files: `src/app/bot/page.tsx` (ring source, radial gauge, ids/colors/metadata, memo deps), `src/components/StellarCanvas.tsx` (glide lerp + carry-over + prune)

### 2026-10-08 — MPT Clean-Slate Boot Re-Anchor (uniform legacy pass — operator option b)
**Status:** ✅ DEPLOYED & VERIFIED (jar #8 rebuilt 16:54; trading-bot restarted 16:56:25 — 4 seeded rows re-anchored live at 16:56:35, phantoms dead, 0 SEVERE since restart, freeze latch clear, engine ACTIVELY TRADING / health 100 / flipflop 200)

- ✅ **What:** every boot, ALL rows seeded from the jar-static `mpt_positions_bootstrap.txt` re-anchor to the live oracle ratio on the first evaluated cycle with a price — INFO `BOOTSTRAP RE-ANCHOR (clean slate)` + `BOOTSTRAP_RE_ANCHORED` bot_event per pair, PnL/peak/escalation reset. The ±1000× guard cannot catch ×57-class staleness, so the sub-guard phantom family dies structurally: ATM/SGB +5617% (entry ×57.3) now reads `entry == live oracle (0.0076300891)`, `pnl +0.000`, never arms falsely; SGB/404, XAH/404, ATM/404 ride the same clean-slate path and the per-boot `UNIT-SCALE ANOMALY` warnings are gone (the guard itself remains as belt-and-braces).
- ✅ **Pending-set self-heal:** pairs the oracle cannot price yet (15 of 19 this boot — token/token legs this node has no quotes for) stay pending and retry every cycle at zero cost; they keep the pre-existing price-0 / −100% DRAWDOWN display (confirmed in QuestDB history **pre-deploy** at 16:53–16:54 — not a regression) and re-anchor the moment their pool prices.
- ✅ **Truth is never re-based:** injections (`registerPosition`, `registerOrUpdateTacticalPosition` spawn + merge branches, `reorientMirroredPosition`) and flop-sync (`syncFromFlipFlop`) clear `legacyBootstrap` and drop the pair from the pending set, so an executed entry delivered mid-boot (e.g. the SGB→LEDGERGUY inject) survives every later cycle/merge and is never stomped by the pass.
- Files: `trading-bot/src/main/java/ManualPositionTrackerService.java` (PositionState.legacyBootstrap flag, pendingLegacyReanchor pending set + boot counters, clean-slate pass in updatePositionPnl before PnL math, five truth-exclusion hooks, class-doc update)

### 2026-10-08 — MPT Instrument Truth Pass (recv_amount · ENTRY_RE_ANCHORED · 20% arm · loader self-heal · ghost tombstones · Cancel-to-Ride retired)
**Status:** ✅ DEPLOYED & VERIFIED (jar #7 rebuilt; trading-bot + trading-dashboard recreated 2026-10-08 16:46 — 48 mappings loaded, 3 stale-scale entries re-anchored live, 4 ghost pairs tombstoned, mpt-state 200 with recv_amount)

**Operator ask:** the MPT only really needs to (1) show how much of asset B the latest swap received so it can be flipped back into asset A, and (2) flag the flip when the price ratio is ≥20% above entry. The legacy bootstrap rows printing trillion-percent PnL (SGB/404 at 155,717,329,553%) were unit-scale garbage, not signal.

- ✅ **recv_amount (latest-swap receipt):** `recordInjectedSwap(...)` now takes the raw delivered amount of the recv leg (`deliverEstimate` at the inject handler); `PositionState.recvAmountB` (overwrite semantics = "the latest swap") flows to `/api/mpt/positions`, the new `mpt_state_snapshot.recv_amount DOUBLE` column (idempotent `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` boot migration; pre-migration rows read NULL), the `mpt-state` route, `MptStateRow`/`MptOpportunity` types, and the Swap Story "HOLDING now" row's MPT-recorded fallback
- ✅ **Unit-scale guard:** `updatePositionPnl` re-anchors any position whose live/entry ratio is off-scale beyond ±1000× (only possible for stale-scaled bootstrap entries) to the live oracle ratio — logs `UNIT-SCALE ANOMALY`, writes `ENTRY_RE_ANCHORED` to bot_events, resets PnL/peak/escalation for that pair; the trillion-percent escalation spam is structurally gone (one warning per legacy pair per boot)
- ✅ **Flip arm 25% → 20%:** `MIN_PROFIT_LOCK = 0.20` (+20% ratio vs entry, operator ruling Oct 8) drives the threshold-crossing arm, the escalation ladder start (0.20/0.25/0.30…), and the PROFIT_ZONE boundary — aligned to sit just ahead of FlipFlopEvaluator's ≥1.188 live flop envelope
- ✅ **Cancel-to-Ride retired (dead weight):** `src/app/api/radar/cancel-to-ride/route.ts` deleted — never wired to any UI, referenced two phantom tables (`radar_threshold_modifiers`, `radar_cancel_ride_log`) with PG-only `ON CONFLICT`, and duplicated the live decline path (`/api/xaman/webhook` → bot `/api/mpt/webhook` → `bumpThreshold()`), which is untouched
- ✅ **MPT AMM-mapping loader self-heal:** boot retry now keys on the map staying empty (10-attempt cap, 30s first tick + 60s cadence) instead of "any successful query" — an `amm_pools` drop+recreate or QuestDB-late boot refills the map from the scanner's boot scan with no bot restart
- ✅ **Ghost-row tombstones (the second half of the inaccurate-data mystery):** force-exited pairs' last snapshot rows survive forever on this no-`DELETE FROM` QuestDB build and were still being served — priced with the pre-fix inverted oracle (`404/SGB` ghost read +11.7 billion %; ghosts 404/BEAR, 404/SGB, LEDGERGUY/SGB, 404/ATM). MPT boot now tombstones any snapshot pair NOT in the tracked set with a newest-row `engine_state='RETIRED'` marker (`DatabaseService.retireMptGhostSnapshotPairs` — INSERT-only, idempotent); the `mpt-state` route filters RETIRED out. Post-deploy QuestDB state: **19 live / 4 RETIRED, zero live null-recv rows**
- ✅ **Migration probe-first:** QuestDB rejects no-op `ADD COLUMN` on WAL tables — the recv_amount boot migration probes `table_columns` first and skips when present (kills the cosmetic boot WARNING)

**Files Modified:**
- `trading-bot/src/main/java/ManualPositionTrackerService.java` (loader self-heal, recvAmountB, scale-guard, 20% arm)
- `trading-bot/src/main/java/DatabaseService.java` (mpt_state_snapshot recv_amount column + ALTER migration)
- `trading-bot/src/main/java/TradingBotHttpServer.java` (inject handler passes `deliverEstimate`)
- `trading-dashboard/src/app/api/trading-bot/mpt-state/route.ts` (recv_amount passthrough)
- `trading-dashboard/src/app/bot/page.tsx` (MptStateRow.recv_amount)
- `trading-dashboard/src/components/RightHudPanel.tsx` (MptOpportunity.recv_amount + HOLDING fallback + 20% badge)
- `trading-dashboard/src/app/api/radar/cancel-to-ride/route.ts` (**DELETED**)

### 2026-10-07 — Part C: Leg-Legible MPT Positions HUD + Pair-Scoped Injection Portal (⇅ Direction Flip & 7–20 XRP Band)
**Status:** ✅ DEPLOYED (trading-bot jar rebuilt + trading-bot/trading-dashboard recreated 2026-10-07 16:42 — runtime verification green)

**Operator ask:** the 🎯 MPT positions must plainly say "we swapped this many of asset A → we're currently sitting in this many of asset B → waiting to swap back into A for profit", and the injection portal must launch per-pair with a visible direction (which asset sells into which) and an operator-chosen XRP amount (7–20), to accelerate swap-history seeding and revive/pair-start trading the autonomous engine wouldn't pick by itself (the seeded set had been frozen at the 19 bootstrap positions).

**Completed:**
- ✅ **FFE legs exposed (Java):** `FlipFlopEvaluator` now persists each pair's merged run legs (`runSpentCurrency/Issuer/Amount` = the exact swapped-in leg, `runRecvCurrency/Issuer/Amount` = the pile held, plus `heldXrpValue` + `reverseAmount` refreshed per evaluation) into `/api/flipflop/status` positions[] — the HUD's leg story uses EXACT ledger-derived raw amounts, no dependence on the (still empty) `swap_history` mirror table
- ✅ **🎯 MPT cards rewritten leg-first:** list rows render `IN → HOLDING → AWAITING swap-back ≈ (units)` (FFE join, MPT-basis fallback); the detail panel gains a **Swap Story panel** — 1. IN swapped / 2. HOLDING now (raw + ≈XRP) / 3. AWAITING swap-back into the source + est. revert proceeds + peak-ride line + a **profit-armed badge** (`profit_threshold_crossed` accepts QuestDB `"TRUE"/"FALSE"` string booleans)
- ✅ **PnL math fixed everywhere:** `pnl_raw` IS the ratio (0.25 = +25%) — the old cards divided it by `cost_basis_xrp` (printing +2,710% for ATM/404's real +135,540%) and labeled the ratio "raw XRP"; sort now goes by the ratio itself; detail cells show **PnL (% now)** + **PnL (paper XRP)** = basis × ratio
- ✅ **Reverse-swap payload fixed:** the detail hold-to-confirm used to post `direction: engine_state` (never `LONG`/`SHORT`, so `/api/mpt/execute-swap` silently resolved EVERYTHING to an XRP→meme swap sized in RAW cost-basis units). It now posts straight to `/api/trading-bot/inject-swap` with the canonical shape — input = held pile (position's target leg), output = source asset, `amountType:'xrp'`, spend = the pile's current gross XRP worth; SKIPPED → amber toast (no fee burned)
- ✅ **Pair-scoped injection:** every MPT card gets **⟳ Inject This Pair** → opens the portal prefilled with the pair (source→target default direction, pair-context banner, XRP mode at 7.5) — the operator flips **⇅ Sell/Buy** when the charts read the better injection the other way; prefill keys missing from the fetched whitelist stay **pinned** as selectable options (never silently blank)
- ✅ **InjectionModal gains `initial?: InjectionPreset`** (pair prefill) + a permanent **direction strip** (`SWAPPING A INTO B` + ⇅ flip) + band chips: pair-seeded launches offer `7 · 7.5 · 10 · 15 · 20 XRP`, free-form keeps `6 · 7.5 · 10 · 12 · 25 · 50`; amounts stay freely typeable
- ✅ **Seeding coverage strip:** the 🎯 tab header shows `{MPT total_positions} / {FFE pairsTracked} pairs · {swapsLoaded} swaps` — the live gauge for the bootstrap→full-mesh coverage ramp; the denominator is DYNAMIC (FFE `pairsTracked`, 22 today; grows when an injection lands on a previously untracked pool pair). The hardcoded `expected_positions: 19` is removed from `/api/mpt`
- ✅ **MPT grows on injection (Java):** the inject-swap handler folds the executed legs into `ManualPositionTrackerService.recordInjectedSwap(...)` — exact-orientation pairs take the standard dual-variable blended-basis merge; mirrored (post-flop flipflop-sync) nodes are re-oriented in place so each asset pair keeps ONE node; new pairs spawn a `TACTICAL_OVERRIDE` node with `executionFlopSize` frozen at the injection volume; legs without an XRP valuation (dead pool price) register on-ledger only with a non-fatal log; success responses carry `mptPositionPairKey`

**Files Modified:**
- `trading-bot/src/main/java/FlipFlopEvaluator.java` (run-leg state + status exposure)
- `trading-bot/src/main/java/ManualPositionTrackerService.java` (recordInjectedSwap / reorientMirroredPosition / assetsMatch)
- `trading-bot/src/main/java/TradingBotHttpServer.java` (inject handler → MPT hook + `mptPositionPairKey` response field)
- `trading-dashboard/src/app/bot/page.tsx` (injectionPreset state + handleInjectPair + prop wiring)
- `trading-dashboard/src/components/RightHudPanel.tsx` (FFE join, coverage strip, leg rows, Swap Story detail, fixed PnL + reverse-swap)
- `trading-dashboard/src/components/InjectionModal.tsx` (InjectionPreset prefill, direction strip/flip, band chips, pinned options)
- `trading-dashboard/src/app/api/trading-bot/flipflop-status/route.ts` (FlipFlopPosition leg fields)
- `trading-dashboard/src/app/api/mpt/route.ts` (hardcoded expected_positions removed)

**Deployment record (2026-10-07, operator-approved rebuild):**
- Host `mvn -q -DskipTests clean package` → **EXIT=0** after fixing two compile defects the Part C insert left in `FlipFlopEvaluator.java`: a **duplicated `dustReason` javadoc+field** and a **stray `}` at the Part C leg-fields block that closed the whole class early** — javac surfaced exactly three errors ("implicitly declared classes" @127, "invalid method declaration" @138, "class/interface/enum/record expected" @EOF). First offline-compile pass had missed this — `package` is the real gate.
- `docker compose build trading-dashboard` → EXIT=0 (Dockerfile ships `CMD npm run dev` — no image-time `next build`, so the TS gate lands at runtime, not image build).
- `docker compose up -d --force-recreate trading-bot trading-dashboard` → EXIT=0 (QuestDB healthy; other services untouched).
- **Runtime verification green:** `/api/engine/status` → `ACTIVELY TRADING`, `wsConnected:true`, `dryRun:false`, healthScore 100; rippled WS subscribed (transactions + book_changes streams). `/api/flipflop/status` → enabled/running true, `pairsTracked=22`, positions=22, all Part C leg fields live and populated (sample: 404 → MPT-token 276.5 held, ≈0.49 XRP value, reverse ≈7,647,881, dust-guard marking correct).
- **Deferred TS gate settled** via one-shot `npx tsc --noEmit` inside the running container: 2 real errors surfaced and were fixed — TS18048 `ffeRun.reverseAmount` possibly undefined (guard now `(reverseAmount ?? 0) > 0` at the Swap Story row) and TS2304 `isExecuting` undeclared in `OpportunityDetailPanel` scope (state now threaded as a required prop from the parent and used in the Inject button's disabled guard). Re-run: **EXIT=0, 0 diagnostics**; `/bot` serves HTTP 200.
- Still pending until a real injection executes: first `swap_history` row (dual-write proof → cold-start mirror-restore test unblocks).

### 2026-10-05 — Right HUD Reorder (MPT Opps Leads) + InjectionModal Pre-Flight Review & 3s Hold-to-Confirm
**Status:** ✅ DEPLOYED (dashboard image rebuilt 2026-10-07 — this entry ships with it)

**Completed:**
- ✅ Right HUD tab bar reordered by operator request: 🎯 **MPT Opps is now FIRST and the default tab**; 📊 **Metrics moved to last**. Root cause of the "empty first tab": `bot/page.tsx` never passes a `metrics` prop, so the Metrics tab rendered zero JSX — the dials are an unwired stub. Metrics now shows an "Engine metrics feed not yet wired" empty-state card instead of a void (wiring it live is a future item)
- ✅ `InjectionModal` (shared by the Bot and Radar pages) replaced its estimate-only stub with an always-visible **Pre-Flight Review** panel stacked directly above the confirm button: **From (sell)** / **To (buy)** issuer-aware labels (`Hand · 9f00e0…`), **Spend** mode-aware (`12 XRP budget` vs `N raw TOKEN`), converted raw units, XRP value, **Est. receive (approx only)**, **price source** (GRAPH/ORACLE), and the validate-swap safety badge (`quoting…` → VALID / red)
- ✅ A quote that is not `VALID` renders a non-blocking amber caution line (the backend re-prices the full route at execution and may refuse/skip — a skip burns no TX fee)
- ✅ Confirmation is now a **3s hold-to-confirm** (mouse + touch, emerald progress fill — same deliberate pattern as the MPT Opps reverse-swap hold). The old single-click "Deploy to Engine" and its `Ctrl+Enter` instant-execute bypass are REMOVED
- ✅ `EstimateResult` now captures `priceSource` from `/api/radar/validate-swap`
- ✅ **Sizing chips (XRP mode):** one-tap presets `6 · 7.5 · 10 · 12 · 25 · 50 XRP` right under the amount field — pool depth varies per meme, so the operator sizes each injection against the live charts; a tap fills the same amount field and re-prices the debounced quote. Free entry untouched; RAW mode unaffected
- ✅ **Est. impact (approx)** row in the Pre-Flight Review: a micro-probe quote of the same pair at 0.1% of the size gives the marginal rate → `impact = 1 − effective/marginal`; colored emerald ≤3% / amber 3–5% / **red >5%** (the operator's measured meme→meme boundary: ~5% impact around 7.5 XRP). Estimate-only, non-blocking; `—` when the probe can't quote

**Files Modified:**
- `trading-dashboard/src/components/RightHudPanel.tsx` (default tab + tab order + Metrics empty-state)
- `trading-dashboard/src/components/InjectionModal.tsx` (review panel, priceSource capture, hold-to-confirm, Ctrl+Enter removal)

### 2026-10-04 — Right HUD Events/Comms Tabs Wired to Live QuestDB bot_events
**Status:** ✅ PRODUCTION READY (deployed & live-verified)

**Completed:**
- ✅ Replaced the legacy `GET /api/trading-bot/events?limit=50` feed with the QuestDB `bot_events` feed: `GET /api/trading-bot/bot-events` (Next.js route handler, `pg` pool → `questdb:8812`, last 200 rows newest-first), polled every 3 s into new `rawEvents` state
- ✅ One feed, split client-side via `FAILURE_EVENT_RE = /(_FAILED$|_ERROR$|SWAP_BLOCKED$|SWAP_SKIPPED$|WARNING$|SHORTFALL|CAPPED|GUARDRAIL)/` — non-matching rows → `hudEvents` (executions) → **Events tab**; matching rows → `hudComms` (failures/blocks/skips) → **Comms tab**
- ✅ Comms level mapping via `commsLevelFor`: `SWAP_BLOCKED` / `*_FAILED` / `*_ERROR` → `ALERT`; skips/guardrails/warnings → `WARN` (rule badge renders the raw event type)
- ✅ Left-side 3D Alert Beacons (`alertBeaconData`) now derive from failure-class `bot_events` rows (top 8) — the beacon mirrors the Comms tab
- ✅ `RightHudPanel` gained `events` / `comms` props; tab bar = 📊 Metrics / ⚡ Events / 📡 Comms / 🎯 MPT Opps (default: Metrics)
- ✅ `normalizeQdbTimestamp` trims QuestDB 6-digit fractional seconds to 3 so `new Date(...)` parses correctly

**Architecture Changes:**
- **Events tab = executions only:** `SWAP_EXECUTED` (tx hashes + delivered amounts), FLIPFLOP/ROTATION flips, `MPT_FORCE_EXIT`, `STAGNATION_EXIT`, `MANUAL_INJECTION`, mesh telemetry
- **Comms tab = failures/blocks/skips only:** real tec/tef codes and skip reasons (Java-side flood control: 60 s per `(event_type, pair)` throttle on failure-class rows only — `SWAP_EXECUTED` is never throttled)
- `bot_events` is append-only audit history — read `ORDER BY timestamp DESC`, never `LATEST BY`-collapsed (see northstar.md **Developer Implementation Note**)

**Files Modified:**
- `src/app/bot/page.tsx` — `rawEvents` state + bot-events fetcher (3 s), `FAILURE_EVENT_RE` classification, `hudEvents`/`hudComms`/`alertBeaconData` memos
- `src/components/RightHudPanel.tsx` — `events`/`comms` props + Events/Comms tab rendering
- `src/app/bot/BotPage.md` — this document

**Verification (2026-10-04):**
- ✅ `/api/trading-bot/bot-events` HTTP 200 with real QuestDB rows newest-first
- ✅ `FLIPFLOP_DUST_SKIPPED @ 17:50:20 UTC` matched the Java bot-log emission to the second (TES write → QuestDB store → Next route read → HUD tab)

**Next Steps:**
1. Optional: WebSocket push for `bot_events` rows (replace 3 s polling)
2. Optional: Comms tab filtering/pinned-rule views for faster incident triage

---

### 2026-09-17 — MPT Reverse Swap Integration Complete
**Status:** ✅ PRODUCTION READY

**Completed:**
- ✅ Implemented `executeSwap` logic in `RightHudPanel.tsx` with hold-to-confirm interaction
- ✅ Centralized toast notification system (`ToastContainer`, `useToast`) in `bot/page.tsx`
- ✅ Removed legacy `FlipFlopModal.tsx` and disabled canvas node-click interactions
- ✅ Updated `MptStateRow` types to match `MptOpportunity` requirements
- ✅ Created `/api/mpt/execute-swap` route with proper payload handling
- ✅ Verified zero TypeScript compilation errors
- ✅ Successfully rebuilt and restarted `trading-dashboard` container
- ✅ Runtime logs show no errors, stable operation confirmed

**Architecture Changes:**
- MPT interactions moved entirely from 3D canvas clicks to Right HUD panel
- Replaced modal dialogs with non-blocking toast notifications
- Implemented 3-second hold-to-confirm button to prevent accidental trades
- API route proxies to backend: `POST /api/mpt/execute-swap` → `http://trading-bot:8080/api/trading-bot/inject-swap`

**Files Modified:**
- `src/components/RightHudPanel.tsx` — Added MPT opportunities panel with hold-to-confirm
- `src/app/bot/page.tsx` — Added ToastContainer, useToast hook, removed FlipFlopModal state
- `src/app/api/mpt/execute-swap/route.ts` — Created new API route
- `src/components/FlipFlopModal.tsx` — **DELETED**
- `src/app/bot/BotPage.md` — Updated documentation (this file)

**Files Verified:**
- ✅ `/api/mpt/execute-swap/route.ts` — Correctly handles POST payload (pair_key, direction, balance, asset, issuer)
- ✅ `ToastContainer.tsx` — Present and functional
- ✅ `useToast.ts` — Hook exported and working
- ✅ Zero TypeScript errors confirmed

**Next Steps:**
1. WebSocket implementation for real-time mptStates updates (replace polling)
2. End-to-end testing: select opportunity → hold-to-confirm → verify API execution → validate toasts
3. Scan for unused utility functions/types from FlipFlopModal cleanup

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
| **Purple Bounding Sphere** | Visualized as a Tactical Purple force field, representing the sliding scale HOT zone threshold. | It's called Redline Bounding Sphere (by name only) | Same force field as Radar Page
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
2. **FFE FlipFlop Watch-Position Nodes (the outer ring, 2026-10-18):** one node per position in `flipFlopStatus.positions`; orbit radius is the **radial PnL gauge** — compressive `4.5 − 2.0 · tanh(grossProfitPercent / 20)` clamped [2.5, 6.5] (breakeven → 4.5, ±5% → ±0.49, ≥+100% saturates → 2.5, ≤−100% saturates → 6.5; 2026-11-06 rescale of the old linear `0.02 × grossProfitPercent` — same shared `pnlOrbitRadius()` as the Radar rings); fixed size `0.35`; `y = 0` (orbital plane); colors: pinned deterministic `getCurrencyColor()` currency color with `state: 'idle'`, ring-wide uniqueness via `resolveUniqueRingColor()` (first occurrence keeps the pure currency color; collisions rotate hue +45° until distinct — no two ring nodes share a color string; pure test mode via `RING_PNL_BUCKET_COLORS = false`; the PnL bucket vocabulary — white/`#ffffff`, emerald/`#00ff88`, amber/`#ff8800`, red/`#ff4444` + active/alert/critical states — lives behind the toggle).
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
- `showGrid`, `showAmbientParticles`, `showBloom`, `showOrbitControls`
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
All extended feature layers are disabled: `showSentinelSweepers`, `showMacroBaseline`, `showCalibrationGrid`, `showLiquidityTide`, `showMomentumVectors`, `showFeeVortex`, `showArbitrageSkeleton`, `showPathfinderWeb`, `showReversionZones`, `showSplashStrikePipeline`, `showManualPositions`, `showWhitelistRegistry`, `showTrancheBoundaries`, `showAlertRules`, `showNotificationPulses`, `showStatusDigest`, `showMuteOverlay`, `showGotifyStream`, `showXamanSignals`, `showPiCvOverlay`, `showQuestDbTelemetry`, `showRippledHealth`, `showMeshStress`, `showAdaptiveLiquidity`, `showWindowCalibration`, `showOffshoreRig`, `showWalletSnapshot`, `showSystemHeartbeat`, `showConceptOverlay`.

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
- **Visual Force Fields:** The sliding scale controls the HOT zone threshold for the trading bot. This is visualized as a **Tactical Purple force field**. Nodes entering this transparent boundary shift to green (Expanding state).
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

Rendered at the very bottom of the page (`<StatusBar botPositionCount={botNodeCount} />`). Engine-status fetching stays internal (`/api/trading-bot`, 5s poll). The **`BOT ● N`** badge (2026-10-26) takes the engine-true watch-book count as a prop — `botNodeCount` (§6.13), unique `pairKey` runs from `/api/trading-bot/flipflop-status` — pulsing blue glow dot + bold blue count in Radar `StatusBar_R` parity; `--` on feed gap. It sits at the bar's **far-right edge** — the last element, after the `DRY RUN` badge and `EMERGENCY HALT` button, divider-separated (2026-10-26 operator ruling "move the Bot ● 27 to the right all the way" — change-log Change 4; born in the center slot, moved the same session the Last Ping stat vacated it). Optional prop: a bare `<StatusBar />` (no badge, no divider) remains valid. The former **`Last Ping:`** stat is retired (2026-10-26 operator ruling — change-log Change 3); the 5s `/api/trading-bot` poll still runs for Connection / Operational State / Health / Dry Run.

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

## 15. 3D Scene Architecture
---

## 15. FlipFlop Watch-Position Nodes (Outer Ring) & Right HUD Integration

### 15.1 Conceptual Overview

**FFE FlipFlop watch-position nodes** (2026-10-18 re-source) represent the live meme-to-meme swap positions the autonomous FlipFlop engine is tracking — **one node per entry in `flipFlopStatus.positions`**, so the outer ring always shows the TRUE number of active runs and their PnL at a glance. These nodes provide **visual awareness only** — all interactions occur through the Right HUD Panel.

**Key Characteristics:**
- **Visual Identity:** Bioluminescent spheres on the **outer ring**, orbit radius = radial PnL gauge (`4.5 − 2.0 · tanh(grossProfitPercent / 20)`, clamped [2.5, 6.5] — 2026-11-06 compressive rescale of the old linear `0.02 ×` formula; endpoints unchanged)
- **Orbital Mechanics:** Evenly distributed around the ring (`(2π·i)/n − π/2`, first node at −90°)
- **Altitude:** Pinned to the orbital plane (`y = 0` — the radial PnL gauge replaced the vertical channel)
- **Uniform Size:** All ring nodes render at fixed radius `0.35` for tactical clarity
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

// Fixed tactical size
const nodeRadius = 0.35 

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
- **Redline Sphere Radius:** 3.5 (bounding sphere for 20% capital guardrail)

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
3. **True-Mass Scaling:** Core-sphere node radii use logarithmic compression (`0.25 + log10(balance+1) × 0.15`, clamped [0.10, 0.45]) so a 100× larger balance reads only ~2× larger; the outer FFE FlipFlop ring is uniform-size (`0.35`) and communicates magnitude through the **radial PnL gauge** instead (orbit radius 2.5–6.5 by gross profit %). 3D structures derive their physical mass strictly from real-time balance metrics, not hardcoded ratios.
4. **Stratified Y-Axis:** Nodes are placed at different Y elevations based on their category (volcanic, xrp_core, stratus, isolated), creating a natural 3D depth hierarchy.
5. **Feature Flag Architecture:** The StellarCanvas supports ~50 feature flags, allowing different pages (bot, holodeck, matrix, pulse, radar) to enable different visual layers without code duplication.
6. **Collapsible Drawers:** Left and right HUD panels start collapsed (40px tabs) to maximize 3D canvas real estate. They expand on click with smooth transitions.
7. **Dual Data Path:** HTTP polling provides reliable baseline data; WebSocket provides low-latency real-time updates. Both update the same state variables.
8. **Viewport Philosophy:** The center of the screen is reserved exclusively for the 3D Bioluminescent Pond. All static numbers, tables, and controls are pushed to the perimeter HUD or collapsible drawers.
9. **Redline Guardrail Visualization:** The backend enforces a 20% rotational capital allocation limit. This is visualized as a holographic bounding sphere (radius 3.5) rather than distorting the true-mass proportions of the 3D models.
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

### 1. Gravity Well Core — Already Scaled Down ✅
`StellarCanvas.tsx` line ~685: `SphereGeometry(0.10, 48, 48)` — core radius is already at the recommended `0.10`.

### 2. Accretion Torus Rings — Already Tightened ✅
`StellarCanvas.tsx` line ~695: `ringRadius = 0.18 + i * 0.12` — rings start at `0.18` and step by `0.12`, properly scaled to the smaller core.

### 3. `massToRadius` Clamp — Already Correct ✅
`bot/page.tsx`: clamp is `[0.10, 0.45]` — confirmed.

### 4. `pulseAmp` Dampened Across All Three Themes ✅ (Just Applied)
`StellarThemes.ts` — halved all `pulseAmp` values across `MATRIX_THEME`, `BOT_THEME`, and `RADAR_THEME`:

| Category   | Old pulseAmp | New pulseAmp |
|------------|-------------|-------------|
| xrp_core   | 0.08        | 0.04        |
| volcanic   | 0.15        | 0.07        |
| stratus    | 0.08        | 0.04        |
| isolated   | 0.05        | 0.03        |
| default    | 0.04        | 0.02        |

This prevents the render loop's `mesh.scale.setScalar(scale)` from inflating nodes beyond their base geometry at runtime.

## Changes Applied — Bot ↔ Radar Viewing Unity Carbon Copy (2026-10-25)

Operator ruling (post visual sign-off: "That is a work of art!"): this page's engine watch-book ring is the CANONICAL ring of the ecosystem. The Radar page's TOP circle now renders it verbatim — the two pages share the exact same look and feel, and the Radar page additionally stacks the manual TRADING_WALLET circle beneath, so the operator watches the bot ring and the manual wallet ring in a single view. Hence the name: Radar.

| Surface | Ring | Source | Status |
|---|---|---|---|
| **Bot page (this page)** | Outer ring — engine watch-book | `GET /api/trading-bot/flipflop-status` (`ffePositions`, per this page's 2026-10-25 ring re-source — "the nodes are the actual active positions of the bot") | Canonical — unchanged today |
| **Radar page — TOP circle** | Verbatim carbon copy of the ring above | Same `flipflop-status` feed | 13 edits in `radar/page.tsx` — receipt `radar/RadarPage.md` §27, operator sign-off 2026-10-25 |
| **Radar page — BOTTOM circle** | Manual wallet ring | `GET /api/mpt` (TRADING_WALLET MPT rows) | Deliberately untouched by the port |

What the carbon copy carries (full parity): one node per engine watch-book run with the §22-style two-asset pair label, `pnlOrbitRadius()` radial PnL gauge on the shared radial gauge, deterministic per-currency ring colors + `resolveUniqueRingColor()` collision rotation (`src/utils/ringColors.ts` — the single source of truth both pages read), ARMED→WATCHING engine vocabulary + high-activity breathing, hover chips with LATEST POSITION / REVERSE POSITION lines (`botTopChipDetail()` = port of this page's `botRingChipDetail()`), and the full NODE DETAIL drawer row set (ENTRY/CURRENT/P&L/PNL SRC/BALANCE/FFE RUN + SWAP-BACK TARGET on the LIVE `minProfitLock` + PEAK HEAP/PULLBACK/THRESHOLD pile-truth ruler — never a fake 0/−100% where the feed is silent).

Radar-native deltas kept (geometry + family vocabulary only, no behavior drift): the TOP circle rides the +`RING_PLANE_OFFSET_Y` stack plane, `metadata.circle: 'bot-top'`, ids prefixed `ffe-top-`; the BOTTOM circle math, §18 right drawer, AMM cores, and the radar-wide 1-decimal `fmtPnlCell` formatting convention are untouched (content parity, page conventions preserved).

Verification 2026-10-25: `npx tsc --noEmit` → exit 0; `npm run lint` → clean (Oct-25 build gate, §26-equivalent); grep audit clean (`botRows`/`ffeRunsByPair`/`mpt-bot-`/`ffeLegKey` remnants: zero); rebuild `docker compose up -d --build --no-deps trading-dashboard` → BUILD_EXIT 0 (plain `--build` correct for a source-only change, `-V` reserved for dependency-adding rebuilds); `/`, `/bot`, `/radar` all HTTP 200 on the fresh container; operator eyeball of `/radar` vs `/bot` passed — same runs/names/colors/ARMED-WATCHING behavior, hover chips, drawer parity — with sign-off. No code changes to this page today; this entry records the unity for the record.

## Changes Applied — Run-Boundary Hook Live Receipt + Engine-Parameters Phantom-Contract Trace (2026-10-31)

Receipt-of-record session — code receipts split in two waves: **(1)** the 33-route `fetchCache`/`force-dynamic` hardening + `.next` cache purge + dashboard-only container restart (their own session — restart verification re-runs below); **(2)** after the engine-config ruling below, the LeftHudPanel slider bands were re-anchored to engine truth (§3, bind-mount hot-reload). Two things are recorded besides: (1) the trading-bot run-boundary hook (Oct-31-dated entry, northstar §4.6) is now **live-verified** on this page's 3D ring + HUD surfaces, (2) the long-standing `/api/trading-bot/engine-config` 404 is **root-caused at the bot** — and by ruling option (a), **now built** (§3, bot restart pending operator go).

### 1. MPT injection run-boundary hook — live-verified (ledger + engine truth, 2026-10-31 14:49 UTC)

The operator-injected MELANIA→404 portal leg re-based the pair's position run; page surfaces read it natively, no code touched:

- **Head TX (full, ledger truth):** `49A5700683CAE633773E47A7D1CAA8EA56C077FE6228EC255EC3176209243365` — ledger_index **108024969**, QuestDB `swap_history` row `2026-10-31T14:25:50Z` (c1 `4D454C414E4941…` MELANIA issuer `rsqo1sPRFE2uXgAWWzoXiD35ZwRmHv78dC` → c2 `404`; **v1 2,500 → v2 78,400,868.56058**). `transactions` table carries the same fill as `MANUAL-INJECT`.
- **FFE HUD (this page):** outer-ring node for the MELANIA/404 watch-book run reads **FE RUN `×1 SWAPS · LIVE`** (`runSwapCount = 1`, headHash = the injected tx), heap ruler reset (`peakRatio 0.0`, pullback 0.0), LATEST POSITION = **2,500 MELANIA spent → 78,400,868.56058 404 received** (ledger-delivered truth, not the portal's 80,000,000 estimate — that figure echoed the same-day 01:36 UTC injection leg, which ledger-delivered 80,065,645.4074595 404), REVERSE POSITION = live flip-back estimate **2,281.937024780272 MELANIA**.
- **Entry re-based (MPT fold):** MPT_RPN book `entry_price 31,360.347424232 404/MELANIA` = 78,400,868.56058 ÷ 2,500 ✓; state at inject ANCHOR_MONITORING (prior-session record), progressed to DRAWDOWN per the 14:49 UTC probe.
- **Watch-book health:** 26 runs / 26 unique pairKeys (dedupe holds), pairsTracked 28, swapsLoaded 74 (engine era), frozen false.
- **Restart + anti-pin verification (dashboard container):** lastScan age 0.9 s fresh; 10 routes × 2 polls ≈2.5 s apart → all 200 / differing payloads; `lastScanEpochMs` steps in lock-step with the engine's 10 s scan cadence — dev-server un-pin (`force-dynamic` + `fetchCache: 'force-no-store'`) holds.

Operator eyeball of `/bot` pending for the visual (feed-level verification above is from real tool output; carbon copy ⇒ same numbers on `/radar`).

### 2. `/api/trading-bot/engine-config` 404 — traced: phantom contract at the bot (fix parked)

- **Dashboard route** (`api/trading-bot/engine-config/route.ts`): GET+POST proxy → `http://trading-bot:8080/api/engine/config` — now a hardened (cache-free) pass-through of a 404.
- **Bot truth (source + live):** `TradingBotHttpServer.java` registers **exactly 22 contexts** (`/health`, `/status`, `/api/engine/status`, `/api/engine/guardrails`, `/sync`, `/api/offshore-rig/*`, `/api/radar/{validate-swap,route-probe,assets}`, `/api/trading-bot/{mpt-state,inject-swap}`, `/api/mpt/{force-exit,positions}`, `/api/stagnation/*`, `/api/manual/register`, `/api/flipflop/status`, `/api/unmute`, `/api/atomic/status`) — **no `/api/engine/config`**; live probe 404s with the hand-rolled server's own `No context found for request`.
- **Consumer:** `LeftHudPanel` Engine Parameters — five sliders (`offshore_rig_allocation_pct`, `deviation_override`, `tranche_step_spacing_pct`, `variance_decay`, `gas_throttle_drops`), GET-hydrate on mount + 400 ms-debounced POST per change. **Zero hits for all five keys anywhere in the bot source**; `variance_decay` corresponds to the static `MeanReversionEngine.VARIANCE_DECAY_THRESHOLD = 0.05`, surfaced read-only via `/api/engine/guardrails` (the actual guardrails GET returns `minPoolDepthXrp / activeWindowSize / baseSweepTrigger / ladderRecoveryDelta / minProfitLock / varianceDecayThreshold / maxTranches`).
- **Net effect (pre-dates today's cache fix; unrelated to it):** the panel never had a backend — GET 404 → silent fall-back to design defaults; POST 404 → `if (res.ok)` never true → the sync tick never lights. Fails quiet, looks alive.
- **RULING (2026-10-31 ~14:5x UTC) — option (a) taken: build it on the bot.** Implemented + compile-verified; container restart pending operator go (see §3).

### 3. The build: `/api/engine/config` is now real (compile-verified, restart pending)

- **Bot (4 files, all compile-clean):** `TradingBotHttpServer` — new `GET/POST /api/engine/config` context (house method-gating à la `/api/atomic/status`), boot re-apply hook before `server.start()`, persisted-store helpers (`readPersistedEngineConfig`/`persistEngineConfig`, tmp+atomic-move under `/app/shared/engine_config.json`, `ENGINE_CONFIG_PATH` override), guardrails GET now live (knob readouts + `coreCapitalAllocation` 0.80 / `rotationalCapitalAllocation` 0.20 — the two rows `page.tsx` had hydrated to `?? 0` since the beginning) and its route banner line includes the new context. `MeanReversionEngine` — `ladderRecoveryDelta` + `varianceDecayThreshold` promoted from `static final` to live `volatile` instance fields (statics kept as defaults; both call sites `:634` (scaled ladder) + `:681` (tiered decay) read the instances now) + clamped getters/setters. `StreamProcessor` — `meshVarianceSigmaThreshold` (splash gate σ-multiplier) same treatment; the MeanReversionEngine's separate `ROTATION_SIGMA_THRESHOLD` gate deliberately untouched. `TransactionExecutionService` — `feePaddingDrops` (default 0 = today's fee math unchanged) + `computedFee = round(openLedger × FEE_MULTIPLIER) + padding`, still clamped by `MAX_FEE_DROPS` (env 10000); fee fine-log now prints the padding term.
- **Knob contract (server = single source of truth, slider-unit ↔ engine-unit transforms live server-side):** offshore_rig_allocation_pct (% → rig cycle ceiling = wallet XRP × 0.20 × pct — routed through the rig's own pre-built `updateConfig` clamp [50, 500] — the plumbing its javadoc already promised, first time wired); deviation_override (σ gate, 0.1–5.0); tranche_step_spacing_pct (% ÷100 → ladder fraction 0.01–0.10); variance_decay (raw fraction 0.01–0.50); gas_throttle_drops (0–5000, 50-grid). Unknown key → 400 `unknown engine-config knob (no engine truth — not invented)`.
- **Dashboard (`LeftHudPanel.tsx` only):** slider bands re-anchored to engine truth — variance_decay band 0.01–0.50 step 0.01 unit `×` default 0.05; splash unit σ default 2.0σ; gas default 0; offshore/tranche descriptions now state the exact engine math. Hydration + debounced POST contracts unchanged (`res.ok` → sync tick — now a REAL 200).
- **Verification (real output):** `mvn -o -q -DskipTests package` → **EXIT 0**, shaded `trading-bot-1.0-SNAPSHOT.jar` rebuilt 15:00 UTC (23,979,388 B; `target/` is the live bind-mount — dormant until restart); in-container `npx tsc --noEmit` → **EXIT 0**; live feeds re-probed healthy (`/api/flipflop/status` 200, run ×1 recv 78,400,868.56058 404 intact). **Live-verify ACHIEVED (2026-10-31 15:03–15:05 UTC, two clean container restarts, operator go):** GET 200 with the five knobs + `offshoreRigEnabled: false` (rig null-harmed via env toggle — honest null, never fabricated); POST `variance_decay=0.05` → 200 + sync-path exercised; persisted store written ([ENGINE_CONFIG] applied + persisted log lines); the second restart closed the loop — boot log `[ENGINE_CONFIG] boot re-apply: {variance_decay=0.05}`; unknown key → 400 `no engine truth — not invented`; dormant offshore POST → 400 `knob dormant`; **`:3000/api/trading-bot/engine-config` → HTTP 200** (the original complaint route); guardrails GET → live readouts + `coreCapitalAllocation 0.8` / `rotationalCapitalAllocation 0.2` (the `?? 0` era is over); engine `ACTIVELY TRADING` / health 100 / wsConnected / `lastStreamMessageAgeSec ≤ 1` throughout. Post-restart truth: MELANIA/404 run re-folded to ×2 (recv 158,466,513.9680395 404 = 80,065,645.4074595 + 78,400,868.56058, arithmetic exact — in-memory injection registry re-arms at the next injection per the Oct-31 design). Northstar receipt: §4.6 follow-on (:127).
- **Sibling phantom audit (same probe round, live curl evidence — ALL 404 "No context found for request" on :8080, none in the 22-context registry):** `POST /api/control/stop` — **the EMERGENCY HALT panic button's upstream** (⚠️ halt-at-the-bot is dead wire today; the UI toast is the only guard), `POST/GET /api/mpt/recalibrate` (dashboard proxy), `/api/wallet/cold-transfer` (cold-wallet-transfer proxy), `/api/telemetry` + `/api/transactions?limit=20` + `/api/events?limit=5` (pond-state's three upstreams), `/api/mpt/webhook` (xaman/webhook), `/api/xaman/pending`, `/api/mpt/trigger` (also cited by a STALE javadoc at `ManualPositionTrackerService.java:2784` as a live server route — doc-vs-code rot); plus `page.tsx:504` fetches dashboard path `/api/trading-bot/stress-test-config` where only `stress-test/` exists → Next-side 404. → **Dispositioned the same day (~15:35 UTC, operator ruling: "remove the panic button, fix the upstreams") — see the change-log section below.**

Clock note (amended per operator ruling, 2026-10-31): the prior session's date stamps were ONE DAY FORWARD — the machine-verified UTC truth for that session is **2026-10-31** (host `date -u` 14:49 UTC; ledger row 14:25:50Z). All affected stamps in this file, `northstar.md`, and `RadarPage.md` — plus the `(2026-11-01 sync fix)` code comments on the 33 hardened route files — are now amended to Oct 31. Receipts from here on follow the machine-verified UTC clock.

## Changes Applied — Phantom Upstream Dispositions: Panic Button Removed, Pond Rebuilt on Real Feeds, Pending + Webhook Made True (2026-10-31)

Operator ruling on the sibling phantom audit above: **remove the button; fix the rest engine-config style.** Every confirmed wire dispositioned — no fake 200s, no new fiction:

- **EMERGENCY HALT panic button — REMOVED (operator decree).** Upstream `POST /api/control/stop` was never built at the bot (dead wire from day one — the operator's "just in case" that never came): `StatusBar.tsx` (bot page) is cut of the red button, the confirm modal, `handlePanic`, and the showConfirm/halting/haltError states; `StatusBar_R.tsx` (radar) was even deader — its confirm modal never had a trigger button wired (unreachable since birth) — removed too. HALTED display still derives ONLY from the live `/api/trading-bot` feed (`operationalState`). The always-404 `api/trading-bot/panic/` proxy route is deleted, and the stray `// Global Panic Button endpoint` comment rotting above the guardrails handler in `TradingBotHttpServer` is removed.
- **Pond-state rebuilt on real feeds** (`api/trading-bot/pond-state/route.ts` full rewrite): the three phantom bot upstreams (`/api/telemetry`, `/api/transactions?limit=20`, `/api/events?limit=5`) are retired — the route now composes the SAME `PondState` UI contract from (1) bot `GET /api/engine/status` (live 200 → `operationalState` mapped: ACTIVELY TRADING → ACTIVE_IDLE, HALTED → WARMING_UP; the EXECUTING phase carries no server-truth flag, so it is never fabricated), (2) QuestDB `transactions` (executed-swap truth — the same deduped newest-first SQL the sibling `transactions` route serves; profit≠0 rows → strikes, profit-0 rows e.g. the `MANUAL-INJECT` injection hash → splashes), and (3) QuestDB `bot_events` newest timestamp for `lastLedgerUpdate`. `engineTicksCollected` keeps the same capped span heuristic the root `/api/trading-bot` route derives. `BioluminescentPond`/`PondCanvas3D` untouched — contract unchanged, source made true. Recon caught the live table already carrying the MELANIA/404 injection row (2,500 404 → 78,400,868.56058 MELANIA @ 14:25:53Z) — the pond will splash on the operator's next injection.
- **`/api/xaman/pending` re-pointed to the REAL pending truth:** the proxy fetched a never-built bot route (404 every poll — the Comms pending bay sat at its empty `{pending: []}` degradation forever). The durable `XamanPayloadStore` in **trading-myxrpl** (`GET /api/manual/pending` — the SAME store the Radar HUD's `/api/manual/pending` proxy reads) is the pending truth; the route now proxies THAT and maps rows to the PayloadBay `PendingPayload` shape (id/asset/targetAsset/amount/createdAt/description derived from real payload fields — nothing invented; store entries are staged-pending by definition: the sweeper purges expired, clear-matched clears signed).
- **`POST /api/mpt/webhook` BUILT at the bot** (registry 23→24 contexts): restores the Oct-8 operator-decline loop the registry refactor dropped — signed → `mptService.clearEscalation(pairKey)`, declined → `mptService.bumpThreshold(pairKey)` (5%-rung escalation bump + `ESCALATION_CANCELLED` bot-event inside MPT), missing uuid → 400, and an unresolvable pairKey → **honest 200 no-op** `{resolved:false, action:"none", reason:"pairKey not resolvable — escalation state untouched"}` (no escalation truth touched without evidence). The dashboard `/api/xaman/webhook` callback now resolves `pairKey` FIRST — matching the Xaman callback uuid against the myxrpl pending store (`payloads[] → xamanUuid → pairKey`) — then forwards `{payloadUuid, signed, txHash, pairKey, customMeta}`; Xaman still always receives its 200 ack.

- **`mpt/recalibrate` + `wallet/cold-transfer` — proxy routes DELETED** (cancel-to-ride precedent): both dashboard proxies had ZERO UI callers (grep-verified) — unwired routes, not broken UI; the bot registry never had either route.
- **`stress-test-config` fiction — RETIRED end-to-end:** the dashboard `stress-test/` route was an in-memory overrides store that drove NOTHING upstream, and both pages fetched the WRONG path (`stress-test-config` ≠ `stress-test/`) → forever-404 — that store was never even reached; further, the LeftHudPanel stress card could never render because `<LeftHudPanel />` is mounted with only `onInjectTrade` (its `stressConfig && onStressTestChange` guard always failed). Full retirement: card + `StressTestConfig` interface + props cut from `LeftHudPanel`, state/`handleStressTestChange`/`fetchStressConfig` + 5 s poll + the `showStressTestZone` prop pass cut from `bot/page.tsx` and `radar/page.tsx`, `stress-test/` route deleted; `showStressTestZone` stays a dormant `StellarCanvas` optional prop (default false). The REAL deviation σ-gate slider lives in the same panel (persisted at the bot via `/api/engine/config`). Current-state contract tables above now agree (stress rows dropped).
- **Bonus phantom caught by the residual sweep — `POST /api/mpt` (→ bot `/api/mpt/trigger`):** the dashboard route's POST handler fetched the stale-javadoc route on :8080 (404 forever). Retired on SAFETY grounds, not just honesty: `triggerManualCheck()` would force `evaluatePositions()` concurrently with the tracker's unsynchronized poll loop (double-evaluation risk on live positions). The `POST /api/mpt` handler is deleted (zero UI callers — all three consumers GET); the route header records the reasoning; the bot `triggerManualCheck()` javadoc (:2784) is corrected honest — never built, retained unused-but-available.
- **Clock amendments (operator ruling).** All one-day-forward stamps in this file, `northstar.md`, and `RadarPage.md` are amended to the machine-verified 2026-10-31 (the `(2026-11-01 sync fix)` code comments on the 33 hardened route files included) — see the amended clock note above.
- **Live-verify ACHIEVED (2026-10-31 15:38–15:41 UTC — trading-bot + trading-dashboard restarted, operator go):** the 15:32Z jar live — `GET /api/mpt/webhook` → **405 method-gate**; POST `{"payloadUuid":"probe-0001","signed":false,"pairKey":null}` → **200 honest no-op** `{resolved:false, action:"none", reason:"pairKey not resolvable — escalation state untouched"}`; POST-without-body → honest 500-with-Jackson-reason on that jar — hardened to a clean **400 `Missing or invalid JSON body`** (isObject guard, jar 23,980,502 B @ 15:41Z dormant until the next natural restart); `POST /api/engine/config` regression → 200 + `[ENGINE_CONFIG] boot re-apply: {variance_decay=0.05}` at 15:39:01Z (**the persistence loop intact through this restart**); **`:3000` proxies green** — pond-state 200 `{engineState:"ACTIVE_IDLE", lastLedgerUpdate:"2026-10-31T15:39:09.678Z"}` — REAL engine-status + `bot_events` feeds (splash arrays honestly empty until the operator's next injection lands inside the 30 s window), xaman/pending 200 `{pending:[],count:0}` (myxrpl durable-store truth), engine-config 200, guardrails 200 live knobs (0.8/0.2, `minProfitLock` 1.25, variance 0.05), **POST /api/mpt → 405** (GET-only; trigger retired), retired `panic`/`stress-test-config`/`mpt-recalibrate` → **404 by design**; flipflop MELANIA/404 run re-folded **×2 — `runSpent 5,000 MELANIA → runRecv 158,466,513.9680395 404`, arithmetic exact** (80,065,645.4074595 + 78,400,868.56058; by-design post-restart fold, registry re-arms at the operator's injection); engine **ACTIVELY TRADING / health 100 / wsConnected / subscriptionConfirmed** throughout. Probe notes: POSTs within the first ~15 s after a bot restart can connection-reset while the 74-swap book loads (boot-window transient; identical probes clean after); the dashboard's first-hit ~12.5 s compile per new route (dev server on-demand) explained the round-one timeouts — both recorded, not faults.
- **Ready for the operator's MELANIA/404 re-injection (later today):** expect a REAL pond splash (profit-0 → splash classification), `TACTICAL_POSITION_UPDATED` + `MPT_INJECTION_RECORDED`, and the FFE HUD fresh ×1 run with headHash = the injected hash — the carry-over "Est. receive" ledger-truth fold-check rides along.
## Changes Applied — Injection-Disarm HUD Event (2026-11-04)

- **New Events-feed type `FLIPFLOP_DISARMED_BY_INJECTION` (emerald):** a portal/manual injection on a pair cancels the engine's live armed flop — **the operator's injection always wins** (operator ruling after the 2026-11-04 MELANIA/404 double-fire: portal injection `EA2174E1…` and still-armed flop `2DC6C9C2…` executed seconds apart, the flop winning by scan cadence on the pre-injection basis). Single-file change `RightHudPanel.tsx`: new emerald case group beside `SWAP_EXECUTED`/`MANUAL_INJECTION` (operator-control moments). Drop-risk audit passed: the Events/Comms split is the `FAILURE_EVENT_RE` failure-regex (`_FAILED|_ERROR|SWAP_BLOCKED|SWAP_SKIPPED|WARNING|SHORTFALL|CAPPED|GUARDRAIL`) — the new type matches nothing, so it natively routes to the **Events** tab; `BotEvent['type']` is an open `string` so no union change was needed; the engine side carries the discipline (`rebasePending` latch — no re-arm/flop until the injected legs land as a fresh run head).
## Changes Applied — Bot StatusBar Upscale to Radar Parity (2026-11-06)

- **Bot Page `StatusBar.tsx` upscaled to Radar `StatusBar_R.tsx` text/size parity (operator ruling: Radar is the source of truth; `StatusBar_R.tsx` itself untouched).** Container `px-4 py-2 gap-4` → `px-6 py-4 min-h-[4rem] gap-6` (radar-exact class-for-class); left cluster `gap-4` → `gap-5`; connection dot `w-2.5 h-2.5 shadow-[0_0_6px]` → `w-3.5 h-3.5 shadow-[0_0_8px]`; connection label / Health label / health value / health score text `text-xs` → `text-sm`; all three `|` dividers +`text-lg` (including the bot-badge divider inside the `botPositionCount` conditional); ACTIVELY TRADING chip `text-xs px-2 py-0.5` → `text-sm px-3 py-1.5` (conditional red `bg-red-900/60/… `border`red-700` / emerald `bg-emerald-900/40/…border-emerald-700` palette byte-identical to Radar's chip); DRY RUN badge `text-[10px]` → `text-xs` (proportional one-size bump — no Radar-native DRY RUN badge exists to copy; px/py kept). **`Bot ● N` badge untouched — already at exact Radar parity** (`text-sm` gray-500 uppercase label, `w-2 h-2 bg-blue-400` pulse dot `shadow-[0_0_8px_rgba(59,130,246,0.9)]`, `text-sm` bold tabular-nums count). Zero logic/value changes: all props (`botPositionCount` conditional, `dryRun` conditional, `HALTED` conditional, `--` feed-gap rule) byte-preserved; class-only diff.
- **Verification:** in-container `npx tsc --noEmit` clean (exit 0); `GET :3000/bot` → **200** (0.6 s — dev-server on-demand compile already warm, bind-mount hot-reload carried the edit live, **no container rebuild needed**); operator visual confirm vs Radar pending.
- **Follow-up same day — top nav bar (`TopNavBar.tsx`) upscaled to Radar `TopNavBar_R.tsx` size parity (Radar untouched):** left cyan dot `w-2 h-2` → `w-3 h-3`; "MYXRPL BOT ENGINE" `text-[10px]` → `text-[18px]`; "BIOLUMINESCENT POND" `text-[8px]` → `text-[16px]`; right emerald dot `w-1.5 h-1.5` → `w-3 h-3` + glow `shadow-[0_0_4px]` → `[0_0_6px]`. Bot's own text (ENGINE vs WALLET / POND vs POND & MANUAL SWAP NODES) and colors kept — size/geometry only. Operator's follow-up go — Radar's `animate-pulse` copied onto the right dot: it is now byte-identical to `TopNavBar_R.tsx`'s (`w-3 h-3 rounded-full bg-emerald-500/60 … shadow-[0_0_6px_rgba(16,185,129,0.3)] animate-pulse`) — fully uniform with the Radar nav. Verify: tsc clean; `GET :3000/bot` → **200**.


