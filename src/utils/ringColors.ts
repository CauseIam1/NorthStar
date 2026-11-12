import { getCurrencyColor, getCurrencyColorHSL } from '@/utils/currencyColor'

// ── Ring node color machinery (single source of truth) ─────────────────────
// Shared by the Bot page outer ring and the Radar page's stacked dual rings
// so both pages always agree on node color/profit semantics.
// 2026-10-20 wallet-wall ruling: Radar TOP circle = trading-bot active swap
// positions (bot book) — the identical instrument to the Bot page ring;
// Radar BOTTOM circle = manual wallet active swap positions (TRADING_WALLET
// book, the injected-swap pile). The FFE watch-universe nodes were retired
// from both canvases with this ruling.

// ── Outer-ring color mode (operator test toggle, 2026-10-18) ───────────────
// false = pure deterministic-color test mode: every ring watch-position node
//         renders its getCurrencyColor() currency color in visualState 'idle'
//         (no state tinting/pulsing) — always.
// true  = restore the PnL bucket vocabulary (white/emerald/amber/red).
export const RING_PNL_BUCKET_COLORS: boolean = false

// ── Radial PnL orbit gauge (shared formula) ────────────────────────────────
// Node orbit radius encodes the held leg's gross profit — the ONLY input.
// Balance/pile size never touches orbit math (ring spheres stay fixed 0.35;
// the catConfig.radius(value) mass-scaling fallback only ever sizes the core
// AMM ball). Identical math on both pages; callers clamp nothing further.
// 2026-11-06 operator rescale ("move in or out based on their % profit/loss"):
// the old linear `4.5 − 0.02 × pnl%` squashed the live near-breakeven manual
// pile (28 rows, −5.3%…+4.8%, every row priced and distinct) into a
// 0.20-unit radial span — under a third of one node's width, so every node
// read as one flat co-orbital circle. tanh folds per-node spreads outward
// while ENDPOINTS STAY IDENTICAL:
//   breakeven (0%) → 4.5 · ±2% → ±0.20 · ±5% → ±0.49 · ±10% → ±0.92
//   ±25% → ±1.70 · ≥+100% saturates → 2.5 · ≤−100% saturates → 6.5
// (|2·tanh| can never exceed 2.0, so the clamp is belt-and-braces.)
// Live re-derivation: −5.3%…+4.8% now renders 5.02…4.03 (0.99-unit span,
// ~4.9× the old) on the SAME pnl inputs and glide/render machinery.
export function pnlOrbitRadius(grossProfitPercent: number): number {
  return Math.max(2.5, Math.min(6.5, 4.5 - 2.0 * Math.tanh(grossProfitPercent / 20)))
}

// ── Outer-ring color uniqueness (2026-10-18, operator request) ─────────────
// The HELD leg repeats across runs (e.g. three pairs all sitting in 404) and
// two different symbols can FNV-hash into identical HSL bands — both produced
// exact duplicate node colors on the ring. resolveUniqueRingColor() keeps the
// FIRST occurrence's pure getCurrencyColor() value and rotates every
// collision's hue by +45° (same currency saturation/lightness band, so each
// sibling stays recognizable as the same asset family) until the color string
// is unused; lightness steps are the (logically unreachable) last resort.
// Deterministic per render pass: same positions in the same order → same
// colors on every poll. Callers scope the seen-set (per-ring on the Bot page,
// shared across both stacked circles on the Radar page — bucket mode never
// touches this helper).
export function resolveUniqueRingColor(symbol: string, seen: Set<string>): string {
  const base = getCurrencyColor(symbol)
  if (!seen.has(base)) {
    seen.add(base)
    return base
  }

  // getCurrencyColorHSL re-parses the same color (and maps XRP's #00A8FF to
  // its {h:200, s:100, l:50} equivalent), so rotations stay in-band.
  const { h, s, l } = getCurrencyColorHSL(symbol)
  // 8 hue steps cover the full wheel for this asset
  for (let step = 1; step <= 8; step++) {
    const hue = (h + 45 * step) % 360
    const candidate = `hsl(${hue}, ${s}%, ${l}%)`
    if (!seen.has(candidate)) {
      seen.add(candidate)
      return candidate
    }
  }
  for (let step = 1; step <= 3; step++) {
    const candidate = `hsl(${h}, ${s}%, ${Math.max(25, l - 8 * step)}%)`
    if (!seen.has(candidate)) {
      seen.add(candidate)
      return candidate
    }
  }
  seen.add(base)
  return base
}