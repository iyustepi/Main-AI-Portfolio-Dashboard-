'use client';

import { useEffect, useState } from 'react';
import { Newspaper, ExternalLink, TrendingUp, TrendingDown } from 'lucide-react';

interface NewsArticle {
  title: string;
  url: string;
  source: string;
  timeAgo: string;
  publishedAt: string;
  summary: string;
  sentiment: number;
  relevantTickers: string[];
}

interface NewsPanelProps {
  holdings: Array<{ symbol: string }>;
}

export default function NewsPanel({ holdings }: NewsPanelProps) {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchNews();
  }, [holdings]);

  const fetchNews = async () => {
    try {
      if (!holdings || holdings.length === 0) {
        setLoading(false);
        return;
      }

      // Filter out non-securities like Real Estate, Cash
      const securities = holdings.filter(h => /^[A-Z0-9.-]+$/i.test(h.symbol));
      const symbols = securities.map(h => h.symbol);

      const response = await fetch('/api/news/portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols }),
      });

      if (!response.ok) {
        const data = await response.json();
        if (response.status === 429) {
          setError('News API rate limited. Please try again later.');
        } else {
          throw new Error(data.error || 'Failed to fetch news');
        }
        return;
      }

      const data = await response.json();
      setArticles(data.articles || []);
      setError(null);
    } catch (error: any) {
      console.error('Error fetching news:', error);
      setError(error.message || 'Failed to load news');
    } finally {
      setLoading(false);
    }
  };

  const getSentimentColor = (sentiment: number) => {
    if (sentiment > 0.15) return 'text-green-500';
    if (sentiment < -0.15) return 'text-red-500';
    return 'text-gray-400';
  };

  const getSentimentIcon = (sentiment: number) => {
    if (sentiment > 0.15) return <TrendingUp className="w-4 h-4" />;
    if (sentiment < -0.15) return <TrendingDown className="w-4 h-4" />;
    return null;
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                <div className="h-3 bg-gray-100 rounded w-full"></div>
                <div className="h-3 bg-gray-100 rounded w-1/4"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
      <div className="flex items-center gap-2 mb-6">
        <Newspaper className="w-5 h-5 text-gray-700" />
        <h3 className="text-lg font-semibold text-gray-900">Latest News</h3>
      </div>

      {error ? (
        <div className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-lg p-4">
          {error}
        </div>
      ) : articles.length === 0 ? (
        <p className="text-sm text-gray-400 italic text-center py-8">No recent news available</p>
      ) : (
        <div className="space-y-4 max-h-[500px] overflow-y-auto">
          {articles.map((article, index) => (
            <a
              key={index}
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block group hover:bg-gray-50 p-3 rounded-lg transition-colors border border-transparent hover:border-gray-200"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-gray-900 text-sm line-clamp-2 group-hover:text-purple-600 transition-colors">
                    {article.title}
                  </h4>
                  <p className="text-xs text-gray-500 mt-1 line-clamp-2">{article.summary}</p>
                  <div className="flex items-center gap-3 mt-2">
                    <span className="text-xs font-medium text-gray-600">{article.source}</span>
                    <span className="text-xs text-gray-400">{article.timeAgo}</span>
                    {article.relevantTickers.length > 0 && (
                      <div className="flex items-center gap-1">
                        {article.relevantTickers.slice(0, 3).map((ticker, idx) => (
                          <span
                            key={idx}
                            className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded"
                          >
                            {ticker}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {article.sentiment !== undefined && (
                    <div className={`${getSentimentColor(article.sentiment)}`}>
                      {getSentimentIcon(article.sentiment)}
                    </div>
                  )}
                  <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-purple-600" />
                </div>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
