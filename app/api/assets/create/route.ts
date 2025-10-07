import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

interface AssetInput {
  assetType: 'Real Estate' | 'Cash';
  assetName: string;
  currentValue: string;
  notes?: string;

  // Real Estate specific
  propertyAddress?: string;
  propertyType?: string;
  purchasePrice?: string;
  purchaseDate?: string;

  // Cash specific
  accountType?: string;
  institutionName?: string;
  accountNumber?: string;
  interestRate?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as AssetInput;
    const { assetType, assetName, currentValue } = body || {};

    if (!assetType || !assetName || !currentValue) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const airtableToken = process.env.AIRTABLE_TOKEN || process.env.AIRTABLE_API_KEY;
    const airtableBaseId = process.env.AIRTABLE_BASE_ID;
    const airtableAssetsTable = process.env.AIRTABLE_ASSETS_TABLE || 'Assets';
    const airtablePortfoliosTable = process.env.AIRTABLE_PORTFOLIOS_TABLE || 'Portfolios';
    const airtableUsersTable = process.env.AIRTABLE_USERS_TABLE || 'Users';

    if (!airtableToken || !airtableBaseId) {
      return NextResponse.json({ error: 'Airtable env not configured' }, { status: 500 });
    }

    const headers = {
      Authorization: `Bearer ${airtableToken}`,
      'Content-Type': 'application/json',
    } as const;

    const apiBase = `https://api.airtable.com/v0/${airtableBaseId}`;

    // 1) Get the test user
    const demoEmail = 'test.user@user.com';
    const usersRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableUsersTable)}?filterByFormula=${encodeURIComponent(`{email}='${demoEmail}'`)}`,
      { headers }
    );

    if (!usersRes.ok) {
      return NextResponse.json({ error: 'Failed to find user' }, { status: 502 });
    }

    const usersList = await usersRes.json();
    const userRecordId = usersList?.records?.[0]?.id;

    if (!userRecordId) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // 2) Get or create the user's most recent portfolio
    const portfoliosRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtablePortfoliosTable)}`,
      { headers }
    );

    if (!portfoliosRes.ok) {
      return NextResponse.json({ error: 'Failed to fetch portfolios' }, { status: 502 });
    }

    const portfoliosData = await portfoliosRes.json();
    const allPortfolios = portfoliosData?.records || [];

    // Filter portfolios for this user
    let portfolios = allPortfolios.filter((record: any) => {
      const userIdField = record.fields.user_id;
      if (Array.isArray(userIdField)) {
        return userIdField.includes(userRecordId);
      }
      return false;
    });

    // Sort by creation time (newest first)
    portfolios.sort((a: any, b: any) => {
      const aTime = new Date(a.createdTime).getTime();
      const bTime = new Date(b.createdTime).getTime();
      return bTime - aTime;
    });

    let portfolioRecordId: string;

    if (portfolios.length > 0) {
      // Use the most recent portfolio
      portfolioRecordId = portfolios[0].id;
    } else {
      // Create a new portfolio if none exists
      const nowDateOnly = new Date().toISOString().split('T')[0];
      const createPortfolioRes = await fetch(`${apiBase}/${encodeURIComponent(airtablePortfoliosTable)}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          records: [
            {
              fields: {
                portfolio_id: `pf_${Date.now()}`,
                portfolio_name: 'My Portfolio',
                user_id: [userRecordId],
                import_date: nowDateOnly,
                last_updated: nowDateOnly,
              },
            },
          ],
        }),
      });

      if (!createPortfolioRes.ok) {
        return NextResponse.json({ error: 'Failed to create portfolio' }, { status: 502 });
      }

      const createdPortfolio = await createPortfolioRes.json();
      portfolioRecordId = createdPortfolio?.records?.[0]?.id;

      if (!portfolioRecordId) {
        return NextResponse.json({ error: 'Portfolio creation failed' }, { status: 500 });
      }
    }

    // 3) Create the asset record
    const assetId = `asset_${Math.random().toString(36).slice(2)}`;

    const assetFields: any = {
      asset_id: assetId,
      portfolio_id: [portfolioRecordId],
      asset_type: assetType,
      asset_name: assetName,
      current_value: Number(currentValue) || 0,
      notes: body.notes || '',
    };

    // Add type-specific fields
    if (assetType === 'Real Estate') {
      if (body.propertyAddress) assetFields.property_address = body.propertyAddress;
      if (body.propertyType) assetFields.property_type = body.propertyType;
      if (body.purchasePrice) assetFields.purchase_price = Number(body.purchasePrice);
      if (body.purchaseDate) assetFields.purchase_date = body.purchaseDate;
    } else if (assetType === 'Cash') {
      if (body.accountType) assetFields.account_type = body.accountType;
      if (body.institutionName) assetFields.institution_name = body.institutionName;
      if (body.accountNumber) assetFields.account_number = body.accountNumber;
      if (body.interestRate) assetFields.interest_rate = Number(body.interestRate);
    }

    const createAssetRes = await fetch(`${apiBase}/${encodeURIComponent(airtableAssetsTable)}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        records: [{ fields: assetFields }],
      }),
    });

    if (!createAssetRes.ok) {
      const errorText = await createAssetRes.text();
      console.error('Airtable create asset failed:', errorText);
      return NextResponse.json({ error: 'Failed to create asset', details: errorText }, { status: 502 });
    }

    const createdAsset = await createAssetRes.json();
    const assetRecordId = createdAsset?.records?.[0]?.id;

    if (!assetRecordId) {
      return NextResponse.json({ error: 'Asset creation failed' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, assetId: assetRecordId });
  } catch (error: any) {
    console.error('Asset create error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to create asset' }, { status: 500 });
  }
}
