import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

interface AirtableRecord {
  id: string;
  fields: Record<string, any>;
}

interface HoldingWithDividend {
  symbol: string;
  name: string;
  marketValue: number;
  dividendYield: number;
  annualDividend: number;
  paymentFrequency?: string;
  exDividendDate?: string;
  source: 'finnhub' | 'alphavantage' | 'none';
}

interface DividendSummary {
  totalAnnualIncome: number;
  averageYield: number;
  monthlyIncome: number;
  dailyIncome: number;
  holdings: HoldingWithDividend[];
  dividendPayingCount: number;
  totalHoldingsCount: number;
}

/**
 * Fetch dividend data from Finnhub API
 */
async function fetchFinnhubDividend(symbol: string): Promise<{ yield: number; frequency?: string } | null> {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) {
    console.warn('FINNHUB_API_KEY not configured');
    return null;
  }

  try {
    const response = await fetch(
      `https://finnhub.io/api/v1/stock/metric?symbol=${symbol}&metric=all&token=${apiKey}`,
      { next: { revalidate: 3600 } } // Cache for 1 hour
    );

    if (!response.ok) {
      if (response.status === 429) {
        console.warn(`Finnhub rate limit reached for ${symbol}`);
      }
      return null;
    }

    const data = await response.json();

    // Finnhub returns dividend yield as percentage (e.g., 2.5 for 2.5%)
    const dividendYield = data?.metric?.dividendYieldIndicatedAnnual ||
                          data?.metric?.dividendYield ||
                          0;

    return {
      yield: dividendYield,
      frequency: data?.metric?.dividendPayFrequency,
    };
  } catch (error) {
    console.error(`Error fetching Finnhub dividend for ${symbol}:`, error);
    return null;
  }
}

/**
 * Fetch dividend data from Alpha Vantage API (fallback)
 */
async function fetchAlphaVantageDividend(symbol: string): Promise<{ yield: number } | null> {
  const apiKey = process.env.ALPHAVANTAGE_API_KEY;
  if (!apiKey) {
    console.warn('ALPHAVANTAGE_API_KEY not configured');
    return null;
  }

  try {
    const response = await fetch(
      `https://www.alphavantage.co/query?function=OVERVIEW&symbol=${symbol}&apikey=${apiKey}`,
      { next: { revalidate: 3600 } } // Cache for 1 hour
    );

    if (!response.ok) {
      return null;
    }

    const data = await response.json();

    // Alpha Vantage returns dividend yield as string percentage (e.g., "2.5" for 2.5%)
    const dividendYield = parseFloat(data?.DividendYield || '0');

    return {
      yield: dividendYield > 0 ? dividendYield : 0,
    };
  } catch (error) {
    console.error(`Error fetching Alpha Vantage dividend for ${symbol}:`, error);
    return null;
  }
}

/**
 * Fetch dividend data with Finnhub primary, Alpha Vantage fallback
 */
async function fetchDividendData(symbol: string): Promise<{ yield: number; frequency?: string; source: 'finnhub' | 'alphavantage' | 'none' }> {
  // Try Finnhub first
  const finnhubData = await fetchFinnhubDividend(symbol);
  if (finnhubData && finnhubData.yield > 0) {
    return {
      yield: finnhubData.yield,
      frequency: finnhubData.frequency,
      source: 'finnhub',
    };
  }

  // Fallback to Alpha Vantage
  const alphaVantageData = await fetchAlphaVantageDividend(symbol);
  if (alphaVantageData && alphaVantageData.yield > 0) {
    return {
      yield: alphaVantageData.yield,
      source: 'alphavantage',
    };
  }

  // No dividend data found
  return {
    yield: 0,
    source: 'none',
  };
}

