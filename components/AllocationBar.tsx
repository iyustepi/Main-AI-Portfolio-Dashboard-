interface AllocationBarProps {
  percentage: number;
  currentPercentage?: number;
  color?: string;
}

export default function AllocationBar({
  percentage,
  currentPercentage,
  color = 'bg-purple-500',
}: AllocationBarProps) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 flex items-center gap-2">
        <span className="text-sm font-medium text-gray-900 min-w-[3rem]">
          {percentage.toFixed(2)}%
        </span>
        <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={`h-full ${color} rounded-full transition-all duration-300`}
            style={{ width: `${Math.min(percentage, 100)}%` }}
          />
        </div>
      </div>
      {currentPercentage !== undefined && (
        <span className="text-xs text-gray-400 min-w-[2rem] text-right">
          {currentPercentage.toFixed(0)}%
        </span>
      )}
    </div>
  );
}
