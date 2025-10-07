'use client';

import { useState } from 'react';

interface Holding {
  symbol: string;
  name: string;
  marketValue: number;
}

interface PortfolioChartProps {
  holdings: Holding[];
}

// Color palette similar to the screenshot - various shades of blue
const colorPalette = [
  '#1e3a8a', // blue-900
  '#2563eb', // blue-600
  '#3b82f6', // blue-500
  '#60a5fa', // blue-400
  '#93c5fd', // blue-300
  '#06b6d4', // cyan-500
  '#22d3ee', // cyan-400
  '#67e8f9', // cyan-300
];

export default function PortfolioChart({ holdings }: PortfolioChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const size = 300;
  const center = size / 2;
  const radius = 120;
  const strokeWidth = 45;

  // Calculate total value and allocations
  const totalValue = holdings.reduce((sum, h) => sum + h.marketValue, 0);

  // Sort holdings by value (largest first) for better visualization
  const sortedHoldings = [...holdings].sort((a, b) => b.marketValue - a.marketValue);

  // Calculate segments
  let currentAngle = -90; // Start at top
  const segments = sortedHoldings.map((holding, index) => {
    const allocation = totalValue > 0 ? (holding.marketValue / totalValue) * 100 : 0;
    const percentage = allocation / 100;
    const angle = percentage * 360;
    const segment = {
      symbol: holding.symbol,
      name: holding.name,
      value: holding.marketValue,
      percentage: allocation,
      startAngle: currentAngle,
      endAngle: currentAngle + angle,
      color: colorPalette[index % colorPalette.length],
    };
    currentAngle += angle;
    return segment;
  });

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

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 h-full flex flex-col">
      <h3 className="text-lg font-semibold text-gray-900 mb-6">Portfolio</h3>

      <div className="flex items-center justify-center relative flex-grow">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          onMouseLeave={() => setHoveredIndex(null)}
        >
          {/* Draw segments */}
          {segments.map((segment, index) => (
            <g key={index}>
              <path
                d={createArc(segment.startAngle, segment.endAngle)}
                fill="none"
                stroke={segment.color}
                strokeWidth={hoveredIndex === index ? strokeWidth + 5 : strokeWidth}
                strokeLinecap="round"
                className="transition-all duration-200 cursor-pointer"
                style={{
                  opacity: hoveredIndex === null || hoveredIndex === index ? 1 : 0.5,
                  filter: hoveredIndex === index ? 'brightness(1.1)' : 'none'
                }}
                onMouseEnter={(e) => {
                  setHoveredIndex(index);
                  const rect = e.currentTarget.getBoundingClientRect();
                  setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top });
                }}
              />
            </g>
          ))}

          {/* Center circle (white background) */}
          <circle
            cx={center}
            cy={center}
            r={radius - strokeWidth / 2 - 5}
            fill="white"
          />
        </svg>

        {/* Tooltip */}
        {hoveredIndex !== null && (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-full mb-2 pointer-events-none z-10">
            <div className="bg-gray-900 text-white px-3 py-2 rounded-lg shadow-lg text-sm whitespace-nowrap">
              <div className="font-semibold">{segments[hoveredIndex].symbol}</div>
              <div className="text-xs text-gray-300 truncate max-w-[200px]">{segments[hoveredIndex].name}</div>
              <div className="text-xs text-gray-300 mt-1">
                {formatCurrency(segments[hoveredIndex].value)} ({segments[hoveredIndex].percentage.toFixed(1)}%)
              </div>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
