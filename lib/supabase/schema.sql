-- Market Data Time-Series Database Schema
-- Run this SQL in your Supabase SQL Editor to create the tables

-- Table 1: Historical Daily OHLCV Data (Immutable)
CREATE TABLE IF NOT EXISTS market_data_daily (
  ticker_symbol VARCHAR(20) NOT NULL,
  date DATE NOT NULL,
  open DECIMAL(12, 4),
  high DECIMAL(12, 4),
  low DECIMAL(12, 4),
  close DECIMAL(12, 4) NOT NULL,
  volume BIGINT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (ticker_symbol, date)
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_market_data_daily_ticker
  ON market_data_daily(ticker_symbol);
CREATE INDEX IF NOT EXISTS idx_market_data_daily_date
  ON market_data_daily(date DESC);
CREATE INDEX IF NOT EXISTS idx_market_data_daily_ticker_date
  ON market_data_daily(ticker_symbol, date DESC);

-- Table 2: Intraday Cache for Real-time Quotes
CREATE TABLE IF NOT EXISTS market_data_intraday_cache (
  ticker_symbol VARCHAR(20) PRIMARY KEY,
  price DECIMAL(12, 4) NOT NULL,
  change DECIMAL(12, 4),
  change_percent DECIMAL(8, 4),
  previous_close DECIMAL(12, 4),
  high_52w DECIMAL(12, 4),
  low_52w DECIMAL(12, 4),
  cached_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

-- Index for cleanup queries
CREATE INDEX IF NOT EXISTS idx_market_data_intraday_expires
  ON market_data_intraday_cache(expires_at);

-- Enable Row Level Security (optional, for production security)
-- ALTER TABLE market_data_daily ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE market_data_intraday_cache ENABLE ROW LEVEL SECURITY;

-- Create policies if needed (example for service role access)
-- CREATE POLICY "Allow service role full access to daily data"
--   ON market_data_daily FOR ALL
--   USING (auth.jwt() ->> 'role' = 'service_role');

-- CREATE POLICY "Allow service role full access to intraday cache"
--   ON market_data_intraday_cache FOR ALL
--   USING (auth.jwt() ->> 'role' = 'service_role');

-- Function to automatically clean up expired cache entries (optional)
CREATE OR REPLACE FUNCTION cleanup_expired_cache()
RETURNS void AS $$
BEGIN
  DELETE FROM market_data_intraday_cache
  WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- Optional: Create a cron job to clean up expired cache (requires pg_cron extension)
-- SELECT cron.schedule('cleanup-expired-cache', '*/5 * * * *', 'SELECT cleanup_expired_cache();');
