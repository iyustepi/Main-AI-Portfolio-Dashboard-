import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const symbol = searchParams.get('symbol');

  if (!symbol) {
    return NextResponse.json({ error: 'Symbol parameter required' }, { status: 400 });
  }

  try {
    const apiKey = process.env.FINNHUB_API_KEY || 'demo';
    const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${apiKey}`;
    const response = await fetch(url);

    if (!response.ok) {
      const text = await response.text();
      console.error('Finnhub quote failed', {
        status: response.status,
        statusText: response.statusText,
        body: text,
      });

      // Fallback to Alpha Vantage for quote (GLOBAL_QUOTE)
      const alphaKey = process.env.ALPHAVANTAGE_API_KEY;
      if (!alphaKey) {
        return NextResponse.json(
          { error: 'Finnhub quote failed and no Alpha Vantage key configured', status: response.status, details: response.statusText },
          { status: 502 }
        );
      }

      try {
        const avUrl = `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(symbol)}&apikey=${alphaKey}`;
        const avRes = await fetch(avUrl);
        if (!avRes.ok) {
          const avText = await avRes.text();
          console.error('Alpha Vantage quote failed', { status: avRes.status, body: avText });
          return NextResponse.json({ error: 'Alpha Vantage quote failed' }, { status: 502 });
        }
        const avData = await avRes.json();
        const q = avData?.['Global Quote'] || {};
        // Normalize to Finnhub-like shape: { c: current price }
        const normalized = { c: q?.['05. price'] ? parseFloat(q['05. price']) : null };
        return NextResponse.json(normalized);
      } catch (fallbackErr: any) {
        console.error('Alpha Vantage fallback error:', fallbackErr?.message || fallbackErr);
        return NextResponse.json({ error: 'Quote failed on all providers' }, { status: 502 });
      }
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Stock quote error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to fetch stock quote (server error)' }, { status: 500 });
  }
}
