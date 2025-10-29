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

    // 2. Get all cash flows for this portfolio
    const cashFlowsRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableCashFlowsTable)}`,
      { headers }
    );

    if (!cashFlowsRes.ok) {
      const errorText = await cashFlowsRes.text();
      console.error('Failed to fetch cash flows:', errorText);
      return NextResponse.json({ error: 'Failed to fetch cash flows' }, { status: 502 });
    }

    const cashFlowsData = await cashFlowsRes.json();
    const allCashFlows = cashFlowsData?.records || [];

    // Filter cash flows for this portfolio
    const cashFlows = allCashFlows.filter((record: AirtableRecord) => {
      const portfolioIds = record.fields.portfolio_id;
      return Array.isArray(portfolioIds) && portfolioIds.includes(portfolioRecordId);
    });

    // Transform to a clean format
    const formattedCashFlows = cashFlows.map((record: AirtableRecord) => ({
      id: record.id,
      flowId: record.fields.flow_id,
      transactionDate: record.fields.transaction_date,
      amount: record.fields.amount,
      transactionType: record.fields.transaction_type,
      notes: record.fields.notes || '',
      createdAt: record.fields.created_at,
    }));

    // Sort by date (most recent first)
    formattedCashFlows.sort((a, b) => {
      const dateA = new Date(a.transactionDate).getTime();
      const dateB = new Date(b.transactionDate).getTime();
      return dateB - dateA;
    });

    return NextResponse.json({
      success: true,
      cashFlows: formattedCashFlows,
      count: formattedCashFlows.length,
    });
  } catch (error: any) {
    console.error('Cash flows fetch error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to fetch cash flows' }, { status: 500 });
  }
}
