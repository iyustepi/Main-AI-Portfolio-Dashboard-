import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

interface AirtableRecord {
  id: string;
  fields: Record<string, any>;
}

interface Holding {
  id: string;
  symbol: string;
  name: string;
  quantity: number;
  marketValue: number;
  costBasis: number;
  gain: number;
  gainPercent: number;
  category: string;
}

interface PortfolioData {
  portfolioName: string;
  totalValue: number;
  totalInvested: number;
  totalProfit: number;
  totalProfitPercent: number;
  holdings: Holding[];
  categories: {
    name: string;
    value: number;
    invested: number;
    gain: number;
    gainPercent: number;
    allocation: number;
    itemCount: number;
    holdings: Holding[];
  }[];
}

// Simple categorization based on common patterns
function categorizeAsset(symbol: string, name: string): string {
  const upperSymbol = symbol.toUpperCase();
  const upperName = name.toUpperCase();

  // Cash and equivalents
  if (upperSymbol.includes('CASH') || upperName.includes('CASH') ||
      upperSymbol.includes('USD') || upperName.includes('MONEY MARKET')) {
    return 'Cash';
  }

  // Funds (ETFs, Mutual Funds)
  if (upperSymbol.includes('ETF') || upperName.includes('ETF') ||
      upperName.includes('FUND') || upperName.includes('INDEX')) {
    return 'Funds';
  }

  // Commodities
  if (upperName.includes('GOLD') || upperName.includes('SILVER') ||
      upperName.includes('OIL') || upperName.includes('COMMODITY')) {
    return 'Commodities';
  }

  // Financials (banks, insurance, etc.)
  if (upperName.includes('BANK') || upperName.includes('FINANCIAL') ||
      upperName.includes('INSURANCE') || upperName.includes('CAPITAL')) {
    return 'Financials';
  }

  // Default to Stocks
  return 'Stocks';
}

