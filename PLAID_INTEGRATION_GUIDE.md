# Plaid Integration Guide

## Overview
This guide explains how to set up and use the Plaid brokerage connection feature in the AI Portfolio Dashboard.

## Prerequisites

### 1. Plaid API Credentials
1. Sign up for a Plaid account at https://dashboard.plaid.com/signup
2. Navigate to https://dashboard.plaid.com/developers/keys
3. Copy your `client_id` and `secret` (sandbox or production)
4. Add these to your `.env.local` file:

```env
PLAID_CLIENT_ID=your_plaid_client_id_here
PLAID_SECRET=your_plaid_secret_here
PLAID_ENV=sandbox  # or 'production' for live environment
```

### 2. Airtable Schema Updates

You need to add the following fields to your **Portfolios** table in Airtable:

| Field Name | Type | Description |
|------------|------|-------------|
| `plaid_access_token` | Long text | Stores the Plaid access token (encrypted) |
| `plaid_item_id` | Single line text | Stores the Plaid item ID |
| `data_source` | Single select | Options: "manual", "plaid", "csv" |
| `connection_status` | Single select | Options: "pending", "connected", "disconnected", "error" |
| `last_synced_at` | Date | Timestamp of last sync with Plaid |

You also need to update the **Holdings** table:

| Field Name | Type | Description |
|------------|------|-------------|
| `data_source` | Single select | Options: "manual", "plaid", "csv" |
| `last_updated` | Date | Timestamp of last update |

## How It Works

### User Flow

1. **Landing Page**: User clicks "Connect to Your Portfolio"
2. **Portfolio Setup**: User enters a portfolio name
3. **Plaid Link**: User is presented with the Plaid Link modal to connect their brokerage
4. **Institution Selection**: User selects their brokerage (Vanguard, Fidelity, etc.)
5. **Authentication**: User logs in to their brokerage account via Plaid
6. **Holdings Sync**: Holdings are automatically imported from the brokerage
7. **Dashboard**: User is redirected to the dashboard with their imported portfolio

### Technical Flow

1. **Create Link Token** (`/api/plaid/create-link-token`)
   - Frontend requests a temporary `link_token`
   - Backend calls Plaid API to generate token
   - Token is valid for 4 hours

2. **Plaid Link Modal**
   - User interacts with Plaid's hosted UI
   - User selects institution and authenticates
   - Plaid returns a temporary `public_token`

3. **Exchange Token** (`/api/plaid/exchange-token`)
   - Frontend sends `public_token` to backend
   - Backend exchanges it for permanent `access_token`
   - `access_token` is stored in Airtable (Portfolios table)

4. **Sync Holdings** (`/api/plaid/sync-holdings`)
   - Backend calls Plaid's `/investments/holdings/get` endpoint
   - Holdings data is transformed to match Airtable schema
   - Existing holdings are deleted (to avoid duplicates)
   - New holdings are saved to Airtable

### Data Mapping

Plaid → Airtable:
- `security.ticker_symbol` → `ticker_symbol`
- `security.name` → `asset_name`
- `holding.quantity` → `quantity`
- `holding.institution_value` → `market_value`
- `holding.cost_basis` → `average_cost_basis`

## Testing with Sandbox

Plaid provides a Sandbox environment for testing. To use it:

1. Set `PLAID_ENV=sandbox` in `.env.local`
2. Use test credentials when connecting:
   - **Username**: `user_good`
   - **Password**: `pass_good`
3. Test institutions are available (search for any major brokerage)

## Security Considerations

- **Access Tokens**: Stored in Airtable. Consider encrypting sensitive fields in production.
- **Public Tokens**: Temporary and expire after exchange (not stored)
- **Link Tokens**: Temporary (4-hour expiration, not stored)
- **Credentials**: Never stored; handled entirely by Plaid

## API Endpoints

### `/api/plaid/create-link-token` (POST)
- **Input**: `{ userId: string }`
- **Output**: `{ link_token: string, expiration: string }`
- **Purpose**: Generate temporary token for Plaid Link

### `/api/plaid/exchange-token` (POST)
- **Input**: `{ publicToken: string, portfolioId: string }`
- **Output**: `{ success: boolean, accessToken: string, itemId: string }`
- **Purpose**: Exchange public token for permanent access token

### `/api/plaid/sync-holdings` (POST)
- **Input**: `{ portfolioId: string }`
- **Output**: `{ success: boolean, holdingsCount: number, accounts: number }`
- **Purpose**: Fetch and save holdings from Plaid

### `/api/plaid/create-portfolio` (POST)
- **Input**: `{ portfolioName: string, userId: string }`
- **Output**: `{ success: boolean, portfolioId: string }`
- **Purpose**: Create empty portfolio before Plaid connection

## Components

### `PlaidLinkButton`
- React component using `react-plaid-link`
- Handles Plaid Link flow
- Props: `userId`, `portfolioId`, `onSuccess`, `onError`

### `PlaidConnection`
- Full-page modal for Plaid connection flow
- Handles portfolio creation + Plaid Link
- Props: `onClose`

## Supported Brokerages

Plaid supports 2,400+ institutions in the US and Canada, including:
- Vanguard
- Fidelity
- Charles Schwab
- Robinhood
- E*TRADE
- TD Ameritrade
- Merrill Edge
- Interactive Brokers
- And many more...

## Re-syncing Holdings

Users can manually trigger a re-sync from the dashboard by clicking a "Sync Portfolio" button (to be implemented). This will:
1. Call `/api/plaid/sync-holdings` with the portfolio ID
2. Delete existing holdings
3. Fetch fresh holdings from Plaid
4. Update the `last_synced_at` timestamp

## Troubleshooting

### "Failed to create link token"
- Check that `PLAID_CLIENT_ID` and `PLAID_SECRET` are set correctly
- Verify you're using the correct environment (sandbox vs production)
- Check Plaid dashboard for API key validity

### "Failed to exchange token"
- The `public_token` may have expired (30-minute lifetime)
- Check network connectivity
- Verify portfolio exists in Airtable

### "Failed to sync holdings"
- Check that `plaid_access_token` exists in portfolio record
- Verify the access token is still valid (doesn't expire)
- Check Plaid API status: https://status.plaid.com/

### "No holdings found"
- User's brokerage account may be empty
- Some institutions may not support investment data
- Check Plaid institution coverage: https://plaid.com/institutions/

## Future Enhancements

- **Webhooks**: Set up Plaid webhooks to auto-sync when holdings change
- **Transaction History**: Implement `/api/plaid/sync-transactions` for transaction tracking
- **Multiple Accounts**: Support linking multiple brokerage accounts to one portfolio
- **Error Handling**: Better UX for handling connection errors and re-authentication
- **Encryption**: Encrypt `plaid_access_token` before storing in Airtable
