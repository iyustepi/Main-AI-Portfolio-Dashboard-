import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get('q');
  const provider = (searchParams.get('provider') || '').toLowerCase();
  const debug = searchParams.get('debug') === '1';

  if (!query) {
    return NextResponse.json({ error: 'Query parameter required' }, { status: 400 });
  }

  try {
    const apiKey = process.env.FINNHUB_API_KEY || 'demo';
    const url = `https://finnhub.io/api/v1/search?q=${encodeURIComponent(query)}&token=${apiKey}`;
    // If provider=alpha, skip straight to Alpha Vantage
    if (provider === 'alpha') {
      const alphaKey = process.env.ALPHAVANTAGE_API_KEY;
      if (!alphaKey) {
        return NextResponse.json({ error: 'Alpha Vantage key not configured' }, { status: 502 });
      }
      const avUrl = `https://www.alphavantage.co/query?function=SYMBOL_SEARCH&keywords=${encodeURIComponent(query!)}&apikey=${alphaKey}`;
      const avRes = await fetch(avUrl);
      if (!avRes.ok) {
        const avText = await avRes.text();
        console.error('Alpha Vantage (forced) failed', { status: avRes.status, body: avText });
        return NextResponse.json({ error: 'Alpha Vantage search failed' }, { status: 502 });
      }
      const avData = await avRes.json();
      const matches = Array.isArray(avData?.bestMatches) ? avData.bestMatches : [];
      const normalized = matches.map((m: any) => ({
        symbol: m?.['1. symbol'] || '',
        description: m?.['2. name'] || '',
        displaySymbol: m?.['1. symbol'] || '',
        type: m?.['3. type'] || 'Equity',
      }));
      return NextResponse.json({ result: normalized });
    }

    const response = await fetch(url);

    if (!response.ok) {
      const text = await response.text();
      console.error('Finnhub search failed', {
        status: response.status,
        statusText: response.statusText,
        body: text,
      });

      // Fallback to Alpha Vantage on auth or other failures
      const alphaKey = process.env.ALPHAVANTAGE_API_KEY;
      if (!alphaKey) {
        return NextResponse.json(
          { error: 'Finnhub search failed and no Alpha Vantage key configured', status: response.status, details: response.statusText },
          { status: 502 }
        );
      }

      try {
        const avUrl = `https://www.alphavantage.co/query?function=SYMBOL_SEARCH&keywords=${encodeURIComponent(query)}&apikey=${alphaKey}`;
        const avRes = await fetch(avUrl);
        if (!avRes.ok) {
          const avText = await avRes.text();
          console.error('Alpha Vantage search failed', { status: avRes.status, body: avText });
          return NextResponse.json({ error: 'Alpha Vantage search failed' }, { status: 502 });
        }
        const avData = await avRes.json();
        const matches = Array.isArray(avData?.bestMatches) ? avData.bestMatches : [];
        const normalized = matches.map((m: any) => ({
          symbol: m?.['1. symbol'] || '',
          description: m?.['2. name'] || '',
          displaySymbol: m?.['1. symbol'] || '',
          type: m?.['3. type'] || 'Equity',
        }));
        return NextResponse.json({ result: normalized });
      } catch (fallbackErr: any) {
        console.error('Alpha Vantage fallback error:', fallbackErr?.message || fallbackErr);
        return NextResponse.json({ error: 'Search failed on all providers' }, { status: 502 });
      }
    }

    const data = await response.json();
    // Finnhub sometimes returns { error: 'Invalid API key' } with HTTP 200
    if (data?.error) {
      console.warn('Finnhub returned logical error:', data.error);
      const alphaKey = process.env.ALPHAVANTAGE_API_KEY;
      if (!alphaKey) {
        return NextResponse.json({ error: 'Finnhub error and no Alpha Vantage key configured' }, { status: 502 });
      }
      try {
        const avUrl = `https://www.alphavantage.co/query?function=SYMBOL_SEARCH&keywords=${encodeURIComponent(query)}&apikey=${alphaKey}`;
        const avRes = await fetch(avUrl);
        if (!avRes.ok) {
          const avText = await avRes.text();
          console.error('Alpha Vantage search failed', { status: avRes.status, body: avText });
          return NextResponse.json({ error: 'Alpha Vantage search failed' }, { status: 502 });
        }
        const avData = await avRes.json();
        if (avData?.Note || avData?.Information) {
          return NextResponse.json(
            { error: 'Alpha Vantage rate limited', note: avData.Note || avData.Information },
            { status: 429 }
          );
        }
        const matches = Array.isArray(avData?.bestMatches) ? avData.bestMatches : [];
        const normalized = matches.map((m: any) => ({
          symbol: m?.['1. symbol'] || '',
          description: m?.['2. name'] || '',
          displaySymbol: m?.['1. symbol'] || '',
          type: m?.['3. type'] || 'Equity',
        }));
        return NextResponse.json({ result: normalized });
      } catch (fallbackErr: any) {
        console.error('Alpha Vantage fallback error:', fallbackErr?.message || fallbackErr);
        return NextResponse.json({ error: 'Search failed on all providers' }, { status: 502 });
      }
    }

    // If Finnhub returns an empty list, attempt Alpha Vantage fallback to improve suggestions
    if (Array.isArray(data?.result) && data.result.length === 0) {
      const alphaKey = process.env.ALPHAVANTAGE_API_KEY;
      if (alphaKey) {
        try {
          const avUrl = `https://www.alphavantage.co/query?function=SYMBOL_SEARCH&keywords=${encodeURIComponent(query!)}&apikey=${alphaKey}`;
          const avRes = await fetch(avUrl);
          const avData = await avRes.json();
          if (avRes.ok && Array.isArray(avData?.bestMatches)) {
            const normalized = avData.bestMatches.map((m: any) => ({
              symbol: m?.['1. symbol'] || '',
              description: m?.['2. name'] || '',
              displaySymbol: m?.['1. symbol'] || '',
              type: m?.['3. type'] || 'Equity',
            }));
            return NextResponse.json(
              debug ? { result: normalized, debug: { providerUsed: 'alpha_fallback', finnhubCount: data?.count ?? null } } : { result: normalized }
            );
          }
        } catch (e) {
          // ignore and fall through
        }
      }
    }

    // Default: pass through Finnhub payload; optionally include minimal debug
    return NextResponse.json(
      debug ? { ...data, debug: { providerUsed: 'finnhub' } } : data
    );
  } catch (error: any) {
    console.error('Stock search error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to search stocks (server error)' }, { status: 500 });
  }
}
