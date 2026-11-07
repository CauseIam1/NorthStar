export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const MUTE_FILE = path.join(process.cwd(), 'shared', 'mute_state.json')

interface MuteState {
  isMuted: boolean
  mutedAt: string | null
  mutedBy: string
}

function readMuteState(): MuteState {
  try {
    if (!fs.existsSync(MUTE_FILE)) {
      return { isMuted: false, mutedAt: null, mutedBy: '' }
    }
    const raw = fs.readFileSync(MUTE_FILE, 'utf-8')
    return JSON.parse(raw) as MuteState
  } catch {
    return { isMuted: false, mutedAt: null, mutedBy: '' }
  }
}

function writeMuteState(state: MuteState): void {
  const dir = path.dirname(MUTE_FILE)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  fs.writeFileSync(MUTE_FILE, JSON.stringify(state, null, 2), 'utf-8')
}

export async function GET() {
  try {
    const state = readMuteState()
    return NextResponse.json(state)
  } catch (error) {
    console.error('Mute state GET error:', error)
    return NextResponse.json(
      { error: 'Failed to read mute state' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { isMuted } = body

    if (typeof isMuted !== 'boolean') {
      return NextResponse.json(
        { error: 'isMuted (boolean) is required' },
        { status: 400 }
      )
    }

    const state: MuteState = {
      isMuted,
      mutedAt: isMuted ? new Date().toISOString() : null,
      mutedBy: isMuted ? (body.mutedBy || 'dashboard') : '',
    }

    writeMuteState(state)
    return NextResponse.json(state)
  } catch (error) {
    console.error('Mute state POST error:', error)
    return NextResponse.json(
      { error: 'Failed to update mute state' },
      { status: 500 }
    )
  }
}