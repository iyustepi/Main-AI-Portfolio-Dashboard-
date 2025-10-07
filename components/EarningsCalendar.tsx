'use client';

import { useEffect, useState } from 'react';
import { Calendar, Clock } from 'lucide-react';

interface EarningsEvent {
  symbol: string;
  name: string;
  reportDate: string;
  formattedDate: string;
  daysUntil: number;
  estimate: string | null;
}

interface EarningsCalendarProps {
  holdings: Array<{ symbol: string; name: string }>;
}

export default function EarningsCalendar({ holdings }: EarningsCalendarProps) {
  const [earnings, setEarnings] = useState<EarningsEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchEarnings();
  }, [holdings]);

  const fetchEarnings = async () => {
    try {
      if (!holdings || holdings.length === 0) {
        setLoading(false);
        return;
      }

      // Filter out non-securities like Real Estate, Cash
      const securities = holdings.filter(h => /^[A-Z0-9.-]+$/i.test(h.symbol));
      const symbols = securities.map(h => h.symbol);

      const response = await fetch('/api/earnings/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols }),
      });

      if (!response.ok) {
        throw new Error('Failed to fetch earnings');
      }

      const data = await response.json();
      setEarnings(data.earnings || []);
      setError(null);
    } catch (error: any) {
      console.error('Error fetching earnings:', error);
      setError(error.message || 'Failed to load earnings');
    } finally {
      setLoading(false);
    }
  };

  const getDaysUntilColor = (daysUntil: number) => {
    if (daysUntil <= 7) return 'bg-red-100 text-red-700 border-red-200';
    if (daysUntil <= 14) return 'bg-amber-100 text-amber-700 border-amber-200';
    if (daysUntil <= 30) return 'bg-blue-100 text-blue-700 border-blue-200';
    return 'bg-gray-100 text-gray-700 border-gray-200';
  };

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
      <div className="flex items-center gap-2 mb-6">
        <Calendar className="w-5 h-5 text-gray-700" />
        <h3 className="text-lg font-semibold text-gray-900">Upcoming Earnings</h3>
      </div>

      {error ? (
        <div className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-lg p-4">
          {error}
        </div>
      ) : earnings.length === 0 ? (
        <p className="text-sm text-gray-400 italic text-center py-8">
          No earnings scheduled in the next 90 days
        </p>
      ) : (
        <div className="space-y-3 max-h-[400px] overflow-y-auto">
          {earnings.map((event, index) => (
            <div
              key={index}
              className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-3 flex-1">
                <div className="flex-shrink-0">
                  <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                    <span className="text-purple-700 font-bold text-sm">{event.symbol}</span>
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-gray-900 text-sm truncate">{event.name}</div>
                  <div className="flex items-center gap-2 mt-1">
                    <Clock className="w-3 h-3 text-gray-400" />
                    <span className="text-xs text-gray-500">{event.formattedDate}</span>
                  </div>
                </div>
              </div>
              <div className={`px-3 py-1 rounded-full border text-xs font-medium ${getDaysUntilColor(event.daysUntil)}`}>
                {event.daysUntil === 0
                  ? 'Today'
                  : event.daysUntil === 1
                  ? 'Tomorrow'
                  : `${event.daysUntil}d`}
              </div>
            </div>
          ))}
        </div>
      )}

      {earnings.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-100">
          <p className="text-xs text-gray-400 text-center">Showing next 90 days</p>
        </div>
      )}
    </div>
  );
}
