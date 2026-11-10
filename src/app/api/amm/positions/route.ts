import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface AmmPosition {
  pairKey: string;
  sourceCurrency: string;
  targetCurrency: string;
  currentRatio: number;
  rollingMean: number;
  rollingStddev: number;
  principal: number;
  state: 'IDLE' | 'FLIP_ACTIVE' | 'THRESHOLD_CROSSED' | 'FLOP_TRIGGER';
}

export async function GET() {
  try {
    const response = await fetch('http://trading-myxrpl:8085/api/amm/positions', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch AMM positions: ${response.status}`);
    }

    const positions: AmmPosition[] = await response.json();

    return NextResponse.json({
      success: true,
      count: positions.length,
      positions,
    });
  } catch (error) {
    console.error('Error fetching AMM positions:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch AMM positions',
        positions: [],
      },
      { status: 500 }
    );
  }
}
