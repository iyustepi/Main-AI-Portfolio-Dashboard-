# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is an AI-powered portfolio optimization dashboard built with Next.js 14, TypeScript, and Tailwind CSS. The application allows users to import investment portfolios (manually or via integrations), view holdings, and receive AI-powered optimization insights.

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
  - `stocks/search/route.ts`: Stock symbol search with Finnhub → Alpha Vantage fallback
  - `stocks/quote/route.ts`: Real-time stock price quotes with provider fallback
  - `airtable/save-portfolio/route.ts`: Saves portfolio data to Airtable (Users, Portfolios, Holdings tables)

### Components

- **`components/ui/`**: Reusable UI primitives built on Radix UI (button, card, input, dialog, select, badge, avatar, tabs, accordion)
- **`components/ManualPortfolioEntry.tsx`**: Complex form for manual portfolio entry with:
  - Stock search with debouncing and autocomplete
  - Real-time price fetching
  - Quantity/market value bidirectional calculation
  - Airtable integration for saving holdings

### Libraries & Utilities

- **`lib/utils.ts`**: Utility functions (typically `cn()` for class merging)
- **Path alias**: `@/*` maps to project root (configured in `tsconfig.json`)

## API Integration Pattern

All API routes follow a fallback pattern:
1. Primary provider (Finnhub) attempt
2. On failure, automatic fallback to secondary provider (Alpha Vantage)
3. Detailed error logging and user-friendly error responses
4. Rate limit handling (returns 429 status with descriptive messages)

## Data Flow

1. **Manual Entry**: User searches stocks → Autocomplete via `/api/stocks/search` → Selects stock → Price fetched via `/api/stocks/quote` → User enters quantity → Saves to Airtable via `/api/airtable/save-portfolio`
2. **Airtable Schema**:
   - **Users table**: email, first_name, last_name
   - **Portfolios table**: portfolio_id, portfolio_name, import_date, last_updated
   - **Holdings table**: holding_id, portfolio_id (linked record), ticker_symbol, asset_name, quantity, market_value, average_cost_basis

## Environment Variables

Required environment variables in `.env.local`:
- `FINNHUB_API_KEY`: Stock data API key
- `ALPHAVANTAGE_API_KEY`: Fallback stock data API key
- `AIRTABLE_TOKEN`: Airtable Personal Access Token
- `AIRTABLE_BASE_ID`: Airtable base identifier
- `AIRTABLE_USERS_TABLE`: Name of users table (default: "Users")
- `AIRTABLE_PORTFOLIOS_TABLE`: Name of portfolios table (default: "Portfolios")
- `AIRTABLE_HOLDINGS_TABLE`: Name of holdings table (default: "Holdings")

## Key Implementation Details

- **Client components**: Most interactive components use `'use client'` directive
- **Search optimization**: 600ms debounce + AbortController for canceling in-flight requests
- **Responsive design**: Mobile-first with Tailwind breakpoints
- **Type safety**: Strict TypeScript with interfaces for all API payloads and component props
