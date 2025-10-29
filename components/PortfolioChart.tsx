'use client';

import { useState, useEffect, useRef } from 'react';
import { ChevronLeft } from 'lucide-react';

interface Holding {
  symbol: string;
  name: string;
  marketValue: number;
  category: string;
}

interface Category {
  name: string;
  value: number;
  invested: number;
  gain: number;
  gainPercent: number;
  allocation: number;
  itemCount: number;
  holdings: Holding[];
}

interface PortfolioChartProps {
  holdings: Holding[];
  categories: Category[];
  viewLevel: 'categories' | 'holdings';
  setViewLevel: (level: 'categories' | 'holdings') => void;
  selectedCategory: string | null;
  setSelectedCategory: (category: string | null) => void;
}

// Category color mapping with icons
export const categoryConfig: Record<string, { colors: string[]; icon: string; label: string }> = {
  'Stocks': { colors: ['#3b82f6', '#2563eb', '#1e40af', '#1e3a8a'], icon: '📊', label: 'Stocks' },
  'Funds': { colors: ['#8b5cf6', '#7c3aed', '#6d28d9', '#5b21b6'], icon: '🏦', label: 'Funds' },
  'Cash': { colors: ['#06b6d4', '#0891b2', '#0e7490', '#155e75'], icon: '💰', label: 'Cash' },
  'Bonds': { colors: ['#10b981', '#059669', '#047857', '#065f46'], icon: '📜', label: 'Bonds' },
  'Bank Deposits': { colors: ['#3b82f6', '#2563eb', '#1d4ed8', '#1e40af'], icon: '🏦', label: 'Bank Deposits' },
  'Cryptocurrency': { colors: ['#f59e0b', '#d97706', '#b45309', '#92400e'], icon: '₿', label: 'Cryptocurrency' },
  'Derivative': { colors: ['#ef4444', '#dc2626', '#b91c1c', '#991b1b'], icon: '📈', label: 'Derivative' },
  'Commodities': { colors: ['#f97316', '#ea580c', '#c2410c', '#9a3412'], icon: '🪙', label: 'Commodities' },
  'Financials': { colors: ['#14b8a6', '#0d9488', '#0f766e', '#115e59'], icon: '🏛️', label: 'Financials' },
  'Real Estate': { colors: ['#ec4899', '#db2777', '#be185d', '#9f1239'], icon: '🏠', label: 'Real Estate' },
  'Crypto': { colors: ['#eab308', '#ca8a04', '#a16207', '#854d0e'], icon: '₿', label: 'Crypto' },
  'Other': { colors: ['#6b7280', '#4b5563', '#374151', '#1f2937'], icon: '📁', label: 'Other' },
};

