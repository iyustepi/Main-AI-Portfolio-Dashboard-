import { getSupabaseClient } from '@/lib/supabase/client';
import { cacheManager } from './cache-manager';
import {
  RealtimeQuote,
  DailyOHLCV,
  MarketDataDaily,
  FinnhubQuoteResponse,
  AlphaVantageGlobalQuote,
  AlphaVantageDailyResponse,
} from './types';
import { formatDateYYYYMMDD, getTodayDate } from './utils';

/**
 * Fetch real-time quote from external API (with fallback) - SINGLE SYMBOL
 */
async function fetchQuoteFromAPI(symbol: string): Promise<RealtimeQuote | null> {
  try {
    // Try Finnhub first
    const apiKey = process.env.FINNHUB_API_KEY || 'demo';
    const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${apiKey}`;
    const response = await fetch(url);

    if (response.ok) {
      const data: FinnhubQuoteResponse = await response.json();

      if (data.c && data.c > 0) {
        return {
          symbol,
          price: data.c,
          change: data.d || null,
          changePercent: data.dp || null,
          previousClose: data.pc || null,
          timestamp: new Date().toISOString(),
          source: 'api',
        };
      }
    }

    // Fallback to FMP
    const fmpKey = process.env.FMP_API_KEY;
    if (fmpKey) {
      const fmpUrl = `https://financialmodelingprep.com/stable/quote?symbol=${encodeURIComponent(symbol)}&apikey=${fmpKey}`;
      const fmpRes = await fetch(fmpUrl);

      if (fmpRes.ok) {
        const fmpData = await fmpRes.json();

        if (fmpData && fmpData.length > 0) {
          const quote = fmpData[0];
          const price = quote.price || null;
          const change = quote.change || null;
          const changePercent = quote.changesPercentage || null;
          const previousClose = quote.previousClose || null;

          if (price) {
            return {
              symbol,
              price,
              change,
              changePercent,
              previousClose,
              timestamp: new Date().toISOString(),
              source: 'api',
            };
          }
        }
      }
    }

    return null;
  } catch (error) {
    console.error(`Error fetching quote from API for ${symbol}:`, error);
    return null;
  }
}

/**
 * Fetch batch real-time quotes from FMP API (OPTIMIZED - SINGLE REQUEST)
 */
async function fetchBatchQuotesFromFMP(symbols: string[]): Promise<RealtimeQuote[]> {
  const results: RealtimeQuote[] = [];

  try {
    const fmpKey = process.env.FMP_API_KEY;
    if (!fmpKey || symbols.length === 0) {
      return results;
    }

    // FMP supports comma-separated symbols in a single request
    const symbolsParam = symbols.join(',');
    const fmpUrl = `https://financialmodelingprep.com/stable/quote?symbol=${encodeURIComponent(symbolsParam)}&apikey=${fmpKey}`;

    console.log(`[FMP Batch] Fetching ${symbols.length} symbols in single request`);
    const fmpRes = await fetch(fmpUrl);

    if (fmpRes.ok) {
      const fmpData = await fmpRes.json();

      if (Array.isArray(fmpData) && fmpData.length > 0) {
        for (const quote of fmpData) {
          const price = quote.price || null;
          const symbol = quote.symbol;

          if (price && symbol) {
            results.push({
              symbol,
              price,
              change: quote.change || null,
              changePercent: quote.changesPercentage || null,
              previousClose: quote.previousClose || null,
              timestamp: new Date().toISOString(),
              source: 'api',
            });
          }
        }
        console.log(`[FMP Batch] Successfully fetched ${results.length}/${symbols.length} quotes`);
      }
    } else {
      console.error(`[FMP Batch] API request failed: ${fmpRes.status} ${fmpRes.statusText}`);
    }
  } catch (error) {
    console.error(`[FMP Batch] Error fetching batch quotes:`, error);
  }

  return results;
}

/**
 * Get real-time quote with caching
 */
export async function getRealtimeQuote(symbol: string): Promise<RealtimeQuote | null> {
  // Check cache first (memory → database)
  const cachedQuote = await cacheManager.getQuote(symbol);
  if (cachedQuote) {
    return cachedQuote;
  }

  // Fetch from API
  const quote = await fetchQuoteFromAPI(symbol);
  if (quote) {
    // Write to cache
    await cacheManager.setQuote(symbol, quote);
    return quote;
  }

  return null;
}

/**
 * Get batch real-time quotes with caching (OPTIMIZED - BATCH API CALLS)
 */
export async function getBatchRealtimeQuotes(symbols: string[]): Promise<RealtimeQuote[]> {
  // Check cache for all symbols
  const cachedResults = await cacheManager.getBatchQuotes(symbols);

  // Find symbols not in cache
  const symbolsToFetch = symbols.filter((symbol) => !cachedResults.has(symbol));

  // If all were cached, return early
  if (symbolsToFetch.length === 0) {
    console.log(`[Cache Hit] All ${symbols.length} symbols served from cache`);
    return Array.from(cachedResults.values());
  }

  console.log(`[Cache Miss] Fetching ${symbolsToFetch.length}/${symbols.length} symbols from API`);

  // OPTIMIZATION: Use single batch FMP call instead of parallel individual calls
  const fetchedQuotes = await fetchBatchQuotesFromFMP(symbolsToFetch);

  // Cache the results
  if (fetchedQuotes.length > 0) {
    await cacheManager.setBatchQuotes(fetchedQuotes);
  }

  // Combine cached and fetched results
  const allQuotes = [...Array.from(cachedResults.values()), ...fetchedQuotes];
  console.log(`[Total] Returning ${allQuotes.length} quotes (${cachedResults.size} cached + ${fetchedQuotes.length} fetched)`);
  return allQuotes;
}