export async function GET(request: NextRequest) {
  try {
    const airtableToken = process.env.AIRTABLE_TOKEN || process.env.AIRTABLE_API_KEY;
    const airtableBaseId = process.env.AIRTABLE_BASE_ID;
    const airtablePortfoliosTable = process.env.AIRTABLE_PORTFOLIOS_TABLE || 'Portfolios';
    const airtableHoldingsTable = process.env.AIRTABLE_HOLDINGS_TABLE || 'Holdings';

    if (!airtableToken || !airtableBaseId) {
      return NextResponse.json({ error: 'Airtable env not configured' }, { status: 500 });
    }

    const headers = {
      Authorization: `Bearer ${airtableToken}`,
      'Content-Type': 'application/json',
    };

    const apiBase = `https://api.airtable.com/v0/${airtableBaseId}`;

    // Get portfolioId from query params
    const { searchParams } = new URL(request.url);
    const portfolioId = searchParams.get('portfolioId');

    if (!portfolioId) {
      return NextResponse.json({ error: 'Portfolio ID is required' }, { status: 400 });
    }

    // Get portfolio record
    const portfoliosRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtablePortfoliosTable)}?filterByFormula=${encodeURIComponent(`{portfolio_id}='${portfolioId}'`)}`,
      { headers }
    );

    if (!portfoliosRes.ok) {
      return NextResponse.json({ error: 'Failed to fetch portfolio' }, { status: 502 });
    }

    const portfoliosData = await portfoliosRes.json();
    const portfolio = portfoliosData?.records?.[0];

    if (!portfolio) {
      return NextResponse.json({ error: 'Portfolio not found' }, { status: 404 });
    }

    const portfolioRecordId = portfolio.id;

    // Get all holdings for this portfolio
    const holdingsRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableHoldingsTable)}`,
      { headers }
    );

    if (!holdingsRes.ok) {
      return NextResponse.json({ error: 'Failed to fetch holdings' }, { status: 502 });
    }

    const holdingsData = await holdingsRes.json();
    const allHoldings = holdingsData?.records || [];

    const holdingRecords = allHoldings.filter((record: AirtableRecord) => {
      const portfolioIds = record.fields.portfolio_id;
      return Array.isArray(portfolioIds) && portfolioIds.includes(portfolioRecordId);
    });

    if (holdingRecords.length === 0) {
      return NextResponse.json({
        totalAnnualIncome: 0,
        averageYield: 0,
        monthlyIncome: 0,
        dailyIncome: 0,
        holdings: [],
        dividendPayingCount: 0,
        totalHoldingsCount: 0,
      });
    }

    console.log(`\n=== FETCHING DIVIDEND DATA FOR ${holdingRecords.length} HOLDINGS ===`);

    // Fetch dividend data for each holding
    const holdingsWithDividends: HoldingWithDividend[] = [];

    for (const record of holdingRecords) {
      const symbol = record.fields.ticker_symbol;
      const name = record.fields.asset_name || symbol;
      const marketValue = Number(record.fields.market_value) || 0;

      if (!symbol || marketValue === 0) {
        continue;
      }

      // Fetch dividend data
      const dividendData = await fetchDividendData(symbol);
      const dividendYield = dividendData.yield / 100; // Convert percentage to decimal
      const annualDividend = marketValue * dividendYield;

      console.log(`${symbol}: Yield ${dividendData.yield.toFixed(2)}% (source: ${dividendData.source}), Annual dividend: $${annualDividend.toFixed(2)}`);

      holdingsWithDividends.push({
        symbol,
        name,
        marketValue,
        dividendYield: dividendData.yield,
        annualDividend,
        paymentFrequency: dividendData.frequency,
        source: dividendData.source,
      });
    }

    // Calculate summary metrics
    const totalAnnualIncome = holdingsWithDividends.reduce((sum, h) => sum + h.annualDividend, 0);
    const totalMarketValue = holdingsWithDividends.reduce((sum, h) => sum + h.marketValue, 0);
    const averageYield = totalMarketValue > 0 ? (totalAnnualIncome / totalMarketValue) * 100 : 0;
    const monthlyIncome = totalAnnualIncome / 12;
    const dailyIncome = totalAnnualIncome / 365;
    const dividendPayingCount = holdingsWithDividends.filter(h => h.dividendYield > 0).length;

    const summary: DividendSummary = {
      totalAnnualIncome,
      averageYield,
      monthlyIncome,
      dailyIncome,
      holdings: holdingsWithDividends,
      dividendPayingCount,
      totalHoldingsCount: holdingRecords.length,
    };

    console.log(`\n=== DIVIDEND SUMMARY ===`);
    console.log(`Total annual income: $${totalAnnualIncome.toFixed(2)}`);
    console.log(`Average portfolio yield: ${averageYield.toFixed(2)}%`);
    console.log(`Monthly income: $${monthlyIncome.toFixed(2)}`);
    console.log(`Dividend-paying holdings: ${dividendPayingCount}/${holdingRecords.length}`);
    console.log(`========================\n`);

    return NextResponse.json(summary);
  } catch (error: any) {
    console.error('Dividend data fetch error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to fetch dividend data' }, { status: 500 });
  }
}
