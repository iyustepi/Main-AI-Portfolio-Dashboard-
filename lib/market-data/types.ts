// Database schema types
export interface MarketDataDaily {
  ticker_symbol: string;
  date: string; // ISO date string (YYYY-MM-DD)
  open: number | null;
  high: number | null;
  low: number | null;
  close: number;
  volume: number | null;
  created_at?: string;
}

export interface MarketDataIntradayCache {
  ticker_symbol: string;
  price: number;
  change: number | null;
  change_percent: number | null;
  previous_close: number | null;
  high_52w: number | null;
  low_52w: number | null;
  cached_at?: string;
  expires_at: string;
}

// API response types
export interface RealtimeQuote {
  symbol: string;
  price: number;
  change: number | null;
  changePercent: number | null;
  previousClose: number | null;
  high52w?: number | null;
  low52w?: number | null;
  timestamp: string; // ISO timestamp
  source: 'cache' | 'api';
}

export interface DailyOHLCV {
  symbol: string;
  date: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number;
  volume: number | null;
  source: 'cache' | 'api';
}

// External API provider types
export interface FinnhubQuoteResponse {
  c: number; // Current price
  d: number; // Change
  dp: number; // Percent change
  h: number; // High price of the day
  l: number; // Low price of the day
  o: number; // Open price of the day
  pc: number; // Previous close price
  t: number; // Timestamp
}

export interface AlphaVantageGlobalQuote {
  'Global Quote': {
    '01. symbol': string;
    '02. open': string;
    '03. high': string;
    '04. low': string;
    '05. price': string;
    '06. volume': string;
    '07. latest trading day': string;
    '08. previous close': string;
    '09. change': string;
    '10. change percent': string;
  };
}

export interface AlphaVantageDailyResponse {
  'Meta Data': {
    '1. Information': string;
    '2. Symbol': string;
    '3. Last Refreshed': string;
    '4. Output Size': string;
    '5. Time Zone': string;
  };
  'Time Series (Daily)': {
    [date: string]: {
      '1. open': string;
      '2. high': string;
      '3. low': string;
      '4. close': string;
      '5. volume': string;
    };
  };
}

// Cache configuration
export interface CacheConfig {
  memoryTTL: number; // milliseconds
  databaseTTL: number; // milliseconds
  maxMemorySize: number; // number of entries
}

// Market hours utility
export interface MarketHours {
  isOpen: boolean;
  nextOpen?: Date;
  nextClose?: Date;
}
