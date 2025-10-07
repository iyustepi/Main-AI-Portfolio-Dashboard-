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

export async function POST(request: NextRequest) {
  try {
    const { publicToken, portfolioId } = await request.json();

    if (!publicToken || !portfolioId) {
      return NextResponse.json(
        { error: 'Public token and portfolio ID are required' },
        { status: 400 }
      );
    }

    // Exchange public token for access token
    const response = await plaidClient.itemPublicTokenExchange({
      public_token: publicToken,
    });

    const accessToken = response.data.access_token;
    const itemId = response.data.item_id;

    // Store access token in Airtable
    try {
      const airtableUrl = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${AIRTABLE_PORTFOLIOS_TABLE}`;

      // Find the portfolio record by portfolio_id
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

      console.log('Exchange token - searching for portfolio:', portfolioId);
      console.log('Exchange token - search results:', JSON.stringify(searchData, null, 2));

      if (!searchData.records || searchData.records.length === 0) {
        return NextResponse.json(
          { error: 'Portfolio not found' },
          { status: 404 }
        );
      }

      const recordId = searchData.records[0].id;
      console.log('Exchange token - updating record ID:', recordId);

      // Update the portfolio record with Plaid data
      const updatePayload = {
        fields: {
          plaid_access_token: accessToken,
          plaid_item_id: itemId,
          data_source: 'plaid',
          connection_status: 'connected',
          last_synced_at: new Date().toISOString().split('T')[0], // Date only format
        },
      };

      console.log('Exchange token - update payload:', JSON.stringify(updatePayload, null, 2));

      const updateResponse = await fetch(`${airtableUrl}/${recordId}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${AIRTABLE_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatePayload),
      });

      if (!updateResponse.ok) {
        const errorText = await updateResponse.text();
        console.error('Exchange token - Airtable update failed:', errorText);
        throw new Error(`Failed to update portfolio in Airtable: ${errorText}`);
      }

      const updateResult = await updateResponse.json();
      console.log('Exchange token - update successful:', JSON.stringify(updateResult, null, 2));
    } catch (airtableError: any) {
      console.error('Error updating Airtable:', airtableError);
      // Still return success since the token exchange worked
      // The user can manually sync later
      return NextResponse.json({
        success: true,
        warning: 'Token exchanged but failed to save to Airtable',
        accessToken,
        itemId,
      });
    }

    return NextResponse.json({
      success: true,
      accessToken,
      itemId,
    });
  } catch (error: any) {
    console.error('Error exchanging public token:', error);

    return NextResponse.json(
      {
        error: 'Failed to exchange token',
        details: error.response?.data || error.message
      },
      { status: 500 }
    );
  }
}
