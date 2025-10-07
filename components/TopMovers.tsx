'use client';

import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown, ArrowUp, ArrowDown } from 'lucide-react';

interface StockQuote {
  symbol: string;
  name: string;
  price: number | null;
  change: number | null;
  changePercent: number | null;
}

interface TopMoversProps {
  holdings: Array<{ symbol: string; name: string }>;
}

export default function TopMovers({ holdings }: TopMoversProps) {
  const [quotes, setQuotes] = useState<StockQuote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchQuotes();
    // Refresh every 60 seconds
    const interval = setInterval(fetchQuotes, 60000);
    return () => clearInterval(interval);
  }, [holdings]);

  const fetchQuotes = async () => {
    try {
      if (!holdings || holdings.length === 0) {
        setLoading(false);
        return;
      }

      const symbols = holdings.map(h => h.symbol);
      const response = await fetch('/api/market-data/batch-realtime', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols }),
      });

      if (!response.ok) {
        throw new Error('Failed to fetch quotes');
      }

      const data = await response.json();
      const quotesMap = data.quotes;
      const quotesWithNames = Object.entries(quotesMap).map(([symbol, quoteData]: [string, any]) => {
        const holding = holdings.find(h => h.symbol === symbol);
        return {
          symbol,
          name: holding?.name || symbol,
          price: quoteData.price,
          change: quoteData.change,
          changePercent: quoteData.changePercent,
        };
      });

      setQuotes(quotesWithNames);
    } catch (error) {
      console.error('Error fetching quotes:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  // Filter valid quotes and sort
  const validQuotes = quotes.filter(q => q.changePercent !== null && q.changePercent !== undefined);
  const sortedQuotes = [...validQuotes].sort((a, b) => (b.changePercent || 0) - (a.changePercent || 0));

  const topGainers = sortedQuotes.filter(q => (q.changePercent || 0) > 0).slice(0, 3);
  const topLosers = sortedQuotes.filter(q => (q.changePercent || 0) < 0).reverse().slice(0, 3);

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-gray-100 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-6">Today&apos;s Top Movers</h3>

      <div className="space-y-6">
        {/* Top Gainers */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-5 h-5 text-green-500" />
            <h4 className="text-sm font-medium text-gray-700">Top Gainers</h4>
          </div>

          {topGainers.length === 0 ? (
            <p className="text-sm text-gray-400 italic">No gainers today</p>
          ) : (
            <div className="space-y-2">
              {topGainers.map((stock) => (
                <div
                  key={stock.symbol}
                  className="flex items-center justify-between p-3 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
                >
                  <div className="flex-1">
                    <div className="font-medium text-gray-900">{stock.symbol}</div>
                    <div className="text-xs text-gray-500 truncate max-w-[150px]">{stock.name}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-medium text-gray-900">
                      {stock.price ? formatCurrency(stock.price) : 'N/A'}
                    </div>
                    <div className="flex items-center justify-end gap-1 text-sm text-green-600 font-medium">
                      <ArrowUp className="w-3 h-3" />
                      {stock.changePercent ? `${stock.changePercent.toFixed(2)}%` : 'N/A'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Losers */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <TrendingDown className="w-5 h-5 text-red-500" />
            <h4 className="text-sm font-medium text-gray-700">Top Losers</h4>
          </div>

          {topLosers.length === 0 ? (
            <p className="text-sm text-gray-400 italic">No losers today</p>
          ) : (
            <div className="space-y-2">
              {topLosers.map((stock) => (
                <div
                  key={stock.symbol}
                  className="flex items-center justify-between p-3 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
                >
                  <div className="flex-1">
                    <div className="font-medium text-gray-900">{stock.symbol}</div>
                    <div className="text-xs text-gray-500 truncate max-w-[150px]">{stock.name}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-medium text-gray-900">
                      {stock.price ? formatCurrency(stock.price) : 'N/A'}
                    </div>
                    <div className="flex items-center justify-end gap-1 text-sm text-red-600 font-medium">
                      <ArrowDown className="w-3 h-3" />
                      {stock.changePercent ? `${Math.abs(stock.changePercent).toFixed(2)}%` : 'N/A'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-gray-100">
        <p className="text-xs text-gray-400 text-center">Updates every 60 seconds</p>
      </div>
    </div>
  );
}
