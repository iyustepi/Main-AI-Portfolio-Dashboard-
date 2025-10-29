import { NextRequest, NextResponse } from 'next/server';
import { Configuration, PlaidApi, PlaidEnvironments } from 'plaid';

// Initialize Plaid client
const configuration = new Configuration({
  basePath: PlaidEnvironments[process.env.PLAID_ENV as keyof typeof PlaidEnvironments] || PlaidEnvironments.sandbox,
  baseOptions: {
    headers: {
      'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
      'PLAID-SECRET': process.env.PLAID_SECRET,
    },
  },
});

const plaidClient = new PlaidApi(configuration);

// Airtable configuration
const AIRTABLE_TOKEN = process.env.AIRTABLE_TOKEN;
const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID;
const AIRTABLE_PORTFOLIOS_TABLE = process.env.AIRTABLE_PORTFOLIOS_TABLE || 'Portfolios';
const AIRTABLE_HOLDINGS_TABLE = process.env.AIRTABLE_HOLDINGS_TABLE || 'Holdings';
const AIRTABLE_ASSETS_TABLE = process.env.AIRTABLE_ASSETS_TABLE || 'Assets';

interface PlaidHolding {
  account_id: string;
  security_id: string;
  institution_price: number;
  institution_value: number;
  quantity: number;
  cost_basis?: number | null;
}

interface PlaidSecurity {
  security_id: string;
  ticker_symbol?: string;
  name: string;
  type: string;
  close_price?: number;
}

// Helper function to determine if a security is a tradeable security or other asset
function isTradeableSecurity(securityType: string): boolean {
  const tradeableTypes = ['equity', 'etf', 'mutual fund', 'fixed income'];
  return tradeableTypes.includes(securityType.toLowerCase());
}

// Map Plaid security type to Airtable asset type
function mapToAssetType(securityType: string): string {
  const type = securityType.toLowerCase();
  if (type === 'cash') return 'Cash';
  if (type === 'cryptocurrency') return 'Cryptocurrency';
  if (type === 'derivative') return 'Derivative';
  return 'Other';
}