export default function PortfolioChart({
  holdings,
  categories,
  viewLevel,
  setViewLevel,
  selectedCategory,
  setSelectedCategory,
}: PortfolioChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [animationProgress, setAnimationProgress] = useState(1);
  const animationRef = useRef<number>();

  const size = 300;
  const center = size / 2;
  const radius = 120;
  const strokeWidth = 45;
  const gapDegrees = 2; // Gap between segments (visual separation)

  // Disable animation - set to 1 (complete)
  useEffect(() => {
    setAnimationProgress(1);
  }, [viewLevel, selectedCategory]);

  // Get current view data
  const getCurrentViewData = () => {
    if (viewLevel === 'categories') {
      return categories.map(cat => ({
        name: cat.name,
        displayName: cat.name,
        value: cat.value,
        percentage: cat.allocation,
        itemCount: cat.itemCount,
        gain: cat.gain,
        gainPercent: cat.gainPercent,
        invested: cat.invested,
        icon: categoryConfig[cat.name]?.icon || '📁',
      }));
    } else {
      // Holdings view - filter by selected category
      const category = categories.find(c => c.name === selectedCategory);
      if (!category) return [];

      const categoryHoldings = category.holdings;
      const categoryTotal = category.value;

      return categoryHoldings
        .sort((a, b) => b.marketValue - a.marketValue)
        .map(holding => ({
          name: holding.symbol,
          displayName: holding.name,
          value: holding.marketValue,
          percentage: categoryTotal > 0 ? (holding.marketValue / categoryTotal) * 100 : 0,
        }));
    }
  };

  const data = getCurrentViewData();

  // Calculate segments with small gaps for visual separation
  let currentAngle = -90; // Start at top
  const segments = data.map((item, index) => {
    const percentage = item.percentage / 100;
    const angle = percentage * 360;

    // Add small gap for visual separation (white space between segments)
    const segmentAngle = Math.max(angle - gapDegrees, 0.5); // Minimum 0.5 degree

    const segment = {
      ...item,
      startAngle: currentAngle,
      endAngle: currentAngle + segmentAngle,
      color: getSegmentColor(item.name, index),
      actualPercentage: percentage * 100, // Store original percentage
    };

    currentAngle += angle; // Move by full angle (including gap)
    return segment;
  });

  // Get color for segment based on view level
  function getSegmentColor(name: string, index: number): string {
    if (viewLevel === 'categories') {
      // Use primary color for each category
      const config = categoryConfig[name] || categoryConfig['Other'];
      return config.colors[0];
    } else {
      // Use shades of parent category color for holdings
      const config = categoryConfig[selectedCategory || 'Other'] || categoryConfig['Other'];
      return config.colors[index % config.colors.length];
    }
  }

  // Function to create SVG arc path
  const createArc = (startAngle: number, endAngle: number) => {
    const start = polarToCartesian(center, center, radius, endAngle);
    const end = polarToCartesian(center, center, radius, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
    return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
  };

  function polarToCartesian(centerX: number, centerY: number, radius: number, angleInDegrees: number) {
    const angleInRadians = (angleInDegrees * Math.PI) / 180.0;
    return {
      x: centerX + radius * Math.cos(angleInRadians),
      y: centerY + radius * Math.sin(angleInRadians),
    };
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const handleSegmentClick = (item: any, index: number) => {
    if (viewLevel === 'categories') {
      setSelectedCategory(item.name);
      setViewLevel('holdings');
      setHoveredIndex(null);
    }
  };

  const handleBackClick = () => {
    setViewLevel('categories');
    setSelectedCategory(null);
    setHoveredIndex(null);
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 h-full flex flex-col">
      {/* Header with breadcrumb and back button */}
      <div className="mb-6">
        {viewLevel === 'categories' ? (
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Portfolio</h3>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={handleBackClick}
              className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>
            <div className="text-sm text-gray-400 dark:text-gray-500">/</div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              {categoryConfig[selectedCategory || '']?.icon || '📁'}
              {selectedCategory}
            </h3>
          </div>
        )}
      </div>

      <div className="flex items-center justify-center relative flex-grow">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          onMouseLeave={() => setHoveredIndex(null)}
        >
          {/* Background circle for gap effect */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="#f9fafb"
            strokeWidth={strokeWidth}
            className="dark:stroke-gray-900"
          />

          {/* Draw segments */}
          {segments.map((segment, index) => (
            <g key={index}>
              <path
                d={createArc(segment.startAngle, segment.endAngle)}
                fill="none"
                stroke={segment.color}
                strokeWidth={hoveredIndex === index ? strokeWidth + 5 : strokeWidth}
                strokeLinecap="butt"
                className="transition-all duration-200 cursor-pointer"
                style={{
                  opacity: hoveredIndex === null || hoveredIndex === index ? 1 : 0.5,
                  filter: hoveredIndex === index ? 'brightness(1.1)' : 'none'
                }}
                onMouseEnter={() => setHoveredIndex(index)}
                onClick={() => handleSegmentClick(segment, index)}
              />
            </g>
          ))}

          {/* Center circle (white background) */}
          <circle
            cx={center}
            cy={center}
            r={radius - strokeWidth / 2 - 5}
            className="fill-white dark:fill-gray-800"
          />
        </svg>

        {/* Tooltip */}
        {hoveredIndex !== null && segments[hoveredIndex] && (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-full mb-2 pointer-events-none z-10">
            <div className="bg-gray-900 text-white px-3 py-2 rounded-lg shadow-lg text-sm whitespace-nowrap">
              {viewLevel === 'categories' ? (
                <>
                  <div className="font-semibold flex items-center gap-2">
                    {segments[hoveredIndex].icon}
                    {segments[hoveredIndex].name}
                  </div>
                  <div className="text-xs text-gray-300 mt-1">
                    {formatCurrency(segments[hoveredIndex].value)} / {formatCurrency(segments[hoveredIndex].invested)}
                  </div>
                  <div className="flex items-center gap-2 text-xs mt-1">
                    <span className={segments[hoveredIndex].gainPercent >= 0 ? 'text-green-400' : 'text-red-400'}>
                      {segments[hoveredIndex].gainPercent >= 0 ? '+' : ''}{segments[hoveredIndex].gainPercent.toFixed(2)}%
                    </span>
                    <span className="text-gray-400">•</span>
                    <span className="text-gray-300">{segments[hoveredIndex].percentage.toFixed(1)}% allocation</span>
                  </div>
                  <div className="text-xs text-gray-400 mt-1">
                    {segments[hoveredIndex].itemCount} {segments[hoveredIndex].itemCount === 1 ? 'item' : 'items'}
                  </div>
                </>
              ) : (
                <>
                  <div className="font-semibold">{segments[hoveredIndex].name}</div>
                  <div className="text-xs text-gray-300 truncate max-w-[200px]">{segments[hoveredIndex].displayName}</div>
                  <div className="text-xs text-gray-300 mt-1">
                    {formatCurrency(segments[hoveredIndex].value)} ({segments[hoveredIndex].percentage.toFixed(1)}%)
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
