import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Thin proxy: Radar HUD queue flush → trading-myxrpl durable pending store. */
export async function POST() {
  try {
    const response = await fetch('http://trading-myxrpl:8085/api/manual/flush-pending', {
      method: 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    const data = await response.text();
    return new NextResponse(data, {
      status: response.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('flush-pending proxy error:', error);
    return NextResponse.json(
      { success: false, error: 'trading-myxrpl unreachable' },
      { status: 502 },
    );
  }
}