# Market Data Time-Series Database Setup

This guide will help you set up the Supabase database for time-series market data caching.

## Overview

The market data system uses a **three-layer caching architecture**:

1. **Layer 1: In-Memory Cache** - 1-minute TTL, LRU cache with 1000 symbol limit
2. **Layer 2: Supabase Database** - 15-minute TTL for intraday, permanent for historical daily data
3. **Layer 3: External APIs** - Finnhub → Alpha Vantage fallback (only on cache miss)

## Benefits

- **95%+ API cost reduction** - Cache hits eliminate API calls
- **Sub-100ms responses** - Fast cached data retrieval
- **Scalable** - Supports millions of data points
- **Cost-efficient** - Free tier supports ~1M daily records

## Setup Steps

### 1. Create a Supabase Account

1. Go to [supabase.com](https://supabase.com)
2. Sign up for a free account
3. Create a new project

### 2. Run Database Migration

1. Open your Supabase project dashboard
2. Navigate to **SQL Editor** in the left sidebar
3. Click **New Query**
4. Copy the contents of `lib/supabase/schema.sql` and paste it into the editor
5. Click **Run** to execute the migration

This will create:
- `market_data_daily` table (historical OHLCV data)
- `market_data_intraday_cache` table (real-time quotes cache)
- Indexes for efficient queries
- Cleanup function for expired cache entries

### 3. Get Your Supabase Credentials

1. In your Supabase project dashboard, go to **Project Settings** > **API**
2. Copy the following values:
   - **Project URL** (looks like `https://xxxxx.supabase.co`)
   - **Service Role Key** (under "Project API keys" - this is a secret key!)

### 4. Update Environment Variables

Add the following to your `.env.local` file:

```env
# Supabase Configuration
SUPABASE_URL=your_project_url_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here

# Existing API keys (keep these)
FINNHUB_API_KEY=your_finnhub_key
ALPHAVANTAGE_API_KEY=your_alpha_vantage_key
```

**Important:** Never commit your `.env.local` file to version control!

### 5. Test the Setup

Restart your development server:

```bash
npm run dev
```

Test the cached endpoints:

**Realtime quote (cached):**
```bash
curl http://localhost:3000/api/market-data/realtime?symbol=AAPL
```

**Batch realtime quotes (cached):**
```bash
curl -X POST http://localhost:3000/api/market-data/batch-realtime \
  -H "Content-Type: application/json" \
  -d '{"symbols": ["AAPL", "MSFT", "GOOGL"]}'
```

**Daily historical data (cached):**
```bash
curl http://localhost:3000/api/market-data/daily?symbol=AAPL&date=2025-01-15
```

## New API Endpoints

### Realtime Quotes (Cached)

**GET** `/api/market-data/realtime?symbol=AAPL`

Returns:
```json
{
  "symbol": "AAPL",
  "price": 150.25,
  "change": 2.50,
  "changePercent": 1.69,
  "previousClose": 147.75,
  "timestamp": "2025-01-15T16:30:00Z",
  "source": "cache"
}
```

**POST** `/api/market-data/batch-realtime`

Request:
```json
{
  "symbols": ["AAPL", "MSFT", "GOOGL"]
}
```

Returns:
```json
{
  "quotes": {
    "AAPL": {
      "price": 150.25,
      "change": 2.50,
      "changePercent": 1.69,
      "previousClose": 147.75,
      "timestamp": "2025-01-15T16:30:00Z",
      "source": "cache"
    },
    "MSFT": { ... },
    "GOOGL": { ... }
  }
}
```

### Historical Daily Data (Cached)

**GET** `/api/market-data/daily?symbol=AAPL&date=2025-01-15`

Returns:
```json
{
  "symbol": "AAPL",
  "date": "2025-01-15",
  "open": 148.50,
  "high": 151.00,
  "low": 147.75,
  "close": 150.25,
  "volume": 50000000,
  "source": "cache"
}
```

**GET** `/api/market-data/daily?symbol=AAPL&startDate=2025-01-01&endDate=2025-01-15`

Returns range of daily data:
```json
{
  "symbol": "AAPL",
  "data": [
    { "date": "2025-01-01", "open": 145.00, ... },
    { "date": "2025-01-02", "open": 146.00, ... },
    ...
  ]
}
```

**POST** `/api/market-data/batch-daily`

Request:
```json
{
  "symbols": ["AAPL", "MSFT"],
  "date": "2025-01-15"
}
```

## Cache Configuration

Default cache settings (in `lib/market-data/cache-manager.ts`):

```typescript
{
  memoryTTL: 60 * 1000,          // 1 minute
  databaseTTL: 15 * 60 * 1000,   // 15 minutes
  maxMemorySize: 1000            // 1000 symbols
}
```

Adjust these values based on your needs:
- **memoryTTL**: Lower for more real-time data, higher to reduce DB queries
- **databaseTTL**: Lower for more frequent updates, higher to reduce API calls
- **maxMemorySize**: Increase if you track more symbols

## Monitoring

### Check Cache Statistics

You can add a debug endpoint to monitor cache performance:

```typescript
// app/api/market-data/stats/route.ts
import { cacheManager } from '@/lib/market-data/cache-manager';

export async function GET() {
  const stats = cacheManager.getStats();
  return Response.json(stats);
}
```

### Database Query Performance

In Supabase dashboard:
1. Go to **Database** > **Roles**
2. Check query performance and optimize indexes if needed

### Clean Up Expired Cache

The database includes a cleanup function. You can run it manually:

```sql
SELECT cleanup_expired_cache();
```

Or set up a cron job (requires pg_cron extension):

```sql
SELECT cron.schedule('cleanup-expired-cache', '*/5 * * * *', 'SELECT cleanup_expired_cache();');
```

## Optional: Pre-fetching Job

To maximize cache hits, set up a daily job to pre-fetch popular symbols. Use Vercel Cron or similar:

```typescript
// app/api/cron/prefetch/route.ts
import { getBatchRealtimeQuotes } from '@/lib/market-data/market-data-service';

export async function GET(request: Request) {
  // Verify cron secret
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const popularSymbols = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA', ...];
  await getBatchRealtimeQuotes(popularSymbols);

  return Response.json({ success: true });
}
```

## Troubleshooting

### "Missing Supabase credentials" Error

- Verify `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set in `.env.local`
- Restart your dev server after adding env vars

### Cache Not Working

- Check Supabase dashboard for database errors
- Verify tables were created correctly
- Check browser console for API errors

### Slow Queries

- Ensure indexes are created (they're in the schema)
- Consider partitioning after 1M+ records

## Migration from Old Endpoints

All components have been updated to use the new cached endpoints:

- ❌ `/api/stocks/quote` → ✅ `/api/market-data/realtime`
- ❌ `/api/stocks/batch-quotes` → ✅ `/api/market-data/batch-realtime`

The old endpoints still exist but don't use caching. You can remove them after verifying the new system works.

## Next Steps

1. Monitor API usage reduction
2. Adjust cache TTLs based on usage patterns
3. Set up pre-fetching for popular symbols
4. Consider adding cache warming on portfolio load
5. Implement analytics to track cache hit rates

## Support

For issues or questions:
- Check Supabase logs in the dashboard
- Review the implementation in `lib/market-data/`
- Adjust cache configuration as needed
