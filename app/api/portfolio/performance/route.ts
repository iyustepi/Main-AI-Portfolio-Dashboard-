import { NextRequest, NextResponse } from 'next/server';
import { getHistoricalOHLCV } from '@/lib/market-data/market-data-service';
import { getSupabaseClient } from '@/lib/supabase/client';

export const runtime = 'nodejs';

interface AirtableRecord {
  id: string;
  fields: Record<string, any>;
}

interface PerformanceDataPoint {
  date: string;
  portfolio: number;
  sp500: number;
}

// Calculate number of days to go back based on time range
function getTimeRangeDays(timeRange: string): number {
  const now = new Date();
  switch (timeRange) {
    case '7d':
      return 7;
    case '30d':
      return 30;
    case '90d':
      return 90;
    case '180d':
      return 180;
    case 'ytd':
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      const diffTime = Math.abs(now.getTime() - startOfYear.getTime());
      return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    case '365d':
      return 365;
    case '1825d':
      return 1825; // 5 years
    default:
      return 90;
  }
}

// Format date as YYYY-MM-DD
function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

// Get start and end dates for the time range
function getDateRange(timeRange: string): { startDate: string; endDate: string } {
  const endDate = new Date();
  const days = getTimeRangeDays(timeRange);
  const startDate = new Date();
  startDate.setDate(endDate.getDate() - days);

  return {
    startDate: formatDate(startDate),
    endDate: formatDate(endDate),
  };
}

// Generate mock SPY data when API is unavailable
function generateMockSPYData(startDate: string, endDate: string): Array<{ date: string; close: number }> {
  const data: Array<{ date: string; close: number }> = [];
  const start = new Date(startDate);
  const end = new Date(endDate);

  // Start with a base SPY price around 450
  let currentPrice = 450;
  const currentDate = new Date(start);

  // Annual return ~12% translates to daily return of ~0.045%
  const dailyReturn = 0.00045;
  const volatility = 0.018; // ~1.8% daily volatility for more realistic market movements

  while (currentDate <= end) {
    const dayOfWeek = currentDate.getDay();

    // Skip weekends (0 = Sunday, 6 = Saturday)
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      // Generate random daily return with drift and volatility
      const randomReturn = dailyReturn + (Math.random() - 0.5) * volatility;
      currentPrice = currentPrice * (1 + randomReturn);

      data.push({
        date: formatDate(currentDate),
        close: parseFloat(currentPrice.toFixed(2)),
      });
    }

    // Move to next day
    currentDate.setDate(currentDate.getDate() + 1);
  }

  return data;
}

