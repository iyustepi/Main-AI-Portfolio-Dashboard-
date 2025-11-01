export const runtime = 'nodejs';

import { NextResponse } from 'next/server';

const AIRTABLE_TOKEN = process.env.AIRTABLE_TOKEN;
const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID;
const AIRTABLE_USERS_TABLE = process.env.AIRTABLE_USERS_TABLE || 'Users';
const AIRTABLE_PORTFOLIOS_TABLE = process.env.AIRTABLE_PORTFOLIOS_TABLE || 'Portfolios';
const AIRTABLE_RECOMMENDATIONS_TABLE = process.env.AIRTABLE_RECOMMENDATIONS_TABLE || 'Recommendations';

export async function GET(request: NextRequest) {
  try {
    if (!AIRTABLE_TOKEN || !AIRTABLE_BASE_ID) {
      return NextResponse.json(
        { error: 'Airtable configuration missing' },
        { status: 500 }
      );
    }

    // Get optional portfolioId from query params
    const { searchParams } = new URL(request.url);
    const requestedPortfolioId = searchParams.get('portfolioId');

    const testUserEmail = 'test.user@user.com';

    // 1. Fetch the test user
    const usersUrl = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${AIRTABLE_USERS_TABLE}?filterByFormula=${encodeURIComponent(`{email}='${testUserEmail}'`)}`;

    const usersResponse = await fetch(usersUrl, {
      headers: {
        'Authorization': `Bearer ${AIRTABLE_TOKEN}`,
        'Content-Type': 'application/json',
      },
    });

    if (!usersResponse.ok) {
      throw new Error('Failed to fetch user from Airtable');
    }

    const usersData = await usersResponse.json();

    if (!usersData.records || usersData.records.length === 0) {
      return NextResponse.json(
        { error: 'Test user not found' },
        { status: 404 }
      );
    }

    const userRecordId = usersData.records[0].id;

    // 2. Fetch the user's portfolio
    const portfoliosUrl = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${AIRTABLE_PORTFOLIOS_TABLE}`;

    const portfoliosResponse = await fetch(portfoliosUrl, {
      headers: {
        'Authorization': `Bearer ${AIRTABLE_TOKEN}`,
        'Content-Type': 'application/json',
      },
    });

    if (!portfoliosResponse.ok) {
      throw new Error('Failed to fetch portfolios from Airtable');
    }

    const portfoliosData = await portfoliosResponse.json();

    // Find portfolios linked to this user
    const userPortfolios = portfoliosData.records?.filter((record: any) => {
      const userIdField = record.fields['user_id'];
      if (Array.isArray(userIdField)) {
        return userIdField.includes(userRecordId);
      }
      return userIdField === userRecordId;
    }) || [];

    if (userPortfolios.length === 0) {
      return NextResponse.json(
        { error: 'No portfolio found for test user' },
        { status: 404 }
      );
    }

    // Get the requested portfolio or default to the first
    let portfolio: any;
    if (requestedPortfolioId) {
      const found = userPortfolios.find((p: any) => p.fields.portfolio_id === requestedPortfolioId);
      if (!found) {
        console.log(`Requested portfolio ${requestedPortfolioId} not found, using default`);
        portfolio = userPortfolios[0];
      } else {
        portfolio = found;
      }
    } else {
      portfolio = userPortfolios[0];
    }

    const portfolioRecordId = portfolio.id;
    console.log('Portfolio record ID:', portfolioRecordId);
    console.log('Portfolio name:', portfolio.fields.portfolio_name);
    console.log('Portfolio ID (frontend):', portfolio.fields.portfolio_id);

    // 3. Fetch ALL recommendations first to see what's available
    const allRecommendationsUrl = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${AIRTABLE_RECOMMENDATIONS_TABLE}`;

    console.log('Fetching all recommendations to debug...');
    const allRecsResponse = await fetch(allRecommendationsUrl, {
      headers: {
        'Authorization': `Bearer ${AIRTABLE_TOKEN}`,
        'Content-Type': 'application/json',
      },
    });

    if (!allRecsResponse.ok) {
      throw new Error('Failed to fetch recommendations from Airtable');
    }

    const allRecsData = await allRecsResponse.json();
    console.log('Total recommendations in table:', allRecsData.records?.length || 0);

    if (allRecsData.records && allRecsData.records.length > 0) {
      // Log each recommendation's Portfolio field to see its structure
      allRecsData.records.forEach((rec: any, idx: number) => {
        console.log(`Recommendation ${idx + 1} Portfolio field:`, JSON.stringify(rec.fields.Portfolio));
        console.log(`Recommendation ${idx + 1} Status:`, rec.fields.Status);
      });
      console.log('Looking for portfolio record ID:', portfolioRecordId);
    }

    // Filter recommendations in JavaScript instead of using Airtable formula
    const currentRecommendations = allRecsData.records.filter((rec: any) => {
      const portfolioField = rec.fields.Portfolio;
      const status = rec.fields.Status;

      // Check if this recommendation is for our portfolio and has Current status
      const matchesPortfolio = Array.isArray(portfolioField) && portfolioField.includes(portfolioRecordId);
      const isCurrent = status === 'Current';

      return matchesPortfolio && isCurrent;
    });

    console.log('Filtered recommendations count (JS):', currentRecommendations.length);

    if (currentRecommendations.length === 0) {
      return NextResponse.json(
        { error: 'No current recommendations found for this portfolio' },
        { status: 404 }
      );
    }

    // Sort by Run Date and get the most recent
    currentRecommendations.sort((a: any, b: any) => {
      const dateA = new Date(a.fields['Run Date'] || 0);
      const dateB = new Date(b.fields['Run Date'] || 0);
      return dateB.getTime() - dateA.getTime();
    });

    const latestRecommendation = currentRecommendations[0];
    const fields = latestRecommendation.fields;

    // Return structured recommendation data
    return NextResponse.json({
      success: true,
      recommendations: {
        runDate: fields['Run Date'],
        status: fields['Status'],
        areas: {
          next10k: {
            recommendation: fields['Next_10k_Recommendation'] || '',
            actionPlan: fields['Next_10k_Action_Plan'] || '',
          },
          diversify: {
            recommendation: fields['Diversify_Recommendation'] || '',
            actionPlan: fields['Diversify_Action_Plan'] || '',
          },
          investmentOpportunities: {
            recommendation: fields['Investment_Opportunities_Recommendation'] || '',
            actionPlan: fields['Investment_Opportunities_Action_Plan'] || '',
          },
          rebalance: {
            recommendation: fields['Rebalance_Recommendation'] || '',
            actionPlan: fields['Rebalance_Action_Plan'] || '',
          },
          dividendBooster: {
            recommendation: fields['Dividend_Booster_Recommendation'] || '',
            actionPlan: fields['Dividend_Booster_Action_Plan'] || '',
          },
          goalAlignment: {
            recommendation: fields['Goal_Alignment_Recommendation'] || '',
            actionPlan: fields['Goal_Alignment_Action_Plan'] || '',
          },
        },
      },
    });

  } catch (error: any) {
    console.error('Error fetching recommendations:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch recommendations' },
      { status: 500 }
    );
  }
}
