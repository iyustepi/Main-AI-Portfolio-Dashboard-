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

      // Fallback to FMP for quote
      const fmpKey = process.env.FMP_API_KEY;
      if (!fmpKey) {
        return NextResponse.json(
          { error: 'Finnhub quote failed and no FMP key configured', status: response.status, details: response.statusText },
          { status: 502 }
        );
      }

      try {
        const fmpUrl = `https://financialmodelingprep.com/stable/quote?symbol=${encodeURIComponent(symbol)}&apikey=${fmpKey}`;
        const fmpRes = await fetch(fmpUrl);
        if (!fmpRes.ok) {
          const fmpText = await fmpRes.text();
          console.error('FMP quote failed', { status: fmpRes.status, body: fmpText });
          return NextResponse.json({ error: 'FMP quote failed' }, { status: 502 });
        }
        const fmpData = await fmpRes.json();
        const q = fmpData?.[0] || {};
        // Normalize to Finnhub-like shape: { c: current price }
        const normalized = { c: q?.price || null };
        return NextResponse.json(normalized);
      } catch (fallbackErr: any) {
        console.error('FMP fallback error:', fallbackErr?.message || fallbackErr);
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
