'use client';

import { useMemo, useState } from 'react';
import { Sparkles, ThumbsUp, TrendingUp, Target, Shield, PiggyBank, BarChart3, PieChart, Coins, LineChart } from 'lucide-react';
import Navbar from '@/components/Navbar';
import AIChat from '@/components/AIChat';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

interface SuggestedAction {
  id: string;
  title: string;
  cta?: string;
}

interface OptimizationArea {
  id: string;
  title: string;
  icon: JSX.Element;
  short: string;
  detail: JSX.Element;
}

export default function RecommendationAIPage() {
  const [activeAreaId, setActiveAreaId] = useState<string | null>('where-to-invest-10k');

  const actions: SuggestedAction[] = useMemo(() => ([
    { id: '1', title: 'Rebalance overweight positions to target allocation', cta: 'Rebalance' },
    { id: '2', title: 'Increase allocation to investment-grade bonds for stability', cta: 'Adjust allocation' },
    { id: '3', title: 'Consolidate duplicate ETFs with overlapping exposure', cta: 'Review overlap' },
  ]), []);

  const areas: OptimizationArea[] = useMemo(() => ([
    {
      id: 'where-to-invest-10k',
      title: "Where to invest the next $10,000",
      icon: <Target className="w-5 h-5" />,
      short: 'Personalized split across stocks, bonds, and alternatives',
      detail: (
        <div className="space-y-3">
          <div className="text-sm text-gray-700">Recommended allocation</div>
          <ul className="text-sm text-gray-600 list-disc pl-5 space-y-1">
            <li>40% to diversified equity ETF (broad market)</li>
            <li>30% to investment-grade bond ETF</li>
            <li>20% to factor tilt (quality/low-vol)</li>
            <li>10% to cash/short-term T-Bills for liquidity</li>
          </ul>
        </div>
      ),
    },
    {
      id: 'fee-optimization',
      title: 'Reduce fees and expense ratios',
      icon: <Coins className="w-5 h-5" />,
      short: 'Swap high-fee funds for low-cost equivalents',
      detail: (
        <div className="text-sm text-gray-700">Estimated savings: $180/year by switching two funds to lower-cost ETFs.</div>
      ),
    },
    {
      id: 'diversification',
      title: 'Improve diversification',
      icon: <PieChart className="w-5 h-5" />,
      short: 'Reduce concentration and overlap',
      detail: (
        <div className="text-sm text-gray-700">Top holding &gt; 20%. Consider trimming to 12–15% and reallocating to underrepresented sectors.</div>
      ),
    },
    {
      id: 'cash-yield',
      title: 'Opportunities & trends for you',
      icon: <PiggyBank className="w-5 h-5" />,
      short: 'Current market ideas tailored to your holdings and risk',
      detail: (
        <div className="space-y-2 text-sm text-gray-700">
          <div>Based on your mix, consider:</div>
          <ul className="list-disc pl-5 space-y-1">
            <li>Short-duration treasuries as a defensive yield enhancer</li>
            <li>Quality tilt ETFs to reduce drawdown risk</li>
            <li>Gradual DCA into underweight sectors with improving momentum</li>
          </ul>
          <div className="text-xs text-gray-500">These ideas are informational and not investment advice.</div>
        </div>
      ),
    },
    {
      id: 'risk-adjustment',
      title: 'Right-size portfolio risk',
      icon: <Shield className="w-5 h-5" />,
      short: 'Align volatility with your risk tolerance',
      detail: (
        <div className="text-sm text-gray-700">Reduce beta by increasing bond allocation by 5–10% and adding low-volatility equity exposure.</div>
      ),
    },
    {
      id: 'income-boost',
      title: 'Boost dividend income',
      icon: <BarChart3 className="w-5 h-5" />,
      short: 'Raise portfolio yield responsibly',
      detail: (
        <div className="text-sm text-gray-700">Introduce a 10–15% allocation to dividend-growth ETFs while keeping sector balance.</div>
      ),
    },
    {
      id: 'tax-efficiency',
      title: 'Improve tax efficiency',
      icon: <LineChart className="w-5 h-5" />,
      short: 'Asset location and harvesting opportunities',
      detail: (
        <div className="text-sm text-gray-700">Place bonds in tax-advantaged accounts; use TLH rules to harvest up to $3k in losses if available.</div>
      ),
    },
    {
      id: 'rebalancing',
      title: 'Align closer to your goals',
      icon: <TrendingUp className="w-5 h-5" />,
      short: 'Translate your objectives into target allocation and guardrails',
      detail: (
        <div className="space-y-2 text-sm text-gray-700">
          <div>Suggested policy:</div>
          <ul className="list-disc pl-5 space-y-1">
            <li>Define target weights by risk/return goals (e.g., 60/40)</li>
            <li>Apply 5/25 rebalancing bands to control drift</li>
            <li>Review quarterly or on &gt;3% absolute drift in any sleeve</li>
          </ul>
        </div>
      ),
    },
  ]), []);

  const active = areas.find(a => a.id === activeAreaId) || null;

  return (
    <>
      <Navbar />
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 px-6 py-8">
          {/* Left Side: Recommendations Content (2/3 width) */}
          <div className="lg:col-span-2">
            <div className="max-w-full">
              {/* Top Suggested Actions */}
              <div className="mb-8 rounded-xl p-[2px] bg-gradient-to-r from-purple-500 via-blue-300 to-cyan-500">
                <Card className="border-0 dark:bg-gray-800">
                  <CardHeader className="py-5">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                      <CardTitle className="text-2xl dark:text-white">Top suggested actions for this month</CardTitle>
                    </div>
                    <CardDescription className="dark:text-gray-400">AI-generated based on your portfolio data. Mark Complete or Thumbs Down to improve future suggestions.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {actions.map((a, idx) => (
                        <div key={a.id} className="flex items-center justify-between bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-xl px-4 py-3">
                          <div className="flex items-center gap-4">
                            <div className="w-6 h-6 rounded-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 flex items-center justify-center text-xs text-gray-500 dark:text-gray-400">{idx + 1}</div>
                            <div className="text-sm font-medium text-gray-800 dark:text-gray-200">{a.title}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            {a.cta && (
                              <button className="px-3 py-1.5 text-xs rounded-lg bg-purple-600 text-white hover:bg-purple-700">{a.cta}</button>
                            )}
                            <button className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-green-600" title="Complete">
                              <ThumbsUp className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Optimization Areas */}
              <Card className="dark:bg-gray-800 dark:border-gray-700">
                <CardHeader className="py-5">
                  <CardTitle className="text-2xl dark:text-white">Optimization areas</CardTitle>
                  <CardDescription className="dark:text-gray-400">Explore targeted improvements. Click a tile to view details below without leaving the page.</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {areas.map(area => (
                      <button
                        key={area.id}
                        onClick={() => setActiveAreaId(area.id)}
                        className={`text-left rounded-xl border transition-colors p-4 hover:border-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/30 ${activeAreaId === area.id ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/30' : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-700/50'}`}
                      >
                        <div className="flex items-center gap-2 mb-1 text-gray-900 dark:text-gray-100">
                          <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-700 dark:text-gray-300">{area.icon}</div>
                          <div className="font-medium text-sm">{area.title}</div>
                        </div>
                        <div className="text-xs text-gray-600 dark:text-gray-400">{area.short}</div>
                      </button>
                    ))}
                  </div>

                  {/* Details Panel */}
                  <div className="mt-8">
                    {active ? (
                      <div className="rounded-2xl border-2 border-purple-200 dark:border-purple-800 bg-purple-50/40 dark:bg-purple-900/20 p-6 shadow-sm">
                        <div className="text-base font-semibold text-gray-900 dark:text-white mb-3">{active.title}</div>
                        <div className="text-sm text-gray-700 dark:text-gray-300 leading-6">
                          {active.detail}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-8 text-sm text-gray-500 dark:text-gray-400 text-center">
                        Select an optimization area to see details here.
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Right Side: AI Chat (1/3 width) */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 h-[calc(100vh-7rem)]">
              <AIChat portfolioContext={{ recommendations: areas }} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
