import { NextRequest, NextResponse } from 'next/server';
import { generateUserAccessToken } from '@/lib/yodlee/auth-service';
import type {
  YodleeHoldingsResponse,
  YodleeAccountsResponse,
  YodleeHistoricalBalancesResponse,
  YodleeHolding,
  YodleeTransactionsResponse,
  YodleeTransaction,
} from '@/lib/yodlee/types';

const YODLEE_API_BASE_URL = process.env.YODLEE_API_BASE_URL || 'https://sandbox.api.yodlee.com/ysl';
const AIRTABLE_TOKEN = process.env.AIRTABLE_TOKEN;
const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID;
const AIRTABLE_PORTFOLIOS_TABLE = process.env.AIRTABLE_PORTFOLIOS_TABLE || 'Portfolios';
const AIRTABLE_HOLDINGS_TABLE = process.env.AIRTABLE_HOLDINGS_TABLE || 'Holdings';
const AIRTABLE_ASSETS_TABLE = process.env.AIRTABLE_ASSETS_TABLE || 'Assets';
const AIRTABLE_USERS_TABLE = process.env.AIRTABLE_USERS_TABLE || 'Users';
const AIRTABLE_HOLDINGS_HISTORY_TABLE = process.env.AIRTABLE_HOLDINGS_HISTORY_TABLE || 'Holdings_History';
const AIRTABLE_PORTFOLIO_VALUE_HISTORY_TABLE = process.env.AIRTABLE_PORTFOLIO_VALUE_HISTORY_TABLE || 'Portfolio_Value_History';
const AIRTABLE_CASH_FLOWS_TABLE = process.env.AIRTABLE_CASH_FLOWS_TABLE || 'Cash_Flows';

interface YodleeAccount {
  id: number;
  accountName: string;
  accountType: string;
  providerAccountId: number;
}

