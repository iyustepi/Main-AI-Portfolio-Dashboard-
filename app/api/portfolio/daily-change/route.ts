import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

interface AirtableRecord {
  id: string;
  fields: Record<string, any>;
}

export async function GET(request: NextRequest) {
  try {
    const airtableToken = process.env.AIRTABLE_TOKEN || process.env.AIRTABLE_API_KEY;
    const airtableBaseId = process.env.AIRTABLE_BASE_ID;
    const airtablePortfoliosTable = process.env.AIRTABLE_PORTFOLIOS_TABLE || 'Portfolios';
    const airtableHoldingsTable = process.env.AIRTABLE_HOLDINGS_TABLE || 'Holdings';
    const airtableHoldingsHistoryTable = process.env.AIRTABLE_HOLDINGS_HISTORY_TABLE || 'Holdings_History';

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

    // 1. Get portfolio record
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

    // 2. Get all holdings for this portfolio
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
        dailyChange: 0,
        dailyChangePercent: 0,
        todayValue: 0,
        yesterdayValue: 0,
        message: 'No holdings found',
      });
    }

    const holdingIds = holdingRecords.map((h: AirtableRecord) => h.id);

    // 3. Get Holdings_History records
    const historyRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableHoldingsHistoryTable)}`,
      { headers }
    );

    if (!historyRes.ok) {
      return NextResponse.json({ error: 'Failed to fetch holdings history' }, { status: 502 });
    }

    const historyData = await historyRes.json();
    const allHistory = historyData?.records || [];

    // Filter history records for this portfolio's holdings
    const relevantHistory = allHistory.filter((record: AirtableRecord) => {
      const linkedHoldingIds = record.fields.holding_id;
      if (Array.isArray(linkedHoldingIds)) {
        return linkedHoldingIds.some(id => holdingIds.includes(id));
      }
      return false;
    });

    // 4. Calculate today's and yesterday's dates
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    console.log(`Calculating daily change for ${portfolioId}: today=${todayStr}, yesterday=${yesterdayStr}`);

    // 5. Sum market values for today and yesterday
    let todayValue = 0;
    let yesterdayValue = 0;

    relevantHistory.forEach((record: AirtableRecord) => {
      const snapshotDate = record.fields.snapshot_date;
      const marketValue = Number(record.fields.market_value) || 0;

      if (snapshotDate === todayStr) {
        todayValue += marketValue;
      } else if (snapshotDate === yesterdayStr) {
        yesterdayValue += marketValue;
      }
    });

    console.log(`Today's value: $${todayValue}, Yesterday's value: $${yesterdayValue}`);

    // 6. Calculate daily change
    const dailyChange = todayValue - yesterdayValue;
    const dailyChangePercent = yesterdayValue > 0 ? (dailyChange / yesterdayValue) * 100 : 0;

    // If no data for today or yesterday, return zeros
    if (todayValue === 0 && yesterdayValue === 0) {
      return NextResponse.json({
        dailyChange: 0,
        dailyChangePercent: 0,
        todayValue: 0,
        yesterdayValue: 0,
        message: 'No historical data available for today or yesterday',
      });
    }

    return NextResponse.json({
      dailyChange,
      dailyChangePercent,
      todayValue,
      yesterdayValue,
      hasData: true,
    });
  } catch (error: any) {
    console.error('Daily change calculation error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to calculate daily change' }, { status: 500 });
  }
}
