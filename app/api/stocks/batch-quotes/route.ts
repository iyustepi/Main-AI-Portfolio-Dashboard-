import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

interface QuoteData {
  symbol: string;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  previousClose: number | null;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { symbols } = body as { symbols: string[] };

    if (!Array.isArray(symbols) || symbols.length === 0) {
      return NextResponse.json({ error: 'Symbols array required' }, { status: 400 });
    }

    const apiKey = process.env.FINNHUB_API_KEY || 'demo';
    const fmpKey = process.env.FMP_API_KEY;

    // Fetch quotes for all symbols in parallel
    const quotePromises = symbols.map(async (symbol): Promise<QuoteData> => {
      try {
        // Try Finnhub first
        const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${apiKey}`;
        const response = await fetch(url);

        if (response.ok) {
          const data = await response.json();

          // Finnhub returns: { c: current, pc: previous close, d: change, dp: change percent }
          if (data.c && data.c > 0) {
            return {
              symbol,
              price: data.c,
              change: data.d || null,
              changePercent: data.dp || null,
              previousClose: data.pc || null,
            };
          }
        }

        // Fallback to FMP if Finnhub fails
        if (fmpKey) {
          const fmpUrl = `https://financialmodelingprep.com/stable/quote?symbol=${encodeURIComponent(symbol)}&apikey=${fmpKey}`;
          const fmpRes = await fetch(fmpUrl);

          if (fmpRes.ok) {
            const fmpData = await fmpRes.json();
            const quote = fmpData?.[0];

            if (quote && quote.price) {
              const price = quote.price;
              const change = quote.change || null;
              const changePercent = quote.changesPercentage || null;
              const previousClose = quote.previousClose || null;

              return {
                symbol,
                price,
                change,
                changePercent,
                previousClose,
              };
            }
          }
        }

        // Return null data if both fail
        return {
          symbol,
          price: null,
          change: null,
          changePercent: null,
          previousClose: null,
        };
      } catch (error) {
        console.error(`Error fetching quote for ${symbol}:`, error);
        return {
          symbol,
          price: null,
          change: null,
          changePercent: null,
          previousClose: null,
        };
      }
    });

    const quotes = await Promise.all(quotePromises);

    return NextResponse.json({ quotes });
  } catch (error: any) {
    console.error('Batch quotes error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to fetch batch quotes' }, { status: 500 });
  }
}
