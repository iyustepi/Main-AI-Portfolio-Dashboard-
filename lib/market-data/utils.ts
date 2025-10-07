import { MarketHours } from './types';

/**
 * Check if US market is currently open
 * NYSE/NASDAQ trading hours: 9:30 AM - 4:00 PM ET, Monday-Friday
 */
export function isMarketOpen(): boolean {
  const now = new Date();
  const et = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));

  const day = et.getDay();
  const hour = et.getHours();
  const minute = et.getMinutes();

  // Weekend
  if (day === 0 || day === 6) {
    return false;
  }

  // Before market open (9:30 AM ET)
  if (hour < 9 || (hour === 9 && minute < 30)) {
    return false;
  }

  // After market close (4:00 PM ET)
  if (hour >= 16) {
    return false;
  }

  return true;
}

/**
 * Get market hours information
 */
export function getMarketHours(): MarketHours {
  const isOpen = isMarketOpen();
  // TODO: Calculate next open/close times
  return { isOpen };
}

/**
 * Format date to YYYY-MM-DD
 */
export function formatDateYYYYMMDD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Get today's date in YYYY-MM-DD format
 */
export function getTodayDate(): string {
  return formatDateYYYYMMDD(new Date());
}

/**
 * Parse YYYY-MM-DD string to Date
 */
export function parseYYYYMMDD(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Check if a date is a weekend
 */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

/**
 * Get the most recent trading day (excluding weekends)
 */
export function getMostRecentTradingDay(): string {
  let date = new Date();

  // Go back until we find a weekday
  while (isWeekend(date)) {
    date.setDate(date.getDate() - 1);
  }

  // If it's before market close today and it's a weekday, use yesterday
  const now = new Date();
  const et = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));
  const hour = et.getHours();

  if (!isWeekend(date) && hour < 16) {
    // Market hasn't closed yet, use previous trading day
    date.setDate(date.getDate() - 1);
    while (isWeekend(date)) {
      date.setDate(date.getDate() - 1);
    }
  }

  return formatDateYYYYMMDD(date);
}

/**
 * Calculate cache expiration time
 */
export function getCacheExpirationTime(ttlMs: number): string {
  const expiresAt = new Date(Date.now() + ttlMs);
  return expiresAt.toISOString();
}

/**
 * Check if cache entry is expired
 */
export function isCacheExpired(expiresAt: string): boolean {
  return new Date(expiresAt) <= new Date();
}
