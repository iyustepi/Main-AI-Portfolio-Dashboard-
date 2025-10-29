import { getSupabaseClient } from '@/lib/supabase/client';
import {
  RealtimeQuote,
  MarketDataIntradayCache,
  CacheConfig,
} from './types';
import { getCacheExpirationTime, isCacheExpired } from './utils';

// Layer 1: In-Memory Cache (LRU)
class LRUCache<T> {
  private cache: Map<string, { value: T; expiresAt: number }> = new Map();
  private maxSize: number;

  constructor(maxSize: number = 1000) {
    this.maxSize = maxSize;
  }

  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    // Move to end (most recently used)
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number): void {
    // Remove oldest if at capacity
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }

    this.cache.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }
}

// Cache Manager (Singleton)
class CacheManager {
  private memoryCache: LRUCache<RealtimeQuote>;
  private config: CacheConfig;

  constructor(config?: Partial<CacheConfig>) {
    this.config = {
      memoryTTL: config?.memoryTTL || 15 * 60 * 1000, // 15 minutes
      databaseTTL: config?.databaseTTL || 2 * 60 * 60 * 1000, // 2 hours
      maxMemorySize: config?.maxMemorySize || 1000,
    };
    this.memoryCache = new LRUCache<RealtimeQuote>(this.config.maxMemorySize);
  }

  /**
   * Layer 1: Check in-memory cache
   */
  getFromMemory(symbol: string): RealtimeQuote | null {
    return this.memoryCache.get(symbol);
  }

