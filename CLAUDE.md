# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is an AI-powered portfolio optimization dashboard built with Next.js 14, TypeScript, and Tailwind CSS. The application allows users to import investment portfolios (manually or via Yodlee/Plaid integrations), view holdings with historical data, and receive AI-powered optimization insights.

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS with tailwindcss-animate
- **UI Components**: Radix UI primitives (Dialog, Select, Tabs, Accordion, Avatar)
- **Utilities**: class-variance-authority, clsx, tailwind-merge
- **Animation**: Framer Motion
- **Icons**: lucide-react

## Development Commands

- **Start dev server**: `npm run dev`
- **Build for production**: `npm run build`
- **Start production server**: `npm start`
- **Lint code**: `npm run lint`

## Architecture

### App Structure (Next.js App Router)

- **`app/page.tsx`**: Landing page with portfolio import options (CSV upload, brokerage connection, manual entry)
- **`app/layout.tsx`**: Root layout with metadata and global styles
- **`app/api/`**: API routes for backend functionality
  - **Stock Data APIs**:
    - `stocks/search/route.ts`: Stock symbol search with Finnhub → Alpha Vantage fallback
    - `stocks/quote/route.ts`: Real-time stock price quotes with provider fallback
  - **Yodlee Integration (Primary)**:
    - `yodlee/auth/register-user/route.ts`: Register user with Yodlee and store in Airtable
    - `yodlee/auth/get-access-token/route.ts`: Generate fresh Yodlee access token
    - `yodlee/fastlink/get-token/route.ts`: Get FastLink token for account connection UI
    - `yodlee/create-portfolio/route.ts`: Create portfolio in Airtable for Yodlee connection
    - `yodlee/sync-holdings/route.ts`: Fetch holdings & historical data from Yodlee, save to Airtable
    - `yodlee/providers/search/route.ts`: Search financial institutions
  - **Plaid Integration (Fallback)**:
    - `plaid/create-link-token/route.ts`: Create Plaid Link token
    - `plaid/exchange-token/route.ts`: Exchange public token for access token
    - `plaid/create-portfolio/route.ts`: Create portfolio for Plaid connection
    - `plaid/sync-holdings/route.ts`: Sync holdings from Plaid
  - **Airtable**:
    - `airtable/save-portfolio/route.ts`: Saves manually entered portfolio data to Airtable

### Components

- **`components/ui/`**: Reusable UI primitives built on Radix UI (button, card, input, dialog, select, badge, avatar, tabs, accordion)
- **`components/ManualPortfolioEntry.tsx`**: Complex form for manual portfolio entry with:
  - Stock search with debouncing and autocomplete
  - Real-time price fetching
  - Quantity/market value bidirectional calculation
  - Airtable integration for saving holdings
- **`components/BrokerageConnection.tsx`**: Provider selection & connection flow
  - Supports both Yodlee (primary) and Plaid (fallback)
  - User can choose provider before connecting
  - Handles portfolio creation and account linking
- **`components/YodleeFastLink.tsx`**: Yodlee FastLink 4 integration
  - Dynamically loads FastLink script
  - Handles account connection flow
  - Triggers holdings sync after successful connection
- **`components/PlaidLinkButton.tsx`**: Plaid Link integration (fallback option)

### Libraries & Utilities

- **`lib/utils.ts`**: Utility functions (typically `cn()` for class merging)
- **`lib/yodlee/auth-service.ts`**: Yodlee authentication service
  - Admin token generation for user registration
  - User access token generation (30-min expiry)
  - Token management and validation
- **`lib/yodlee/types.ts`**: TypeScript definitions for Yodlee API responses
- **Path alias**: `@/*` maps to project root (configured in `tsconfig.json`)

## API Integration Pattern

### Stock Data APIs
All stock data API routes follow a fallback pattern:
1. Primary provider (Finnhub) attempt
2. On failure, automatic fallback to secondary provider (Alpha Vantage)
3. Detailed error logging and user-friendly error responses
4. Rate limit handling (returns 429 status with descriptive messages)

### Portfolio Data Integration
Portfolio data providers with fallback support:
1. **Yodlee (Primary)**: Preferred provider for comprehensive historical data (90 days default)
2. **Plaid (Fallback)**: Alternative provider if Yodlee connection fails or institution not supported
3. Users can manually select their preferred provider in the connection flow

## Data Flow

1. **Manual Entry**: User searches stocks → Autocomplete via `/api/stocks/search` → Selects stock → Price fetched via `/api/stocks/quote` → User enters quantity → Saves to Airtable via `/api/airtable/save-portfolio`

2. **Yodlee Connection (Primary)**:
   - User selects Yodlee provider → Registers with Yodlee via `/api/yodlee/auth/register-user`
   - Creates portfolio via `/api/yodlee/create-portfolio`
   - Gets FastLink token via `/api/yodlee/fastlink/get-token`
   - Opens FastLink UI for account connection
   - On success → Syncs holdings via `/api/yodlee/sync-holdings`
   - Fetches current holdings AND 90 days of historical account balance data
   - Saves to Airtable (Holdings + Assets + Holdings_History + Portfolio_Value_History tables)
   - Portfolio_Value_History stores daily portfolio value snapshots for accurate performance tracking

