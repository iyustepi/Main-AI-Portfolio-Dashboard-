import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function PATCH(request: NextRequest) {
  try {
    const airtableToken = process.env.AIRTABLE_TOKEN || process.env.AIRTABLE_API_KEY;
    const airtableBaseId = process.env.AIRTABLE_BASE_ID;
    const airtableCashFlowsTable = process.env.AIRTABLE_CASH_FLOWS_TABLE || 'Cash_Flows';

    if (!airtableToken || !airtableBaseId) {
      return NextResponse.json({ error: 'Airtable env not configured' }, { status: 500 });
    }

    const body = await request.json();
    const { recordId, transactionDate, amount, transactionType, notes } = body;

    // Validate required fields
    if (!recordId) {
      return NextResponse.json({ error: 'Record ID is required' }, { status: 400 });
    }

    // Build update fields (only include provided fields)
    const updateFields: any = {};

    if (transactionDate !== undefined) {
      updateFields.transaction_date = transactionDate;
    }

    if (amount !== undefined) {
      const numAmount = Number(amount);
      if (isNaN(numAmount)) {
        return NextResponse.json({ error: 'Amount must be a valid number' }, { status: 400 });
      }
      updateFields.amount = numAmount;
    }

    if (transactionType !== undefined) {
      if (!['Deposit', 'Withdrawal'].includes(transactionType)) {
        return NextResponse.json(
          { error: 'Transaction type must be either "Deposit" or "Withdrawal"' },
          { status: 400 }
        );
      }
      updateFields.transaction_type = transactionType;
    }

    if (notes !== undefined) {
      updateFields.notes = notes.trim();
    }

    // Check if there are any fields to update
    if (Object.keys(updateFields).length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    const headers = {
      Authorization: `Bearer ${airtableToken}`,
      'Content-Type': 'application/json',
    };

    const apiBase = `https://api.airtable.com/v0/${airtableBaseId}`;

    // Update the cash flow record
    const updateRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableCashFlowsTable)}/${recordId}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ fields: updateFields }),
      }
    );

    if (!updateRes.ok) {
      const errorText = await updateRes.text();
      console.error('Failed to update cash flow:', errorText);
      return NextResponse.json({ error: 'Failed to update cash flow' }, { status: 502 });
    }

    const updateData = await updateRes.json();

    return NextResponse.json({
      success: true,
      cashFlow: {
        id: updateData.id,
        flowId: updateData.fields.flow_id,
        transactionDate: updateData.fields.transaction_date,
        amount: updateData.fields.amount,
        transactionType: updateData.fields.transaction_type,
        notes: updateData.fields.notes || '',
        createdAt: updateData.fields.created_at,
      },
    });
  } catch (error: any) {
    console.error('Cash flow update error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to update cash flow' }, { status: 500 });
  }
}