export async function POST(request: NextRequest) {
  try {
    const { portfolioId } = await request.json();

    if (!portfolioId) {
      return NextResponse.json(
        { error: 'Portfolio ID is required' },
        { status: 400 }
      );
    }

    // Get portfolio record from Airtable to retrieve access token
    const airtableUrl = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${AIRTABLE_PORTFOLIOS_TABLE}`;
    const searchResponse = await fetch(
      `${airtableUrl}?filterByFormula={portfolio_id}='${portfolioId}'`,
      {
        headers: {
          'Authorization': `Bearer ${AIRTABLE_TOKEN}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const searchData = await searchResponse.json();

    console.log('Sync holdings - searching for portfolio:', portfolioId);
    console.log('Sync holdings - search results:', JSON.stringify(searchData, null, 2));

    if (!searchData.records || searchData.records.length === 0) {
      return NextResponse.json(
        { error: 'Portfolio not found' },
        { status: 404 }
      );
    }

    const portfolioRecord = searchData.records[0];
    const accessToken = portfolioRecord.fields.plaid_access_token;

    console.log('Sync holdings - portfolio record fields:', JSON.stringify(portfolioRecord.fields, null, 2));
    console.log('Sync holdings - access token present:', !!accessToken);

    if (!accessToken) {
      return NextResponse.json(
        { error: 'No Plaid connection found for this portfolio' },
        { status: 400 }
      );
    }

    // Fetch holdings from Plaid
    const holdingsResponse = await plaidClient.investmentsHoldingsGet({
      access_token: accessToken,
    });

    const { holdings, securities, accounts } = holdingsResponse.data;

    // Log Plaid response data
    console.log('Plaid returned:', {
      holdingsCount: holdings.length,
      securitiesCount: securities.length,
      accountsCount: accounts.length,
    });
    console.log('Securities sample:', JSON.stringify(securities.slice(0, 3), null, 2));

    // Create a map of securities for easy lookup
    const securitiesMap = new Map<string, PlaidSecurity>();
    securities.forEach((security) => {
      securitiesMap.set(security.security_id, security as PlaidSecurity);
    });

    // Separate holdings into securities (stocks, ETFs, etc.) and other assets (cash, crypto, etc.)
    const securitiesToSave: any[] = [];
    const assetsToSave: any[] = [];

    holdings.forEach((holding: PlaidHolding) => {
      const security = securitiesMap.get(holding.security_id);

      if (!security) {
        console.warn(`Security not found for holding ${holding.security_id}`);
        return;
      }

      const isSecurityType = isTradeableSecurity(security.type);

      if (isSecurityType) {
        // Save to Holdings table
        securitiesToSave.push({
          fields: {
            holding_id: `hd_${Math.random().toString(36).slice(2)}`,
            portfolio_id: [portfolioRecord.id],
            ticker_symbol: security.ticker_symbol || 'N/A',
            asset_name: security.name || 'Unknown',
            quantity: holding.quantity,
            market_value: holding.institution_value,
            average_cost_basis: holding.cost_basis || null,
            last_updated: new Date().toISOString().split('T')[0],
            data_source: 'plaid',
          },
        });
      } else {
        // Save to Assets table
        assetsToSave.push({
          fields: {
            asset_id: `asset_${Math.random().toString(36).slice(2)}`,
            portfolio_id: [portfolioRecord.id],
            asset_type: mapToAssetType(security.type),
            asset_name: security.name || 'Unknown',
            current_value: holding.institution_value,
            purchase_price: holding.cost_basis || null,
            quantity: holding.quantity,
            plaid_security_id: security.security_id,
            last_updated: new Date().toISOString().split('T')[0],
            data_source: 'plaid',
          },
        });
      }
    });

    console.log(`Plaid data separated: ${securitiesToSave.length} securities, ${assetsToSave.length} other assets`);
    console.log('Securities sample:', JSON.stringify(securitiesToSave.slice(0, 2), null, 2));
    console.log('Assets sample:', JSON.stringify(assetsToSave.slice(0, 2), null, 2));

    // Delete existing holdings for this portfolio (to avoid duplicates)
    // Use the portfolio record ID to filter linked records
    const existingHoldingsUrl = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${AIRTABLE_HOLDINGS_TABLE}`;
    const existingHoldingsResponse = await fetch(
      `${existingHoldingsUrl}?filterByFormula=SEARCH("${portfolioRecord.id}", ARRAYJOIN({portfolio_id}))`,
      {
        headers: {
          'Authorization': `Bearer ${AIRTABLE_TOKEN}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const existingHoldingsData = await existingHoldingsResponse.json();

    if (existingHoldingsData.records && existingHoldingsData.records.length > 0) {
      // Delete in batches of 10 (Airtable limit)
      const recordIds = existingHoldingsData.records.map((r: any) => r.id);
      for (let i = 0; i < recordIds.length; i += 10) {
        const batch = recordIds.slice(i, i + 10);
        const deleteUrl = `${existingHoldingsUrl}?${batch.map((id: string) => `records[]=${id}`).join('&')}`;
        await fetch(deleteUrl, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${AIRTABLE_TOKEN}`,
          },
        });
      }
    }

    // Save new securities to Holdings table in batches of 10 (Airtable limit)
    const savedHoldings = [];
    console.log(`Attempting to save ${securitiesToSave.length} securities to Holdings table...`);

    for (let i = 0; i < securitiesToSave.length; i += 10) {
      const batch = securitiesToSave.slice(i, i + 10);

      console.log(`Saving securities batch ${i / 10 + 1}, size: ${batch.length}`);

      const createResponse = await fetch(existingHoldingsUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${AIRTABLE_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ records: batch }),
      });

      const createData = await createResponse.json();

      if (!createResponse.ok) {
        const errorMsg = `Failed to save securities batch ${i / 10 + 1}`;
        console.error(errorMsg, JSON.stringify(createData, null, 2));
        throw new Error(`${errorMsg}: ${createData.error?.message || JSON.stringify(createData.error) || 'Unknown error'}`);
      }

      console.log(`Saved securities batch ${i / 10 + 1}: ${createData.records?.length || 0} holdings`);

      if (createData.records) {
        savedHoldings.push(...createData.records);
      }
    }

    console.log(`Total saved securities: ${savedHoldings.length}`);

    // Delete existing Plaid assets for this portfolio (to avoid duplicates)
    const existingAssetsUrl = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${AIRTABLE_ASSETS_TABLE}`;
    const existingAssetsResponse = await fetch(
      `${existingAssetsUrl}?filterByFormula=AND(SEARCH("${portfolioRecord.id}", ARRAYJOIN({portfolio_id})), {data_source}='plaid')`,
      {
        headers: {
          'Authorization': `Bearer ${AIRTABLE_TOKEN}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const existingAssetsData = await existingAssetsResponse.json();

    if (existingAssetsData.records && existingAssetsData.records.length > 0) {
      console.log(`Deleting ${existingAssetsData.records.length} existing Plaid assets`);
      // Delete in batches of 10 (Airtable limit)
      const assetRecordIds = existingAssetsData.records.map((r: any) => r.id);
      for (let i = 0; i < assetRecordIds.length; i += 10) {
        const batch = assetRecordIds.slice(i, i + 10);
        const deleteUrl = `${existingAssetsUrl}?${batch.map((id: string) => `records[]=${id}`).join('&')}`;
        await fetch(deleteUrl, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${AIRTABLE_TOKEN}`,
          },
        });
      }
    }

    // Save new assets to Assets table in batches of 10 (Airtable limit)
    const savedAssets = [];
    console.log(`Attempting to save ${assetsToSave.length} assets to Assets table...`);

    for (let i = 0; i < assetsToSave.length; i += 10) {
      const batch = assetsToSave.slice(i, i + 10);

      console.log(`Saving assets batch ${i / 10 + 1}, size: ${batch.length}`);

      const createResponse = await fetch(existingAssetsUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${AIRTABLE_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ records: batch }),
      });

      const createData = await createResponse.json();

      if (!createResponse.ok) {
        const errorMsg = `Failed to save assets batch ${i / 10 + 1}`;
        console.error(errorMsg, JSON.stringify(createData, null, 2));
        throw new Error(`${errorMsg}: ${createData.error?.message || JSON.stringify(createData.error) || 'Unknown error'}`);
      }

      console.log(`Saved assets batch ${i / 10 + 1}: ${createData.records?.length || 0} assets`);

      if (createData.records) {
        savedAssets.push(...createData.records);
      }
    }

    console.log(`Total saved assets: ${savedAssets.length}`);

    // Update portfolio's last_synced_at timestamp
    await fetch(`${airtableUrl}/${portfolioRecord.id}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${AIRTABLE_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fields: {
          last_synced_at: new Date().toISOString(),
          connection_status: 'connected',
        },
      }),
    });

    return NextResponse.json({
      success: true,
      holdingsCount: savedHoldings.length,
      assetsCount: savedAssets.length,
      accounts: accounts.length,
      message: `Successfully synced ${savedHoldings.length} securities and ${savedAssets.length} other assets from ${accounts.length} account(s)`,
    });
  } catch (error: any) {
    console.error('Error syncing holdings:', error);

    return NextResponse.json(
      {
        error: 'Failed to sync holdings',
        details: error.response?.data || error.message
      },
      { status: 500 }
    );
  }
}
