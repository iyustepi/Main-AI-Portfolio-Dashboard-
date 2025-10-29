'use client';

import { DollarSign } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface DividendMetricsProps {
  totalValue: number;
  dividendData: {
    totalAnnualIncome: number;
    averageYield: number;
    monthlyIncome: number;
    dailyIncome: number;
    dividendPayingCount: number;
    totalHoldingsCount: number;
  } | null;
}

export default function DividendMetrics({ totalValue, dividendData }: DividendMetricsProps) {
  // Use real dividend data from API, fallback to zeros if not available
  const annualIncome = dividendData?.totalAnnualIncome || 0;
  const monthlyIncome = dividendData?.monthlyIncome || 0;
  const dailyIncome = dividendData?.dailyIncome || 0;
  const yieldPercent = dividendData?.averageYield || 0;
  const yetToReceive = 0; // Will be calculated from actual dividend payment schedules in future

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  // Generate projected monthly income data (evenly distributed)
  // In future: replace with actual dividend payment history from Cash_Flows table
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const monthlyData = months.map((label) => {
    return {
      label,
      projected: monthlyIncome, // Show projected monthly income
    };
  });

  return (
    <Card className="dark:bg-gray-800 dark:border-gray-700">
      <CardHeader className="flex items-center gap-2 space-y-0 py-5 sm:flex-row">
        <div className="flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-gray-700 dark:text-gray-300" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Dividend Income</h3>
        </div>
      </CardHeader>
      <CardContent className="sm:pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left summary */}
          <div className="lg:col-span-1">
            <div className="rounded-2xl p-5 bg-gradient-to-br from-gray-50 to-white dark:from-gray-900 dark:to-gray-800 border border-gray-200 dark:border-gray-700">
              <div className="text-sm text-gray-700 dark:text-gray-300 mb-1">Annual income</div>
              <div className="text-3xl font-semibold text-gray-900 dark:text-white mb-4">{formatCurrency(annualIncome)}</div>
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
                <div className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400 text-sm">
                    <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                    Monthly
                  </div>
                  <div className="text-sm text-gray-800 dark:text-gray-200 font-bold">{formatCurrency(monthlyIncome)}</div>
                </div>
                <div className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400 text-sm">
                    <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                    Daily
                  </div>
                  <div className="text-sm text-gray-800 dark:text-gray-200 font-bold">{formatCurrency(dailyIncome)}</div>
                </div>
                <div className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400 text-sm">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    Yield
                  </div>
                  <div className="text-sm text-gray-800 dark:text-gray-200 font-bold">{yieldPercent.toFixed(2)}%</div>
                </div>
                <div className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400 text-sm">
                    <span className="w-2 h-2 rounded-full bg-gray-400"></span>
                    Yet to receive
                  </div>
                  <div className="text-sm text-gray-800 dark:text-gray-200 font-bold">{formatCurrency(yetToReceive)}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right chart */}
          <div className="lg:col-span-2">
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 h-full">
              {dividendData && dividendData.totalAnnualIncome > 0 ? (
                <>
                  <div className="h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyData} barSize={24} barCategoryGap={15}>
                        <CartesianGrid vertical={false} stroke="#f3f4f6" className="dark:stroke-gray-700" />
                        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#9CA3AF', fontSize: 12 }} />
                        <YAxis tickLine={false} axisLine={false} tick={{ fill: '#9CA3AF', fontSize: 12 }} tickFormatter={(v) => `$${Math.round(v)}`} />
                        <Bar dataKey="projected" fill="#8b5cf6" radius={[8,8,0,0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <div className="flex items-center gap-4 text-xs text-gray-600 dark:text-gray-400">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded bg-purple-500"></span>
                        Projected Monthly Income
                      </div>
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      Based on current holdings & dividend yields
                    </div>
                  </div>
                </>
              ) : (
                <div className="h-[200px] flex items-center justify-center">
                  <div className="text-center text-gray-500 dark:text-gray-400">
                    <p className="text-sm mb-2">No dividend-paying holdings found</p>
                    <p className="text-xs">Add dividend stocks to see projected income</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
