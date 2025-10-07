import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

interface EarningsEvent {
  symbol: string;
  name: string;
  reportDate: string;
  fiscalDateEnding: string;
  estimate: string | null;
  currency: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { symbols } = body as { symbols: string[] };

    if (!Array.isArray(symbols) || symbols.length === 0) {
      return NextResponse.json({ error: 'Symbols array required' }, { status: 400 });
    }

    const alphaKey = process.env.ALPHAVANTAGE_API_KEY;

    if (!alphaKey) {
      return NextResponse.json({ error: 'Alpha Vantage API key not configured' }, { status: 500 });
    }

    // Fetch earnings for each symbol
    const earningsPromises = symbols.slice(0, 10).map(async (symbol) => {
      try {
        const url = `https://www.alphavantage.co/query?function=EARNINGS_CALENDAR&symbol=${encodeURIComponent(symbol)}&horizon=3month&apikey=${alphaKey}`;
        const response = await fetch(url);

        if (!response.ok) {
          console.error(`Failed to fetch earnings for ${symbol}`);
          return [];
        }

        const text = await response.text();

        // Check for rate limiting
        if (text.includes('Thank you for using Alpha Vantage') || text.includes('rate limit')) {
          console.warn('Alpha Vantage rate limit hit for earnings');
          return [];
        }

        // Parse CSV response
        const lines = text.trim().split('\n');
        if (lines.length < 2) return [];

        const headers = lines[0].split(',');
        const events: EarningsEvent[] = [];

        for (let i = 1; i < lines.length; i++) {
          const values = lines[i].split(',');
          if (values.length < headers.length) continue;

          const eventSymbol = values[0]?.trim();
          const name = values[1]?.trim();
          const reportDate = values[2]?.trim();
          const fiscalDateEnding = values[3]?.trim();
          const estimate = values[4]?.trim() || null;
          const currency = values[5]?.trim() || 'USD';

          if (eventSymbol && reportDate) {
            events.push({
              symbol: eventSymbol,
              name: name || eventSymbol,
              reportDate,
              fiscalDateEnding,
              estimate,
              currency,
            });
          }
        }

        return events;
      } catch (error) {
        console.error(`Error fetching earnings for ${symbol}:`, error);
        return [];
      }
    });

    const allEarnings = await Promise.all(earningsPromises);
    const flattenedEarnings = allEarnings.flat();

    // Filter for upcoming earnings (next 90 days) and sort by date
    const now = new Date();
    const ninetyDaysFromNow = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

    const upcomingEarnings = flattenedEarnings
      .filter(e => {
        const reportDate = new Date(e.reportDate);
        return reportDate >= now && reportDate <= ninetyDaysFromNow;
      })
      .sort((a, b) => new Date(a.reportDate).getTime() - new Date(b.reportDate).getTime());

    // Format for frontend
    const formattedEarnings = upcomingEarnings.map(e => {
      const reportDate = new Date(e.reportDate);
      const daysUntil = Math.ceil((reportDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      return {
        ...e,
        daysUntil,
        formattedDate: reportDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
      };
    });

    return NextResponse.json({ earnings: formattedEarnings });
  } catch (error: any) {
    console.error('Earnings calendar error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to fetch earnings calendar' }, { status: 500 });
  }
}
