import { NextRequest, NextResponse } from 'next/server';
import { getBatchDailyOHLCV } from '@/lib/market-data/market-data-service';
import { getMostRecentTradingDay } from '@/lib/market-data/utils';

export const runtime = 'nodejs';

/**
 * POST /api/market-data/batch-daily
 * Get daily OHLCV data for multiple symbols
 *
 * Request body:
 * {
 *   symbols: string[];
 *   date?: string; // YYYY-MM-DD format, defaults to most recent trading day
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { symbols, date } = body as { symbols: string[]; date?: string };

    if (!Array.isArray(symbols) || symbols.length === 0) {
      return NextResponse.json(
        { error: 'Symbols array required' },
        { status: 400 }
      );
    }

    const targetDate = date || getMostRecentTradingDay();
    const data = await getBatchDailyOHLCV(symbols, targetDate);

    return NextResponse.json({
      date: targetDate,
      data,
    });
  } catch (error: any) {
    console.error('Batch daily market data error:', error?.message || error);
    return NextResponse.json(
      { error: 'Failed to fetch batch daily market data' },
      { status: 500 }
    );
  }
}
