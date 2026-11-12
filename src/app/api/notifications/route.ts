export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextRequest, NextResponse } from 'next/server'

const GOTIFY_URL = 'http://gotify:80'
const GOTIFY_AUTH = 'Basic ' + Buffer.from('admin:admin').toString('base64')

interface GotifyApp {
  id: number
  token: string
  name: string
  description: string
  internal: boolean
  image: string
  defaultPriority: number
  lastUsed: string | null
}

interface GotifyMessage {
  id: number
  appid: number
  message: string
  title: string
  priority: number
  date: string
}

export async function GET() {
  try {
    // Fetch all applications
    const appsRes = await fetch(`${GOTIFY_URL}/application`, {
      headers: { Authorization: GOTIFY_AUTH },
      signal: AbortSignal.timeout(5000),
    })
    if (!appsRes.ok) {
      console.warn(`Notifications: Gotify returned ${appsRes.status}, returning empty list`)
      return NextResponse.json({ apps: [], notifications: [] })
    }
    const apps: GotifyApp[] = await appsRes.json()

    // Fetch messages for each application (last 50 per app)
    const appsWithMessages = await Promise.all(
      apps.map(async (app) => {
        try {
          const msgRes = await fetch(
            `${GOTIFY_URL}/application/${app.id}/message?limit=50`,
            {
              headers: { Authorization: GOTIFY_AUTH },
              signal: AbortSignal.timeout(5000),
            }
          )
          if (!msgRes.ok) return { ...app, messages: [] }
          const data = await msgRes.json()
          return {
            ...app,
            messages: (data.messages || []) as GotifyMessage[],
          }
        } catch {
          return { ...app, messages: [] }
        }
      })
    )

    // Flatten all messages into a notifications array for the holodeck telemetry hook
    const allMessages: GotifyMessage[] = []
    for (const app of appsWithMessages) {
      if (app.messages && Array.isArray(app.messages)) {
        allMessages.push(...app.messages)
      }
    }
    // Sort by date descending (newest first)
    allMessages.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

    return NextResponse.json({
      apps: appsWithMessages,
      notifications: allMessages,
    })
  } catch (error) {
    console.warn('Notifications: Gotify unreachable, returning empty list:', (error as Error).message)
    return NextResponse.json({ apps: [], notifications: [] })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, description } = body

    if (!name) {
      return NextResponse.json(
        { error: 'Application name is required' },
        { status: 400 }
      )
    }

    const res = await fetch(`${GOTIFY_URL}/application`, {
      method: 'POST',
      headers: {
        Authorization: GOTIFY_AUTH,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        description: description || '',
      }),
    })

    if (!res.ok) {
      const errText = await res.text()
      return NextResponse.json(
        { error: `Gotify error: ${errText}` },
        { status: 502 }
      )
    }

    const app: GotifyApp = await res.json()
    return NextResponse.json({ application: app })
  } catch (error) {
    console.error('Notification create error:', error)
    return NextResponse.json(
      { error: 'Failed to create notification app' },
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
        { error: 'Application ID is required' },
        { status: 400 }
      )
    }

    const body = await request.json()
    const { name, description } = body

    if (!name) {
      return NextResponse.json(
        { error: 'Application name is required' },
        { status: 400 }
      )
    }

    const res = await fetch(`${GOTIFY_URL}/application/${id}`, {
      method: 'PUT',
      headers: {
        Authorization: GOTIFY_AUTH,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        description: description || '',
      }),
    })

    if (!res.ok) {
      const errText = await res.text()
      return NextResponse.json(
        { error: `Gotify error: ${errText}` },
        { status: 502 }
      )
    }

    const app: GotifyApp = await res.json()
    return NextResponse.json({ application: app })
  } catch (error) {
    console.error('Notification update error:', error)
    return NextResponse.json(
      { error: 'Failed to update notification app' },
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
        { error: 'Application ID is required' },
        { status: 400 }
      )
    }

    const res = await fetch(`${GOTIFY_URL}/application/${id}`, {
      method: 'DELETE',
      headers: { Authorization: GOTIFY_AUTH },
    })

    if (!res.ok) {
      return NextResponse.json(
        { error: `Gotify returned ${res.status}` },
        { status: 502 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Notification delete error:', error)
    return NextResponse.json(
      { error: 'Failed to delete notification app' },
      { status: 500 }
    )
  }
}