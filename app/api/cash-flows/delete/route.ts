import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function DELETE(request: NextRequest) {
  try {
    const airtableToken = process.env.AIRTABLE_TOKEN || process.env.AIRTABLE_API_KEY;
    const airtableBaseId = process.env.AIRTABLE_BASE_ID;
    const airtableCashFlowsTable = process.env.AIRTABLE_CASH_FLOWS_TABLE || 'Cash_Flows';

    if (!airtableToken || !airtableBaseId) {
      return NextResponse.json({ error: 'Airtable env not configured' }, { status: 500 });
    }

    // Get recordId from query params
    const { searchParams } = new URL(request.url);
    const recordId = searchParams.get('recordId');

    if (!recordId) {
      return NextResponse.json({ error: 'Record ID is required' }, { status: 400 });
    }

    const headers = {
      Authorization: `Bearer ${airtableToken}`,
      'Content-Type': 'application/json',
    };

    const apiBase = `https://api.airtable.com/v0/${airtableBaseId}`;

    // Delete the cash flow record
    const deleteRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableCashFlowsTable)}/${recordId}`,
      {
        method: 'DELETE',
        headers,
      }
    );

    if (!deleteRes.ok) {
      const errorText = await deleteRes.text();
      console.error('Failed to delete cash flow:', errorText);

      // Check if it's a 404 (record not found)
      if (deleteRes.status === 404) {
        return NextResponse.json({ error: 'Cash flow not found' }, { status: 404 });
      }

      return NextResponse.json({ error: 'Failed to delete cash flow' }, { status: 502 });
    }

    const deleteData = await deleteRes.json();

    return NextResponse.json({
      success: true,
      deleted: deleteData.deleted,
      id: deleteData.id,
    });
  } catch (error: any) {
    console.error('Cash flow delete error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to delete cash flow' }, { status: 500 });
  }
}