3. **Plaid Connection (Fallback)**:
   - User selects Plaid provider → Creates portfolio via `/api/plaid/create-portfolio`
   - Gets link token via `/api/plaid/create-link-token`
   - Opens Plaid Link UI
   - Exchanges public token → Syncs holdings via `/api/plaid/sync-holdings`
   - Saves to Airtable (Holdings + Assets tables)

4. **Airtable Schema**:
   - **Users table**: email, first_name, last_name, yodlee_user_id, yodlee_login_name
   - **Portfolios table**: portfolio_id, portfolio_name, user_id (linked), import_date, last_updated, data_source, primary_data_source, connection_status, last_synced_at
   - **Holdings table**: holding_id, portfolio_id (linked), ticker_symbol, asset_name, quantity, market_value, average_cost_basis, data_source, last_updated
   - **Assets table**: asset_id, portfolio_id (linked), asset_type, asset_name, current_value, quantity, data_source
   - **Holdings_History table**: history_id, holding_id (linked), snapshot_date, quantity, market_value, price_per_share
   - **Portfolio_Value_History table**: history_id, portfolio_id (linked), date, total_value, data_source - stores daily portfolio value snapshots from Yodlee (90 days)
   - **Cash_Flows table**: flow_id, portfolio_id (linked), transaction_date, amount, transaction_type, description - for IRR calculations

## Environment Variables

Required environment variables in `.env.local`:

### Yodlee Configuration (Primary Provider)
- `YODLEE_CLIENT_ID`: Yodlee client ID
- `YODLEE_SECRET`: Yodlee secret key
- `YODLEE_ADMIN_LOGIN_NAME`: Admin loginName from Yodlee dashboard (required for all token requests)
- `YODLEE_ENV`: Environment (sandbox or production)
- `YODLEE_SANDBOX_USER`: Pre-registered sandbox user (sbMemUser1-5, only used in sandbox)
- `YODLEE_API_BASE_URL`: Yodlee API base URL (sandbox: https://sandbox.api.yodlee.com/ysl)
- `YODLEE_FASTLINK_URL`: FastLink URL (sandbox: https://fl4.preprod.yodlee.com/authenticate/restserver/)

**Important Sandbox Limitations:**
- Yodlee sandbox does NOT support user registration via API
- Must use one of 5 pre-registered test users: `sbMemUser1`, `sbMemUser2`, `sbMemUser3`, `sbMemUser4`, `sbMemUser5`
- All token requests (admin and user) require `loginName` header
- The auth service automatically uses `YODLEE_SANDBOX_USER` when `YODLEE_ENV=sandbox`

### Plaid Configuration (Fallback Provider)
- `PLAID_CLIENT_ID`: Plaid client ID
- `PLAID_SECRET`: Plaid secret key
- `PLAID_ENV`: Environment (sandbox, development, or production)

### Stock Data APIs
- `FINNHUB_API_KEY`: Stock data API key
- `ALPHAVANTAGE_API_KEY`: Fallback stock data API key

### Airtable Configuration
- `AIRTABLE_TOKEN`: Airtable Personal Access Token
- `AIRTABLE_BASE_ID`: Airtable base identifier
- `AIRTABLE_USERS_TABLE`: Name of users table (default: "Users")
- `AIRTABLE_PORTFOLIOS_TABLE`: Name of portfolios table (default: "Portfolios")
- `AIRTABLE_HOLDINGS_TABLE`: Name of holdings table (default: "Holdings")
- `AIRTABLE_ASSETS_TABLE`: Name of assets table (default: "Assets")
- `AIRTABLE_HOLDINGS_HISTORY_TABLE`: Name of holdings history table (default: "Holdings_History")
- `AIRTABLE_PORTFOLIO_VALUE_HISTORY_TABLE`: Name of portfolio value history table (default: "Portfolio_Value_History")
- `AIRTABLE_CASH_FLOWS_TABLE`: Name of cash flows table (default: "Cash_Flows")

## Key Implementation Details

- **Client components**: Most interactive components use `'use client'` directive
- **Search optimization**: 600ms debounce + AbortController for canceling in-flight requests
- **Responsive design**: Mobile-first with Tailwind breakpoints
- **Type safety**: Strict TypeScript with interfaces for all API payloads and component props
- **Performance tracking**: Portfolio performance chart (`/api/portfolio/performance`) uses a two-tier approach:
  1. **Primary**: Uses Portfolio_Value_History data from Yodlee (90 days of actual account balances) - most accurate
  2. **Fallback**: Reconstructs portfolio value from individual holdings + historical prices - used when no Portfolio_Value_History data exists
  3. Compares portfolio performance against S&P 500 (SPY) benchmark with multiple time ranges (7d, 30d, 90d, 180d, YTD, 1y, 5y)
