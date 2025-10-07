import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

interface NewsArticle {
  title: string;
  url: string;
  time_published: string;
  authors: string[];
  summary: string;
  source: string;
  category_within_source: string;
  sentiment_score: number;
  ticker_sentiment: Array<{ ticker: string; relevance_score: string }>;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { symbols } = body as { symbols: string[] };

    if (!Array.isArray(symbols) || symbols.length === 0) {
      return NextResponse.json({ error: 'Symbols array required' }, { status: 400 });
    }

    const alphaKey = process.env.ALPHAVANTAGE_API_KEY;

    if (!alphaKey) {
      return NextResponse.json({ error: 'Alpha Vantage API key not configured' }, { status: 500 });
    }

    // Alpha Vantage News API - fetch news for the portfolio symbols
    // Take top 3-5 symbols to avoid overwhelming the API
    const topSymbols = symbols.slice(0, 5).join(',');

    const url = `https://www.alphavantage.co/query?function=NEWS_SENTIMENT&tickers=${topSymbols}&limit=10&apikey=${alphaKey}`;

    const response = await fetch(url);

    if (!response.ok) {
      const text = await response.text();
      console.error('Alpha Vantage News API failed:', { status: response.status, body: text });
      return NextResponse.json({ error: 'Failed to fetch news' }, { status: 502 });
    }

    const data = await response.json();

    // Check for rate limiting
    if (data?.Note || data?.Information) {
      console.warn('Alpha Vantage rate limit or info:', data.Note || data.Information);
      return NextResponse.json(
        { error: 'News API rate limited', note: data.Note || data.Information },
        { status: 429 }
      );
    }

    const articles = data?.feed || [];

    // Transform and filter articles
    const formattedArticles = articles.slice(0, 10).map((article: NewsArticle) => {
      // Parse time_published (format: 20240115T153000)
      const timeStr = article.time_published;
      const year = timeStr.substring(0, 4);
      const month = timeStr.substring(4, 6);
      const day = timeStr.substring(6, 8);
      const hour = timeStr.substring(9, 11);
      const minute = timeStr.substring(11, 13);

      const publishedDate = new Date(`${year}-${month}-${day}T${hour}:${minute}:00`);
      const now = new Date();
      const diffMs = now.getTime() - publishedDate.getTime();
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffMinutes = Math.floor(diffMs / (1000 * 60));

      let timeAgo = '';
      if (diffMinutes < 60) {
        timeAgo = `${diffMinutes}m ago`;
      } else if (diffHours < 24) {
        timeAgo = `${diffHours}h ago`;
      } else {
        const diffDays = Math.floor(diffHours / 24);
        timeAgo = `${diffDays}d ago`;
      }

      return {
        title: article.title,
        url: article.url,
        source: article.source,
        timeAgo,
        publishedAt: publishedDate.toISOString(),
        summary: article.summary?.substring(0, 150) + '...' || '',
        sentiment: article.sentiment_score,
        relevantTickers: article.ticker_sentiment?.map(ts => ts.ticker) || [],
      };
    });

    return NextResponse.json({ articles: formattedArticles });
  } catch (error: any) {
    console.error('Portfolio news error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to fetch portfolio news' }, { status: 500 });
  }
}
