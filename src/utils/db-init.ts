import { Client } from 'pg'
import { loadWhitelistConfig } from './whitelist-config'

// Database connection configuration
const dbConfig = {
  host: 'questdb',
  port: 8812,
  database: 'qdb',
  user: 'admin',
  password: 'quest',
}

async function initializeDatabase() {
  const client = new Client(dbConfig)
  
  try {
    await client.connect()
    console.log('Connected to QuestDB')
    
    // Create tracked_wallets table
    const createWalletsTable = `
      CREATE TABLE IF NOT EXISTS tracked_wallets (
        wallet_address SYMBOL,
        tag STRING,
        created_at TIMESTAMP
      ) TIMESTAMP(created_at) PARTITION BY DAY
    `
    
    await client.query(createWalletsTable)
    console.log('Created tracked_wallets table')
    
    // Create transactions table with time-series optimization
    const createTransactionsTable = `
      CREATE TABLE IF NOT EXISTS transactions (
        timestamp TIMESTAMP,
        tx_hash SYMBOL,
        wallet_address SYMBOL,
        asset_sold SYMBOL,
        amount_sold DOUBLE,
        asset_bought SYMBOL,
        amount_bought DOUBLE
      ) TIMESTAMP(timestamp) PARTITION BY DAY
    `
    
    await client.query(createTransactionsTable)
    console.log('Created transactions table')
    
    // Create index on wallet_address for faster queries
    const createIndex = `
      ALTER TABLE transactions ALTER COLUMN wallet_address ADD INDEX
    `
    
    await client.query(createIndex)
    console.log('Created index on wallet_address')
    
    // Create address_whitelist table
    const createWhitelistTable = `
      CREATE TABLE IF NOT EXISTS address_whitelist (
        address SYMBOL,
        label STRING,
        asset SYMBOL,
        issuer SYMBOL,
        status SYMBOL,
        added_at TIMESTAMP
      ) TIMESTAMP(added_at) PARTITION BY DAY
    `
    
    await client.query(createWhitelistTable)
    console.log('Created address_whitelist table')

    // Auto-seed wallets from dashboard_whitelist.json config
    const config = loadWhitelistConfig()
    if (config.wallets.length > 0) {
      console.log(`[DB-INIT] Auto-seeding ${config.wallets.length} wallets from dashboard_whitelist.json...`)
      
      for (const wallet of config.wallets) {
        // Seed tracked_wallets (upsert: skip if already exists)
        try {
          await client.query(
            `INSERT INTO tracked_wallets (wallet_address, tag, created_at)
             VALUES ($1, $2, now())
             EXCEPT
             SELECT wallet_address, tag, created_at FROM tracked_wallets WHERE wallet_address = $1`,
            [wallet.address, wallet.tag]
          )
          console.log(`[DB-INIT] Seeded tracked_wallets: ${wallet.address} (${wallet.tag})`)
        } catch (e: any) {
          // QuestDB may not support EXCEPT — fall back to checking existence first
          console.warn(`[DB-INIT] EXCEPT insert failed for ${wallet.address}, trying alternative...`, e.message)
          try {
            const existing = await client.query(
              `SELECT wallet_address FROM tracked_wallets WHERE wallet_address = $1`,
              [wallet.address]
            )
            if (existing.rows.length === 0) {
              await client.query(
                `INSERT INTO tracked_wallets (wallet_address, tag, created_at) VALUES ($1, $2, now())`,
                [wallet.address, wallet.tag]
              )
              console.log(`[DB-INIT] Seeded tracked_wallets (fallback): ${wallet.address} (${wallet.tag})`)
            } else {
              console.log(`[DB-INIT] Wallet already tracked, skipping: ${wallet.address}`)
            }
          } catch (e2: any) {
            console.error(`[DB-INIT] Failed to seed tracked_wallets for ${wallet.address}:`, e2.message)
          }
        }

        // Seed address_whitelist (upsert: skip if already exists)
        try {
          await client.query(
            `INSERT INTO address_whitelist (address, label, asset, issuer, status, added_at)
             VALUES ($1, $2, 'XRP', NULL, 'active', now())
             EXCEPT
             SELECT address, label, asset, issuer, status, added_at FROM address_whitelist WHERE address = $1`,
            [wallet.address, wallet.label]
          )
          console.log(`[DB-INIT] Seeded address_whitelist: ${wallet.address} (${wallet.label})`)
        } catch (e: any) {
          console.warn(`[DB-INIT] EXCEPT insert failed for whitelist ${wallet.address}, trying alternative...`, e.message)
          try {
            const existing = await client.query(
              `SELECT address FROM address_whitelist WHERE address = $1`,
              [wallet.address]
            )
            if (existing.rows.length === 0) {
              await client.query(
                `INSERT INTO address_whitelist (address, label, asset, issuer, status, added_at) VALUES ($1, $2, 'XRP', NULL, 'active', now())`,
                [wallet.address, wallet.label]
              )
              console.log(`[DB-INIT] Seeded address_whitelist (fallback): ${wallet.address} (${wallet.label})`)
            } else {
              console.log(`[DB-INIT] Address already whitelisted, skipping: ${wallet.address}`)
            }
          } catch (e2: any) {
            console.error(`[DB-INIT] Failed to seed address_whitelist for ${wallet.address}:`, e2.message)
          }
        }
      }
      
      console.log('[DB-INIT] Wallet auto-seeding complete')
    } else {
      console.warn('[DB-INIT] No wallets found in dashboard_whitelist.json — skipping auto-seed')
    }
    
    console.log('Database initialization completed successfully')
    
  } catch (error) {
    console.error('Database initialization failed:', error)
  } finally {
    await client.end()
  }
}

export { initializeDatabase }
