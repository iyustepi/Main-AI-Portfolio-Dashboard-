import { NextRequest, NextResponse } from 'next/server';
import { calculateXIRR, calculateSimpleIRR, CashFlow } from '@/lib/calculations/irr';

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
    const airtableCashFlowsTable = process.env.AIRTABLE_CASH_FLOWS_TABLE || 'Cash_Flows';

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

    // 2. Get portfolio data (total value and invested) from the get endpoint
    const portfolioDataRes = await fetch(
      `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/portfolio/get?portfolioId=${portfolioId}`,
      { headers: { 'Content-Type': 'application/json' } }
    );

    if (!portfolioDataRes.ok) {
      return NextResponse.json({ error: 'Failed to fetch portfolio data' }, { status: 502 });
    }

    const portfolioData = await portfolioDataRes.json();
    const totalValue = portfolioData.totalValue || 0;
    const totalInvested = portfolioData.totalInvested || 0;

    console.log(`Portfolio ${portfolioId}: value=$${totalValue}, invested=$${totalInvested}`);

    // 3. Get all cash flows for this portfolio
    const cashFlowsRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableCashFlowsTable)}`,
      { headers }
    );

    let cashFlows: CashFlow[] = [];

    if (cashFlowsRes.ok) {
      const cashFlowsData = await cashFlowsRes.json();
      const allCashFlows = cashFlowsData?.records || [];

      // Filter cash flows for this portfolio
      const portfolioCashFlows = allCashFlows.filter((record: AirtableRecord) => {
        const portfolioIds = record.fields.portfolio_id;
        return Array.isArray(portfolioIds) && portfolioIds.includes(portfolioRecordId);
      });

      // Transform to CashFlow format
      cashFlows = portfolioCashFlows.map((record: AirtableRecord) => ({
        date: new Date(record.fields.transaction_date),
        amount: Number(record.fields.amount) || 0,
      }));

      console.log(`Found ${cashFlows.length} cash flows for portfolio ${portfolioId}`);
    }

    // 4. Calculate IRR
    let irr: number | null = null;
    let irrError: string | null = null;

    if (cashFlows.length > 0) {
      try {
        // Add current portfolio value as final negative cash flow (represents liquidation)
        const today = new Date();
        const allCashFlows: CashFlow[] = [
          ...cashFlows,
          { date: today, amount: -totalValue }, // Negative because we're "withdrawing" the current value
        ];

        console.log('Calculating XIRR with cash flows:', allCashFlows);

        irr = calculateXIRR(allCashFlows);

        console.log(`Calculated IRR: ${irr?.toFixed(2)}%`);
      } catch (error: any) {
        console.error('Error calculating XIRR:', error.message);
        irrError = error.message;
        irr = null;
      }
    } else {
      irrError = 'No cash flows available. Add deposits/withdrawals to calculate IRR.';
    }

    // 5. Calculate simple IRR for current holdings (no cash flows)
    let currentHoldingsIRR: number | null = null;

    if (totalInvested > 0) {
      // Assume portfolio has been held for 1 year for this simple calculation
      // In a real scenario, you'd use the actual time since first investment
      const importDate = portfolio.fields.import_date;
      let yearsInvested = 1;

      if (importDate) {
        const importTime = new Date(importDate).getTime();
        const now = Date.now();
        const daysSinceImport = (now - importTime) / (1000 * 60 * 60 * 24);
        yearsInvested = Math.max(daysSinceImport / 365, 0.1); // At least 0.1 years
      }

      currentHoldingsIRR = calculateSimpleIRR(totalInvested, totalValue, yearsInvested);

      console.log(`Calculated simple IRR: ${currentHoldingsIRR?.toFixed(2)}%`);
    }

    return NextResponse.json({
      irr,
      irrError,
      currentHoldingsIRR,
      cashFlowsCount: cashFlows.length,
      totalValue,
      totalInvested,
    });
  } catch (error: any) {
    console.error('IRR calculation error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to calculate IRR' }, { status: 500 });
  }
}
