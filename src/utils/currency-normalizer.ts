/**
 * Currency Normalizer Utility
 *
 * On the XRP Ledger, standard currency codes are 3 characters (like XRP, USD, 404).
 * However, any currency code that doesn't fit standard ASCII (or is longer/customized)
 * is represented as a 160-bit hexadecimal string (40 characters long, like
 * 414C494345000000000000000000000000000000).
 *
 * This utility ensures that all currency codes flowing through the dashboard
 * are consistently normalized to human-readable form for display, while
 * preserving the raw hex form for database queries.
 *
 * The canonical mapping is maintained in the AssetWhitelist.java file on the
 * Java bot side. This utility mirrors that logic in TypeScript.
 */

/**
 * Known hex-to-readable mappings from the whitelist.
 * These are the assets we actively trade. The hex values are the XRPL
 * 40-character currency codes. The readable values are what we display.
 */
const HEX_TO_READABLE: Record<string, string> = {
  // Standard 3-char codes pass through unchanged
  XRP: 'XRP',
  XAH: 'XAH',
  ATM: 'ATM',
  SGB: 'SGB',
  USDC: 'USDC',
  RLUSD: 'RLUSD',
  USDT: 'USDT',
  // Custom codes with known hex representations
  '3430340000000000000000000000000000000000': '404',
  '245452554D500000000000000000000000000000': '$TRUMP',
  '4D454C414E494100000000000000000000000000': 'MELANIA',
  '5800000000000000000000000000000000000000': 'X',
  '424152524F4E5452554D50000000000000000000': 'BARRONTRUMP',
  '4C45444745524755590000000000000000000000': 'LEDGERGUY',
  '4245415200000000000000000000000000000000': 'BEAR',
  '48616E6400000000000000000000000000000000': 'Hand',
  '4C65646765724769726C00000000000000000000': 'LedgerGirl',
  '4555524F50000000000000000000000000000000': 'EUROP',
  '4242524C00000000000000000000000000000000': 'BBRL',
  '4155444400000000000000000000000000000000': 'AUDD',
  '464C520000000000000000000000000000000000': 'FLR',
}

/**
 * Converts a currency code to its human-readable form.
 *
 * - Standard 3-character codes (XRP, USD, ATM, etc.) pass through unchanged.
 * - 40-character hex codes are looked up in the known mapping.
 * - Unknown hex codes are returned as-is (with a warning logged).
 * - Already-readable codes pass through unchanged.
 *
 * @param currency - The raw currency code from the database or XRPL
 * @returns The human-readable currency code
 */
export function normalizeCurrency(currency: string): string {
  if (!currency || currency.length === 0) return currency

  // Standard 3-character codes pass through
  if (currency.length === 3) return currency

  // If it's a 40-character hex string, try to decode it
  if (currency.length === 40 && /^[0-9A-Fa-f]+$/.test(currency)) {
    const upper = currency.toUpperCase()
    if (HEX_TO_READABLE[upper]) {
      return HEX_TO_READABLE[upper]
    }

    // Try to decode unknown hex codes on the fly
    const decoded = hexToReadable(currency)
    if (decoded !== currency) {
      console.warn(
        `[currency-normalizer] Unknown hex code ${currency} decoded to "${decoded}" — consider adding to HEX_TO_READABLE map`
      )
      return decoded
    }

    console.warn(
      `[currency-normalizer] Unable to decode hex currency code: ${currency}`
    )
    return currency
  }

  // Already readable (e.g., "$TRUMP", "MELANIA", "BARRONTRUMP")
  return currency
}

/**
 * Decodes a 40-character XRPL hex currency code to its human-readable string.
 * XRPL pads hex currency codes with "00" byte pairs. We parse byte-by-byte
 * and stop at the first "00" padding byte.
 *
 * This mirrors the logic in AssetWhitelist.hexToString() on the Java side.
 *
 * @param hex - The 40-character hex string
 * @returns The decoded human-readable string, or the original hex if decoding fails
 */
export function hexToReadable(hex: string): string {
  if (!hex || hex.length !== 40) return hex

  try {
    let result = ''
    for (let i = 0; i < hex.length; i += 2) {
      const hexPair = hex.substring(i, i + 2)
      // "00" is the XRPL padding byte — stop here
      if (hexPair === '00') break
      const charCode = parseInt(hexPair, 16)
      if (charCode > 0 && charCode < 65536) {
        result += String.fromCharCode(charCode)
      }
    }
    if (result.length === 0) return hex
    return result
  } catch {
    return hex
  }
}

/**
 * Converts a human-readable currency code to its XRPL 40-character hex form.
 * Standard 3-character codes are returned as-is.
 *
 * This mirrors the logic in AssetWhitelist.stringToHex() on the Java side.
 *
 * @param readable - The human-readable currency code
 * @returns The 40-character hex string, or the original if it's a standard 3-char code
 */
export function readableToHex(readable: string): string {
  if (!readable || readable.length === 0) return readable

  // Standard 3-character codes pass through
  if (readable.length === 3) return readable

  // Check known reverse mapping
  for (const [hex, name] of Object.entries(HEX_TO_READABLE)) {
    if (name === readable) return hex
  }

  // Encode on the fly
  let hex = ''
  for (const char of readable) {
    hex += char.charCodeAt(0).toString(16).padStart(2, '0')
  }

  // Pad to 40 characters with zeros
  while (hex.length < 40) {
    hex += '0'
  }

  return hex.toUpperCase()
}

/**
 * Normalizes an asset pair string (e.g., "404→MELANIA" or "343034...→4D454C...")
 * to use human-readable currency codes.
 *
 * @param pairKey - The asset pair string in "ASSET1→ASSET2" format
 * @returns The normalized pair string with human-readable codes
 */
export function normalizePairKey(pairKey: string): string {
  if (!pairKey) return pairKey

  const parts = pairKey.split('→')
  if (parts.length !== 2) return pairKey

  return `${normalizeCurrency(parts[0])}→${normalizeCurrency(parts[1])}`
}

/**
 * Normalizes all currency fields in a transaction record.
 *
 * @param tx - A transaction object with asset_sold and asset_bought fields
 * @returns The transaction with normalized currency fields
 */
export function normalizeTransaction(tx: {
  asset_sold: string
  asset_bought: string
  [key: string]: unknown
}): typeof tx {
  return {
    ...tx,
    asset_sold: normalizeCurrency(tx.asset_sold),
    asset_bought: normalizeCurrency(tx.asset_bought),
  }
}