'use client';

import { useState } from 'react';
import { ArrowUp, ArrowDown, Wallet, TrendingUp, Coins, DollarSign, Building2 } from 'lucide-react';
import AllocationBar from './AllocationBar';

interface Category {
  name: string;
  value: number;
  invested: number;
  gain: number;
  gainPercent: number;
  allocation: number;
  itemCount: number;
}

interface HoldingsTableProps {
  categories: Category[];
}

const categoryConfig: Record<string, { icon: React.ReactNode; color: string; barColor: string }> = {
  Funds: {
    icon: <Wallet className="w-5 h-5" />,
    color: 'bg-cyan-500',
    barColor: 'bg-cyan-500',
  },
  Stocks: {
    icon: <TrendingUp className="w-5 h-5" />,
    color: 'bg-blue-500',
    barColor: 'bg-blue-500',
  },
  Cash: {
    icon: <DollarSign className="w-5 h-5" />,
    color: 'bg-purple-500',
    barColor: 'bg-purple-500',
  },
  Commodities: {
    icon: <Coins className="w-5 h-5" />,
    color: 'bg-purple-600',
    barColor: 'bg-purple-600',
  },
  Financials: {
    icon: <Building2 className="w-5 h-5" />,
    color: 'bg-cyan-400',
    barColor: 'bg-cyan-400',
  },
};

export default function HoldingsTable({ categories }: HoldingsTableProps) {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  const toggleCategory = (categoryName: string) => {
    setExpandedCategory(expandedCategory === categoryName ? null : categoryName);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      {/* Table Header */}
      <div className="grid grid-cols-12 gap-4 px-6 py-4 bg-gray-50 border-b border-gray-200 text-sm font-medium text-gray-600">
        <div className="col-span-4">Name</div>
        <div className="col-span-2 text-right">Value/Invested</div>
        <div className="col-span-2 text-right">Gain</div>
        <div className="col-span-4">Allocation ▼</div>
      </div>

      {/* Category Rows */}
      <div className="divide-y divide-gray-100">
        {categories.map((category) => {
          const config = categoryConfig[category.name] || categoryConfig.Stocks;
          const isPositive = category.gain >= 0;

          return (
            <div
              key={category.name}
              className="px-6 py-4 hover:bg-gray-50 transition-colors cursor-pointer"
              onClick={() => toggleCategory(category.name)}
            >
              <div className="grid grid-cols-12 gap-4 items-center">
                {/* Name Column */}
                <div className="col-span-4 flex items-center gap-3">
                  <div className={`w-10 h-10 ${config.color} rounded-lg flex items-center justify-center text-white`}>
                    {config.icon}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-900">{category.name}</span>
                    </div>
                    <div className="text-sm text-gray-400">{category.itemCount} item{category.itemCount !== 1 ? 's' : ''}</div>
                  </div>
                </div>

                {/* Value/Invested Column */}
                <div className="col-span-2 text-right">
                  <div className="font-medium text-gray-900">{formatCurrency(category.value)}</div>
                  <div className="text-sm text-gray-400">{formatCurrency(category.invested)}</div>
                </div>

                {/* Gain Column */}
                <div className="col-span-2 text-right">
                  <div className={`font-medium flex items-center justify-end gap-1 ${isPositive ? 'text-green-500' : 'text-red-500'}`}>
                    {isPositive ? '+' : ''}{formatCurrency(category.gain)}
                  </div>
                  <div className={`text-sm flex items-center justify-end gap-1 ${isPositive ? 'text-green-500' : 'text-red-500'}`}>
                    {isPositive ? (
                      <ArrowUp className="w-3 h-3" />
                    ) : (
                      <ArrowDown className="w-3 h-3" />
                    )}
                    {Math.abs(category.gainPercent).toFixed(2)}%
                  </div>
                </div>

                {/* Allocation Column */}
                <div className="col-span-4">
                  <AllocationBar
                    percentage={category.allocation}
                    color={config.barColor}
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
