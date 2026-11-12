import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Thin proxy: Radar HUD "PUSH TO XAMAN" → trading-myxrpl manual payload funnel.
 *  Mirrors the /api/amm/positions proxy pattern — myxrpl :8085 is the payload
 *  home (durable /app/shared/myxrpl_pending_payloads.json truth file). */
export async function POST(request: Request) {
  try {
    const body = await request.text();
    const response = await fetch('http://trading-myxrpl:8085/api/manual/push-swap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
    const data = await response.text();
    return new NextResponse(data, {
      status: response.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('push-swap proxy error:', error);
    return NextResponse.json(
      { success: false, error: 'trading-myxrpl unreachable' },
      { status: 502 },
    );
  }
}