'use client';

interface CategoryData {
  name: string;
  value: number;
  allocation: number;
}

interface PortfolioChartProps {
  categories: CategoryData[];
}

const categoryColors: Record<string, string> = {
  Funds: '#06B6D4', // cyan-500
  Stocks: '#3B82F6', // blue-500
  Cash: '#A855F7', // purple-500
  Commodities: '#9333EA', // purple-600
  Financials: '#22D3EE', // cyan-400
};

export default function PortfolioChart({ categories }: PortfolioChartProps) {
  const size = 300;
  const center = size / 2;
  const radius = 120;
  const strokeWidth = 40;

  // Calculate segments
  let currentAngle = -90; // Start at top
  const segments = categories.map((category) => {
    const percentage = category.allocation / 100;
    const angle = percentage * 360;
    const segment = {
      name: category.name,
      percentage: category.allocation,
      startAngle: currentAngle,
      endAngle: currentAngle + angle,
      color: categoryColors[category.name] || '#6B7280',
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

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-6">Portfolio</h3>

      <div className="flex items-center justify-center">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {/* Draw segments */}
          {segments.map((segment, index) => (
            <path
              key={index}
              d={createArc(segment.startAngle, segment.endAngle)}
              fill="none"
              stroke={segment.color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              className="transition-all duration-300 hover:opacity-80"
            />
          ))}

          {/* Center circle (white background) */}
          <circle
            cx={center}
            cy={center}
            r={radius - strokeWidth / 2 - 5}
            fill="white"
          />
        </svg>
      </div>

      {/* Legend */}
      <div className="mt-6 space-y-2">
        {categories.map((category) => (
          <div key={category.name} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: categoryColors[category.name] || '#6B7280' }}
              />
              <span className="text-sm text-gray-600">{category.name}</span>
            </div>
            <span className="text-sm font-medium text-gray-900">
              {category.allocation.toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
