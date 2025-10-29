'use client';

import { useEffect, useState, useRef } from 'react';
import { MoreVertical, RefreshCw, ChevronDown } from 'lucide-react';
import MetricCard from '@/components/MetricCard';
import PortfolioChart from '@/components/PortfolioChart';
import HoldingsTable from '@/components/HoldingsTable';
import RiskSignals from '@/components/RiskSignals';
import PerformanceComparison from '@/components/PerformanceComparison';
import EarningsCalendar from '@/components/EarningsCalendar';
import NewsPanel from '@/components/NewsPanel';
import DividendMetrics from '@/components/DividendMetrics';
import Navbar from '@/components/Navbar';
import CashFlowManager from '@/components/CashFlowManager';
import AIChat from '@/components/AIChat';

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
  availablePortfolios?: {
    portfolioId: string;
    portfolioName: string;
    dataSource?: string;
    holdingsCount: number;
    lastUpdated?: string;
  }[];
}

export default function DashboardAIPage() {
  const [portfolioData, setPortfolioData] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [selectedPortfolioId, setSelectedPortfolioId] = useState<string | null>(null);
  const [showPortfolioSelector, setShowPortfolioSelector] = useState(false);
  const selectorRef = useRef<HTMLDivElement>(null);

  // Shared state for Portfolio Chart and Holdings Table
  const [viewLevel, setViewLevel] = useState<'categories' | 'holdings'>('categories');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Daily change state
  const [dailyChange, setDailyChange] = useState<{ value: number; percent: number } | null>(null);

  // IRR state
  const [irrData, setIrrData] = useState<{
    irr: number | null;
    currentHoldingsIRR: number | null;
    cashFlowsCount: number;
    irrError: string | null;
  } | null>(null);

  // Dividend state
  const [dividendData, setDividendData] = useState<{
    totalAnnualIncome: number;
    averageYield: number;
    monthlyIncome: number;
    dailyIncome: number;
    dividendPayingCount: number;
    totalHoldingsCount: number;
  } | null>(null);

  useEffect(() => {
    fetchPortfolioData();
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (selectorRef.current && !selectorRef.current.contains(event.target as Node)) {
        setShowPortfolioSelector(false);
      }
    };

    if (showPortfolioSelector) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showPortfolioSelector]);

  const fetchPortfolioData = async (portfolioId?: string) => {
    try {
      setLoading(true);
      const url = portfolioId
        ? `/api/portfolio/get?portfolioId=${portfolioId}`
        : '/api/portfolio/get';
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error('Failed to fetch portfolio data');
      }

      const data = await response.json();
      setPortfolioData(data);
      setSelectedPortfolioId(data.portfolioId);

      // Fetch daily change, IRR, and dividend data for this portfolio
      fetchDailyChange(data.portfolioId);
      fetchIRR(data.portfolioId);
      fetchDividendData(data.portfolioId);
    } catch (err: any) {
      setError(err.message || 'An error occurred');
      console.error('Portfolio fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDailyChange = async (portfolioId: string) => {
    try {
      const response = await fetch(`/api/portfolio/daily-change?portfolioId=${portfolioId}`);

      if (!response.ok) {
        console.error('Failed to fetch daily change');
        return;
      }

      const data = await response.json();

      if (data.hasData) {
        setDailyChange({
          value: data.dailyChange,
          percent: data.dailyChangePercent,
        });
      } else {
        // No historical data yet
        setDailyChange(null);
      }
    } catch (err: any) {
      console.error('Daily change fetch error:', err);
      // Don't show error to user, just log it
    }
  };

  const fetchIRR = async (portfolioId: string) => {
    try {
      const response = await fetch(`/api/portfolio/irr?portfolioId=${portfolioId}`);

      if (!response.ok) {
        console.error('Failed to fetch IRR');
        return;
      }

      const data = await response.json();

      setIrrData({
        irr: data.irr,
        currentHoldingsIRR: data.currentHoldingsIRR,
        cashFlowsCount: data.cashFlowsCount || 0,
        irrError: data.irrError,
      });
    } catch (err: any) {
      console.error('IRR fetch error:', err);
      // Don't show error to user, just log it
    }
  };

  const fetchDividendData = async (portfolioId: string) => {
    try {
      const response = await fetch(`/api/dividend/get?portfolioId=${portfolioId}`);

      if (!response.ok) {
        console.error('Failed to fetch dividend data');
        return;
      }

      const data = await response.json();

      setDividendData({
        totalAnnualIncome: data.totalAnnualIncome || 0,
        averageYield: data.averageYield || 0,
        monthlyIncome: data.monthlyIncome || 0,
        dailyIncome: data.dailyIncome || 0,
        dividendPayingCount: data.dividendPayingCount || 0,
        totalHoldingsCount: data.totalHoldingsCount || 0,
      });
    } catch (err: any) {
      console.error('Dividend data fetch error:', err);
      // Don't show error to user, just log it
    }
  };

  const handlePortfolioChange = (portfolioId: string) => {
    setSelectedPortfolioId(portfolioId);
    fetchPortfolioData(portfolioId);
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

  return (
    <>
      <Navbar />
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 px-6 py-8">
          {/* Left Side: Dashboard Content (2/3 width) */}
          <div className="lg:col-span-2">
            <div className="max-w-full">
              {/* Header */}
              <div className="mb-8">
                <div className="flex items-center justify-between mb-2">
                  <div className="relative" ref={selectorRef}>
                    <button
                      onClick={() => setShowPortfolioSelector(!showPortfolioSelector)}
                      className="flex items-center gap-2 hover:bg-gray-100 rounded-lg px-3 py-2 transition-colors group"
                    >
                      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{portfolioData.portfolioName}</h1>
                      {portfolioData.availablePortfolios && portfolioData.availablePortfolios.length > 1 && (
                        <ChevronDown className="w-5 h-5 text-gray-500 group-hover:text-gray-700 transition-transform" style={{ transform: showPortfolioSelector ? 'rotate(180deg)' : 'none' }} />
                      )}
                    </button>

                    {/* Portfolio Selector Dropdown */}
                    {showPortfolioSelector && portfolioData.availablePortfolios && portfolioData.availablePortfolios.length > 1 && (
                      <div className="absolute top-full left-0 mt-2 bg-white rounded-lg shadow-lg border border-gray-200 min-w-[300px] z-50">
                        {portfolioData.availablePortfolios.map((portfolio) => (
                          <button
                            key={portfolio.portfolioId}
                            onClick={() => {
                              handlePortfolioChange(portfolio.portfolioId);
                              setShowPortfolioSelector(false);
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-b-0 ${
                              portfolio.portfolioId === selectedPortfolioId ? 'bg-purple-50' : ''
                            }`}
                          >
                            <div className="font-semibold text-gray-900">{portfolio.portfolioName}</div>
                            <div className="text-sm text-gray-500 flex items-center gap-2 mt-1">
                              <span>{portfolio.holdingsCount} holdings</span>
                              {portfolio.dataSource && (
                                <>
                                  <span>•</span>
                                  <span className="capitalize">{portfolio.dataSource}</span>
                                </>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Cash Flow Manager */}
                    <CashFlowManager
                      portfolioId={portfolioData.portfolioId}
                      onUpdate={() => {
                        // Refresh IRR when cash flows are updated
                        fetchIRR(portfolioData.portfolioId);
                      }}
                    />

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

            {/* Row 1: Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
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
                secondaryChange={dailyChange ? {
                  value: formatCurrency(dailyChange.value),
                  percent: dailyChange.percent,
                  label: 'daily',
                } : undefined}
              />

              <MetricCard
                title="IRR"
                value={
                  irrData?.irr !== null && irrData?.irr !== undefined
                    ? `${irrData.irr.toFixed(1)}%`
                    : irrData?.currentHoldingsIRR !== null && irrData?.currentHoldingsIRR !== undefined
                    ? `${irrData.currentHoldingsIRR.toFixed(1)}%*`
                    : '—'
                }
                iconColor="bg-purple-500"
                subtitle={
                  irrData?.irr !== null && irrData?.irr !== undefined
                    ? irrData.currentHoldingsIRR !== null && irrData.currentHoldingsIRR !== undefined
                      ? `${irrData.currentHoldingsIRR.toFixed(2)}% current holdings`
                      : 'Current holdings IRR unavailable'
                    : irrData?.irrError || 'Add cash flows to calculate IRR'
                }
              />

              <MetricCard
                title="Passive income"
                value={dividendData ? `${dividendData.averageYield.toFixed(2)}%` : '—'}
                iconColor="bg-cyan-400"
                subtitle={
                  dividendData
                    ? `${formatCurrency(dividendData.totalAnnualIncome)} annually (${dividendData.dividendPayingCount}/${dividendData.totalHoldingsCount} holdings)`
                    : 'Calculating dividend income...'
                }
              />
            </div>

            {/* Row 2: Performance Chart & Risk Signals */}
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

            {/* Row 3: Portfolio Chart & Holdings Table */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              <div className="lg:col-span-1">
                <PortfolioChart
                  holdings={portfolioData.holdings}
                  categories={portfolioData.categories}
                  viewLevel={viewLevel}
                  setViewLevel={setViewLevel}
                  selectedCategory={selectedCategory}
                  setSelectedCategory={setSelectedCategory}
                />
              </div>
              <div className="lg:col-span-2">
                <HoldingsTable
                  holdings={portfolioData.holdings}
                  categories={portfolioData.categories}
                  viewLevel={viewLevel}
                  setViewLevel={setViewLevel}
                  selectedCategory={selectedCategory}
                  setSelectedCategory={setSelectedCategory}
                />
              </div>
            </div>

            {/* Row 4: Earnings Calendar & News Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              <EarningsCalendar holdings={portfolioData.holdings} />
              <NewsPanel holdings={portfolioData.holdings} />
            </div>

            {/* Row 5: Dividend Metrics */}
            <div className="mb-8">
              <DividendMetrics
                totalValue={portfolioData.totalValue}
                dividendData={dividendData}
              />
            </div>
            </div>
          </div>

          {/* Right Side: AI Chat (1/3 width) */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 h-[calc(100vh-7rem)]">
              <AIChat portfolioContext={portfolioData} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
