'use client';

import { useEffect, useState } from 'react';
import { MoreVertical } from 'lucide-react';
import MetricCard from '@/components/MetricCard';
import PortfolioChart from '@/components/PortfolioChart';
import HoldingsTable from '@/components/HoldingsTable';

interface PortfolioData {
  portfolioName: string;
  totalValue: number;
  totalInvested: number;
  totalProfit: number;
  totalProfitPercent: number;
  categories: {
    name: string;
    value: number;
    invested: number;
    gain: number;
    gainPercent: number;
    allocation: number;
    itemCount: number;
  }[];
}

export default function DashboardPage() {
  const [portfolioData, setPortfolioData] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchPortfolioData();
  }, []);

  const fetchPortfolioData = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/portfolio/get');

      if (!response.ok) {
        throw new Error('Failed to fetch portfolio data');
      }

      const data = await response.json();
      setPortfolioData(data);
    } catch (err: any) {
      setError(err.message || 'An error occurred');
      console.error('Portfolio fetch error:', err);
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading portfolio...</p>
        </div>
      </div>
    );
  }

  if (error || !portfolioData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">No Portfolio Found</h2>
          <p className="text-gray-600 mb-6">
            {error || 'Create a portfolio to see your dashboard.'}
          </p>
          <a
            href="/"
            className="inline-block px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            Create Portfolio
          </a>
        </div>
      </div>
    );
  }

  // Mock data for IRR and passive income (can be calculated properly later)
  const mockIRR = 13.6;
  const mockCurrentHoldingsIRR = 9.76;
  const mockPassiveIncomePercent = 2.52;
  const mockPassiveIncomeChange = 5.5;
  const mockPassiveIncomeAnnual = 4173.31;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-900">{portfolioData.portfolioName}</h1>
          <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <MoreVertical className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <MetricCard
            title="Value"
            value={formatCurrency(portfolioData.totalValue)}
            iconColor="bg-blue-500"
            subtitle={`${formatCurrency(portfolioData.totalInvested)} invested`}
          />

          <MetricCard
            title="Total profit"
            value={formatCurrency(portfolioData.totalProfit)}
            iconColor="bg-cyan-400"
            change={{
              value: '',
              percent: portfolioData.totalProfitPercent,
            }}
            secondaryChange={{
              value: '-$68.48',
              percent: 0.04,
              label: 'daily',
            }}
          />

          <MetricCard
            title="IRR"
            value={`${mockIRR.toFixed(1)}%`}
            iconColor="bg-purple-500"
            subtitle={`${mockCurrentHoldingsIRR.toFixed(2)}% current holdings`}
          />

          <MetricCard
            title="Passive income"
            value={`${mockPassiveIncomePercent.toFixed(2)}%`}
            iconColor="bg-cyan-400"
            change={{
              value: '',
              percent: mockPassiveIncomeChange,
            }}
            subtitle={`${formatCurrency(mockPassiveIncomeAnnual)} annually`}
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Portfolio Chart */}
          <div className="lg:col-span-1">
            <PortfolioChart categories={portfolioData.categories} />
          </div>

          {/* Holdings Table */}
          <div className="lg:col-span-2">
            <HoldingsTable categories={portfolioData.categories} />
          </div>
        </div>
      </div>
    </div>
  );
}