export async function GET(request: NextRequest) {
  try {
    const airtableToken = process.env.AIRTABLE_TOKEN || process.env.AIRTABLE_API_KEY;
    const airtableBaseId = process.env.AIRTABLE_BASE_ID;
    const airtablePortfoliosTable = process.env.AIRTABLE_PORTFOLIOS_TABLE || 'Portfolios';
    const airtableHoldingsTable = process.env.AIRTABLE_HOLDINGS_TABLE || 'Holdings';

    if (!airtableToken || !airtableBaseId) {
      return NextResponse.json({ error: 'Airtable env not configured' }, { status: 500 });
    }

    const headers = {
      Authorization: `Bearer ${airtableToken}`,
      'Content-Type': 'application/json',
    };

    const apiBase = `https://api.airtable.com/v0/${airtableBaseId}`;

    // 1) Get the test user by email
    const testUserEmail = 'test.user@user.com';
    console.log('Looking for user:', testUserEmail);

    const airtableUsersTable = process.env.AIRTABLE_USERS_TABLE || 'Users';
    const usersRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableUsersTable)}?filterByFormula=${encodeURIComponent(`{email}='${testUserEmail}'`)}`,
      { headers }
    );

    if (!usersRes.ok) {
      const text = await usersRes.text();
      console.error('Failed to fetch user:', text);
      return NextResponse.json({ error: 'Failed to fetch user' }, { status: 502 });
    }

    const usersData = await usersRes.json();
    const user = usersData?.records?.[0];

    if (!user) {
      console.log('Test user not found. Please create a portfolio first.');
      return NextResponse.json({ error: 'No user found. Please create a portfolio first.' }, { status: 404 });
    }

    const userRecordId = user.id;
    console.log('Found user:', userRecordId, user.fields.email);

    // 2) Get all portfolios for this user
    const filterFormula = `FIND("${userRecordId}", ARRAYJOIN({user_id}, ","))`;
    console.log('Fetching portfolios for user with formula:', filterFormula);

    const portfoliosRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtablePortfoliosTable)}?filterByFormula=${encodeURIComponent(filterFormula)}`,
      { headers }
    );

    if (!portfoliosRes.ok) {
      const text = await portfoliosRes.text();
      console.error('Failed to fetch portfolios:', text);
      return NextResponse.json({ error: 'Failed to fetch portfolios' }, { status: 502 });
    }

    const portfoliosData = await portfoliosRes.json();
    let portfolios = portfoliosData?.records || [];

    if (portfolios.length === 0) {
      console.log('No portfolios found for user');
      return NextResponse.json({ error: 'No portfolio found' }, { status: 404 });
    }

    // Sort portfolios by portfolio_id (which contains timestamp) in descending order
    // portfolio_id format: pf_1759401925953 (timestamp at the end)
    portfolios.sort((a, b) => {
      const aId = a.fields.portfolio_id || '';
      const bId = b.fields.portfolio_id || '';
      const aTimestamp = parseInt(aId.split('_')[1] || '0');
      const bTimestamp = parseInt(bId.split('_')[1] || '0');
      return bTimestamp - aTimestamp; // Most recent first
    });

    // Get the most recent portfolio (first after sorting)
    const portfolio = portfolios[0];
    const portfolioRecordId = portfolio.id;
    const portfolioName = portfolio.fields.portfolio_name || 'My Portfolio';

    console.log(`Found ${portfolios.length} portfolio(s) for user. Using most recent:`, portfolioRecordId, portfolioName);

    // 3) Get all holdings for this portfolio
    const holdingsRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableHoldingsTable)}`,
      { headers }
    );

    if (!holdingsRes.ok) {
      const text = await holdingsRes.text();
      console.error('Failed to fetch holdings:', text);
      return NextResponse.json({ error: 'Failed to fetch holdings' }, { status: 502 });
    }

    const holdingsData = await holdingsRes.json();
    const allHoldings: AirtableRecord[] = holdingsData?.records || [];

    // Filter holdings that belong to this portfolio
    const holdingRecords = allHoldings.filter(record => {
      const portfolioIds = record.fields.portfolio_id;
      // portfolio_id is an array of linked record IDs
      if (Array.isArray(portfolioIds)) {
        return portfolioIds.includes(portfolioRecordId);
      }
      return false;
    });

    console.log(`Found ${holdingRecords.length} holdings for portfolio ${portfolioRecordId}`);

    // 4) Process holdings
    const holdings: Holding[] = holdingRecords.map((record) => {
      const fields = record.fields;
      const marketValue = Number(fields.market_value) || 0;
      const quantity = Number(fields.quantity) || 0;
      const avgCost = Number(fields.average_cost_basis) || 0;
      const costBasis = quantity * avgCost;
      const gain = marketValue - costBasis;
      const gainPercent = costBasis > 0 ? (gain / costBasis) * 100 : 0;

      return {
        id: record.id,
        symbol: fields.ticker_symbol || '',
        name: fields.asset_name || '',
        quantity,
        marketValue,
        costBasis,
        gain,
        gainPercent,
        category: categorizeAsset(fields.ticker_symbol || '', fields.asset_name || ''),
      };
    });

    // 5) Calculate totals
    const totalValue = holdings.reduce((sum, h) => sum + h.marketValue, 0);
    const totalInvested = holdings.reduce((sum, h) => sum + h.costBasis, 0);
    const totalProfit = totalValue - totalInvested;
    const totalProfitPercent = totalInvested > 0 ? (totalProfit / totalInvested) * 100 : 0;

    // 6) Group by category
    const categoryMap = new Map<string, Holding[]>();
    holdings.forEach((holding) => {
      const existing = categoryMap.get(holding.category) || [];
      existing.push(holding);
      categoryMap.set(holding.category, existing);
    });

    const categories = Array.from(categoryMap.entries()).map(([name, categoryHoldings]) => {
      const value = categoryHoldings.reduce((sum, h) => sum + h.marketValue, 0);
      const invested = categoryHoldings.reduce((sum, h) => sum + h.costBasis, 0);
      const gain = value - invested;
      const gainPercent = invested > 0 ? (gain / invested) * 100 : 0;
      const allocation = totalValue > 0 ? (value / totalValue) * 100 : 0;

      return {
        name,
        value,
        invested,
        gain,
        gainPercent,
        allocation,
        itemCount: categoryHoldings.length,
        holdings: categoryHoldings,
      };
    }).sort((a, b) => b.value - a.value); // Sort by value descending

    const portfolioData: PortfolioData = {
      portfolioName,
      totalValue,
      totalInvested,
      totalProfit,
      totalProfitPercent,
      holdings,
      categories,
    };

    return NextResponse.json(portfolioData);
  } catch (error: any) {
    console.error('Portfolio fetch error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to fetch portfolio' }, { status: 500 });
  }
}
