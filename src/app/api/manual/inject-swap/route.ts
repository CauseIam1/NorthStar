import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Thin proxy: InjectionModal execution target for Radar → trading-myxrpl manual
 *  funnel. Mirrors the bot's inject request contract, but queues a TRADING_WALLET
 *  Xaman payload instead of autonomously executing a bot swap. */
export async function POST(request: Request) {
  try {
    const body = await request.text();
    const response = await fetch('http://trading-myxrpl:8085/api/manual/inject-swap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    });
    const data = await response.text();
    return new NextResponse(data, {
      status: response.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('inject-swap proxy error:', error);
    return NextResponse.json(
      { success: false, error: 'trading-myxrpl unreachable' },
      { status: 502 },
    );
  }
}