import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

interface AirtableRecord {
  id: string;
  fields: Record<string, any>;
}

export async function POST(request: NextRequest) {
  try {
    const airtableToken = process.env.AIRTABLE_TOKEN || process.env.AIRTABLE_API_KEY;
    const airtableBaseId = process.env.AIRTABLE_BASE_ID;
    const airtablePortfoliosTable = process.env.AIRTABLE_PORTFOLIOS_TABLE || 'Portfolios';
    const airtableCashFlowsTable = process.env.AIRTABLE_CASH_FLOWS_TABLE || 'Cash_Flows';

    if (!airtableToken || !airtableBaseId) {
      return NextResponse.json({ error: 'Airtable env not configured' }, { status: 500 });
    }

    const body = await request.json();
    const { portfolioId, transactionDate, amount, transactionType, notes } = body;

    // Validate required fields
    if (!portfolioId || !transactionDate || amount === undefined || !transactionType) {
      return NextResponse.json(
        { error: 'Missing required fields: portfolioId, transactionDate, amount, transactionType' },
        { status: 400 }
      );
    }

    // Validate transaction type
    if (!['Deposit', 'Withdrawal'].includes(transactionType)) {
      return NextResponse.json(
        { error: 'Transaction type must be either "Deposit" or "Withdrawal"' },
        { status: 400 }
      );
    }

    // Validate amount
    const numAmount = Number(amount);
    if (isNaN(numAmount)) {
      return NextResponse.json({ error: 'Amount must be a valid number' }, { status: 400 });
    }

    const headers = {
      Authorization: `Bearer ${airtableToken}`,
      'Content-Type': 'application/json',
    };

    const apiBase = `https://api.airtable.com/v0/${airtableBaseId}`;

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

    // 2. Create cash flow record
    const cashFlowFields: any = {
      portfolio_id: [portfolioRecordId],
      transaction_date: transactionDate,
      amount: numAmount,
      transaction_type: transactionType,
    };

    // Add notes if provided
    if (notes && notes.trim()) {
      cashFlowFields.notes = notes.trim();
    }

    const createRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableCashFlowsTable)}`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ records: [{ fields: cashFlowFields }] }),
      }
    );

    if (!createRes.ok) {
      const errorText = await createRes.text();
      console.error('Failed to create cash flow:', errorText);
      return NextResponse.json({ error: 'Failed to create cash flow' }, { status: 502 });
    }

    const createData = await createRes.json();
    const createdRecord = createData.records?.[0];

    if (!createdRecord) {
      return NextResponse.json({ error: 'Failed to create cash flow' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      cashFlow: {
        id: createdRecord.id,
        flowId: createdRecord.fields.flow_id,
        transactionDate: createdRecord.fields.transaction_date,
        amount: createdRecord.fields.amount,
        transactionType: createdRecord.fields.transaction_type,
        notes: createdRecord.fields.notes || '',
        createdAt: createdRecord.fields.created_at,
      },
    });
  } catch (error: any) {
    console.error('Cash flow create error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to create cash flow' }, { status: 500 });
  }
}
