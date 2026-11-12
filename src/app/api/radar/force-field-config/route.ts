import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Thin proxy: Radar Force Field dial persistence → trading-myxrpl hot-reloadable
 *  engine tunables (/app/shared/myxrpl_config.json, mtime-based live reload). */
export async function GET() {
  try {
    const response = await fetch('http://trading-myxrpl:8085/api/manual/config', {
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
    console.error('force-field-config GET proxy error:', error);
    return NextResponse.json(
      { success: false, error: 'trading-myxrpl unreachable' },
      { status: 502 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.text();
    const response = await fetch('http://trading-myxrpl:8085/api/manual/config', {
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
    console.error('force-field-config POST proxy error:', error);
    return NextResponse.json(
      { success: false, error: 'trading-myxrpl unreachable' },
      { status: 502 },
    );
  }
}