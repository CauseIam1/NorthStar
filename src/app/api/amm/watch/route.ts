import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * ── §43 operator-armed matrix watch seeding (2026-11-12) ────────────────────
 * POST proxy → trading-myxrpl /api/rotation/register (the §23 settle-tail
 * contract: ManualRotationEngine.registerInjection arms the flop watch with
 * EXPLICIT legs at the caller's anchorRatio and seeds ONE normalized-dash
 * asset_rotation_matrix row — pairKey/sourceCurrency/targetCurrency/
 * anchorRatio>0/deliveredAmount>0 required; issuer required only on issued
 * legs; XRP legs exempt). The Engine Watch Books' ◌ WATCH / ◌ WATCH ALL
 * buttons call this with the run's OWN merged-leg basis — zero new capital,
 * no injection, latest-wins re-arm on the same orientation. GET mirror is
 * ../positions/route.ts; validation is the upstream handler's (its 400
 * error text passes through verbatim), so this route stays thin by design.
 */
export async function POST(request: Request) {
  let bodyText = '';
  try {
    bodyText = await request.text();
  } catch {
    return NextResponse.json(
      { success: false, error: 'Request body unreadable' },
      { status: 400 },
    );
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch('http://trading-myxrpl:8085/api/rotation/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: bodyText,
      cache: 'no-store',
      signal: controller.signal,
    });
    const text = await response.text();
    return new NextResponse(text, {
      status: response.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error proxying rotation register:', error);
    return NextResponse.json(
      {
        success: false,
        error:
          'trading-myxrpl rotation register unreachable'
            + (error instanceof DOMException && error.name === 'AbortError'
              ? ' (10s timeout)'
              : ''),
      },
      { status: 502 },
    );
  } finally {
    clearTimeout(timeout);
  }
}