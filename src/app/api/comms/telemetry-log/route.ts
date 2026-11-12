export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'

const QUESTDB_EXEC = 'http://questdb:9000/exec'

async function questdbQuery(sql: string): Promise<any> {
  const url = `${QUESTDB_EXEC}?query=${encodeURIComponent(sql)}`
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) })
  if (!response.ok) {
    const body = await response.text()
    throw new Error(`QuestDB HTTP ${response.status}: ${body}`)
  }
  return response.json()
}

export interface TelemetryLogEntry {
  timestamp: string
  ruleName: string
  triggerValue: string
  status: string
  message: string
}

export async function GET() {
  try {
    // Fetch latest 100 entries from alert_rule_fire_log, ordered by timestamp
    // descending. The table's descriptive column is `asset` (SYMBOL, e.g.
    // "$TRUMP/ATM") — there is no `trigger_value` column in the schema; it is
    // mapped positionally into the UI's triggerValue field (row[2]) below.
    const result = await questdbQuery(
      `SELECT timestamp, rule_name, asset, status, message
       FROM alert_rule_fire_log
       ORDER BY timestamp DESC
       LIMIT 100`
    )

    // QuestDB returns { columns: [...], dataset: [[...], [...]] }
    const rows: TelemetryLogEntry[] = []
    if (result && result.dataset) {
      for (const row of result.dataset) {
        rows.push({
          timestamp: row[0] || null,
          ruleName: row[1] || 'Unknown',
          triggerValue: row[2] || 'N/A',
          status: row[3] || 'FIRED',
          message: row[4] || '',
        })
      }
    }

    return NextResponse.json({
      success: true,
      count: rows.length,
      entries: rows,
      timestamp: new Date().toISOString(),
    })
  } catch (error: any) {
    console.error('[telemetry-log] QuestDB query error:', error)
    // Return empty dataset on error so the UI degrades gracefully
    return NextResponse.json({
      success: false,
      count: 0,
      entries: [],
      error: error.message || 'QuestDB unavailable',
      timestamp: new Date().toISOString(),
    })
  }
}