import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

interface SecurityInput {
  symbol: string;
  name: string;
  quantity: string;
  price: number;
  marketValue: string;
}

interface SavePayload {
  accountNickname: string;
  isTaxFree: boolean;
  securities: SecurityInput[];
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as SavePayload;
    const { accountNickname, isTaxFree, securities } = body || {};

    if (!accountNickname || !Array.isArray(securities)) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    // Prefer Personal Access Token (PAT); fallback to legacy API key for compatibility
    const airtableToken = process.env.AIRTABLE_TOKEN || process.env.AIRTABLE_API_KEY;
    const airtableBaseId = process.env.AIRTABLE_BASE_ID;
    const airtableUsersTable = process.env.AIRTABLE_USERS_TABLE || 'Users';
    const airtablePortfoliosTable = process.env.AIRTABLE_PORTFOLIOS_TABLE || 'Portfolios';
    const airtableHoldingsTable = process.env.AIRTABLE_HOLDINGS_TABLE || 'Holdings';

    if (!airtableToken || !airtableBaseId) {
      return NextResponse.json({ error: 'Airtable env not configured' }, { status: 500 });
    }

    const headers = {
      Authorization: `Bearer ${airtableToken}`,
      'Content-Type': 'application/json',
    } as const;

    const apiBase = `https://api.airtable.com/v0/${airtableBaseId}`;

    // 1) Upsert demo user (consistent test user for all portfolios)
    const demoEmail = 'test.user@user.com';
    const usersListRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableUsersTable)}?filterByFormula=${encodeURIComponent(`{email}='${demoEmail}'`)}`,
      { headers }
    );
    console.log('Looking for or creating user:', demoEmail);
    if (!usersListRes.ok) {
      const t = await usersListRes.text();
      console.error('Airtable Users list failed', t);
      return NextResponse.json({ error: 'Airtable Users query failed' }, { status: 502 });
    }
    const usersList = await usersListRes.json();
    let userRecordId: string | null = usersList?.records?.[0]?.id || null;

    if (!userRecordId) {
      const createUserRes = await fetch(`${apiBase}/${encodeURIComponent(airtableUsersTable)}` , {
        method: 'POST',
        headers,
        body: JSON.stringify({
          records: [
            { fields: { email: demoEmail, first_name: 'Test', last_name: 'User' } },
          ],
        }),
      });
      console.log('Created new test user');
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

    // 2) Create portfolio for this save (using provided field names)
    const portfolioName = accountNickname;
    const portfolioTotal = (securities || []).reduce((sum, s) => {
      const mv = s.marketValue ? Number(s.marketValue) : 0;
      return sum + (isFinite(mv) ? mv : 0);
    }, 0);

    const portfolioIdValue = `pf_${Date.now()}`; // simple unique id for demo
    const nowDateOnly = new Date().toISOString().split('T')[0]; // Date only format (YYYY-MM-DD)

    console.log('Creating portfolio:', portfolioName, 'for user:', userRecordId);
    const createPortfolioRes = await fetch(`${apiBase}/${encodeURIComponent(airtablePortfoliosTable)}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        records: [
          {
            fields: {
              // Portfolios fields per user's schema
              portfolio_id: portfolioIdValue,
              portfolio_name: portfolioName,
              user_id: [userRecordId], // Link to user record
              import_date: nowDateOnly, // Date only for Date field
              last_updated: nowDateOnly, // Date only for Date field
              // Note: We use Airtable's auto "Created" field for precise sorting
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
    console.log('Portfolio created successfully with ID:', portfolioRecordId);

    // 3) Create holdings in batches of 10 (Airtable limits)
    const toBatches = <T,>(arr: T[], size: number): T[][] => {
      const out: T[][] = [];
      for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
      return out;
    };

    const records = (securities || []).map((s) => ({
      fields: {
        // Holdings fields per user's schema
        holding_id: `hd_${Math.random().toString(36).slice(2)}`,
        portfolio_id: [portfolioRecordId],
        ticker_symbol: s.symbol,
        asset_name: s.name,
        quantity: s.quantity && isFinite(Number(s.quantity)) ? Number(s.quantity) : 0,
        market_value: s.marketValue && isFinite(Number(s.marketValue)) ? Number(s.marketValue) : 0,
        average_cost_basis: s.price && isFinite(Number(s.price)) ? Number(s.price) : undefined,
        // Optional: portfolio_total_value could mirror portfolio_total or be computed elsewhere
      },
    }));

    for (const batch of toBatches(records, 10)) {
      const createHoldingsRes = await fetch(`${apiBase}/${encodeURIComponent(airtableHoldingsTable)}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ records: batch }),
      });
      if (!createHoldingsRes.ok) {
        const t = await createHoldingsRes.text();
        console.error('Airtable create holdings failed', t);
        return NextResponse.json({ error: 'Airtable create holdings failed', details: t }, { status: 502 });
      }
    }

    return NextResponse.json({ ok: true, portfolioId: portfolioRecordId });
  } catch (error: any) {
    console.error('Airtable save error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to save to Airtable' }, { status: 500 });
  }
}


