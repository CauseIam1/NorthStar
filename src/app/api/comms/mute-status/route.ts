export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const MUTE_FILE = path.join(process.cwd(), 'shared', 'mute_state.json')

interface MuteState {
  muted: boolean
  mutedAt: string | null
  mutedBy: string | null
  reason: string | null
}

interface SharedMuteState {
  isMuted: boolean
  mutedAt: string | null
  mutedBy: string
}

function readMuteState(): MuteState {
  try {
    if (!fs.existsSync(MUTE_FILE)) {
      return { muted: false, mutedAt: null, mutedBy: null, reason: null }
    }
    const raw = fs.readFileSync(MUTE_FILE, 'utf-8')
    const shared = JSON.parse(raw) as SharedMuteState
    return {
      muted: shared.isMuted ?? false,
      mutedAt: shared.mutedAt ?? null,
      mutedBy: shared.mutedBy || null,
      reason: null,
    }
  } catch {
    return { muted: false, mutedAt: null, mutedBy: null, reason: null }
  }
}

function writeMuteState(state: MuteState): void {
  const dir = path.dirname(MUTE_FILE)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  const shared: SharedMuteState = {
    isMuted: state.muted,
    mutedAt: state.mutedAt,
    mutedBy: state.mutedBy || '',
  }
  fs.writeFileSync(MUTE_FILE, JSON.stringify(shared, null, 2), 'utf-8')
}

export async function GET() {
  try {
    const state = readMuteState()
    return NextResponse.json(state)
  } catch (error) {
    console.error('Mute status GET error:', error)
    return NextResponse.json(
      { error: 'Failed to read mute state' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { muted, reason } = body as { muted: boolean; reason?: string }

    if (typeof muted !== 'boolean') {
      return NextResponse.json(
        { error: 'muted (boolean) is required' },
        { status: 400 }
      )
    }

    const newState: MuteState = {
      muted,
      mutedAt: muted ? new Date().toISOString() : null,
      mutedBy: muted ? 'comms-dashboard' : null,
      reason: muted ? reason || 'Manual toggle from Comms page' : null,
    }

    writeMuteState(newState)

    return NextResponse.json({
      success: true,
      ...newState,
    })
  } catch (error) {
    console.error('Mute status POST error:', error)
    return NextResponse.json(
      { error: 'Failed to update mute state' },
      { status: 500 }
    )
  }
}