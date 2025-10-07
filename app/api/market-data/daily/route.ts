import { NextRequest, NextResponse } from 'next/server';
import { getDailyOHLCV, getHistoricalOHLCV } from '@/lib/market-data/market-data-service';
import { getTodayDate, getMostRecentTradingDay } from '@/lib/market-data/utils';

export const runtime = 'nodejs';

/**
 * GET /api/market-data/daily
 * Get daily OHLCV data for a single symbol
 *
 * Query params:
 * - symbol: Stock ticker (required)
 * - date: Date in YYYY-MM-DD format (optional, defaults to most recent trading day)
 * - startDate: Start date for range query (optional)
 * - endDate: End date for range query (optional)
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

    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const date = searchParams.get('date');

    // Range query
    if (startDate && endDate) {
      const data = await getHistoricalOHLCV(symbol, startDate, endDate);
      return NextResponse.json({ symbol, data });
    }

    // Single date query
    const targetDate = date || getMostRecentTradingDay();
    const data = await getDailyOHLCV(symbol, targetDate);

    if (!data) {
      return NextResponse.json(
        { error: `No data found for ${symbol} on ${targetDate}` },
        { status: 404 }
      );
    }

    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Daily market data error:', error?.message || error);
    return NextResponse.json(
      { error: 'Failed to fetch daily market data' },
      { status: 500 }
    );
  }
}
