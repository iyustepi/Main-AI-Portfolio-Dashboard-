'use client';

import { useEffect, useState } from 'react';
import { MoreVertical, RefreshCw } from 'lucide-react';
import MetricCard from '@/components/MetricCard';
import PortfolioChart from '@/components/PortfolioChart';
import HoldingsTable from '@/components/HoldingsTable';
import RiskSignals from '@/components/RiskSignals';
import PerformanceComparison from '@/components/PerformanceComparison';
import EarningsCalendar from '@/components/EarningsCalendar';
import NewsPanel from '@/components/NewsPanel';
import DividendMetrics from '@/components/DividendMetrics';
import Navbar from '@/components/Navbar';

interface Holding {
  symbol: string;
  name: string;
  marketValue: number;
  costBasis?: number;
  gain?: number;
  gainPercent?: number;
}

interface PortfolioData {
  portfolioName: string;
  portfolioId: string;
  totalValue: number;
  totalInvested: number;
  totalProfit: number;
  totalProfitPercent: number;
  holdings: Holding[];
  categories: {
    name: string;
    value: number;
    invested: number;
    gain: number;
    gainPercent: number;
    allocation: number;
    itemCount: number;
  }[];
  dataSource?: string;
  connectionStatus?: string;
  lastSyncedAt?: string;
}

export default function DashboardPage() {
  const [portfolioData, setPortfolioData] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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

  const handleSyncPortfolio = async () => {
    if (!portfolioData?.portfolioId) return;

    setIsSyncing(true);
    setSyncMessage(null);

    try {
      const response = await fetch('/api/plaid/sync-holdings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portfolioId: portfolioData.portfolioId }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to sync portfolio');
      }

      setSyncMessage({
        type: 'success',
        text: data.message || 'Portfolio synced successfully!',
      });

      // Refresh portfolio data after successful sync
      await fetchPortfolioData();
    } catch (err: any) {
      console.error('Sync error:', err);
      setSyncMessage({
        type: 'error',
        text: err.message || 'Failed to sync portfolio',
      });
    } finally {
      setIsSyncing(false);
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
    <>
      <Navbar />
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-[75%] 2xl:max-w-[1600px] mx-auto px-6 py-8">
          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-2">
              <h1 className="text-3xl font-bold text-gray-900">{portfolioData.portfolioName}</h1>
              <div className="flex items-center gap-3">
                {portfolioData.dataSource === 'plaid' && (
                  <button
                    onClick={handleSyncPortfolio}
                    disabled={isSyncing}
                    className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                    {isSyncing ? 'Syncing...' : 'Sync Portfolio'}
                  </button>
                )}
                <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                  <MoreVertical className="w-5 h-5 text-gray-600" />
                </button>
              </div>
            </div>

            {/* Last synced info for Plaid portfolios */}
            {portfolioData.dataSource === 'plaid' && portfolioData.lastSyncedAt && (
              <p className="text-sm text-gray-500">
                Last synced: {new Date(portfolioData.lastSyncedAt).toLocaleString()}
              </p>
            )}

            {/* Sync message */}
            {syncMessage && (
              <div className={`mt-3 p-3 rounded-lg ${
                syncMessage.type === 'success'
                  ? 'bg-green-50 text-green-700 border border-green-200'
                  : 'bg-red-50 text-red-700 border border-red-200'
              }`}>
                {syncMessage.text}
              </div>
            )}
          </div>

        {/* Row 1: Key Metrics - EXISTING */}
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

        {/* Row 2: Performance Chart & Top Movers - NEW */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-2">
            <PerformanceComparison totalProfitPercent={portfolioData.totalProfitPercent} />
          </div>
          <div className="lg:col-span-1">
            <RiskSignals
              holdings={portfolioData.holdings}
              categories={portfolioData.categories}
              totalValue={portfolioData.totalValue}
            />
          </div>
        </div>

        {/* Row 3: Portfolio Chart & Holdings Table - EXISTING */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-1">
            <PortfolioChart holdings={portfolioData.holdings} />
          </div>
          <div className="lg:col-span-2">
            <HoldingsTable holdings={portfolioData.holdings} />
          </div>
        </div>

        {/* Row 4: Earnings Calendar & News Panel - NEW */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <EarningsCalendar holdings={portfolioData.holdings} />
          <NewsPanel holdings={portfolioData.holdings} />
        </div>

        {/* Row 5: Dividend Metrics - NEW */}
        <div className="mb-8">
          <DividendMetrics totalValue={portfolioData.totalValue} />
        </div>
        </div>
      </div>
    </>
  );
}