/**
 * Fetch daily OHLCV data from FMP
 */
async function fetchDailyFromAPI(symbol: string, date: string): Promise<DailyOHLCV | null> {
  try {
    const fmpKey = process.env.FMP_API_KEY;
    if (!fmpKey) {
      console.error('FMP API key not configured');
      return null;
    }

    const url = `https://financialmodelingprep.com/stable/historical-price-eod/full?symbol=${encodeURIComponent(symbol)}&from=${date}&to=${date}&apikey=${fmpKey}`;
    const response = await fetch(url);

    if (!response.ok) {
      return null;
    }

    const data = await response.json();

    // FMP returns array directly
    if (!Array.isArray(data) || data.length === 0) {
      return null;
    }

    const dayData = data[0];

    return {
      symbol,
      date: dayData.date,
      open: dayData.open || null,
      high: dayData.high || null,
      low: dayData.low || null,
      close: dayData.close,
      volume: dayData.volume || null,
      source: 'api',
    };
  } catch (error) {
    console.error(`Error fetching daily data from API for ${symbol}:`, error);
    return null;
  }
}

/**
 * Get daily OHLCV data with database caching
 */
export async function getDailyOHLCV(symbol: string, date: string): Promise<DailyOHLCV | null> {
  try {
    // Check database first
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('market_data_daily')
      .select('*')
      .eq('ticker_symbol', symbol)
      .eq('date', date)
      .single();

    if (!error && data) {
      const dbData = data as MarketDataDaily;
      return {
        symbol: dbData.ticker_symbol,
        date: dbData.date,
        open: dbData.open ? Number(dbData.open) : null,
        high: dbData.high ? Number(dbData.high) : null,
        low: dbData.low ? Number(dbData.low) : null,
        close: Number(dbData.close),
        volume: dbData.volume ? Number(dbData.volume) : null,
        source: 'cache',
      };
    }

    // Fetch from API
    const apiData = await fetchDailyFromAPI(symbol, date);
    if (apiData) {
      // Save to database (immutable)
      const dbEntry: Omit<MarketDataDaily, 'created_at'> = {
        ticker_symbol: symbol,
        date,
        open: apiData.open,
        high: apiData.high,
        low: apiData.low,
        close: apiData.close,
        volume: apiData.volume,
      };

      await supabase.from('market_data_daily').insert(dbEntry);
      return apiData;
    }

    return null;
  } catch (error) {
    console.error(`Error getting daily OHLCV for ${symbol}:`, error);
    return null;
  }
}

/**
 * Get batch daily OHLCV data with database caching
 */
export async function getBatchDailyOHLCV(
  symbols: string[],
  date: string
): Promise<DailyOHLCV[]> {
  try {
    const supabase = getSupabaseClient();

    // Batch fetch from database
    const { data, error } = await supabase
      .from('market_data_daily')
      .select('*')
      .in('ticker_symbol', symbols)
      .eq('date', date);

    const results: DailyOHLCV[] = [];
    const cachedSymbols = new Set<string>();

    if (!error && data) {
      for (const dbData of data as MarketDataDaily[]) {
        results.push({
          symbol: dbData.ticker_symbol,
          date: dbData.date,
          open: dbData.open ? Number(dbData.open) : null,
          high: dbData.high ? Number(dbData.high) : null,
          low: dbData.low ? Number(dbData.low) : null,
          close: Number(dbData.close),
          volume: dbData.volume ? Number(dbData.volume) : null,
          source: 'cache',
        });
        cachedSymbols.add(dbData.ticker_symbol);
      }
    }

    // Fetch missing symbols from API
    const symbolsToFetch = symbols.filter((s) => !cachedSymbols.has(s));
    if (symbolsToFetch.length > 0) {
      const fetchPromises = symbolsToFetch.map((symbol) => fetchDailyFromAPI(symbol, date));
      const fetchedData = await Promise.all(fetchPromises);

      // Filter out nulls and save to database
      const validData = fetchedData.filter((d): d is DailyOHLCV => d !== null);

      if (validData.length > 0) {
        const dbEntries: Omit<MarketDataDaily, 'created_at'>[] = validData.map((d) => ({
          ticker_symbol: d.symbol,
          date: d.date,
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
          volume: d.volume,
        }));

        await supabase.from('market_data_daily').insert(dbEntries);
        results.push(...validData);
      }
    }

    return results;
  } catch (error) {
    console.error('Error getting batch daily OHLCV:', error);
    return [];
  }
}

/**
 * Get historical OHLCV data for a date range
 */
export async function getHistoricalOHLCV(
  symbol: string,
  startDate: string,
  endDate: string
): Promise<DailyOHLCV[]> {
  try {
    const supabase = getSupabaseClient();

    // Fetch from database
    const { data, error } = await supabase
      .from('market_data_daily')
      .select('*')
      .eq('ticker_symbol', symbol)
      .gte('date', startDate)
      .lte('date', endDate)
      .order('date', { ascending: true });

    if (error) {
      console.error(`Error fetching historical data for ${symbol}:`, error);
      return [];
    }

    if (!data || data.length === 0) {
      return [];
    }

    return (data as MarketDataDaily[]).map((dbData) => ({
      symbol: dbData.ticker_symbol,
      date: dbData.date,
      open: dbData.open ? Number(dbData.open) : null,
      high: dbData.high ? Number(dbData.high) : null,
      low: dbData.low ? Number(dbData.low) : null,
      close: Number(dbData.close),
      volume: dbData.volume ? Number(dbData.volume) : null,
      source: 'cache',
    }));
  } catch (error) {
    console.error(`Error getting historical OHLCV for ${symbol}:`, error);
    return [];
  }
}
