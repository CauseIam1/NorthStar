export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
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
  } catch (error) {
    console.error('Failed to read alert rules:', error)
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

export async function GET() {
  try {
    const rules = readRules()
    return NextResponse.json({ rules })
  } catch (error) {
    console.error('Alert rules GET error:', error)
    return NextResponse.json(
      { error: 'Failed to read alert rules' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, description, gotifyAppId, priority, cooldownSeconds, triggerType, triggerConfig } = body

    if (!name || !triggerType) {
      return NextResponse.json(
        { error: 'name and triggerType are required' },
        { status: 400 }
      )
    }

    const rules = readRules()

    const newRule: AlertRule = {
      id: `rule-${Date.now()}`,
      name: name.trim(),
      description: description?.trim() || '',
      enabled: body.enabled !== undefined ? body.enabled : true,
      gotifyAppId: gotifyAppId || 1,
      priority: priority || 5,
      cooldownSeconds: cooldownSeconds || 300,
      triggerType: triggerType.trim(),
      triggerConfig: triggerConfig || {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastFiredAt: null,
      fireCount: 0,
    }

    rules.push(newRule)
    writeRules(rules)

    return NextResponse.json({ rule: newRule }, { status: 201 })
  } catch (error) {
    console.error('Alert rules POST error:', error)
    return NextResponse.json(
      { error: 'Failed to create alert rule' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json(
        { error: 'Rule ID is required' },
        { status: 400 }
      )
    }

    const body = await request.json()
    const rules = readRules()
    const index = rules.findIndex((r) => r.id === id)

    if (index === -1) {
      return NextResponse.json(
        { error: 'Rule not found' },
        { status: 404 }
      )
    }

    const existing = rules[index]

    // Merge updates, preserving immutable fields
    rules[index] = {
      ...existing,
      name: body.name !== undefined ? body.name.trim() : existing.name,
      description: body.description !== undefined ? body.description.trim() : existing.description,
      enabled: body.enabled !== undefined ? body.enabled : existing.enabled,
      gotifyAppId: body.gotifyAppId !== undefined ? body.gotifyAppId : existing.gotifyAppId,
      priority: body.priority !== undefined ? body.priority : existing.priority,
      cooldownSeconds: body.cooldownSeconds !== undefined ? body.cooldownSeconds : existing.cooldownSeconds,
      triggerType: body.triggerType !== undefined ? body.triggerType.trim() : existing.triggerType,
      triggerConfig: body.triggerConfig !== undefined ? body.triggerConfig : existing.triggerConfig,
      updatedAt: new Date().toISOString(),
    }

    writeRules(rules)

    return NextResponse.json({ rule: rules[index] })
  } catch (error) {
    console.error('Alert rules PUT error:', error)
    return NextResponse.json(
      { error: 'Failed to update alert rule' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json(
        { error: 'Rule ID is required' },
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

    rules.splice(index, 1)
    writeRules(rules)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Alert rules DELETE error:', error)
    return NextResponse.json(
      { error: 'Failed to delete alert rule' },
      { status: 500 }
    )
  }
}