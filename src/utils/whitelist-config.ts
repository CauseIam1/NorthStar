import fs from 'fs'
import path from 'path'

// ─── Wallet Whitelist Types ───────────────────────────────────────────

export interface WhitelistWallet {
  address: string
  label: string
  tag: string
}

export interface WhitelistConfig {
  wallets: WhitelistWallet[]
}

// ─── Asset Whitelist Types ────────────────────────────────────────────

export type AssetCategory = 'base' | 'meme' | 'stablecoin' | 'sidechain'

export interface WhitelistedAsset {
  currency: string
  issuer: string
  label: string
  category: AssetCategory
}

export interface AssetWhitelistConfig {
  description: string
  assets: WhitelistedAsset[]
  fiat_stablecoin_rule: string
  categories: Record<AssetCategory, string>
}

// ─── Path Resolution Helpers ──────────────────────────────────────────

/**
 * Resolves a config file path, trying Docker container path first,
 * then local development fallback.
 */
function resolveConfigPath(filename: string): string | null {
  const dockerPath = `/app/config/${filename}`
  const localPath = path.resolve(process.cwd(), '..', '..', 'config', filename)

  if (fs.existsSync(dockerPath)) return dockerPath
  if (fs.existsSync(localPath)) return localPath
  return null
}

// ─── Wallet Whitelist ─────────────────────────────────────────────────

/**
 * Reads the dashboard_whitelist.json config file.
 * The config file is mounted at /app/config/dashboard_whitelist.json in the Docker container,
 * or falls back to the project root config/ directory for local development.
 */
export function loadWhitelistConfig(): WhitelistConfig {
  const configPath = resolveConfigPath('dashboard_whitelist.json')

  if (!configPath) {
    console.warn('[WHITELIST-CONFIG] No dashboard_whitelist.json found')
    return { wallets: [] }
  }

  try {
    const raw = fs.readFileSync(configPath, 'utf-8')
    const config: WhitelistConfig = JSON.parse(raw)

    // Validate structure
    if (!config.wallets || !Array.isArray(config.wallets)) {
      console.error('[WHITELIST-CONFIG] Invalid config structure: missing "wallets" array')
      return { wallets: [] }
    }

    // Validate each wallet entry
    const validWallets = config.wallets.filter((w: any) => {
      if (!w.address || typeof w.address !== 'string' || !w.address.startsWith('r')) {
        console.warn('[WHITELIST-CONFIG] Skipping invalid wallet entry (bad address):', w)
        return false
      }
      if (!w.tag || typeof w.tag !== 'string') {
        console.warn('[WHITELIST-CONFIG] Skipping wallet entry missing tag:', w.address)
        return false
      }
      return true
    })

    console.log(`[WHITELIST-CONFIG] Loaded ${validWallets.length} wallets from ${configPath}`)
    return { wallets: validWallets }
  } catch (error) {
    console.error('[WHITELIST-CONFIG] Failed to parse config file:', error)
    return { wallets: [] }
  }
}

/**
 * Returns just the array of wallet addresses from the config.
 */
export function getWhitelistAddresses(): string[] {
  const config = loadWhitelistConfig()
  return config.wallets.map(w => w.address)
}

/**
 * Returns a map of address -> tag for quick lookup.
 */
export function getWhitelistTagMap(): Record<string, string> {
  const config = loadWhitelistConfig()
  const map: Record<string, string> = {}
  for (const w of config.wallets) {
    map[w.address] = w.tag
  }
  return map
}

// ─── Asset Whitelist ──────────────────────────────────────────────────

let cachedAssetWhitelist: AssetWhitelistConfig | null = null

/**
 * Reads the shared asset_whitelist.json config file.
 * This is the single source of truth for all whitelisted tokens,
 * synced from trading-bot/src/main/java/AssetWhitelist.java.
 * Results are cached in memory after first load.
 */
export function loadAssetWhitelist(): AssetWhitelistConfig {
  if (cachedAssetWhitelist) return cachedAssetWhitelist

  const configPath = resolveConfigPath('asset_whitelist.json')

  if (!configPath) {
    console.warn('[ASSET-WHITELIST] No asset_whitelist.json found')
    return { description: '', assets: [], fiat_stablecoin_rule: '', categories: {} as Record<AssetCategory, string> }
  }

  try {
    const raw = fs.readFileSync(configPath, 'utf-8')
    const config: AssetWhitelistConfig = JSON.parse(raw)

    if (!config.assets || !Array.isArray(config.assets)) {
      console.error('[ASSET-WHITELIST] Invalid config structure: missing "assets" array')
      return { description: '', assets: [], fiat_stablecoin_rule: '', categories: {} as Record<AssetCategory, string> }
    }

    // Validate each asset entry
    const validAssets = config.assets.filter((a: any) => {
      if (!a.currency || typeof a.currency !== 'string') {
        console.warn('[ASSET-WHITELIST] Skipping asset with missing currency:', a)
        return false
      }
      if (!a.category || !['base', 'meme', 'stablecoin', 'sidechain'].includes(a.category)) {
        console.warn('[ASSET-WHITELIST] Skipping asset with invalid category:', a.currency, a.category)
        return false
      }
      return true
    })

    cachedAssetWhitelist = {
      ...config,
      assets: validAssets,
    }

    console.log(`[ASSET-WHITELIST] Loaded ${validAssets.length} assets from ${configPath}`)
    return cachedAssetWhitelist
  } catch (error) {
    console.error('[ASSET-WHITELIST] Failed to parse config file:', error)
    return { description: '', assets: [], fiat_stablecoin_rule: '', categories: {} as Record<AssetCategory, string> }
  }
}

/**
 * Returns the set of whitelisted currency codes (uppercase).
 * Useful for filtering queries and UI data to only show monitored tokens.
 */
export function getWhitelistedCurrencySet(): Set<string> {
  const config = loadAssetWhitelist()
  return new Set(config.assets.map(a => a.currency.toUpperCase()))
}

/**
 * Returns only capital-retention assets: XRP + meme coins.
 * Excludes stablecoins and sidechain tokens per the fiat/stablecoin rule.
 */
export function getCapitalRetentionAssets(): WhitelistedAsset[] {
  const config = loadAssetWhitelist()
  return config.assets.filter(a => a.category === 'base' || a.category === 'meme')
}

/**
 * Returns only stablecoin assets (pass-through settlement only).
 */
export function getStablecoinAssets(): WhitelistedAsset[] {
  const config = loadAssetWhitelist()
  return config.assets.filter(a => a.category === 'stablecoin')
}

/**
 * Looks up a single asset by currency code (case-insensitive).
 */
export function getAssetByCurrency(currency: string): WhitelistedAsset | undefined {
  const config = loadAssetWhitelist()
  return config.assets.find(a => a.currency.toUpperCase() === currency.toUpperCase())
}

/**
 * Returns a map of currency code -> WhitelistedAsset for O(1) lookups.
 */
export function getAssetMap(): Record<string, WhitelistedAsset> {
  const config = loadAssetWhitelist()
  const map: Record<string, WhitelistedAsset> = {}
  for (const a of config.assets) {
    map[a.currency.toUpperCase()] = a
  }
  return map
}

/**
 * Clears the in-memory asset whitelist cache.
 * Call this after hot-reloading the config file at runtime.
 */
export function clearAssetWhitelistCache(): void {
  cachedAssetWhitelist = null
  console.log('[ASSET-WHITELIST] Cache cleared')
}
