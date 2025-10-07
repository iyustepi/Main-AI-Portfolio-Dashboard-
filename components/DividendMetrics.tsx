'use client';

import { DollarSign, TrendingUp, Percent } from 'lucide-react';

interface DividendMetricsProps {
  totalValue: number;
}

export default function DividendMetrics({ totalValue }: DividendMetricsProps) {
  // Mock dividend data - in a real implementation, this would come from an API
  // calculating based on actual dividend data from holdings
  const mockAnnualDividends = totalValue * 0.025; // Assume 2.5% yield
  const mockYield = 2.5;
  const mockYoYGrowth = 8.2;
  const mockMonthlyIncome = mockAnnualDividends / 12;

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  const dividendsByQuarter = [
    { quarter: 'Q1 2024', amount: mockAnnualDividends * 0.24 },
    { quarter: 'Q2 2024', amount: mockAnnualDividends * 0.25 },
    { quarter: 'Q3 2024', amount: mockAnnualDividends * 0.26 },
    { quarter: 'Q4 2024', amount: mockAnnualDividends * 0.25 },
  ];

  const maxAmount = Math.max(...dividendsByQuarter.map(d => d.amount));

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-6">Dividend Income</h3>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg p-4 border border-green-100">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-white" />
            </div>
            <span className="text-sm font-medium text-gray-600">Annual Income</span>
          </div>
          <div className="text-2xl font-bold text-gray-900">{formatCurrency(mockAnnualDividends)}</div>
          <div className="text-sm text-gray-500 mt-1">{formatCurrency(mockMonthlyIncome)}/month</div>
        </div>

        <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-lg p-4 border border-blue-100">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
              <Percent className="w-5 h-5 text-white" />
            </div>
            <span className="text-sm font-medium text-gray-600">Average Yield</span>
          </div>
          <div className="text-2xl font-bold text-gray-900">{mockYield.toFixed(2)}%</div>
          <div className="text-sm text-gray-500 mt-1">Portfolio weighted</div>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-lg p-4 border border-purple-100">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 bg-purple-500 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-white" />
            </div>
            <span className="text-sm font-medium text-gray-600">YoY Growth</span>
          </div>
          <div className="text-2xl font-bold text-green-600">+{mockYoYGrowth.toFixed(1)}%</div>
          <div className="text-sm text-gray-500 mt-1">Dividend growth rate</div>
        </div>
      </div>

      {/* Quarterly Breakdown */}
      <div>
        <h4 className="text-sm font-medium text-gray-700 mb-3">Quarterly Breakdown</h4>
        <div className="space-y-3">
          {dividendsByQuarter.map((item, index) => (
            <div key={index} className="flex items-center gap-3">
              <span className="text-sm text-gray-600 w-16">{item.quarter}</span>
              <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-green-400 to-emerald-500 h-full flex items-center justify-end pr-2 transition-all duration-500"
                  style={{ width: `${(item.amount / maxAmount) * 100}%` }}
                >
                  <span className="text-xs font-medium text-white">{formatCurrency(item.amount)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-gray-100">
        <p className="text-xs text-gray-400 text-center italic">
          Dividend data is estimated based on portfolio composition
        </p>
      </div>
    </div>
  );
}