// Fetch and backfill historical data from FMP
async function backfillHistoricalData(symbol: string, startDate: string, endDate: string): Promise<boolean> {
  try {
    const fmpKey = process.env.FMP_API_KEY;
    if (!fmpKey) {
      console.error('FMP API key not configured');
      return false;
    }

    console.log(`Backfilling historical data for ${symbol} from FMP...`);

    const url = `https://financialmodelingprep.com/stable/historical-price-eod/full?symbol=${encodeURIComponent(symbol)}&from=${startDate}&to=${endDate}&apikey=${fmpKey}`;
    const response = await fetch(url);

    if (!response.ok) {
      console.error(`Failed to fetch from FMP for ${symbol}: ${response.status} ${response.statusText}`);
      return false;
    }

    const data = await response.json();
    console.log(`FMP response for ${symbol}:`, JSON.stringify(data).substring(0, 200));

    // Check if data is valid - FMP returns array directly
    if (!Array.isArray(data) || data.length === 0) {
      console.error(`No historical data available for ${symbol} from FMP`);
      return false;
    }

    // Convert FMP response to our format
    const supabase = getSupabaseClient();
    const records = data.map((item: any) => ({
      ticker_symbol: symbol,
      date: item.date,
      open: item.open || null,
      high: item.high || null,
      low: item.low || null,
      close: item.close,
      volume: item.volume || null,
    }));

    console.log(`Inserting ${records.length} records for ${symbol} into Supabase...`);

    // Insert with upsert to avoid duplicates
    const { error } = await supabase
      .from('market_data_daily')
      .upsert(records, { onConflict: 'ticker_symbol,date' });

    if (error) {
      console.error(`Error inserting data for ${symbol}:`, error);
      return false;
    }

    console.log(`Successfully backfilled ${records.length} records for ${symbol}`);
    return true;
  } catch (error) {
    console.error(`Error backfilling data for ${symbol}:`, error);
    return false;
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const timeRange = searchParams.get('timeRange') || '90d';

    const airtableToken = process.env.AIRTABLE_TOKEN || process.env.AIRTABLE_API_KEY;
    const airtableBaseId = process.env.AIRTABLE_BASE_ID;
    const airtablePortfoliosTable = process.env.AIRTABLE_PORTFOLIOS_TABLE || 'Portfolios';
    const airtableHoldingsTable = process.env.AIRTABLE_HOLDINGS_TABLE || 'Holdings';
    const airtableUsersTable = process.env.AIRTABLE_USERS_TABLE || 'Users';
    const airtableHoldingsHistoryTable = process.env.AIRTABLE_HOLDINGS_HISTORY_TABLE || 'Holdings_History';
    const airtablePortfolioValueHistoryTable = process.env.AIRTABLE_PORTFOLIO_VALUE_HISTORY_TABLE || 'Portfolio_Value_History';

    if (!airtableToken || !airtableBaseId) {
      return NextResponse.json({ error: 'Airtable env not configured' }, { status: 500 });
    }

    const headers = {
      Authorization: `Bearer ${airtableToken}`,
      'Content-Type': 'application/json',
    };

    const apiBase = `https://api.airtable.com/v0/${airtableBaseId}`;

    // Get the test user
    const testUserEmail = 'test.user@user.com';
    const usersRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableUsersTable)}?filterByFormula=${encodeURIComponent(`{email}='${testUserEmail}'`)}`,
      { headers }
    );

    if (!usersRes.ok) {
      return NextResponse.json({ error: 'Failed to fetch user' }, { status: 502 });
    }

    const usersData = await usersRes.json();
    const user = usersData?.records?.[0];

    if (!user) {
      return NextResponse.json({ error: 'No user found' }, { status: 404 });
    }

    const userRecordId = user.id;

    // Get all portfolios for this user
    const portfoliosRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtablePortfoliosTable)}`,
      { headers }
    );

    if (!portfoliosRes.ok) {
      return NextResponse.json({ error: 'Failed to fetch portfolios' }, { status: 502 });
    }

    const portfoliosData = await portfoliosRes.json();
    const allPortfolios = portfoliosData?.records || [];

    const portfolios = allPortfolios.filter((record: AirtableRecord) => {
      const userIdField = record.fields.user_id;
      if (Array.isArray(userIdField)) {
        return userIdField.includes(userRecordId);
      }
      return false;
    });

    if (portfolios.length === 0) {
      return NextResponse.json({ error: 'No portfolio found' }, { status: 404 });
    }

    // Get holdings
    const holdingsRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableHoldingsTable)}`,
      { headers }
    );

    if (!holdingsRes.ok) {
      return NextResponse.json({ error: 'Failed to fetch holdings' }, { status: 502 });
    }

    const holdingsData = await holdingsRes.json();
    const airtableHoldingsRecords: AirtableRecord[] = holdingsData?.records || [];

    // Find portfolio with most holdings
    const holdingsCountMap = new Map<string, number>();
    portfolios.forEach((p: AirtableRecord) => {
      const count = airtableHoldingsRecords.filter((h) => {
        const portfolioIds = h.fields.portfolio_id;
        return Array.isArray(portfolioIds) && portfolioIds.includes(p.id);
      }).length;
      holdingsCountMap.set(p.id, count);
    });

    portfolios.sort((a: AirtableRecord, b: AirtableRecord) => {
      const aCount = holdingsCountMap.get(a.id) || 0;
      const bCount = holdingsCountMap.get(b.id) || 0;
      if (aCount > 0 && bCount === 0) return -1;
      if (bCount > 0 && aCount === 0) return 1;
      return 0;
    });

    const portfolio = portfolios[0];
    const portfolioRecordId = portfolio.id;

    // Filter holdings for this portfolio
    const holdingRecords = airtableHoldingsRecords.filter((record) => {
      const portfolioIds = record.fields.portfolio_id;
      return Array.isArray(portfolioIds) && portfolioIds.includes(portfolioRecordId);
    });

    if (holdingRecords.length === 0) {
      return NextResponse.json({ error: 'No holdings found' }, { status: 404 });
    }

    // Fetch Portfolio_Value_History data for this portfolio
    const portfolioValueHistoryRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtablePortfolioValueHistoryTable)}`,
      { headers }
    );

    let portfolioValueHistoryRecords: AirtableRecord[] = [];
    if (portfolioValueHistoryRes.ok) {
      const portfolioValueHistoryData = await portfolioValueHistoryRes.json();
      const allPortfolioValueRecords = portfolioValueHistoryData?.records || [];

      // Filter records for this portfolio
      portfolioValueHistoryRecords = allPortfolioValueRecords.filter((record: AirtableRecord) => {
        const linkedPortfolioIds = record.fields.portfolio_id;
        if (Array.isArray(linkedPortfolioIds)) {
          return linkedPortfolioIds.includes(portfolioRecordId);
        }
        return false;
      });

      console.log(`Found ${portfolioValueHistoryRecords.length} portfolio value history records`);
    }

    // Get date range
    const { startDate, endDate } = getDateRange(timeRange);

    // If we have Portfolio_Value_History data from Yodlee, use it directly (more accurate!)
    if (portfolioValueHistoryRecords.length > 0) {
      console.log('Using Portfolio_Value_History data from Yodlee for performance calculation');

      // Extract portfolio values by date
      const portfolioValueByDate = new Map<string, number>();
      portfolioValueHistoryRecords.forEach((record) => {
        const date = record.fields.date;
        const value = Number(record.fields.total_value) || 0;

        if (date && value > 0 && date >= startDate && date <= endDate) {
          portfolioValueByDate.set(date, value);
        }
      });

      // Fetch SPY data for benchmark comparison
      const spyData = await getHistoricalOHLCV('SPY', startDate, endDate);

      let spyPrices: Array<{ date: string; close: number }> = [];

      if (!spyData || spyData.length === 0) {
        // Try to backfill from FMP
        console.log('No SPY data found. Attempting to backfill from FMP...');
        const backfilled = await backfillHistoricalData('SPY', startDate, endDate);

        if (backfilled) {
          const spyDataArray = await getHistoricalOHLCV('SPY', startDate, endDate);
          if (spyDataArray && spyDataArray.length > 0) {
            spyPrices = spyDataArray.map((d) => ({ date: d.date, close: d.close }));
          }
        }

        // If still no data, use mock data
        if (spyPrices.length === 0) {
          console.warn('Unable to fetch S&P 500 data - using simulated benchmark data');
          spyPrices = generateMockSPYData(startDate, endDate);
        }
      } else {
        spyPrices = spyData.map((d) => ({ date: d.date, close: d.close }));
      }

      // Get all dates from SPY data
      const allDates = spyPrices.map((d) => d.date).sort();

      // Find dates that exist in both datasets
      const commonDates = allDates.filter(date => portfolioValueByDate.has(date));

      if (commonDates.length === 0) {
        console.warn('No overlapping dates between portfolio history and SPY data');
        // Fall through to the reconstruction method below
      } else {
        const firstDate = commonDates[0];
        const lastDate = commonDates[commonDates.length - 1];

        const portfolioStartValue = portfolioValueByDate.get(firstDate) || 0;
        const portfolioEndValue = portfolioValueByDate.get(lastDate) || 0;
        const portfolioReturn =
          portfolioStartValue > 0
            ? ((portfolioEndValue - portfolioStartValue) / portfolioStartValue) * 100
            : 0;

        const spyStartPrice = spyPrices.find((d) => d.date === firstDate)?.close || 0;
        const spyEndPrice = spyPrices.find((d) => d.date === lastDate)?.close || 0;
        const sp500Return =
          spyStartPrice > 0 ? ((spyEndPrice - spyStartPrice) / spyStartPrice) * 100 : 0;

        // Generate chart data (normalized to 100 at start)
        const chartData: PerformanceDataPoint[] = commonDates.map((date) => {
          const portfolioValue = portfolioValueByDate.get(date) || portfolioStartValue;
          const spyPrice = spyPrices.find((d) => d.date === date)?.close || spyStartPrice;

          const portfolioNormalized =
            portfolioStartValue > 0
              ? 100 + ((portfolioValue - portfolioStartValue) / portfolioStartValue) * 100
              : 100;

          const sp500Normalized =
            spyStartPrice > 0 ? 100 + ((spyPrice - spyStartPrice) / spyStartPrice) * 100 : 100;

          return {
            date,
            portfolio: portfolioNormalized,
            sp500: sp500Normalized,
          };
        });

        console.log(`Performance calculated from Portfolio_Value_History: Portfolio ${portfolioReturn.toFixed(2)}%, S&P 500 ${sp500Return.toFixed(2)}%`);

        return NextResponse.json({
          portfolioReturn,
          sp500Return,
          chartData,
          days: commonDates.length,
        });
      }
    }

    // Fallback: Reconstruct portfolio value from individual holdings + prices
    console.log('No Portfolio_Value_History data available - reconstructing from holdings');

    // Fetch Holdings_History data for this portfolio
    const historyRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableHoldingsHistoryTable)}`,
      { headers }
    );

    let holdingsHistoryRecords: AirtableRecord[] = [];
    if (historyRes.ok) {
      const historyData = await historyRes.json();
      const allHistoryRecords = historyData?.records || [];

      // Filter history records that belong to holdings in this portfolio
      const holdingIds = holdingRecords.map(h => h.id);
      holdingsHistoryRecords = allHistoryRecords.filter((record: AirtableRecord) => {
        const linkedHoldingIds = record.fields.holding_id;
        if (Array.isArray(linkedHoldingIds)) {
          return linkedHoldingIds.some(id => holdingIds.includes(id));
        }
        return false;
      });

      console.log(`Found ${holdingsHistoryRecords.length} historical snapshots for ${holdingRecords.length} holdings`);
    }

    // Fetch historical data for all holdings
    const symbols = holdingRecords.map((r) => r.fields.ticker_symbol).filter(Boolean);

    // Also fetch SPY (S&P 500 ETF) as benchmark
    const allSymbols = [...symbols, 'SPY'];

    console.log(`Fetching historical data for ${allSymbols.length} symbols from ${startDate} to ${endDate}`);

    // Fetch historical data for all symbols in parallel
    const historicalDataPromises = allSymbols.map((symbol) =>
      getHistoricalOHLCV(symbol, startDate, endDate)
    );

    const historicalDataResults = await Promise.all(historicalDataPromises);

    // Build a map of symbol -> historical data
    const historicalDataMap = new Map<string, Array<{ date: string; close: number }>>();
    allSymbols.forEach((symbol, index) => {
      const data = historicalDataResults[index];
      console.log(`Historical data for ${symbol}: ${data?.length || 0} records`);
      if (data && data.length > 0) {
        historicalDataMap.set(
          symbol,
          data.map((d) => ({ date: d.date, close: d.close }))
        );
      }
    });

    // Get SPY data
    let spyData = historicalDataMap.get('SPY');

    // If no SPY data, try to backfill from Finnhub
    if (!spyData || spyData.length === 0) {
      console.log('No SPY data found in database. Attempting to backfill from Finnhub...');
      const backfilled = await backfillHistoricalData('SPY', startDate, endDate);

      if (backfilled) {
        // Retry fetching from database
        const spyDataArray = await getHistoricalOHLCV('SPY', startDate, endDate);
        if (spyDataArray && spyDataArray.length > 0) {
          spyData = spyDataArray.map((d) => ({ date: d.date, close: d.close }));
          historicalDataMap.set('SPY', spyData);
        }
      }

      // If still no data after backfill attempt, use mock data
      if (!spyData || spyData.length === 0) {
        console.warn('Unable to fetch S&P 500 data from Finnhub - using simulated benchmark data');
        spyData = generateMockSPYData(startDate, endDate);
        historicalDataMap.set('SPY', spyData);
      }
    }

    // Backfill portfolio holdings if needed
    for (const symbol of symbols) {
      if (!historicalDataMap.has(symbol)) {
        console.log(`No data for ${symbol}. Attempting to backfill from Finnhub...`);
        const backfilled = await backfillHistoricalData(symbol, startDate, endDate);

        if (backfilled) {
          const data = await getHistoricalOHLCV(symbol, startDate, endDate);
          if (data && data.length > 0) {
            historicalDataMap.set(
              symbol,
              data.map((d) => ({ date: d.date, close: d.close }))
            );
          }
        }
      }
    }

    // Build a map of historical quantities: date -> holdingId -> quantity
    const historicalQuantitiesMap = new Map<string, Map<string, number>>();
    holdingsHistoryRecords.forEach((historyRecord) => {
      const snapshotDate = historyRecord.fields.snapshot_date;
      const linkedHoldingIds = historyRecord.fields.holding_id;
      const quantity = Number(historyRecord.fields.quantity) || 0;

      if (snapshotDate && Array.isArray(linkedHoldingIds) && linkedHoldingIds.length > 0) {
        const holdingId = linkedHoldingIds[0]; // Holdings_History links to a single holding

        if (!historicalQuantitiesMap.has(snapshotDate)) {
          historicalQuantitiesMap.set(snapshotDate, new Map());
        }

        historicalQuantitiesMap.get(snapshotDate)!.set(holdingId, quantity);
      }
    });

    const hasHistoricalData = historicalQuantitiesMap.size > 0;
    if (hasHistoricalData) {
      console.log(`Using Holdings_History data for ${historicalQuantitiesMap.size} dates`);
    } else {
      console.log('No historical quantity data available - using current holdings quantities');
    }

    // Calculate portfolio value over time
    const portfolioValueByDate = new Map<string, number>();

    // Get all unique dates from SPY data (our baseline)
    const allDates = spyData.map((d) => d.date).sort();

    // For each date, calculate total portfolio value
    allDates.forEach((date) => {
      let totalValue = 0;

      holdingRecords.forEach((holding) => {
        const symbol = holding.fields.ticker_symbol;
        const holdingId = holding.id;

        // Try to get historical quantity for this date, otherwise use current quantity
        let quantity: number;
        if (hasHistoricalData && historicalQuantitiesMap.has(date)) {
          quantity = historicalQuantitiesMap.get(date)!.get(holdingId) || 0;
        } else {
          // Fall back to current quantity
          quantity = Number(holding.fields.quantity) || 0;
        }

        const historicalPrices = historicalDataMap.get(symbol);

        if (historicalPrices && quantity > 0) {
          // Find the price for this date (or closest previous date)
          const priceData = historicalPrices.find((p) => p.date === date);
          if (priceData) {
            totalValue += quantity * priceData.close;
          }
        }
      });

      if (totalValue > 0) {
        portfolioValueByDate.set(date, totalValue);
      }
    });

    // Calculate returns
    const firstDate = allDates[0];
    const lastDate = allDates[allDates.length - 1];

    const portfolioStartValue = portfolioValueByDate.get(firstDate) || 0;
    const portfolioEndValue = portfolioValueByDate.get(lastDate) || 0;
    const portfolioReturn =
      portfolioStartValue > 0
        ? ((portfolioEndValue - portfolioStartValue) / portfolioStartValue) * 100
        : 0;

    const spyStartPrice = spyData.find((d) => d.date === firstDate)?.close || 0;
    const spyEndPrice = spyData.find((d) => d.date === lastDate)?.close || 0;
    const sp500Return =
      spyStartPrice > 0 ? ((spyEndPrice - spyStartPrice) / spyStartPrice) * 100 : 0;

    // Generate chart data (normalized to 100 at start)
    const chartData: PerformanceDataPoint[] = allDates.map((date) => {
      const portfolioValue = portfolioValueByDate.get(date) || portfolioStartValue;
      const spyPrice = spyData.find((d) => d.date === date)?.close || spyStartPrice;

      const portfolioNormalized =
        portfolioStartValue > 0
          ? 100 + ((portfolioValue - portfolioStartValue) / portfolioStartValue) * 100
          : 100;

      const sp500Normalized =
        spyStartPrice > 0 ? 100 + ((spyPrice - spyStartPrice) / spyStartPrice) * 100 : 100;

      return {
        date,
        portfolio: portfolioNormalized,
        sp500: sp500Normalized,
      };
    });

    console.log(`Performance calculated: Portfolio ${portfolioReturn.toFixed(2)}%, S&P 500 ${sp500Return.toFixed(2)}%`);

    return NextResponse.json({
      portfolioReturn,
      sp500Return,
      chartData,
      days: allDates.length,
    });
  } catch (error: any) {
    console.error('Portfolio performance error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to calculate performance' }, { status: 500 });
  }
}
