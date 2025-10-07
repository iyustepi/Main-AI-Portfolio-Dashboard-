'use client';

import { ArrowUp, ArrowDown } from 'lucide-react';
import AllocationBar from './AllocationBar';

interface Holding {
  symbol: string;
  name: string;
  marketValue: number;
  costBasis?: number;
  gain?: number;
  gainPercent?: number;
}

interface HoldingsTableProps {
  holdings: Holding[];
}

export default function HoldingsTable({ holdings }: HoldingsTableProps) {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  // Calculate total value for allocation percentages
  const totalValue = holdings.reduce((sum, h) => sum + h.marketValue, 0);

  // Sort holdings by value (largest first)
  const sortedHoldings = [...holdings].sort((a, b) => b.marketValue - a.marketValue);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden h-full flex flex-col">
      <div className="px-6 py-5 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900">Holdings</h3>
      </div>

      {/* Table Header */}
      <div className="grid grid-cols-12 gap-4 px-6 py-4 bg-gray-50 border-b border-gray-200 text-sm font-medium text-gray-600">
        <div className="col-span-4">Name</div>
        <div className="col-span-2 text-right">Value</div>
        <div className="col-span-2 text-right">Gain</div>
        <div className="col-span-4">Allocation ▼</div>
      </div>

      {/* Holdings Rows */}
      <div className="divide-y divide-gray-100 flex-grow overflow-auto">
        {sortedHoldings.map((holding) => {
          const allocation = totalValue > 0 ? (holding.marketValue / totalValue) * 100 : 0;
          const gain = holding.gain ?? 0;
          const gainPercent = holding.gainPercent ?? 0;
          const isPositive = gain >= 0;

          return (
            <div
              key={holding.symbol}
              className="px-6 py-4 hover:bg-gray-50 transition-colors"
            >
              <div className="grid grid-cols-12 gap-4 items-center">
                {/* Name Column */}
                <div className="col-span-4">
                  <div className="font-semibold text-gray-900">{holding.symbol}</div>
                  <div className="text-sm text-gray-500 truncate">{holding.name}</div>
                </div>

                {/* Value Column */}
                <div className="col-span-2 text-right">
                  <div className="font-medium text-gray-900">{formatCurrency(holding.marketValue)}</div>
                </div>

                {/* Gain Column */}
                <div className="col-span-2 text-right">
                  <div className={`font-medium flex items-center justify-end gap-1 ${isPositive ? 'text-green-500' : 'text-red-500'}`}>
                    {isPositive ? '+' : ''}{formatCurrency(gain)}
                  </div>
                  <div className={`text-sm flex items-center justify-end gap-1 ${isPositive ? 'text-green-500' : 'text-red-500'}`}>
                    {isPositive ? (
                      <ArrowUp className="w-3 h-3" />
                    ) : (
                      <ArrowDown className="w-3 h-3" />
                    )}
                    {Math.abs(gainPercent).toFixed(2)}%
                  </div>
                </div>

                {/* Allocation Column */}
                <div className="col-span-4">
                  <AllocationBar
                    percentage={allocation}
                    color="bg-blue-500"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
