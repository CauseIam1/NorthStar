import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Thin proxy: live pending-payload truth for the Radar HUD → trading-myxrpl. */
export async function GET() {
  try {
    const response = await fetch('http://trading-myxrpl:8085/api/manual/pending', {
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
    console.error('pending proxy error:', error);
    return NextResponse.json(
      { success: false, error: 'trading-myxrpl unreachable', count: 0, payloads: [] },
      { status: 502 },
    );
  }
}