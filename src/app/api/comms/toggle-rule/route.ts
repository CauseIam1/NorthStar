import { NextRequest, NextResponse } from 'next/server'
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

function writeRules(rules: AlertRule[]): void {
  const dir = path.dirname(RULES_FILE)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  fs.writeFileSync(RULES_FILE, JSON.stringify(rules, null, 2), 'utf-8')
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, enabled } = body as { id: string; enabled: boolean }

    if (!id || typeof enabled !== 'boolean') {
      return NextResponse.json(
        { error: 'id (string) and enabled (boolean) are required' },
        { status: 400 }
      )
    }

    const rules = readRules()
    const index = rules.findIndex((r) => r.id === id)

    if (index === -1) {
      return NextResponse.json(
        { error: 'Rule not found' },
        { status: 404 }
      )
    }

    const newEnabled = enabled
    rules[index] = {
      ...rules[index],
      enabled: newEnabled,
      updatedAt: new Date().toISOString(),
    }

    writeRules(rules)

    return NextResponse.json({
      success: true,
      rule: {
        id: rules[index].id,
        name: rules[index].name,
        enabled: rules[index].enabled,
        status: rules[index].enabled ? 'ACTIVE' : 'PAUSED',
        updatedAt: rules[index].updatedAt,
      },
    })
  } catch (error) {
    console.error('Toggle rule POST error:', error)
    return NextResponse.json(
      { error: 'Failed to toggle rule' },
      { status: 500 }
    )
  }
}