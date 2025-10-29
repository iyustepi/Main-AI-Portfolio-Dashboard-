'use client';

import { ArrowUp, ArrowDown } from 'lucide-react';
import AllocationBar from './AllocationBar';
import { categoryConfig } from './PortfolioChart';

interface Holding {
  symbol: string;
  name: string;
  marketValue: number;
  costBasis?: number;
  gain?: number;
  gainPercent?: number;
  category: string;
}

interface Category {
  name: string;
  value: number;
  invested: number;
  gain: number;
  gainPercent: number;
  allocation: number;
  itemCount: number;
  holdings: Holding[];
}

interface HoldingsTableProps {
  holdings: Holding[];
  categories: Category[];
  viewLevel: 'categories' | 'holdings';
  setViewLevel: (level: 'categories' | 'holdings') => void;
  selectedCategory: string | null;
  setSelectedCategory: (category: string | null) => void;
}

export default function HoldingsTable({
  holdings,
  categories,
  viewLevel,
  setViewLevel,
  selectedCategory,
  setSelectedCategory,
}: HoldingsTableProps) {
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  const handleRowClick = (categoryName: string) => {
    if (viewLevel === 'categories') {
      setSelectedCategory(categoryName);
      setViewLevel('holdings');
    }
  };

  // Prepare data based on view level
  const tableData = viewLevel === 'categories'
    ? categories.sort((a, b) => b.value - a.value)
    : (() => {
        const category = categories.find(c => c.name === selectedCategory);
        if (!category) return [];
        return category.holdings.sort((a, b) => b.marketValue - a.marketValue);
      })();

  // Calculate total value for allocation percentages
  const totalValue = viewLevel === 'categories'
    ? categories.reduce((sum, c) => sum + c.value, 0)
    : (() => {
        const category = categories.find(c => c.name === selectedCategory);
        return category ? category.value : 0;
      })();

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden flex flex-col">
      {/* Table Header */}
      <div className="grid grid-cols-12 gap-4 px-6 py-4 bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-600 dark:text-gray-400">
        <div className="col-span-4">Name</div>
        <div className="col-span-2 text-right">Value{viewLevel === 'categories' && '/Invested'}</div>
        <div className="col-span-2 text-right">Gain</div>
        <div className="col-span-4">Allocation ▼</div>
      </div>

      {/* Table Rows - Fixed height with scrollbar */}
      <div className="divide-y divide-gray-100 dark:divide-gray-700 overflow-y-auto" style={{ maxHeight: '400px' }}>
        {viewLevel === 'categories' ? (
          // Categories View
          categories.sort((a, b) => b.value - a.value).map((category) => {
            const allocation = totalValue > 0 ? category.allocation : 0;
            const isPositive = category.gain >= 0;
            const config = categoryConfig[category.name] || categoryConfig['Other'];

            return (
              <div
                key={category.name}
                className="px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer"
                onClick={() => handleRowClick(category.name)}
              >
                <div className="grid grid-cols-12 gap-4 items-center">
                  {/* Name Column */}
                  <div className="col-span-4">
                    <div>
                      <div className="font-semibold text-gray-900 dark:text-gray-100">{category.name}</div>
                      <div className="text-sm text-gray-500 dark:text-gray-400">{category.itemCount} {category.itemCount === 1 ? 'item' : 'items'}</div>
                    </div>
                  </div>

                  {/* Value/Invested Column */}
                  <div className="col-span-2 text-right">
                    <div className="font-medium text-gray-900 dark:text-gray-100">{formatCurrency(category.value)}</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">{formatCurrency(category.invested)}</div>
                  </div>

                  {/* Gain Column */}
                  <div className="col-span-2 text-right">
                    <div className={`font-medium flex items-center justify-end gap-1 ${isPositive ? 'text-green-500 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}>
                      {isPositive ? '+' : ''}{formatCurrency(category.gain)}
                    </div>
                    <div className={`text-sm flex items-center justify-end gap-1 ${isPositive ? 'text-green-500 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}>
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
                      percentage={allocation}
                      color={config.colors[0].replace('#', 'bg-[#') + ']'}
                    />
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          // Holdings View
          (() => {
            const category = categories.find(c => c.name === selectedCategory);
            if (!category) return null;

            const config = categoryConfig[selectedCategory || ''] || categoryConfig['Other'];
            const sortedHoldings = category.holdings.sort((a, b) => b.marketValue - a.marketValue);

            return sortedHoldings.map((holding, index) => {
              const allocation = totalValue > 0 ? (holding.marketValue / totalValue) * 100 : 0;
              const gain = holding.gain ?? 0;
              const gainPercent = holding.gainPercent ?? 0;
              const isPositive = gain >= 0;
              const color = config.colors[index % config.colors.length];

              return (
                <div
                  key={holding.symbol}
                  className="px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  <div className="grid grid-cols-12 gap-4 items-center">
                    {/* Name Column */}
                    <div className="col-span-4">
                      <div className="font-semibold text-gray-900 dark:text-gray-100">{holding.symbol}</div>
                      <div className="text-sm text-gray-500 dark:text-gray-400 truncate">{holding.name}</div>
                    </div>

                    {/* Value Column */}
                    <div className="col-span-2 text-right">
                      <div className="font-medium text-gray-900 dark:text-gray-100">{formatCurrency(holding.marketValue)}</div>
                    </div>

                    {/* Gain Column */}
                    <div className="col-span-2 text-right">
                      <div className={`font-medium flex items-center justify-end gap-1 ${isPositive ? 'text-green-500 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}>
                        {isPositive ? '+' : ''}{formatCurrency(gain)}
                      </div>
                      <div className={`text-sm flex items-center justify-end gap-1 ${isPositive ? 'text-green-500 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}>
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
                        color={color.replace('#', 'bg-[#') + ']'}
                      />
                    </div>
                  </div>
                </div>
              );
            });
          })()
        )}
      </div>
    </div>
  );
}
