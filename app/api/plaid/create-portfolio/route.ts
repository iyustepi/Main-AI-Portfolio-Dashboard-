import { NextRequest, NextResponse } from 'next/server';

const AIRTABLE_TOKEN = process.env.AIRTABLE_TOKEN;
const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID;
const AIRTABLE_USERS_TABLE = process.env.AIRTABLE_USERS_TABLE || 'Users';
const AIRTABLE_PORTFOLIOS_TABLE = process.env.AIRTABLE_PORTFOLIOS_TABLE || 'Portfolios';

export async function POST(request: NextRequest) {
  try {
    const { portfolioName, userId } = await request.json();

    if (!portfolioName) {
      return NextResponse.json(
        { error: 'Portfolio name is required' },
        { status: 400 }
      );
    }

    const headers = {
      Authorization: `Bearer ${AIRTABLE_TOKEN}`,
      'Content-Type': 'application/json',
    };

    const apiBase = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}`;

    // 1) Upsert demo user (consistent with manual entry)
    // Always use the test user email for Airtable, regardless of the userId passed (which is for Plaid)
    const demoEmail = 'test.user@user.com';
    const usersListRes = await fetch(
      `${apiBase}/${encodeURIComponent(AIRTABLE_USERS_TABLE)}?filterByFormula=${encodeURIComponent(`{email}='${demoEmail}'`)}`,
      { headers }
    );

    if (!usersListRes.ok) {
      const t = await usersListRes.text();
      console.error('Airtable Users list failed', t);
      return NextResponse.json({ error: 'Airtable Users query failed' }, { status: 502 });
    }

    const usersList = await usersListRes.json();
    let userRecordId: string | null = usersList?.records?.[0]?.id || null;

    if (!userRecordId) {
      const createUserRes = await fetch(`${apiBase}/${encodeURIComponent(AIRTABLE_USERS_TABLE)}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          records: [
            { fields: { email: demoEmail, first_name: 'Test', last_name: 'User' } },
          ],
        }),
      });

      if (!createUserRes.ok) {
        const t = await createUserRes.text();
        console.error('Airtable create user failed', t);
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

    const createPortfolioRes = await fetch(`${apiBase}/${encodeURIComponent(AIRTABLE_PORTFOLIOS_TABLE)}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        records: [
          {
            fields: {
              portfolio_id: portfolioIdValue,
              portfolio_name: portfolioName,
              user_id: [userRecordId],
              import_date: nowDateOnly,
              last_updated: nowDateOnly,
              data_source: 'plaid', // Mark this as a Plaid portfolio
              connection_status: 'pending',
            },
          },
        ],
      }),
    });

    if (!createPortfolioRes.ok) {
      const t = await createPortfolioRes.text();
      console.error('Airtable create portfolio failed', t);
      return NextResponse.json({ error: 'Airtable create portfolio failed', details: t }, { status: 502 });
    }

    const createdPortfolio = await createPortfolioRes.json();
    const portfolioRecordId: string | null = createdPortfolio?.records?.[0]?.id || null;

    if (!portfolioRecordId) {
      return NextResponse.json({ error: 'Portfolio creation failed' }, { status: 500 });
    }

    // Return the portfolio_id field value (not the Airtable record ID)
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
