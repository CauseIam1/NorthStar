import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Thin proxy: the shared circuit breaker (mute_state.json) owned by the whole
 *  mesh — trading-bot's MuteStateManager and trading-myxrpl read the same file. */
export async function GET() {
  try {
    const response = await fetch('http://trading-myxrpl:8085/api/manual/mute-state', {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    const data = await response.text();
    return new NextResponse(data, {
      status: response.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('mute-state GET proxy error:', error);
    return NextResponse.json(
      { success: false, error: 'trading-myxrpl unreachable', isMuted: false },
      { status: 502 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.text();
    const response = await fetch('http://trading-myxrpl:8085/api/manual/mute-state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    const data = await response.text();
    return new NextResponse(data, {
      status: response.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('mute-state POST proxy error:', error);
    return NextResponse.json(
      { success: false, error: 'trading-myxrpl unreachable' },
      { status: 502 },
    );
  }
}