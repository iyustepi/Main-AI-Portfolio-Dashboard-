# Airtable Database Setup Guide

This guide provides detailed instructions for setting up all required Airtable tables for the AI Portfolio Dashboard.

## Required Tables

### 1. Users Table
**Table Name:** `Users`

| Field Name | Field Type | Configuration |
|------------|------------|---------------|
| email | Single line text | Primary field |
| first_name | Single line text | |
| last_name | Single line text | |
| yodlee_user_id | Number | Integer |
| yodlee_login_name | Single line text | |

### 2. Portfolios Table
**Table Name:** `Portfolios`

| Field Name | Field Type | Configuration |
|------------|------------|---------------|
| portfolio_id | Single line text | Primary field |
| portfolio_name | Single line text | |
| user_id | Link to another record | Link to Users table (allow linking to multiple records) |
| import_date | Date | Date only |
| last_updated | Date | Include time |
| data_source | Single select | Options: manual, yodlee, plaid |
| primary_data_source | Single select | Options: manual, yodlee, plaid |
| connection_status | Single select | Options: connected, disconnected, pending |
| last_synced_at | Date | Include time |

### 3. Holdings Table
**Table Name:** `Holdings`

| Field Name | Field Type | Configuration |
|------------|------------|---------------|
| holding_id | Single line text | Primary field |
| portfolio_id | Link to another record | Link to Portfolios table (allow linking to multiple records) |
| ticker_symbol | Single line text | |
| asset_name | Single line text | |
| quantity | Number | Decimal (allow negative) |
| market_value | Number | Decimal (allow negative), Precision: 2 |
| average_cost_basis | Number | Decimal, Precision: 2 |
| data_source | Single select | Options: manual, yodlee, plaid |
| last_updated | Date | Date only |

### 4. Assets Table
**Table Name:** `Assets`

| Field Name | Field Type | Configuration |
|------------|------------|---------------|
| asset_id | Single line text | Primary field |
| portfolio_id | Link to another record | Link to Portfolios table (allow linking to multiple records) |
| asset_type | Single select | Options: Cash, Bonds, Mutual Funds, Options, Other |
| asset_name | Single line text | |
| current_value | Number | Decimal (allow negative), Precision: 2 |
| quantity | Number | Decimal (allow negative) |
| yodlee_holding_id | Number | Integer |
| last_updated | Date | Date only |
| data_source | Single select | Options: yodlee, plaid |
| purchase_price | Number | Decimal, Precision: 2 |

### 5. Holdings_History Table
**Table Name:** `Holdings_History`

| Field Name | Field Type | Configuration |
|------------|------------|---------------|
| history_id | Single line text | Primary field |
| holding_id | Link to another record | Link to Holdings table (allow linking to single record only) |
| snapshot_date | Date | Date only |
| quantity | Number | Decimal (allow negative) |
| market_value | Number | Decimal (allow negative), Precision: 2 |
| price_per_share | Number | Decimal, Precision: 4 |

### 6. Portfolio_Value_History Table ⭐ NEW
**Table Name:** `Portfolio_Value_History`

| Field Name | Field Type | Configuration |
|------------|------------|---------------|
| history_id | Single line text | Primary field |
| portfolio_id | Link to another record | Link to Portfolios table (allow linking to multiple records) |
| date | Date | Date only |
| total_value | Number | Decimal (allow negative), Precision: 2 |
| data_source | Single select | Options: yodlee, calculated |

**Purpose:** Stores daily snapshots of total portfolio value from Yodlee. This enables accurate performance tracking over time without having to reconstruct portfolio value from individual holdings.

### 7. Cash_Flows Table ⭐ NEW
**Table Name:** `Cash_Flows`

| Field Name | Field Type | Configuration |
|------------|------------|---------------|
| flow_id | Single line text | Primary field |
| portfolio_id | Link to another record | Link to Portfolios table (allow linking to multiple records) |
| transaction_date | Date | Date only |
| amount | Number | Decimal (allow negative), Precision: 2 |
| transaction_type | Single select | Options: deposit, withdrawal, dividend, fee |
| description | Long text | |

**Purpose:** Stores cash flow transactions (deposits, withdrawals, dividends, fees) for accurate IRR (Internal Rate of Return) calculations.

## Setup Instructions

### Option 1: Manual Setup (Recommended for understanding)
1. Open your Airtable base
2. For each table listed above:
   - Click the "+" button to add a new table
   - Name the table exactly as shown (e.g., "Portfolio_Value_History")
   - For each field:
     - Click the "+" in the table header to add a field
     - Set the field name exactly as shown
     - Choose the correct field type
     - Configure options/precision as specified

### Option 2: Using Airtable's Table Import
1. Create a CSV file with the column headers for each table
2. Import the CSV into Airtable
3. Manually adjust field types to match the specifications above

## Important Notes

### Field Name Matching
- Field names must match exactly (case-sensitive)
- The application uses these exact names in API calls
- If you use different names, update the environment variables in `.env.local`

### Linked Records
- When creating "Link to another record" fields, Airtable will ask which table to link to
- Make sure to link to the correct table as specified
- For "allow linking to multiple records" - check this option in the field settings

### Single Select Options
- Options must be created before data can be saved
- Add all options listed in the Configuration column
- Options are case-sensitive

### Date Fields
- "Date only" = don't include time component
- "Include time" = include both date and time

## Verification

After creating the tables, verify:
1. All table names match exactly
2. All field names match exactly
3. Field types are correct
4. Linked record fields point to the correct tables
5. Single select fields have all required options

## Testing

To test the setup:
1. Ensure `.env.local` has the correct table names:
   ```
   AIRTABLE_PORTFOLIO_VALUE_HISTORY_TABLE=Portfolio_Value_History
   AIRTABLE_CASH_FLOWS_TABLE=Cash_Flows
   ```
2. Connect a brokerage account via Yodlee
3. After sync completes, check:
   - `Portfolio_Value_History` should have ~90 daily records
   - `Holdings` should have your securities
   - `Assets` should have non-security holdings
   - `Holdings_History` should have today's snapshot for each holding

## Troubleshooting

### "Failed to save" errors
- Check that all required fields exist in the table
- Verify field names match exactly (case-sensitive)
- Check that linked record fields are properly configured

### No data appearing after sync
- Check browser console for error messages
- Verify environment variables are set correctly
- Ensure Yodlee sync completed successfully (check API response)
- Verify table names in Airtable match environment variables
