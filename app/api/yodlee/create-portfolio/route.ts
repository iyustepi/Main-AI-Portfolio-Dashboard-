import { NextRequest, NextResponse } from 'next/server';

const AIRTABLE_TOKEN = process.env.AIRTABLE_TOKEN;
const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID;
const AIRTABLE_USERS_TABLE = process.env.AIRTABLE_USERS_TABLE || 'Users';
const AIRTABLE_PORTFOLIOS_TABLE = process.env.AIRTABLE_PORTFOLIOS_TABLE || 'Portfolios';

export async function POST(request: NextRequest) {
  try {
    const { portfolioName, email } = await request.json();

    if (!portfolioName || !email) {
      return NextResponse.json(
        { error: 'Portfolio name and email are required' },
        { status: 400 }
      );
    }

    const headers = {
      Authorization: `Bearer ${AIRTABLE_TOKEN}`,
      'Content-Type': 'application/json',
    };

    const apiBase = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}`;

    // 1) Get or create user in Airtable
    const usersListRes = await fetch(
      `${apiBase}/${encodeURIComponent(AIRTABLE_USERS_TABLE)}?filterByFormula=${encodeURIComponent(`{email}='${email}'`)}`,
      { headers }
    );

    if (!usersListRes.ok) {
      const errorText = await usersListRes.text();
      console.error('Airtable Users list failed', errorText);
      return NextResponse.json({ error: 'Airtable Users query failed' }, { status: 502 });
    }

    const usersList = await usersListRes.json();
    let userRecordId: string | null = usersList?.records?.[0]?.id || null;

    if (!userRecordId) {
      // Create new user
      const createUserRes = await fetch(`${apiBase}/${encodeURIComponent(AIRTABLE_USERS_TABLE)}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          records: [
            {
              fields: {
                email,
                first_name: email.split('@')[0],
                last_name: 'User'
              }
            },
          ],
        }),
      });

      if (!createUserRes.ok) {
        const errorText = await createUserRes.text();
        console.error('Airtable create user failed', errorText);
        return NextResponse.json({ error: 'Airtable create user failed' }, { status: 502 });
      }

      const created = await createUserRes.json();
      userRecordId = created?.records?.[0]?.id || null;
    }

    if (!userRecordId) {
      return NextResponse.json({ error: 'User upsert failed' }, { status: 500 });
    }

    // 2) Create portfolio
    const portfolioIdValue = `pf_${Date.now()}`;
    const nowDateOnly = new Date().toISOString().split('T')[0];

    // Build portfolio fields - start with required fields only
    const portfolioFields: Record<string, any> = {
      portfolio_id: portfolioIdValue,
      portfolio_name: portfolioName,
      user_id: [userRecordId],
    };

    // Add optional date fields if they exist in your schema
    if (nowDateOnly) {
      portfolioFields.import_date = nowDateOnly;
      portfolioFields.last_updated = nowDateOnly;
    }

    console.log('Creating portfolio with fields:', JSON.stringify(portfolioFields, null, 2));

    const createPortfolioRes = await fetch(`${apiBase}/${encodeURIComponent(AIRTABLE_PORTFOLIOS_TABLE)}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        records: [
          {
            fields: portfolioFields,
          },
        ],
      }),
    });

    if (!createPortfolioRes.ok) {
      const errorText = await createPortfolioRes.text();
      console.error('Airtable create portfolio failed:', errorText);
      console.error('Attempted fields:', JSON.stringify(portfolioFields, null, 2));

      return NextResponse.json({
        error: 'Airtable create portfolio failed',
        details: errorText,
        attemptedFields: Object.keys(portfolioFields),
        message: 'Check that these fields exist in your Airtable Portfolios table and have the correct field types'
      }, { status: 502 });
    }

    const createdPortfolio = await createPortfolioRes.json();
    const portfolioRecordId: string | null = createdPortfolio?.records?.[0]?.id || null;

    if (!portfolioRecordId) {
      return NextResponse.json({ error: 'Portfolio creation failed' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      portfolioId: portfolioIdValue,
      recordId: portfolioRecordId,
    });
  } catch (error: any) {
    console.error('Error creating portfolio:', error);
    return NextResponse.json(
      { error: 'Failed to create portfolio', details: error.message },
      { status: 500 }
    );
  }
}
