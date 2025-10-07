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
    // If provider=fmp, skip straight to FMP
    if (provider === 'fmp') {
      const fmpKey = process.env.FMP_API_KEY;
      if (!fmpKey) {
        return NextResponse.json({ error: 'FMP key not configured' }, { status: 502 });
      }
      const fmpUrl = `https://financialmodelingprep.com/stable/search-name?query=${encodeURIComponent(query!)}&limit=10&apikey=${fmpKey}`;
      const fmpRes = await fetch(fmpUrl);
      if (!fmpRes.ok) {
        const fmpText = await fmpRes.text();
        console.error('FMP (forced) failed', { status: fmpRes.status, body: fmpText });
        return NextResponse.json({ error: 'FMP search failed' }, { status: 502 });
      }
      const fmpData = await fmpRes.json();
      const matches = Array.isArray(fmpData) ? fmpData : [];
      const normalized = matches.map((m: any) => ({
        symbol: m?.symbol || '',
        description: m?.name || '',
        displaySymbol: m?.symbol || '',
        type: m?.exchange || 'Equity',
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

      // Fallback to FMP on auth or other failures
      const fmpKey = process.env.FMP_API_KEY;
      if (!fmpKey) {
        return NextResponse.json(
          { error: 'Finnhub search failed and no FMP key configured', status: response.status, details: response.statusText },
          { status: 502 }
        );
      }

      try {
        const fmpUrl = `https://financialmodelingprep.com/stable/search-name?query=${encodeURIComponent(query)}&limit=10&apikey=${fmpKey}`;
        const fmpRes = await fetch(fmpUrl);
        if (!fmpRes.ok) {
          const fmpText = await fmpRes.text();
          console.error('FMP search failed', { status: fmpRes.status, body: fmpText });
          return NextResponse.json({ error: 'FMP search failed' }, { status: 502 });
        }
        const fmpData = await fmpRes.json();
        const matches = Array.isArray(fmpData) ? fmpData : [];
        const normalized = matches.map((m: any) => ({
          symbol: m?.symbol || '',
          description: m?.name || '',
          displaySymbol: m?.symbol || '',
          type: m?.exchange || 'Equity',
        }));
        return NextResponse.json({ result: normalized });
      } catch (fallbackErr: any) {
        console.error('FMP fallback error:', fallbackErr?.message || fallbackErr);
        return NextResponse.json({ error: 'Search failed on all providers' }, { status: 502 });
      }
    }

    const data = await response.json();
    // Finnhub sometimes returns { error: 'Invalid API key' } with HTTP 200
    if (data?.error) {
      console.warn('Finnhub returned logical error:', data.error);
      const fmpKey = process.env.FMP_API_KEY;
      if (!fmpKey) {
        return NextResponse.json({ error: 'Finnhub error and no FMP key configured' }, { status: 502 });
      }
      try {
        const fmpUrl = `https://financialmodelingprep.com/stable/search-name?query=${encodeURIComponent(query)}&limit=10&apikey=${fmpKey}`;
        const fmpRes = await fetch(fmpUrl);
        if (!fmpRes.ok) {
          const fmpText = await fmpRes.text();
          console.error('FMP search failed', { status: fmpRes.status, body: fmpText });
          return NextResponse.json({ error: 'FMP search failed' }, { status: 502 });
        }
        const fmpData = await fmpRes.json();
        if (fmpData?.['Error Message']) {
          return NextResponse.json(
            { error: 'FMP rate limited', note: fmpData['Error Message'] },
            { status: 429 }
          );
        }
        const matches = Array.isArray(fmpData) ? fmpData : [];
        const normalized = matches.map((m: any) => ({
          symbol: m?.symbol || '',
          description: m?.name || '',
          displaySymbol: m?.symbol || '',
          type: m?.exchange || 'Equity',
        }));
        return NextResponse.json({ result: normalized });
      } catch (fallbackErr: any) {
        console.error('FMP fallback error:', fallbackErr?.message || fallbackErr);
        return NextResponse.json({ error: 'Search failed on all providers' }, { status: 502 });
      }
    }

    // If Finnhub returns an empty list, attempt FMP fallback to improve suggestions
    if (Array.isArray(data?.result) && data.result.length === 0) {
      const fmpKey = process.env.FMP_API_KEY;
      if (fmpKey) {
        try {
          const fmpUrl = `https://financialmodelingprep.com/stable/search-name?query=${encodeURIComponent(query!)}&limit=10&apikey=${fmpKey}`;
          const fmpRes = await fetch(fmpUrl);
          const fmpData = await fmpRes.json();
          if (fmpRes.ok && Array.isArray(fmpData)) {
            const normalized = fmpData.map((m: any) => ({
              symbol: m?.symbol || '',
              description: m?.name || '',
              displaySymbol: m?.symbol || '',
              type: m?.exchange || 'Equity',
            }));
            return NextResponse.json(
              debug ? { result: normalized, debug: { providerUsed: 'fmp_fallback', finnhubCount: data?.count ?? null } } : { result: normalized }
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
