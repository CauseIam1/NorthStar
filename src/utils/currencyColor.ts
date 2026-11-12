/**
 * Universal Hex-to-Color Engine
 *
 * Deterministically maps any XRPL currency code (standard 3-char codes or
 * 40-character hex strings) to a vibrant, consistent HSL/Hex color.
 *
 * This replaces all hardcoded node color logic across 3D canvases and 2D HUDs,
 * giving every asset a permanent visual identity across all views (Radar, Bot,
 * Matrix) and creating immediate muscle memory regardless of which deck you're
 * looking at.
 */

// ── Action State Override Map ────────────────────────────────────────────────

const ACTION_STATE_COLORS: Record<string, string> = {
  EXPANDING: '#00FF88',   // Vibrant Green
  OVERRIDE: '#FF00FF',    // Tactical Magenta
  COMPRESSION: '#FF8800', // Warning Orange
}

/**
 * Returns the tactical override hex color for a given action state.
 * Returns null if the state has no override (caller should fall back to
 * getCurrencyColor for the asset's base identity).
 *
 * @param state - The action state string (e.g. "EXPANDING", "OVERRIDE", "COMPRESSION")
 * @returns The hex color for the state, or null if no override exists
 */
export function getActionStateColor(state: string): string | null {
  if (!state) return null
  const key = state.toUpperCase().trim()
  return ACTION_STATE_COLORS[key] ?? null
}

/**
 * Deterministically generates a vibrant HSL/Hex color from an XRPL currency
 * string or hex code.
 *
 * Rule 1 — Strict Determinism: FNV-1a hash guarantees identical output for
 *   identical input every single time.
 * Rule 2 — Anchor Reserve: "XRP" is hardcoded to #00A8FF (Canonical Blue).
 * Rule 3 — HSL Constraint Guardrails: Saturation 75%–90%, Lightness 55%–70%.
 *   No raw unconstrained RGB — no muddy browns, no unreadable dark colors.
 * Rule 4 — State Overrides: Use getActionStateColor() for tactical states;
 *   when returning to IDLE/WATCHING, revert to this function's base color.
 *
 * @param currencyCode - The raw XRPL currency code (e.g. "XRP", "$TRUMP",
 *   "4D454C414E494100000000000000000000000000", or a normalized readable form)
 * @returns An HSL color string suitable for CSS/Three.js, e.g. "hsl(210, 80%, 62%)"
 */
export function getCurrencyColor(currencyCode: string): string {
  if (!currencyCode) return '#94A3B8' // Fallback Slate

  const normalized = currencyCode.toUpperCase().trim()

  // ── Rule 2: Anchor Reserve ──────────────────────────────────────────────
  if (normalized === 'XRP') return '#00A8FF' // Canonical XRP Blue

  // ── Rule 1: Deterministic FNV-1a Hash ───────────────────────────────────
  let hash = 2166136261
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i)
    hash +=
      (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24)
  }

  // ── Rule 3: HSL Constraint Guardrails ───────────────────────────────────
  // Map hash to Hue (0° – 360°)
  const hue = Math.abs(hash) % 360

  // Saturation: strictly 75% – 90%
  const saturation = 75 + (Math.abs(hash >> 8) % 16) // 75–90

  // Lightness: strictly 55% – 70%
  const lightness = 55 + (Math.abs(hash >> 16) % 16) // 55–70

  return `hsl(${hue}, ${saturation}%, ${lightness}%)`
}

/**
 * Converts an HSL color string to a structured HSL object.
 * Useful for 3D canvas components that need raw HSL values.
 *
 * @param currencyCode - The raw XRPL currency code
 * @returns An object with h (0-360), s (0-100), l (0-100)
 */
export function getCurrencyColorHSL(
  currencyCode: string
): { h: number; s: number; l: number } {
  const hsl = getCurrencyColor(currencyCode)
  // Parse "hsl(H, S%, L%)" format
  const match = hsl.match(/hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)/)
  if (match) {
    return {
      h: parseInt(match[1], 10),
      s: parseInt(match[2], 10),
      l: parseInt(match[3], 10),
    }
  }
  // Fallback for hex colors like XRP's #00A8FF
  return { h: 200, s: 100, l: 50 }
}

/**
 * Returns a glow variant of the currency color (higher lightness, lower
 * saturation) suitable for bloom/glow effects in 3D scenes.
 *
 * @param currencyCode - The raw XRPL currency code
 * @returns An HSL color string for glow effects
 */
export function getCurrencyGlowColor(currencyCode: string): string {
  const base = getCurrencyColorHSL(currencyCode)
  return `hsl(${base.h}, ${Math.max(40, base.s - 20)}%, ${Math.min(90, base.l + 20)}%)`
}

/**
 * Returns a dim/ember variant of the currency color (lower lightness) suitable
 * for particle effects and ambient elements.
 *
 * @param currencyCode - The raw XRPL currency code
 * @returns An HSL color string for dim/ember effects
 */
export function getCurrencyEmberColor(currencyCode: string): string {
  const base = getCurrencyColorHSL(currencyCode)
  return `hsl(${base.h}, ${Math.min(100, base.s + 10)}%, ${Math.max(25, base.l - 25)}%)`
}

// ── Console Test Harness ────────────────────────────────────────────────────
// Run with: npx ts-node --eval "$(cat src/utils/currencyColor.ts)" or
// import and call testCurrencyColor() from a browser console.

if (typeof process !== 'undefined' && process.env.NODE_ENV === 'development') {
  const testCurrencies = ['$TRUMP', 'MELANIA', '4D454C414E494100000000000000000000000000']

  console.log('=== currencyColor.ts — HSL Constraint Verification ===')
  console.log('Rule 2 (Anchor): XRP →', getCurrencyColor('XRP'), '(expected #00A8FF)')
  console.log('')

  for (const code of testCurrencies) {
    const color = getCurrencyColor(code)
    const hsl = getCurrencyColorHSL(code)
    const satOk = hsl.s >= 75 && hsl.s <= 90
    const lightOk = hsl.l >= 55 && hsl.l <= 70
    const status = satOk && lightOk ? '✅' : '❌'
    console.log(
      `${status} ${code.padEnd(12)} → ${color.padEnd(22)} ` +
      `S:${String(hsl.s).padStart(2)}% (75-90) L:${String(hsl.l).padStart(2)}% (55-70)`
    )
  }

  console.log('')
  console.log('=== Action State Overrides ===')
  for (const state of ['EXPANDING', 'OVERRIDE', 'COMPRESSION', 'IDLE', 'WATCHING']) {
    const override = getActionStateColor(state)
    console.log(`  ${state.padEnd(14)} → ${override ?? '(null — use base color)'}`)
  }
  console.log('')
  console.log('=== Determinism Check (same input → same output) ===')
  const a1 = getCurrencyColor('$TRUMP')
  const a2 = getCurrencyColor('$TRUMP')
  console.log(`  $TRUMP run 1: ${a1}`)
  console.log(`  $TRUMP run 2: ${a2}`)
  console.log(`  Match: ${a1 === a2 ? '✅' : '❌'}`)
}