export async function POST(request: NextRequest) {
  try {
    const { portfolioId, email } = await request.json();

    if (!portfolioId || !email) {
      return NextResponse.json(
        { error: 'Portfolio ID and email are required' },
        { status: 400 }
      );
    }

    const airtableHeaders = {
      Authorization: `Bearer ${AIRTABLE_TOKEN}`,
      'Content-Type': 'application/json',
    };

    const apiBase = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}`;

    // 1. Get user's Yodlee login name from Airtable
    const usersListRes = await fetch(
      `${apiBase}/${encodeURIComponent(AIRTABLE_USERS_TABLE)}?filterByFormula=${encodeURIComponent(`{email}='${email}'`)}`,
      { headers: airtableHeaders }
    );

    const usersList = await usersListRes.json();
    const userRecord = usersList?.records?.[0];

    if (!userRecord?.fields.yodlee_login_name) {
      return NextResponse.json(
        { error: 'Yodlee user not found' },
        { status: 404 }
      );
    }

    const loginName = userRecord.fields.yodlee_login_name;

    // 2. Generate access token for Yodlee API calls
    const accessToken = await generateUserAccessToken(loginName);

    // 3. Get portfolio record from Airtable
    const portfoliosUrl = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${AIRTABLE_PORTFOLIOS_TABLE}`;
    const portfolioSearchRes = await fetch(
      `${portfoliosUrl}?filterByFormula={portfolio_id}='${portfolioId}'`,
      { headers: airtableHeaders }
    );

    const portfolioSearchData = await portfolioSearchRes.json();

    if (!portfolioSearchData.records || portfolioSearchData.records.length === 0) {
      return NextResponse.json(
        { error: 'Portfolio not found' },
        { status: 404 }
      );
    }

    const portfolioRecord = portfolioSearchData.records[0];

    // 4. Fetch holdings from Yodlee
    const holdingsResponse = await fetch(`${YODLEE_API_BASE_URL}/holdings`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Api-Version': '1.1',
        'loginName': loginName,
      },
    });

    if (!holdingsResponse.ok) {
      const errorText = await holdingsResponse.text();
      console.error('Yodlee holdings fetch error:', errorText);
      return NextResponse.json(
        { error: 'Failed to fetch holdings from Yodlee', details: errorText },
        { status: holdingsResponse.status }
      );
    }

    const holdingsData: YodleeHoldingsResponse = await holdingsResponse.json();
    const holdings = holdingsData.holding || [];

    console.log(`Yodlee returned ${holdings.length} holdings`);

    // 5. Fetch accounts info
    const accountsResponse = await fetch(`${YODLEE_API_BASE_URL}/accounts`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Api-Version': '1.1',
        'loginName': loginName,
      },
    });

    const accountsData: YodleeAccountsResponse = await accountsResponse.json();
    const accounts = accountsData.account || [];

    console.log(`\n=== ACCOUNTS INFO ===`);
    console.log(`Found ${accounts.length} accounts`);
    accounts.forEach(acc => {
      console.log(`- Account ${acc.id}: ${acc.accountName} (Type: ${acc.accountType}, Container: ${(acc as any).container})`);
    });
    console.log(`=====================\n`);

    // 6. Fetch historical balances for investment accounts (last 90 days)
    // NOTE: Sandbox environment uses test data from 2013-2016, not current dates
    const YODLEE_ENV = process.env.YODLEE_ENV || 'sandbox';
    const isSandbox = YODLEE_ENV === 'sandbox';

    let fromDate: string;
    let toDate: string;

    if (isSandbox) {
      // Sandbox test data is from 2013-2016
      fromDate = '2013-01-01';
      toDate = '2016-12-31';
      console.log('Using sandbox date range for historical balances: 2013-2016');
    } else {
      // Production: use last 90 days
      const today = new Date();
      const ninetyDaysAgo = new Date(today);
      ninetyDaysAgo.setDate(today.getDate() - 90);
      fromDate = ninetyDaysAgo.toISOString().split('T')[0];
      toDate = today.toISOString().split('T')[0];
    }

    let historicalData: any[] = [];

    console.log(`Fetching historical balances for ${accounts.length} accounts from ${fromDate} to ${toDate}...`);
    console.log('Account IDs:', accounts.map(a => a.id).join(','));

    try {
      // Fetch historical balances for each account individually
      // Yodlee API doesn't accept comma-separated accountIds for historicalBalances
      for (const account of accounts) {
        try {
          // Note: interval parameter may not be supported in sandbox
          // Try without interval first, then with interval if that fails
          const historicalResponse = await fetch(
            `${YODLEE_API_BASE_URL}/accounts/historicalBalances?accountId=${account.id}&fromDate=${fromDate}&toDate=${toDate}`,
            {
              method: 'GET',
              headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Api-Version': '1.1',
                'loginName': loginName,
              },
            }
          );

          console.log(`Historical balances response for account ${account.id} (${account.accountName}): ${historicalResponse.status}`);

          if (historicalResponse.ok) {
            const responseText = await historicalResponse.text();
            console.log(`Raw historical balances response for account ${account.id}:`, responseText.substring(0, 500));

            let historicalBalances: YodleeHistoricalBalancesResponse;
            try {
              historicalBalances = JSON.parse(responseText);
            } catch (e) {
              console.error(`Failed to parse historical balances JSON for account ${account.id}:`, e);
              continue;
            }

            const accountHistoricalData = historicalBalances.historicalBalance || [];
            historicalData.push(...accountHistoricalData);
            console.log(`✓ Fetched ${accountHistoricalData.length} historical balance records for account ${account.id}`);
            if (accountHistoricalData.length > 0) {
              console.log('Sample historical record:', JSON.stringify(accountHistoricalData[0]));
            } else {
              console.log(`⚠ Account ${account.id} returned 0 historical records - this may be expected for this account type`);
            }
          } else {
            const errorText = await historicalResponse.text();
            console.error(`✗ Historical balances API for account ${account.id} returned ${historicalResponse.status}: ${errorText}`);
          }
        } catch (accountError) {
          console.error(`Failed to fetch historical balances for account ${account.id}:`, accountError);
        }
      }

      console.log(`\n=== HISTORICAL BALANCES SUMMARY ===`);
      console.log(`Total historical balance records fetched: ${historicalData.length}`);
      if (historicalData.length > 0) {
        console.log(`Date range in data: ${historicalData[0]?.date || historicalData[0]?.asOfDate} to ${historicalData[historicalData.length - 1]?.date || historicalData[historicalData.length - 1]?.asOfDate}`);
      }
      console.log(`===================================\n`);
    } catch (error) {
      console.error('Failed to fetch historical balances:', error);
      // Continue without historical data
    }

    // 7. Save historical portfolio values to Portfolio_Value_History
    let savedPortfolioValueRecords = 0;

    if (historicalData.length > 0) {
      console.log('Processing historical portfolio values...');

      // Aggregate historical balances by date to get total portfolio value per day
      const portfolioValueByDate = new Map<string, number>();

      historicalData.forEach((record: any) => {
        const date = record.date || record.asOfDate;
        const amount = record.balance?.amount || 0;

        if (date && amount > 0) {
          const currentTotal = portfolioValueByDate.get(date) || 0;
          portfolioValueByDate.set(date, currentTotal + amount);
        }
      });

      console.log(`Aggregated historical data into ${portfolioValueByDate.size} daily snapshots`);

      // Delete existing historical records for this portfolio
      const portfolioValueHistoryUrl = `${apiBase}/${encodeURIComponent(AIRTABLE_PORTFOLIO_VALUE_HISTORY_TABLE)}`;

      try {
        const existingRecordsRes = await fetch(
          `${portfolioValueHistoryUrl}?filterByFormula=SEARCH("${portfolioRecord.id}", ARRAYJOIN({portfolio_id}))`,
          { headers: airtableHeaders }
        );

        if (existingRecordsRes.ok) {
          const existingRecordsData = await existingRecordsRes.json();

          if (existingRecordsData.records && existingRecordsData.records.length > 0) {
            const recordIds = existingRecordsData.records.map((r: any) => r.id);
            console.log(`Deleting ${recordIds.length} existing portfolio value records`);

            for (let i = 0; i < recordIds.length; i += 10) {
              const batch = recordIds.slice(i, i + 10);
              const deleteUrl = `${portfolioValueHistoryUrl}?${batch.map((id: string) => `records[]=${id}`).join('&')}`;
              await fetch(deleteUrl, {
                method: 'DELETE',
                headers: airtableHeaders,
              });
            }
          }
        }
      } catch (error) {
        console.warn('Error deleting existing portfolio value records:', error);
      }

      // Create records to save
      const portfolioValueRecords: any[] = [];

      portfolioValueByDate.forEach((value, date) => {
        portfolioValueRecords.push({
          fields: {
            history_id: `pvh_${portfolioId}_${date}`,
            portfolio_id: [portfolioRecord.id],
            date: date,
            total_value: value,
            data_source: 'yodlee',
          },
        });
      });

      // Save in batches of 10 (Airtable API limit)
      for (let i = 0; i < portfolioValueRecords.length; i += 10) {
        const batch = portfolioValueRecords.slice(i, i + 10);

        try {
          const createResponse = await fetch(portfolioValueHistoryUrl, {
            method: 'POST',
            headers: airtableHeaders,
            body: JSON.stringify({ records: batch }),
          });

          const createData = await createResponse.json();

          if (createResponse.ok && createData.records) {
            savedPortfolioValueRecords += createData.records.length;
          } else {
            console.warn(`Failed to save portfolio value batch: ${JSON.stringify(createData)}`);
          }
        } catch (error) {
          console.warn('Error saving portfolio value batch:', error);
        }
      }

      console.log(`\n=== PORTFOLIO VALUE HISTORY SAVE RESULT ===`);
      console.log(`✓ Saved ${savedPortfolioValueRecords} portfolio value history records to Airtable`);
      console.log(`===========================================\n`);
    } else {
      console.log(`\n⚠ No historical data available to save to Portfolio_Value_History table\n`);
    }

    // 8. Fetch transactions for cash flows (last 365 days for IRR calculations)
    let transactionsData: YodleeTransaction[] = [];
    let savedCashFlows = 0;

    try {
      // Determine date range for transactions
      let transFromDate: string;
      let transToDate: string;

      if (isSandbox) {
        // Sandbox test data is from 2013-2016
        transFromDate = '2013-01-01';
        transToDate = '2016-12-31';
        console.log('Using sandbox date range for transactions: 2013-2016');
      } else {
        // Production: use last 365 days for IRR calculations
        const today = new Date();
        const oneYearAgo = new Date(today);
        oneYearAgo.setDate(today.getDate() - 365);
        transFromDate = oneYearAgo.toISOString().split('T')[0];
        transToDate = today.toISOString().split('T')[0];
      }

      console.log(`Fetching transactions for ${accounts.length} accounts from ${transFromDate} to ${transToDate}...`);

      // Build query string with proper container filter for investment accounts
      const accountIds = accounts.map(a => a.id).join(',');
      const transactionsUrl = `${YODLEE_API_BASE_URL}/transactions?accountId=${accountIds}&fromDate=${transFromDate}&toDate=${transToDate}&container=investment`;

      console.log('Transactions URL:', transactionsUrl);

      const transactionsResponse = await fetch(transactionsUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Api-Version': '1.1',
          'loginName': loginName,
        },
      });

      console.log(`Transactions response status: ${transactionsResponse.status}`);

      if (transactionsResponse.ok) {
        const transResponseText = await transactionsResponse.text();
        console.log(`Raw transactions response:`, transResponseText.substring(0, 500));

        let transactionsResult: YodleeTransactionsResponse;
        try {
          transactionsResult = JSON.parse(transResponseText);
        } catch (e) {
          console.error('Failed to parse transactions JSON:', e);
          transactionsResult = { transaction: [] };
        }

        transactionsData = transactionsResult.transaction || [];
        console.log(`\n=== TRANSACTIONS SUMMARY ===`);
        console.log(`✓ Fetched ${transactionsData.length} transactions from Yodlee`);

        if (transactionsData.length > 0) {
          console.log('Sample transaction:', JSON.stringify(transactionsData[0]));
        } else {
          console.log('⚠ No transactions found. This is normal for sandbox test accounts without transaction history.');
        }
        console.log(`============================\n`);

        // Filter for cash flow relevant transactions (deposits, withdrawals, dividends)
        const cashFlowTypes = ['DEPOSIT', 'WITHDRAWAL', 'DIVIDEND', 'TRANSFER'];
        const cashFlowTransactions = transactionsData.filter(tx => {
          // Check if transaction type or subType indicates a cash flow
          const typeUpper = tx.type?.toUpperCase() || '';
          const subTypeUpper = tx.subType?.toUpperCase() || '';
          const categoryUpper = tx.category?.toUpperCase() || '';

          return (
            cashFlowTypes.some(type => typeUpper.includes(type) || subTypeUpper.includes(type)) ||
            categoryUpper.includes('DIVIDEND') ||
            categoryUpper.includes('DEPOSIT') ||
            categoryUpper.includes('WITHDRAWAL')
          );
        });

        console.log(`Identified ${cashFlowTransactions.length} cash flow transactions`);

        if (cashFlowTransactions.length > 0) {
          // Delete existing cash flows for this portfolio
          const cashFlowsUrl = `${apiBase}/${encodeURIComponent(AIRTABLE_CASH_FLOWS_TABLE)}`;

          try {
            const existingCashFlowsRes = await fetch(
              `${cashFlowsUrl}?filterByFormula=SEARCH("${portfolioRecord.id}", ARRAYJOIN({portfolio_id}))`,
              { headers: airtableHeaders }
            );

            if (existingCashFlowsRes.ok) {
              const existingCashFlowsData = await existingCashFlowsRes.json();

              if (existingCashFlowsData.records && existingCashFlowsData.records.length > 0) {
                const recordIds = existingCashFlowsData.records.map((r: any) => r.id);
                console.log(`Deleting ${recordIds.length} existing cash flow records`);

                for (let i = 0; i < recordIds.length; i += 10) {
                  const batch = recordIds.slice(i, i + 10);
                  const deleteUrl = `${cashFlowsUrl}?${batch.map((id: string) => `records[]=${id}`).join('&')}`;
                  await fetch(deleteUrl, {
                    method: 'DELETE',
                    headers: airtableHeaders,
                  });
                }
              }
            }
          } catch (error) {
            console.warn('Error deleting existing cash flows:', error);
          }

          // Map transactions to cash flows
          const cashFlowRecords: any[] = [];

          cashFlowTransactions.forEach((tx: YodleeTransaction) => {
            // Determine transaction type for Airtable
            let transactionType = 'Other';
            const typeUpper = tx.type?.toUpperCase() || '';
            const subTypeUpper = tx.subType?.toUpperCase() || '';
            const categoryUpper = tx.category?.toUpperCase() || '';
            const descriptionUpper = tx.description?.original?.toUpperCase() || '';

            if (
              subTypeUpper.includes('DIVIDEND') ||
              categoryUpper.includes('DIVIDEND') ||
              descriptionUpper.includes('DIVIDEND')
            ) {
              transactionType = 'Dividend';
            } else if (
              subTypeUpper.includes('DEPOSIT') ||
              typeUpper.includes('DEPOSIT') ||
              categoryUpper.includes('DEPOSIT') ||
              tx.baseType === 'CREDIT'
            ) {
              transactionType = 'Deposit';
            } else if (
              subTypeUpper.includes('WITHDRAWAL') ||
              typeUpper.includes('WITHDRAWAL') ||
              categoryUpper.includes('WITHDRAWAL') ||
              tx.baseType === 'DEBIT'
            ) {
              transactionType = 'Withdrawal';
            }

            cashFlowRecords.push({
              fields: {
                flow_id: `cf_yodlee_${tx.id}`,
                portfolio_id: [portfolioRecord.id],
                transaction_date: tx.transactionDate || tx.date,
                amount: tx.amount.amount,
                transaction_type: transactionType,
                description: tx.description?.simple || tx.description?.original || 'Yodlee transaction',
              },
            });
          });

          // Save cash flows in batches of 10
          for (let i = 0; i < cashFlowRecords.length; i += 10) {
            const batch = cashFlowRecords.slice(i, i + 10);

            try {
              const createResponse = await fetch(cashFlowsUrl, {
                method: 'POST',
                headers: airtableHeaders,
                body: JSON.stringify({ records: batch }),
              });

              const createData = await createResponse.json();

              if (createResponse.ok && createData.records) {
                savedCashFlows += createData.records.length;
              } else {
                console.warn(`Failed to save cash flow batch: ${JSON.stringify(createData)}`);
              }
            } catch (error) {
              console.warn('Error saving cash flow batch:', error);
            }
          }

          console.log(`\n=== CASH FLOWS SAVE RESULT ===`);
          console.log(`✓ Saved ${savedCashFlows} cash flow records to Airtable`);
          console.log(`==============================\n`);
        } else {
          console.log(`\n⚠ No cash flow transactions found to save\n`);
        }
      } else {
        const errorText = await transactionsResponse.text();
        console.error(`✗ Transactions API returned ${transactionsResponse.status}: ${errorText}`);
      }
    } catch (error) {
      console.error('Failed to fetch transactions:', error);
      // Continue without transactions data
    }

    // 9. Categorize holdings as securities vs other assets
    const securitiesToSave: any[] = [];
    const assetsToSave: any[] = [];

    holdings.forEach((holding: YodleeHolding) => {
      const isSecurityType = ['stock', 'mutualFund', 'etf'].includes(holding.holdingType);

      if (isSecurityType && holding.symbol) {
        // Extract cost basis - handle both number and object formats
        let costBasis: number | undefined = undefined;
        if (typeof holding.costBasis === 'number') {
          costBasis = holding.costBasis;
        } else if (holding.costBasis && typeof holding.costBasis === 'object' && 'amount' in holding.costBasis) {
          costBasis = (holding.costBasis as any).amount;
        }

        const fields: any = {
          holding_id: `hd_yodlee_${holding.id}`,
          portfolio_id: [portfolioRecord.id],
          ticker_symbol: holding.symbol,
          asset_name: holding.enrichedDescription || holding.description,
          quantity: holding.quantity,
          market_value: holding.value?.amount || 0,
          last_updated: new Date().toISOString().split('T')[0],
          data_source: 'yodlee',
        };

        // Convert Yodlee's TOTAL cost basis to average cost PER SHARE
        // Yodlee's costBasis = total cost for all shares, not per-share average
        if (costBasis !== undefined && !isNaN(costBasis) && costBasis > 0) {
          const averageCostPerShare = holding.quantity > 0 ? costBasis / holding.quantity : costBasis;
          fields.average_cost_basis = averageCostPerShare;

          console.log(`Security ${holding.symbol}: Total cost basis $${costBasis}, Quantity ${holding.quantity}, Average per share: $${averageCostPerShare.toFixed(2)}`);
        }

        securitiesToSave.push({ fields });
      } else {
        // Extract cost basis for assets - handle both number and object formats
        let costBasis: number | undefined = undefined;
        if (typeof holding.costBasis === 'number') {
          costBasis = holding.costBasis;
        } else if (holding.costBasis && typeof holding.costBasis === 'object' && 'amount' in holding.costBasis) {
          costBasis = (holding.costBasis as any).amount;
        }

        // Map Yodlee holding types to Airtable asset_type options
        let assetType = 'Other'; // Default fallback

        if (holding.holdingType === 'bond') {
          assetType = 'Bonds';
        } else if (holding.holdingType === 'option') {
          assetType = 'Derivative';
        } else if (holding.holdingType === 'other') {
          // Intelligent detection for bank deposits by checking description
          const description = (holding.enrichedDescription || holding.description || '').toUpperCase();

          if (description.includes('FDIC') ||
              description.includes('DEPOSIT') ||
              description.includes(' CD ') ||
              description.includes('CERTIFICATE OF DEPOSIT') ||
              description.includes('MONEY MARKET')) {
            assetType = 'Bank Deposits';
          }
        }

        const currentValue = holding.value?.amount || 0;

        console.log(`Mapping asset "${holding.enrichedDescription || holding.description}" (holdingType: ${holding.holdingType}) → asset_type: ${assetType}`);
        console.log(`  - Current value: $${currentValue}, Cost basis from Yodlee: ${costBasis !== undefined ? `$${costBasis}` : 'NOT PROVIDED'}`);

        const assetFields: any = {
          asset_id: `asset_yodlee_${holding.id}`,
          portfolio_id: [portfolioRecord.id],
          asset_type: assetType,
          asset_name: holding.enrichedDescription || holding.description,
          current_value: currentValue,
          quantity: holding.quantity,
          yodlee_holding_id: holding.id,
          last_updated: new Date().toISOString().split('T')[0],
          data_source: 'yodlee',
        };

        // Set purchase price: use cost basis if available, otherwise use current value as fallback
        // This ensures totalInvested calculation includes assets even when Yodlee doesn't provide cost basis
        if (costBasis !== undefined && !isNaN(costBasis) && costBasis > 0) {
          assetFields.purchase_price = costBasis;
          console.log(`  - Using Yodlee cost basis: $${costBasis}`);
        } else {
          assetFields.purchase_price = currentValue;
          console.log(`  - Yodlee cost basis not available, using current value as fallback: $${currentValue}`);
        }

        assetsToSave.push({ fields: assetFields });
      }
    });

    console.log(`Categorized: ${securitiesToSave.length} securities, ${assetsToSave.length} other assets`);

    // 10. Delete existing Yodlee holdings for this portfolio
    const existingHoldingsUrl = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${AIRTABLE_HOLDINGS_TABLE}`;
    const existingHoldingsRes = await fetch(
      `${existingHoldingsUrl}?filterByFormula=AND(SEARCH("${portfolioRecord.id}", ARRAYJOIN({portfolio_id})), {data_source}='yodlee')`,
      { headers: airtableHeaders }
    );

    const existingHoldingsData = await existingHoldingsRes.json();

    if (existingHoldingsData.records && existingHoldingsData.records.length > 0) {
      const recordIds = existingHoldingsData.records.map((r: any) => r.id);
      for (let i = 0; i < recordIds.length; i += 10) {
        const batch = recordIds.slice(i, i + 10);
        const deleteUrl = `${existingHoldingsUrl}?${batch.map((id: string) => `records[]=${id}`).join('&')}`;
        await fetch(deleteUrl, {
          method: 'DELETE',
          headers: airtableHeaders,
        });
      }
    }

    // 11. Save new securities to Holdings table
    const savedHoldings = [];
    for (let i = 0; i < securitiesToSave.length; i += 10) {
      const batch = securitiesToSave.slice(i, i + 10);

      const createResponse = await fetch(existingHoldingsUrl, {
        method: 'POST',
        headers: airtableHeaders,
        body: JSON.stringify({ records: batch }),
      });

      const createData = await createResponse.json();

      if (!createResponse.ok) {
        console.error(`Failed to save securities batch: ${JSON.stringify(createData)}`);
        throw new Error(`Failed to save holdings: ${createData.error?.message}`);
      }

      if (createData.records) {
        savedHoldings.push(...createData.records);
      }
    }

    // 12. Save other assets to Assets table
    const existingAssetsUrl = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${AIRTABLE_ASSETS_TABLE}`;
    const existingAssetsRes = await fetch(
      `${existingAssetsUrl}?filterByFormula=AND(SEARCH("${portfolioRecord.id}", ARRAYJOIN({portfolio_id})), {data_source}='yodlee')`,
      { headers: airtableHeaders }
    );

    const existingAssetsData = await existingAssetsRes.json();

    if (existingAssetsData.records && existingAssetsData.records.length > 0) {
      const assetRecordIds = existingAssetsData.records.map((r: any) => r.id);
      for (let i = 0; i < assetRecordIds.length; i += 10) {
        const batch = assetRecordIds.slice(i, i + 10);
        const deleteUrl = `${existingAssetsUrl}?${batch.map((id: string) => `records[]=${id}`).join('&')}`;
        await fetch(deleteUrl, {
          method: 'DELETE',
          headers: airtableHeaders,
        });
      }
    }

    const savedAssets = [];
    for (let i = 0; i < assetsToSave.length; i += 10) {
      const batch = assetsToSave.slice(i, i + 10);

      const createResponse = await fetch(existingAssetsUrl, {
        method: 'POST',
        headers: airtableHeaders,
        body: JSON.stringify({ records: batch }),
      });

      const createData = await createResponse.json();

      if (!createResponse.ok) {
        console.error(`Failed to save assets batch: ${JSON.stringify(createData)}`);
      } else if (createData.records) {
        savedAssets.push(...createData.records);
      }
    }

    // 13. Save historical portfolio value snapshots
    // Save today's snapshot for each holding to build historical data over time
    let savedHistoryRecords = 0;

    if (savedHoldings.length > 0) {
      console.log('Saving portfolio value history...');

      // Create a map of holdings for quick lookup
      const holdingIdMap = new Map();
      savedHoldings.forEach(h => {
        const yodleeId = h.fields.holding_id?.replace('hd_yodlee_', '');
        if (yodleeId) {
          holdingIdMap.set(parseInt(yodleeId), h.id);
        }
      });

      // Group historical balances by date to get total portfolio value per day
      const valueByDate = new Map<string, number>();
      historicalData.forEach((record: any) => {
        const date = record.date || record.asOfDate;
        const amount = record.balance?.amount || 0;
        const currentTotal = valueByDate.get(date) || 0;
        valueByDate.set(date, currentTotal + amount);
      });

      // For the initial implementation, save today's snapshot for each holding
      // In the future, we can fetch historical prices from market data APIs
      const today = new Date().toISOString().split('T')[0];
      const historyRecordsToSave: any[] = [];

      savedHoldings.forEach(holding => {
        const quantity = holding.fields.quantity || 0;
        const marketValue = holding.fields.market_value || 0;
        const pricePerShare = quantity > 0 ? marketValue / quantity : 0;

        historyRecordsToSave.push({
          fields: {
            history_id: `hist_${holding.fields.holding_id}_${today}`,
            holding_id: [holding.id],
            snapshot_date: today,
            quantity: quantity,
            market_value: marketValue,
            price_per_share: pricePerShare,
          },
        });
      });

      // Save history records in batches
      const historyUrl = `${apiBase}/${encodeURIComponent(AIRTABLE_HOLDINGS_HISTORY_TABLE)}`;

      for (let i = 0; i < historyRecordsToSave.length; i += 10) {
        const batch = historyRecordsToSave.slice(i, i + 10);

        try {
          const createResponse = await fetch(historyUrl, {
            method: 'POST',
            headers: airtableHeaders,
            body: JSON.stringify({ records: batch }),
          });

          const createData = await createResponse.json();

          if (createResponse.ok && createData.records) {
            savedHistoryRecords += createData.records.length;
          } else {
            console.warn(`Failed to save history batch: ${JSON.stringify(createData)}`);
          }
        } catch (error) {
          console.warn('Error saving history batch:', error);
        }
      }

      console.log(`Saved ${savedHistoryRecords} history records`);
    }

    // 14. Calculate portfolio total value (Holdings + Assets)
    const totalHoldingsValue = savedHoldings.reduce((sum, h) => {
      return sum + (Number(h.fields.market_value) || 0);
    }, 0);

    const totalAssetsValue = savedAssets.reduce((sum, a) => {
      return sum + (Number(a.fields.current_value) || 0);
    }, 0);

    const portfolioTotal = totalHoldingsValue + totalAssetsValue;

    console.log(`\n=== PORTFOLIO TOTAL CALCULATION ===`);
    console.log(`Total Holdings Value: $${totalHoldingsValue.toFixed(2)}`);
    console.log(`Total Assets Value: $${totalAssetsValue.toFixed(2)}`);
    console.log(`Portfolio Total: $${portfolioTotal.toFixed(2)}`);
    console.log(`===================================\n`);

    // 15. Update portfolio with sync info and total value
    await fetch(`${portfoliosUrl}/${portfolioRecord.id}`, {
      method: 'PATCH',
      headers: airtableHeaders,
      body: JSON.stringify({
        fields: {
          last_synced_at: new Date().toISOString(),
          connection_status: 'connected',
          primary_data_source: 'yodlee',
          data_source: 'yodlee',
          portfolio_total: portfolioTotal,
        },
      }),
    });

    return NextResponse.json({
      success: true,
      holdingsCount: savedHoldings.length,
      assetsCount: savedAssets.length,
      accountsCount: accounts.length,
      historicalRecordsCount: savedHistoryRecords,
      portfolioValueHistoryCount: savedPortfolioValueRecords,
      cashFlowsCount: savedCashFlows,
      message: `Successfully synced ${savedHoldings.length} securities, ${savedAssets.length} other assets, ${savedHistoryRecords} holding history records, ${savedPortfolioValueRecords} portfolio value snapshots, and ${savedCashFlows} cash flow records from ${accounts.length} account(s)`,
    });
  } catch (error: any) {
    console.error('Error syncing Yodlee holdings:', error);

    return NextResponse.json(
      {
        error: 'Failed to sync holdings',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