  /**
   * Layer 2: Check database cache
   */
  async getFromDatabase(symbol: string): Promise<RealtimeQuote | null> {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('market_data_intraday_cache')
        .select('*')
        .eq('ticker_symbol', symbol)
        .single();

      if (error || !data) {
        return null;
      }

      const cacheEntry = data as MarketDataIntradayCache;

      // Check if expired
      if (isCacheExpired(cacheEntry.expires_at)) {
        // Clean up expired entry
        await this.deleteFromDatabase(symbol);
        return null;
      }

      // Convert to RealtimeQuote format
      const quote: RealtimeQuote = {
        symbol: cacheEntry.ticker_symbol,
        price: Number(cacheEntry.price),
        change: cacheEntry.change ? Number(cacheEntry.change) : null,
        changePercent: cacheEntry.change_percent ? Number(cacheEntry.change_percent) : null,
        previousClose: cacheEntry.previous_close ? Number(cacheEntry.previous_close) : null,
        high52w: cacheEntry.high_52w ? Number(cacheEntry.high_52w) : null,
        low52w: cacheEntry.low_52w ? Number(cacheEntry.low_52w) : null,
        timestamp: cacheEntry.cached_at || new Date().toISOString(),
        source: 'cache',
      };

      return quote;
    } catch (error) {
      console.error(`Error fetching from database cache for ${symbol}:`, error);
      return null;
    }
  }

  /**
   * Get quote from cache (memory → database)
   */
  async getQuote(symbol: string): Promise<RealtimeQuote | null> {
    // Layer 1: Memory
    const memoryResult = this.getFromMemory(symbol);
    if (memoryResult) {
      return memoryResult;
    }

    // Layer 2: Database
    const dbResult = await this.getFromDatabase(symbol);
    if (dbResult) {
      // Populate memory cache
      this.setInMemory(symbol, dbResult);
      return dbResult;
    }

    return null;
  }

  /**
   * Get multiple quotes from cache
   */
  async getBatchQuotes(symbols: string[]): Promise<Map<string, RealtimeQuote>> {
    const results = new Map<string, RealtimeQuote>();

    // First, check memory cache for all symbols
    const symbolsToFetchFromDb: string[] = [];
    for (const symbol of symbols) {
      const memoryResult = this.getFromMemory(symbol);
      if (memoryResult) {
        results.set(symbol, memoryResult);
      } else {
        symbolsToFetchFromDb.push(symbol);
      }
    }

    // If all were in memory, return early
    if (symbolsToFetchFromDb.length === 0) {
      return results;
    }

    // Batch fetch from database
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('market_data_intraday_cache')
        .select('*')
        .in('ticker_symbol', symbolsToFetchFromDb);

      if (!error && data) {
        const now = new Date();
        for (const cacheEntry of data as MarketDataIntradayCache[]) {
          // Skip expired entries
          if (isCacheExpired(cacheEntry.expires_at)) {
            continue;
          }

          const quote: RealtimeQuote = {
            symbol: cacheEntry.ticker_symbol,
            price: Number(cacheEntry.price),
            change: cacheEntry.change ? Number(cacheEntry.change) : null,
            changePercent: cacheEntry.change_percent ? Number(cacheEntry.change_percent) : null,
            previousClose: cacheEntry.previous_close ? Number(cacheEntry.previous_close) : null,
            high52w: cacheEntry.high_52w ? Number(cacheEntry.high_52w) : null,
            low52w: cacheEntry.low_52w ? Number(cacheEntry.low_52w) : null,
            timestamp: cacheEntry.cached_at || now.toISOString(),
            source: 'cache',
          };

          results.set(cacheEntry.ticker_symbol, quote);
          // Populate memory cache
          this.setInMemory(cacheEntry.ticker_symbol, quote);
        }
      }
    } catch (error) {
      console.error('Error batch fetching from database cache:', error);
    }

    return results;
  }

  /**
   * Set quote in memory cache
   */
  setInMemory(symbol: string, quote: RealtimeQuote): void {
    this.memoryCache.set(symbol, quote, this.config.memoryTTL);
  }

  /**
   * Set quote in database cache
   */
  async setInDatabase(symbol: string, quote: RealtimeQuote): Promise<void> {
    try {
      const supabase = getSupabaseClient();
      const cacheEntry: Omit<MarketDataIntradayCache, 'cached_at'> = {
        ticker_symbol: symbol,
        price: quote.price,
        change: quote.change,
        change_percent: quote.changePercent,
        previous_close: quote.previousClose,
        high_52w: quote.high52w || null,
        low_52w: quote.low52w || null,
        expires_at: getCacheExpirationTime(this.config.databaseTTL),
      };

      const { error } = await supabase
        .from('market_data_intraday_cache')
        .upsert(cacheEntry, { onConflict: 'ticker_symbol' });

      if (error) {
        console.error(`Error setting database cache for ${symbol}:`, error);
      }
    } catch (error) {
      console.error(`Error setting database cache for ${symbol}:`, error);
    }
  }

  /**
   * Set quote in all cache layers (write-through)
   */
  async setQuote(symbol: string, quote: RealtimeQuote): Promise<void> {
    // Set in memory (fast)
    this.setInMemory(symbol, quote);

    // Set in database (async, non-blocking)
    await this.setInDatabase(symbol, quote);
  }

  /**
   * Set multiple quotes in cache
   */
  async setBatchQuotes(quotes: RealtimeQuote[]): Promise<void> {
    // Set in memory
    for (const quote of quotes) {
      this.setInMemory(quote.symbol, quote);
    }

    // Batch insert to database
    try {
      const supabase = getSupabaseClient();
      const cacheEntries: Omit<MarketDataIntradayCache, 'cached_at'>[] = quotes.map((quote) => ({
        ticker_symbol: quote.symbol,
        price: quote.price,
        change: quote.change,
        change_percent: quote.changePercent,
        previous_close: quote.previousClose,
        high_52w: quote.high52w || null,
        low_52w: quote.low52w || null,
        expires_at: getCacheExpirationTime(this.config.databaseTTL),
      }));

      const { error } = await supabase
        .from('market_data_intraday_cache')
        .upsert(cacheEntries, { onConflict: 'ticker_symbol' });

      if (error) {
        console.error('Error batch setting database cache:', error);
      }
    } catch (error) {
      console.error('Error batch setting database cache:', error);
    }
  }

  /**
   * Delete from database cache
   */
  async deleteFromDatabase(symbol: string): Promise<void> {
    try {
      const supabase = getSupabaseClient();
      await supabase
        .from('market_data_intraday_cache')
        .delete()
        .eq('ticker_symbol', symbol);
    } catch (error) {
      console.error(`Error deleting from database cache for ${symbol}:`, error);
    }
  }

  /**
   * Clear all caches
   */
  async clearAll(): Promise<void> {
    this.memoryCache.clear();
    try {
      const supabase = getSupabaseClient();
      await supabase.from('market_data_intraday_cache').delete().neq('ticker_symbol', '');
    } catch (error) {
      console.error('Error clearing database cache:', error);
    }
  }

  /**
   * Clean up expired cache entries in database
   */
  async cleanupExpired(): Promise<void> {
    try {
      const supabase = getSupabaseClient();
      const now = new Date().toISOString();
      await supabase
        .from('market_data_intraday_cache')
        .delete()
        .lt('expires_at', now);
    } catch (error) {
      console.error('Error cleaning up expired cache:', error);
    }
  }

  /**
   * Get cache statistics
   */
  getStats(): { memorySize: number; maxMemorySize: number } {
    return {
      memorySize: this.memoryCache.size(),
      maxMemorySize: this.config.maxMemorySize,
    };
  }
}

// Export singleton instance
export const cacheManager = new CacheManager();
