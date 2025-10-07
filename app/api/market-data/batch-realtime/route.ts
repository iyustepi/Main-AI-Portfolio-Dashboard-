import { NextRequest, NextResponse } from 'next/server';
import { getBatchRealtimeQuotes } from '@/lib/market-data/market-data-service';

export const runtime = 'nodejs';

/**
 * POST /api/market-data/batch-realtime
 * Get real-time quotes for multiple symbols with caching
 *
 * Request body:
 * {
 *   symbols: string[];
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { symbols } = body as { symbols: string[] };

    if (!Array.isArray(symbols) || symbols.length === 0) {
      return NextResponse.json(
        { error: 'Symbols array required' },
        { status: 400 }
      );
    }

    const quotes = await getBatchRealtimeQuotes(symbols);

    // Create a map for easy lookup
    const quotesMap: { [symbol: string]: any } = {};
    for (const quote of quotes) {
      quotesMap[quote.symbol] = {
        price: quote.price,
        change: quote.change,
        changePercent: quote.changePercent,
        previousClose: quote.previousClose,
        high52w: quote.high52w,
        low52w: quote.low52w,
        timestamp: quote.timestamp,
        source: quote.source,
      };
    }

    return NextResponse.json({ quotes: quotesMap });
  } catch (error: any) {
    console.error('Batch realtime quotes error:', error?.message || error);
    return NextResponse.json(
      { error: 'Failed to fetch batch realtime quotes' },
      { status: 500 }
    );
  }
}
