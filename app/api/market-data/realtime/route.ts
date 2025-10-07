import { NextRequest, NextResponse } from 'next/server';
import { getRealtimeQuote } from '@/lib/market-data/market-data-service';

export const runtime = 'nodejs';

/**
 * GET /api/market-data/realtime
 * Get real-time quote for a single symbol with caching
 *
 * Query params:
 * - symbol: Stock ticker (required)
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const symbol = searchParams.get('symbol');

    if (!symbol) {
      return NextResponse.json(
        { error: 'Symbol parameter required' },
        { status: 400 }
      );
    }

    const quote = await getRealtimeQuote(symbol);

    if (!quote) {
      return NextResponse.json(
        { error: `No quote found for ${symbol}` },
        { status: 404 }
      );
    }

    return NextResponse.json(quote);
  } catch (error: any) {
    console.error('Realtime quote error:', error?.message || error);
    return NextResponse.json(
      { error: 'Failed to fetch realtime quote' },
      { status: 500 }
    );
  }
}
