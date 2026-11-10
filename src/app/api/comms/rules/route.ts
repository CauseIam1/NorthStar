export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const RULES_FILE = path.join(process.cwd(), 'data', 'alert_rules.json')

interface AlertRule {
  id: string
  name: string
  description: string
  enabled: boolean
  gotifyAppId: number
  priority: number
  cooldownSeconds: number
  triggerType: string
  triggerConfig: Record<string, any>
  createdAt: string
  updatedAt: string
  lastFiredAt: string | null
  fireCount: number
}

interface CommsRule {
  id: string
  name: string
  description: string
  enabled: boolean
  status: 'ACTIVE' | 'MUTED' | 'PAUSED'
  triggerType: string
  lastFiredAt: string | null
  fireCount: number
}

function readRules(): AlertRule[] {
  try {
    if (!fs.existsSync(RULES_FILE)) {
      return []
    }
    const raw = fs.readFileSync(RULES_FILE, 'utf-8')
    return JSON.parse(raw) as AlertRule[]
  } catch {
    return []
  }
}

function readMuteState(): boolean {
  try {
    const muteFile = path.join(process.cwd(), 'shared', 'mute_state.json')
    if (!fs.existsSync(muteFile)) {
      return false
    }
    const raw = fs.readFileSync(muteFile, 'utf-8')
    const data = JSON.parse(raw)
    // isMuted is the live key (mute route writes it); legacy `muted` tolerated
    return data.isMuted === true || data.muted === true
  } catch {
    return false
  }
}

export async function GET() {
  try {
    const rules = readRules()
    const globalMuted = readMuteState()

    const commsRules: CommsRule[] = rules.map((rule) => ({
      id: rule.id,
      name: rule.name,
      description: rule.description,
      enabled: rule.enabled,
      status: globalMuted
        ? 'MUTED'
        : rule.enabled
        ? 'ACTIVE'
        : 'PAUSED',
      triggerType: rule.triggerType,
      lastFiredAt: rule.lastFiredAt,
      fireCount: rule.fireCount,
    }))

    return NextResponse.json({
      rules: commsRules,
      globalMuted,
      totalRules: commsRules.length,
      activeCount: commsRules.filter((r) => r.status === 'ACTIVE').length,
      mutedCount: commsRules.filter((r) => r.status === 'MUTED').length,
      pausedCount: commsRules.filter((r) => r.status === 'PAUSED').length,
    })
  } catch (error) {
    console.error('Comms rules GET error:', error)
    return NextResponse.json(
      { error: 'Failed to read comms rules' },
      { status: 500 }
    )
  }
}