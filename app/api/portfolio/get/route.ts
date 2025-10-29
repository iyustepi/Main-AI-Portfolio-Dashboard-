import { NextRequest, NextResponse } from 'next/server';
import { getBatchRealtimeQuotes } from '@/lib/market-data/market-data-service';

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
  portfolioId: string;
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
  dataSource?: string;
  connectionStatus?: string;
  lastSyncedAt?: string;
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
    const airtableAssetsTable = process.env.AIRTABLE_ASSETS_TABLE || 'Assets';

    if (!airtableToken || !airtableBaseId) {
      return NextResponse.json({ error: 'Airtable env not configured' }, { status: 500 });
    }

    const headers = {
      Authorization: `Bearer ${airtableToken}`,
      'Content-Type': 'application/json',
    };

    const apiBase = `https://api.airtable.com/v0/${airtableBaseId}`;

    // Get optional portfolioId from query params
    const { searchParams } = new URL(request.url);
    const requestedPortfolioId = searchParams.get('portfolioId');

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

    // 2) Get all portfolios and filter in code (SEARCH formula not working reliably)
    console.log('Fetching all portfolios to filter by user...');

    const portfoliosRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtablePortfoliosTable)}`,
      { headers }
    );

    if (!portfoliosRes.ok) {
      const text = await portfoliosRes.text();
      console.error('Failed to fetch portfolios:', text);
      return NextResponse.json({ error: 'Failed to fetch portfolios' }, { status: 502 });
    }

    const portfoliosData = await portfoliosRes.json();
    const allPortfolios = portfoliosData?.records || [];

    // Filter portfolios that have this user's record ID in the user_id linked field
    let portfolios = allPortfolios.filter((record: AirtableRecord) => {
      const userIdField = record.fields.user_id;
      if (Array.isArray(userIdField)) {
        return userIdField.includes(userRecordId);
      }
      return false;
    });

    console.log(`Found ${portfolios.length} portfolio(s) for user ${userRecordId}`);

    if (portfolios.length === 0) {
      console.log('No portfolios found for user. User might need to create a portfolio first.');
      return NextResponse.json({ error: 'No portfolio found' }, { status: 404 });
    }

    // 3) Get ALL holdings first to count which portfolio has the most data
    console.log('Fetching all holdings to count per portfolio...');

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
    const airtableHoldingsRecords: AirtableRecord[] = holdingsData?.records || [];

    console.log(`Fetched ${airtableHoldingsRecords.length} total holdings from Airtable`);

    // Count holdings per portfolio
    const holdingsCountMap = new Map<string, number>();
    portfolios.forEach((p: AirtableRecord) => {
      const count = airtableHoldingsRecords.filter((h: AirtableRecord) => {
        const portfolioIds = h.fields.portfolio_id;
        return Array.isArray(portfolioIds) && portfolioIds.includes(p.id);
      }).length;
      holdingsCountMap.set(p.id, count);
      console.log(`Portfolio ${p.fields.portfolio_name} (${p.id}): ${count} holdings`);
    });

    // Sort portfolios: prefer those with holdings, then by most recent
    portfolios.sort((a: AirtableRecord, b: AirtableRecord) => {
      const aCount = holdingsCountMap.get(a.id) || 0;
      const bCount = holdingsCountMap.get(b.id) || 0;

      // If one has holdings and the other doesn't, prefer the one with holdings
      if (aCount > 0 && bCount === 0) return -1;
      if (bCount > 0 && aCount === 0) return 1;

      // Otherwise, sort by most recent (timestamp in portfolio_id)
      const aId = a.fields.portfolio_id || '';
      const bId = b.fields.portfolio_id || '';
      const aTimestamp = parseInt(aId.split('_')[1] || '0');
      const bTimestamp = parseInt(bId.split('_')[1] || '0');
      return bTimestamp - aTimestamp;
    });

    // Get the requested portfolio or default to the first (latest with holdings)
    let portfolio: AirtableRecord;
    if (requestedPortfolioId) {
      const found = portfolios.find((p: AirtableRecord) => p.fields.portfolio_id === requestedPortfolioId);
      if (!found) {
        console.log(`Requested portfolio ${requestedPortfolioId} not found, using default`);
        portfolio = portfolios[0];
      } else {
        portfolio = found;
      }
    } else {
      portfolio = portfolios[0];
    }

    const portfolioRecordId = portfolio.id;
    const portfolioName = portfolio.fields.portfolio_name || 'My Portfolio';

    console.log(`Using portfolio: ${portfolioName} (${portfolioRecordId}) with ${holdingsCountMap.get(portfolioRecordId) || 0} holdings`);

    // Create portfolio list for selector
    const portfolioList = portfolios.map((p: AirtableRecord) => ({
      portfolioId: p.fields.portfolio_id || '',
      portfolioName: p.fields.portfolio_name || 'Unnamed Portfolio',
      dataSource: p.fields.data_source,
      holdingsCount: holdingsCountMap.get(p.id) || 0,
      lastUpdated: p.fields.last_updated || p.fields.import_date,
    }));

    // Filter holdings for this portfolio
    const holdingRecords = airtableHoldingsRecords.filter(record => {
      const portfolioIds = record.fields.portfolio_id;
      return Array.isArray(portfolioIds) && portfolioIds.includes(portfolioRecordId);
    });

    console.log(`Holdings for ${portfolioName}:`);
    holdingRecords.forEach(record => {
      console.log(`  - ${record.fields.ticker_symbol}: ${record.fields.asset_name} (qty: ${record.fields.quantity}, value: $${record.fields.market_value})`);
    });

    // Fetch assets (Real Estate, Cash, etc.) for this portfolio
    const assetsRes = await fetch(
      `${apiBase}/${encodeURIComponent(airtableAssetsTable)}`,
      { headers }
    );

    let assetRecords: AirtableRecord[] = [];
    if (assetsRes.ok) {
      const assetsData = await assetsRes.json();
      const allAssets = assetsData?.records || [];
      assetRecords = allAssets.filter((record: AirtableRecord) => {
        const portfolioIds = record.fields.portfolio_id;
        return Array.isArray(portfolioIds) && portfolioIds.includes(portfolioRecordId);
      });
      console.log(`Found ${assetRecords.length} assets (Real Estate, Cash, etc.)`);
    }

    // 4) Fetch current market prices for securities
    const tickerSymbols = holdingRecords.map(r => r.fields.ticker_symbol).filter(Boolean);
    const priceMap = new Map<string, number>();

    if (tickerSymbols.length > 0) {
      try {
        // Fetch real-time prices from cached market data service
        const quotes = await getBatchRealtimeQuotes(tickerSymbols);

        // Build price map
        quotes.forEach((quote) => {
          if (quote.price) {
            priceMap.set(quote.symbol, quote.price);
          }
        });

        console.log(`Fetched real-time prices for ${priceMap.size} securities from cached endpoint (source: ${quotes[0]?.source || 'unknown'})`);
      } catch (error) {
        console.error('Error fetching real-time prices:', error);
        // Continue with stored values if real-time fetch fails
      }
    }

    // Process holdings (securities) with current market prices
    const holdings: Holding[] = holdingRecords.map((record) => {
      const fields = record.fields;
      const quantity = Number(fields.quantity) || 0;
      const avgCost = Number(fields.average_cost_basis) || 0;
      const tickerSymbol = fields.ticker_symbol || '';

      // Use real-time price if available, otherwise fall back to stored value
      const currentPrice = priceMap.get(tickerSymbol);
      const marketValue = currentPrice
        ? quantity * currentPrice
        : (Number(fields.market_value) || 0);

      const costBasis = quantity * avgCost;
      const gain = marketValue - costBasis;
      const gainPercent = costBasis > 0 ? (gain / costBasis) * 100 : 0;

      return {
        id: record.id,
        symbol: tickerSymbol,
        name: fields.asset_name || '',
        quantity,
        marketValue,
        costBasis,
        gain,
        gainPercent,
        category: categorizeAsset(tickerSymbol, fields.asset_name || ''),
      };
    });

    // Process assets (Real Estate, Cash, etc.) and add to holdings
    const assetHoldings: Holding[] = assetRecords.map((record) => {
      const fields = record.fields;
      const marketValue = Number(fields.current_value) || 0;
      const purchasePrice = Number(fields.purchase_price) || 0;
      const costBasis = purchasePrice || marketValue; // Use purchase price if available, otherwise current value
      const gain = marketValue - costBasis;
      const gainPercent = costBasis > 0 ? (gain / costBasis) * 100 : 0;
      const assetType = fields.asset_type || 'Other';

      return {
        id: record.id,
        symbol: assetType === 'Cash' ? '💵' : (assetType === 'Real Estate' ? '🏠' : '📊'),
        name: fields.asset_name || '',
        quantity: 1, // Assets are counted as single items
        marketValue,
        costBasis,
        gain,
        gainPercent,
        category: assetType,
      };
    });

    // Merge securities and other assets
    const allHoldings = [...holdings, ...assetHoldings];

    // 5) Calculate totals (including all asset types)
    const totalValue = allHoldings.reduce((sum, h) => sum + h.marketValue, 0);
    const totalInvested = allHoldings.reduce((sum, h) => sum + h.costBasis, 0);
    const totalProfit = totalValue - totalInvested;
    const totalProfitPercent = totalInvested > 0 ? (totalProfit / totalInvested) * 100 : 0;

    // 6) Group by category (includes all asset types)
    const categoryMap = new Map<string, Holding[]>();
    allHoldings.forEach((holding) => {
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
      portfolioId: portfolio.fields.portfolio_id || '',
      totalValue,
      totalInvested,
      totalProfit,
      totalProfitPercent,
      holdings: allHoldings, // Return all holdings including assets
      categories,
      dataSource: portfolio.fields.data_source,
      connectionStatus: portfolio.fields.connection_status,
      lastSyncedAt: portfolio.fields.last_synced_at,
    };

    return NextResponse.json({
      ...portfolioData,
      availablePortfolios: portfolioList, // Add list of all user's portfolios
    });
  } catch (error: any) {
    console.error('Portfolio fetch error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to fetch portfolio' }, { status: 500 });
  }
}
