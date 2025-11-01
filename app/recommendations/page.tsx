'use client';

import { useMemo, useState, useEffect } from 'react';
import { Sparkles, ThumbsUp, TrendingUp, Target, Shield, PiggyBank, BarChart3, PieChart } from 'lucide-react';
import Navbar from '@/components/Navbar';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import ChatPanel from '@/components/ChatPanel';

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
  detailTitle?: string | null;
  detail: JSX.Element;
}

interface RecommendationsData {
  runDate: string;
  status: string;
  areas: {
    next10k: { recommendation: string; actionPlan: string };
    diversify: { recommendation: string; actionPlan: string };
    investmentOpportunities: { recommendation: string; actionPlan: string };
    rebalance: { recommendation: string; actionPlan: string };
    dividendBooster: { recommendation: string; actionPlan: string };
    goalAlignment: { recommendation: string; actionPlan: string };
  };
}

export default function RecommendationsPage() {
  const [activeAreaId, setActiveAreaId] = useState<string | null>('where-to-invest-10k');
  const [recommendationsData, setRecommendationsData] = useState<RecommendationsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [portfolioId, setPortfolioId] = useState<string | null>(null);

  // Fetch portfolio data first to get the portfolioId
  useEffect(() => {
    const fetchPortfolioData = async () => {
      try {
        const response = await fetch('/api/portfolio/get');
        if (!response.ok) {
          throw new Error('Failed to fetch portfolio data');
        }
        const data = await response.json();
        setPortfolioId(data.portfolioId);
      } catch (err: any) {
        console.error('Error fetching portfolio:', err);
        setError(err.message || 'Failed to load portfolio');
      }
    };

    fetchPortfolioData();
  }, []);

  // Fetch recommendations from Airtable once we have the portfolioId
  useEffect(() => {
    if (!portfolioId) return;

    const fetchRecommendations = async () => {
      try {
        setLoading(true);
        const response = await fetch(`/api/recommendations/get?portfolioId=${portfolioId}`);

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to fetch recommendations');
        }

        const data = await response.json();
        setRecommendationsData(data.recommendations);
        setError(null);
      } catch (err: any) {
        console.error('Error fetching recommendations:', err);
        setError(err.message || 'Failed to load recommendations');
      } finally {
        setLoading(false);
      }
    };

    fetchRecommendations();
  }, [portfolioId]);

  // Extract top 3 suggested actions from action plans
  const actions: SuggestedAction[] = useMemo(() => {
    if (!recommendationsData) {
      return [
        { id: '1', title: 'Loading recommendations...', cta: '' },
        { id: '2', title: 'Loading recommendations...', cta: '' },
        { id: '3', title: 'Loading recommendations...', cta: '' },
      ];
    }

    const extractedActions: SuggestedAction[] = [];
    const areaData = [
      recommendationsData.areas.next10k,
      recommendationsData.areas.diversify,
      recommendationsData.areas.investmentOpportunities,
    ];

    areaData.forEach((area, idx) => {
      if (area.actionPlan) {
        // Try to extract first action item from action plan
        const lines = area.actionPlan.split('\n').filter(line => line.trim());
        const firstAction = lines[0] || area.recommendation.substring(0, 80) + '...';
        extractedActions.push({
          id: `${idx + 1}`,
          title: firstAction.replace(/^[-•*]\s*/, '').trim(),
          cta: 'View details',
        });
      }
    });

    return extractedActions.slice(0, 3);
  }, [recommendationsData]);

  const areas: OptimizationArea[] = useMemo(() => {
    if (!recommendationsData) {
      return [
        {
          id: 'where-to-invest-10k',
          title: "Where to invest the next $10,000",
          icon: <Target className="w-5 h-5" />,
          short: 'Loading...',
          detail: <div className="text-sm text-gray-500 dark:text-gray-400 italic">Loading recommendations...</div>,
        },
        {
          id: 'diversification',
          title: 'Improve diversification',
          icon: <PieChart className="w-5 h-5" />,
          short: 'Loading...',
          detail: <div className="text-sm text-gray-500 dark:text-gray-400 italic">Loading recommendations...</div>,
        },
        {
          id: 'cash-yield',
          title: 'Opportunities & trends for you',
          icon: <PiggyBank className="w-5 h-5" />,
          short: 'Loading...',
          detail: <div className="text-sm text-gray-500 dark:text-gray-400 italic">Loading recommendations...</div>,
        },
        {
          id: 'risk-adjustment',
          title: 'Right-size portfolio risk',
          icon: <Shield className="w-5 h-5" />,
          short: 'Loading...',
          detail: <div className="text-sm text-gray-500 dark:text-gray-400 italic">Loading recommendations...</div>,
        },
        {
          id: 'income-boost',
          title: 'Boost dividend income',
          icon: <BarChart3 className="w-5 h-5" />,
          short: 'Loading...',
          detail: <div className="text-sm text-gray-500 dark:text-gray-400 italic">Loading recommendations...</div>,
        },
        {
          id: 'rebalancing',
          title: 'Align closer to your goals',
          icon: <TrendingUp className="w-5 h-5" />,
          short: 'Loading...',
          detail: <div className="text-sm text-gray-500 dark:text-gray-400 italic">Loading recommendations...</div>,
        },
      ];
    }

    // Helper function to parse structured text with labels like "Title:", "Summary:", etc.
    const parseStructuredText = (text: string) => {
      if (!text) return [];

      const sections: { label: string; content: string }[] = [];

      // Common section labels to look for
      const labelPatterns = [
        'Title:',
        'Summary:',
        'Key Insights:',
        'Recommendation:',
        'Action Plan:',
        'Benefits:',
        'Considerations:',
        'Implementation:',
        'Next Steps:',
        'Rationale:',
        'Expected Outcome:',
      ];

      // Split by section labels
      let remainingText = text;
      let currentPos = 0;

      while (currentPos < text.length) {
        // Find the next label
        let nextLabel = null;
        let nextLabelPos = text.length;

        for (const label of labelPatterns) {
          const pos = text.indexOf(label, currentPos);
          if (pos !== -1 && pos < nextLabelPos) {
            nextLabelPos = pos;
            nextLabel = label;
          }
        }

        if (nextLabel && nextLabelPos < text.length) {
          // Extract content until the next label
          const contentStart = nextLabelPos + nextLabel.length;
          let contentEnd = text.length;

          // Find where the next label starts
          for (const label of labelPatterns) {
            const pos = text.indexOf(label, contentStart);
            if (pos !== -1 && pos < contentEnd) {
              contentEnd = pos;
            }
          }

          const content = text.substring(contentStart, contentEnd).trim();
          sections.push({ label: nextLabel.replace(':', ''), content });

          currentPos = contentEnd;
        } else {
          break;
        }
      }

      // If no sections found, return the whole text as one section
      if (sections.length === 0) {
        sections.push({ label: '', content: text });
      }

      return sections;
    };

    // Helper function to parse JSON recommendation
    const parseJsonRecommendation = (text: string) => {
      try {
        return JSON.parse(text);
      } catch (e) {
        return null;
      }
    };

    // Helper function to format recommendation content
    const formatDetail = (recommendation: string, actionPlan: string) => {
      // Try to parse as JSON first
      const jsonData = parseJsonRecommendation(recommendation);

      if (jsonData) {
        // Format JSON structure
        return (
          <div className="space-y-6">
            {/* Recommendation Content - All in one clean section */}
            <div className="space-y-5">
              {/* Summary */}
              {jsonData.summary && (
                <div>
                  <div className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    Summary
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                    {jsonData.summary}
                  </p>
                </div>
              )}

              {/* Key Insight */}
              {jsonData.keyInsight && (
                <div>
                  <div className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    Key Insight
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                    {jsonData.keyInsight}
                  </p>
                </div>
              )}

              {/* Risk Consideration */}
              {jsonData.riskConsideration && (
                <div>
                  <div className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    Risk Consideration
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                    {jsonData.riskConsideration}
                  </p>
                </div>
              )}

              {/* Supporting Factors */}
              {jsonData.supportingFactors && Array.isArray(jsonData.supportingFactors) && jsonData.supportingFactors.length > 0 && (
                <div>
                  <div className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    Supporting Factors
                  </div>
                  <div className="space-y-2">
                    {jsonData.supportingFactors.map((factor: string, idx: number) => (
                      <div key={idx} className="flex gap-2">
                        <span className="text-gray-400 dark:text-gray-500 mt-0.5">•</span>
                        <span className="flex-1 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{factor}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Investments */}
            {jsonData.investments && Array.isArray(jsonData.investments) && jsonData.investments.length > 0 && (
              <div className="mt-6">
                <div className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                  Recommended Investments
                </div>
                <div className="space-y-3">
                  {jsonData.investments.map((investment: any, idx: number) => (
                    <div key={idx} className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <div className="text-base font-semibold text-gray-900 dark:text-gray-100">{investment.ticker}</div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">{investment.companyName}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-base font-semibold text-gray-900 dark:text-gray-100">{investment.allocation}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">{investment.shares} shares @ ${investment.price}</div>
                        </div>
                      </div>
                      <div className="mb-2">
                        <div className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Reason:</div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">{investment.reason}</p>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Expected Impact:</div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">{investment.expectedImpact}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action Plan */}
            {actionPlan && (
              <div className="pt-6 mt-6 border-t border-gray-200 dark:border-gray-700">
                <div className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                  Action Plan
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{actionPlan}</p>
              </div>
            )}
          </div>
        );
      }

      // Fallback to text parsing if not JSON
      const recSections = parseStructuredText(recommendation);
      const planSections = parseStructuredText(actionPlan);

      return (
        <div className="space-y-6">
          {/* Recommendation Sections */}
          {recSections.length > 0 && (
            <div className="space-y-5">
              {recSections.map((section, idx) => (
                <div key={`rec-${idx}`}>
                  {section.label && (
                    <div className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      {section.label}
                    </div>
                  )}
                  <div className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                    {section.content.split('\n').map((line, lineIdx) => {
                      const trimmedLine = line.trim();
                      if (!trimmedLine) return null;

                      // Check if it's a bullet point
                      if (trimmedLine.startsWith('-') || trimmedLine.startsWith('•') || trimmedLine.startsWith('*')) {
                        return (
                          <div key={lineIdx} className="flex gap-2 mb-2">
                            <span className="text-gray-400 dark:text-gray-500 mt-0.5">•</span>
                            <span className="flex-1">{trimmedLine.substring(1).trim()}</span>
                          </div>
                        );
                      }

                      // Check if line starts with a bold pattern (e.g., "**Something:**")
                      const boldMatch = trimmedLine.match(/^\*\*(.+?)\*\*:?\s*(.*)$/);
                      if (boldMatch) {
                        return (
                          <div key={lineIdx} className="mb-2">
                            <span className="font-semibold text-gray-700 dark:text-gray-300">{boldMatch[1]}:</span>
                            {boldMatch[2] && <span className="ml-1">{boldMatch[2]}</span>}
                          </div>
                        );
                      }

                      // Regular paragraph
                      return (
                        <p key={lineIdx} className="mb-2 leading-relaxed">
                          {trimmedLine}
                        </p>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Action Plan Sections */}
          {actionPlan && planSections.length > 0 && (
            <div className="pt-6 mt-6 border-t border-gray-200 dark:border-gray-700">
              <div className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                Action Plan
              </div>
              <div className="space-y-4">
                {planSections.map((section, idx) => (
                  <div key={`plan-${idx}`}>
                    {section.label && section.label !== 'Action Plan' && (
                      <div className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        {section.label}
                      </div>
                    )}
                    <div className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                      {section.content.split('\n').map((line, lineIdx) => {
                        const trimmedLine = line.trim();
                        if (!trimmedLine) return null;

                        // Check if it's a numbered step
                        const numberedMatch = trimmedLine.match(/^(\d+[\.\)])\s*(.+)/);
                        if (numberedMatch) {
                          return (
                            <div key={lineIdx} className="flex gap-3 mb-2">
                              <span className="flex-shrink-0 w-5 h-5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-400 flex items-center justify-center text-xs font-medium">
                                {numberedMatch[1].replace(/[\.\)]/, '')}
                              </span>
                              <span className="flex-1">{numberedMatch[2]}</span>
                            </div>
                          );
                        }

                        // Check if it's a bullet point
                        if (trimmedLine.startsWith('-') || trimmedLine.startsWith('•') || trimmedLine.startsWith('*')) {
                          return (
                            <div key={lineIdx} className="flex gap-2 mb-2">
                              <span className="text-gray-400 dark:text-gray-500 mt-0.5">•</span>
                              <span className="flex-1">{trimmedLine.substring(1).trim()}</span>
                            </div>
                          );
                        }

                        // Regular paragraph
                        return (
                          <p key={lineIdx} className="mb-2">
                            {trimmedLine}
                          </p>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    };

    // Extract first line as short description
    const getShortDesc = (recommendation: string) => {
      const firstLine = recommendation.split('\n')[0];
      return firstLine.length > 60 ? firstLine.substring(0, 60) + '...' : firstLine;
    };

    // Extract JSON title from recommendation
    const getDetailTitle = (recommendation: string) => {
      try {
        const jsonData = JSON.parse(recommendation);
        return jsonData.title || null;
      } catch (e) {
        return null;
      }
    };

    return [
      {
        id: 'where-to-invest-10k',
        title: "Where to invest the next $10,000",
        icon: <Target className="w-5 h-5" />,
        short: getShortDesc(recommendationsData.areas.next10k.recommendation),
        detailTitle: getDetailTitle(recommendationsData.areas.next10k.recommendation),
        detail: formatDetail(
          recommendationsData.areas.next10k.recommendation,
          recommendationsData.areas.next10k.actionPlan
        ),
      },
      {
        id: 'diversification',
        title: 'Improve diversification',
        icon: <PieChart className="w-5 h-5" />,
        short: getShortDesc(recommendationsData.areas.diversify.recommendation),
        detailTitle: getDetailTitle(recommendationsData.areas.diversify.recommendation),
        detail: formatDetail(
          recommendationsData.areas.diversify.recommendation,
          recommendationsData.areas.diversify.actionPlan
        ),
      },
      {
        id: 'cash-yield',
        title: 'Opportunities & trends for you',
        icon: <PiggyBank className="w-5 h-5" />,
        short: getShortDesc(recommendationsData.areas.investmentOpportunities.recommendation),
        detailTitle: getDetailTitle(recommendationsData.areas.investmentOpportunities.recommendation),
        detail: formatDetail(
          recommendationsData.areas.investmentOpportunities.recommendation,
          recommendationsData.areas.investmentOpportunities.actionPlan
        ),
      },
      {
        id: 'risk-adjustment',
        title: 'Right-size portfolio risk',
        icon: <Shield className="w-5 h-5" />,
        short: getShortDesc(recommendationsData.areas.rebalance.recommendation),
        detailTitle: getDetailTitle(recommendationsData.areas.rebalance.recommendation),
        detail: formatDetail(
          recommendationsData.areas.rebalance.recommendation,
          recommendationsData.areas.rebalance.actionPlan
        ),
      },
      {
        id: 'income-boost',
        title: 'Boost dividend income',
        icon: <BarChart3 className="w-5 h-5" />,
        short: getShortDesc(recommendationsData.areas.dividendBooster.recommendation),
        detailTitle: getDetailTitle(recommendationsData.areas.dividendBooster.recommendation),
        detail: formatDetail(
          recommendationsData.areas.dividendBooster.recommendation,
          recommendationsData.areas.dividendBooster.actionPlan
        ),
      },
      {
        id: 'rebalancing',
        title: 'Align closer to your goals',
        icon: <TrendingUp className="w-5 h-5" />,
        short: getShortDesc(recommendationsData.areas.goalAlignment.recommendation),
        detailTitle: getDetailTitle(recommendationsData.areas.goalAlignment.recommendation),
        detail: formatDetail(
          recommendationsData.areas.goalAlignment.recommendation,
          recommendationsData.areas.goalAlignment.actionPlan
        ),
      },
    ];
  }, [recommendationsData]);

  const active = areas.find(a => a.id === activeAreaId) || null;

  return (
    <>
      <Navbar />
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="max-w-[75%] 2xl:max-w-[1600px] mx-auto px-6 py-8">
          {/* Error Message */}
          {error && (
            <div className="mb-8 rounded-xl border-2 border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 p-6">
              <div className="text-base font-semibold text-red-900 dark:text-red-100 mb-2">Error Loading Recommendations</div>
              <div className="text-sm text-red-700 dark:text-red-300">{error}</div>
            </div>
          )}

          {/* Top Suggested Actions */}
          <div className="mb-8 rounded-xl p-[2px] bg-gradient-to-r from-purple-500 via-blue-300 to-cyan-500">
            <Card className="border-0 dark:bg-gray-800">
              <CardHeader className="py-5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  <CardTitle className="text-2xl dark:text-white">Top suggested actions for this month</CardTitle>
                </div>
                <CardDescription className="dark:text-gray-400">
                  {loading
                    ? 'Loading AI recommendations...'
                    : recommendationsData
                    ? `AI-generated based on your portfolio data. Last updated: ${new Date(recommendationsData.runDate).toLocaleDateString()}`
                    : 'AI-generated based on your portfolio data. Mark Complete or Thumbs Down to improve future suggestions.'}
                </CardDescription>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {areas.map(area => (
                  <button
                    key={area.id}
                    onClick={() => setActiveAreaId(area.id)}
                    className={`text-left rounded-xl border transition-colors p-4 hover:border-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/30 ${activeAreaId === area.id ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/30' : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-700/50'}`}
                  >
                    <div className="flex items-center gap-2 text-gray-900 dark:text-gray-100">
                      <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-700 dark:text-gray-300">{area.icon}</div>
                      <div className="font-medium">{area.title}</div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Details Panel */}
              <div className="mt-8">
                {active ? (
                  <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm overflow-hidden">
                    {/* Header indicator showing selected area */}
                    <div className="bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 px-8 py-4 border-b border-gray-200 dark:border-gray-700">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-white dark:bg-gray-800 shadow-sm flex items-center justify-center text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600">
                          {active.icon}
                        </div>
                        <div>
                          <div className="font-semibold text-gray-900 dark:text-gray-100">
                            {active.detailTitle || active.title}
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* Content */}
                    <div className="p-8">
                      <div className="text-lg text-gray-700 dark:text-gray-300 leading-8">
                        {active.detail}
                      </div>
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

      {/* AI Chat Panel */}
      <ChatPanel
        portfolioContext={{
          actions,
          areas,
          activeArea: active
        }}
        type="recommendations"
      />
    </>
  );
}


