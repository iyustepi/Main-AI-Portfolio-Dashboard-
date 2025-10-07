'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Shield, PieChart, TrendingUp } from 'lucide-react';

interface Holding {
  symbol: string;
  name: string;
}

interface RiskSignalsProps {
  holdings: Holding[];
  categories: Array<{
    name: string;
    value: number;
    allocation: number;
  }>;
  totalValue: number;
}

interface RiskMetrics {
  volatility: number;
  volatilityLevel: 'Low' | 'Medium' | 'High';
  diversificationScore: number;
  diversificationLevel: 'Poor' | 'Fair' | 'Good' | 'Excellent';
  largestHoldingPercent: number;
  largestHoldingName: string;
  largestSectorPercent: number;
  largestSectorName: string;
}

export default function RiskSignals({ holdings, categories, totalValue }: RiskSignalsProps) {
  const [riskMetrics, setRiskMetrics] = useState<RiskMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    calculateRiskMetrics();
  }, [holdings, categories]);

  const calculateRiskMetrics = async () => {
    try {
      if (!holdings || holdings.length === 0 || !categories || categories.length === 0) {
        setLoading(false);
        return;
      }

      // Fetch quotes to calculate volatility (filter out non-securities like Real Estate, Cash)
      // Valid ticker symbols contain only letters, numbers, dots, and hyphens
      const securities = holdings.filter(h => /^[A-Z0-9.-]+$/i.test(h.symbol));
      const symbols = securities.map(h => h.symbol);

      const response = await fetch('/api/market-data/batch-realtime', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols }),
      });

      let volatility = 0;
      if (response.ok) {
        const data = await response.json();
        const quotesMap = data.quotes;
        const validChanges = Object.values(quotesMap)
          .filter((q: any) => q.changePercent !== null)
          .map((q: any) => Math.abs(q.changePercent || 0));

        if (validChanges.length > 0) {
          volatility = validChanges.reduce((sum: number, val: number) => sum + val, 0) / validChanges.length;
        }
      }

      // Determine volatility level
      let volatilityLevel: 'Low' | 'Medium' | 'High' = 'Low';
      if (volatility > 3) volatilityLevel = 'High';
      else if (volatility > 1.5) volatilityLevel = 'Medium';

      // Calculate diversification score (0-100)
      // Based on number of holdings and distribution
      const numHoldings = holdings.length;
      let diversificationScore = 0;

      if (numHoldings >= 20) diversificationScore = 100;
      else if (numHoldings >= 15) diversificationScore = 85;
      else if (numHoldings >= 10) diversificationScore = 70;
      else if (numHoldings >= 7) diversificationScore = 55;
      else if (numHoldings >= 5) diversificationScore = 40;
      else if (numHoldings >= 3) diversificationScore = 25;
      else diversificationScore = 10;

      // Adjust for concentration
      const sortedCategories = [...categories].sort((a, b) => b.allocation - a.allocation);
      const largestAllocation = sortedCategories[0]?.allocation || 0;
      if (largestAllocation > 50) diversificationScore = Math.max(10, diversificationScore - 30);
      else if (largestAllocation > 40) diversificationScore = Math.max(20, diversificationScore - 20);
      else if (largestAllocation > 30) diversificationScore = Math.max(30, diversificationScore - 10);

      let diversificationLevel: 'Poor' | 'Fair' | 'Good' | 'Excellent' = 'Poor';
      if (diversificationScore >= 80) diversificationLevel = 'Excellent';
      else if (diversificationScore >= 60) diversificationLevel = 'Good';
      else if (diversificationScore >= 40) diversificationLevel = 'Fair';

      // Find largest holding and sector
      const largestCategory = sortedCategories[0];
      const largestHoldingPercent = largestCategory?.allocation || 0;
      const largestHoldingName = largestCategory?.name || 'N/A';

      // For sector, use second largest category if available
      const largestSector = sortedCategories[1] || sortedCategories[0];
      const largestSectorPercent = largestSector?.allocation || 0;
      const largestSectorName = largestSector?.name || 'N/A';

      setRiskMetrics({
        volatility,
        volatilityLevel,
        diversificationScore,
        diversificationLevel,
        largestHoldingPercent,
        largestHoldingName,
        largestSectorPercent,
        largestSectorName,
      });
    } catch (error) {
      console.error('Error calculating risk metrics:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 h-full">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-gray-100 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!riskMetrics) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 h-full">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Risk Signals</h3>
        <p className="text-sm text-gray-400 italic">No data available</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 h-full flex flex-col">
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-gray-900">Risk Signals</h3>
      </div>

      <div className="space-y-4 flex-grow">
        {/* Portfolio Volatility */}
        <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-gray-600" />
              <span className="text-sm font-medium text-gray-700">Portfolio Volatility</span>
            </div>
            <span className={`px-2 py-1 rounded text-xs font-semibold ${
              riskMetrics.volatilityLevel === 'High'
                ? 'bg-red-100 text-red-700'
                : riskMetrics.volatilityLevel === 'Medium'
                ? 'bg-yellow-100 text-yellow-700'
                : 'bg-green-100 text-green-700'
            }`}>
              {riskMetrics.volatilityLevel}
            </span>
          </div>
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {riskMetrics.volatility.toFixed(2)}%
          </div>
          <p className="text-xs text-gray-600">Average daily price movement</p>
        </div>

        {/* Diversification Score */}
        <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <PieChart className="w-4 h-4 text-gray-600" />
              <span className="text-sm font-medium text-gray-700">Diversification</span>
            </div>
            <span className={`px-2 py-1 rounded text-xs font-semibold ${
              riskMetrics.diversificationLevel === 'Excellent'
                ? 'bg-green-100 text-green-700'
                : riskMetrics.diversificationLevel === 'Good'
                ? 'bg-blue-100 text-blue-700'
                : riskMetrics.diversificationLevel === 'Fair'
                ? 'bg-yellow-100 text-yellow-700'
                : 'bg-red-100 text-red-700'
            }`}>
              {riskMetrics.diversificationLevel}
            </span>
          </div>
          <div className="text-2xl font-bold text-gray-900 mb-1">
            {riskMetrics.diversificationScore}/100
          </div>
          <p className="text-xs text-gray-600">Based on {holdings.length} holdings</p>
        </div>

        {/* Concentration Risk */}
        <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-gray-600" />
              <span className="text-sm font-medium text-gray-700">Concentration Risk</span>
            </div>
            <span className={`px-2 py-1 rounded text-xs font-semibold ${
              riskMetrics.largestHoldingPercent > 25
                ? 'bg-red-100 text-red-700'
                : riskMetrics.largestHoldingPercent > 15
                ? 'bg-yellow-100 text-yellow-700'
                : 'bg-green-100 text-green-700'
            }`}>
              {riskMetrics.largestHoldingPercent > 25 ? 'High' : riskMetrics.largestHoldingPercent > 15 ? 'Medium' : 'Low'}
            </span>
          </div>
          <div className="space-y-2">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-600">Largest holding</span>
                <span className="text-sm font-bold text-gray-900">
                  {riskMetrics.largestHoldingPercent.toFixed(1)}%
                </span>
              </div>
              <p className="text-xs text-gray-500 truncate">{riskMetrics.largestHoldingName}</p>
            </div>
            <div className="pt-2 border-t border-gray-200">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-600">Top sector</span>
                <span className="text-sm font-bold text-gray-900">
                  {riskMetrics.largestSectorPercent.toFixed(1)}%
                </span>
              </div>
              <p className="text-xs text-gray-500 truncate">{riskMetrics.largestSectorName}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-gray-100">
        <p className="text-xs text-gray-400 text-center">Risk metrics update in real-time</p>
      </div>
    </div>
  );
}
