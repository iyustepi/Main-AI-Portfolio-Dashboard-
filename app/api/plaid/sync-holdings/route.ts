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

    // Transform and save holdings to Airtable
    const holdingsToSave = holdings.map((holding: PlaidHolding) => {
      const security = securitiesMap.get(holding.security_id);

      return {
        fields: {
          portfolio_id: [portfolioRecord.id], // Linked record
          ticker_symbol: security?.ticker_symbol || 'N/A',
          asset_name: security?.name || 'Unknown',
          quantity: holding.quantity,
          market_value: holding.institution_value,
          average_cost_basis: holding.cost_basis || null,
          last_updated: new Date().toISOString().split('T')[0], // Date only format
          data_source: 'plaid',
        },
      };
    });

    console.log('Holdings to save sample:', JSON.stringify(holdingsToSave.slice(0, 2), null, 2));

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

    // Save new holdings in batches of 10 (Airtable limit)
    const savedHoldings = [];
    console.log(`Attempting to save ${holdingsToSave.length} holdings to Airtable...`);

    for (let i = 0; i < holdingsToSave.length; i += 10) {
      const batch = holdingsToSave.slice(i, i + 10);

      try {
        console.log(`Saving batch ${i / 10 + 1}, size: ${batch.length}`);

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
          console.error(`Failed to save holdings batch ${i / 10 + 1}:`, JSON.stringify(createData, null, 2));
        } else {
          console.log(`Saved batch ${i / 10 + 1}: ${createData.records?.length || 0} holdings`);
        }

        if (createData.records) {
          savedHoldings.push(...createData.records);
        }
      } catch (error: any) {
        console.error(`Exception saving batch ${i / 10 + 1}:`, error.message);
      }
    }

    console.log(`Total saved holdings: ${savedHoldings.length}`);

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
      accounts: accounts.length,
      message: `Successfully synced ${savedHoldings.length} holdings from ${accounts.length} account(s)`,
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
