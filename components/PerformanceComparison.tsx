'use client';

import * as React from 'react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ArrowUp, ArrowDown } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';

interface PerformanceComparisonProps {
  totalProfitPercent: number;
}

interface PerformanceData {
  portfolioReturn: number;
  sp500Return: number;
  chartData: Array<{ date: string; portfolio: number; sp500: number }>;
  days: number;
}

const chartConfig = {
  portfolio: {
    label: 'Your Portfolio',
    color: 'hsl(217, 91%, 60%)', // blue-500
  },
  sp500: {
    label: 'S&P 500',
    color: 'hsl(25, 95%, 53%)', // orange-500
  },
} satisfies ChartConfig;

export default function PerformanceComparison({ totalProfitPercent }: PerformanceComparisonProps) {
  const [timeRange, setTimeRange] = React.useState('90d');
  const [performanceData, setPerformanceData] = React.useState<PerformanceData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Fetch performance data when timeRange changes
  React.useEffect(() => {
    const fetchPerformance = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/portfolio/performance?timeRange=${timeRange}`);
        if (!response.ok) {
          throw new Error('Failed to fetch performance data');
        }
        const data = await response.json();
        setPerformanceData(data);
      } catch (err) {
        console.error('Error fetching performance:', err);
        setError('Unable to load performance data');
      } finally {
        setLoading(false);
      }
    };

    fetchPerformance();
  }, [timeRange]);

  const currentPortfolioReturn = performanceData?.portfolioReturn || 0;
  const currentSp500Return = performanceData?.sp500Return || 0;
  const chartData = performanceData?.chartData || [];

  const outperformance = currentPortfolioReturn - currentSp500Return;
  const isOutperforming = outperformance > 0;

  const timeRangeOptions = [
    { value: '7d', label: '7d' },
    { value: '30d', label: '1m' },
    { value: '90d', label: '3m' },
    { value: '180d', label: '6m' },
    { value: 'ytd', label: 'YTD' },
    { value: '365d', label: '1y' },
    { value: '1825d', label: '5y' },
  ];

  if (loading) {
    return (
      <Card>
        <CardHeader className="flex items-center gap-2 space-y-0 border-b py-5 sm:flex-row">
          <div className="grid flex-1 gap-1 text-center sm:text-left">
            <CardTitle>Performance vs S&P 500</CardTitle>
            <CardDescription>
              Comparing your portfolio returns to the market benchmark
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
          <div className="flex items-center justify-center h-[350px]">
            <div className="text-gray-500">Loading performance data...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader className="flex items-center gap-2 space-y-0 border-b py-5 sm:flex-row">
          <div className="grid flex-1 gap-1 text-center sm:text-left">
            <CardTitle>Performance vs S&P 500</CardTitle>
            <CardDescription>
              Comparing your portfolio returns to the market benchmark
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
          <div className="flex items-center justify-center h-[350px]">
            <div className="text-red-500">{error}</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex items-center gap-2 space-y-0 border-b py-5 sm:flex-row">
        <div className="grid flex-1 gap-1 text-center sm:text-left">
          <CardTitle>Performance vs S&P 500</CardTitle>
          <CardDescription>
            Comparing your portfolio returns to the market benchmark
          </CardDescription>
        </div>
        <div className="flex items-center gap-2 sm:ml-auto">
          {timeRangeOptions.map((option) => (
            <button
              key={option.value}
              onClick={() => setTimeRange(option.value)}
              className={`w-12 h-12 text-xs font-medium rounded-full transition-colors flex items-center justify-center ${
                timeRange === option.value
                  ? 'bg-gray-200 text-purple-600'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        {/* Performance Summary */}
        <div className="grid grid-cols-3 gap-4 mb-6 px-4">
          <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
            <div className="text-xs text-gray-600 mb-1">Your Portfolio</div>
            <div className="flex items-center gap-2">
              <div className="text-lg font-bold text-gray-900">
                {currentPortfolioReturn > 0 ? '+' : ''}{currentPortfolioReturn.toFixed(1)}%
              </div>
              {currentPortfolioReturn > 0 ? (
                <ArrowUp className="w-4 h-4 text-green-500" />
              ) : (
                <ArrowDown className="w-4 h-4 text-red-500" />
              )}
            </div>
          </div>

          <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
            <div className="text-xs text-gray-600 mb-1">S&P 500</div>
            <div className="flex items-center gap-2">
              <div className="text-lg font-bold text-gray-900">
                {currentSp500Return > 0 ? '+' : ''}{currentSp500Return.toFixed(1)}%
              </div>
              {currentSp500Return > 0 ? (
                <ArrowUp className="w-4 h-4 text-green-500" />
              ) : (
                <ArrowDown className="w-4 h-4 text-red-500" />
              )}
            </div>
          </div>

          <div className={`rounded-lg p-3 border ${
            isOutperforming
              ? 'bg-green-50 border-green-100'
              : 'bg-red-50 border-red-100'
          }`}>
            <div className="text-xs text-gray-600 mb-1">Difference</div>
            <div className="flex flex-col">
              <div className={`text-lg font-bold ${isOutperforming ? 'text-green-600' : 'text-red-600'}`}>
                {outperformance > 0 ? '+' : ''}{outperformance.toFixed(1)}%
              </div>
              <span className={`text-xs ${isOutperforming ? 'text-green-600' : 'text-red-600'}`}>
                {isOutperforming ? 'Outperforming' : 'Underperforming'}
              </span>
            </div>
          </div>
        </div>

        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-[250px] w-full"
        >
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="fillPortfolio" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-portfolio)"
                  stopOpacity={0.3}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-portfolio)"
                  stopOpacity={0.05}
                />
              </linearGradient>
              <linearGradient id="fillSP500" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-sp500)"
                  stopOpacity={0.8}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-sp500)"
                  stopOpacity={0.1}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={32}
              tickFormatter={(value) => {
                const date = new Date(value);
                return date.toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                });
              }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={(value) => `${value.toFixed(0)}`}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(value: any) => {
                    return new Date(value).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    });
                  }}
                  formatter={(value: any) => `${Number(value).toFixed(2)}%`}
                  indicator="dot"
                />
              }
            />
            <Area
              dataKey="portfolio"
              type="natural"
              fill="url(#fillPortfolio)"
              stroke="var(--color-portfolio)"
              strokeWidth={2.5}
              stackId="a"
            />
            <Area
              dataKey="sp500"
              type="natural"
              fill="none"
              stroke="var(--color-sp500)"
              strokeWidth={2}
              stackId="b"
            />
            <ChartLegend />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
