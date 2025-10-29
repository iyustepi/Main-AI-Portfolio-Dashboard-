import { ArrowUp, ArrowDown, HelpCircle } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string;
  icon?: React.ReactNode;
  iconColor?: string;
  subtitle?: string;
  change?: {
    value: string;
    percent: number;
    label?: string;
  };
  secondaryChange?: {
    value: string;
    percent: number;
    label?: string;
  };
}

export default function MetricCard({
  title,
  value,
  icon,
  iconColor = 'bg-blue-500',
  subtitle,
  change,
  secondaryChange,
}: MetricCardProps) {
  const isPositive = change ? change.percent >= 0 : true;
  const isSecondaryPositive = secondaryChange ? secondaryChange.percent >= 0 : true;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        {icon && (
          <div className={`w-4 h-4 rounded ${iconColor}`}>
            {icon}
          </div>
        )}
        <span className="text-sm text-gray-600 dark:text-gray-400 font-medium">{title}</span>
        <HelpCircle className="w-4 h-4 text-gray-400 dark:text-gray-500" />
      </div>

      {/* Main Value */}
      <div className="flex items-baseline gap-3 mb-1">
        <span className="text-3xl font-semibold text-gray-800 dark:text-gray-100">{value}</span>
        {change && (
          <div className="flex items-center gap-1">
            {isPositive ? (
              <ArrowUp className="w-4 h-4 text-green-500" />
            ) : (
              <ArrowDown className="w-4 h-4 text-red-500" />
            )}
            <span className={`text-sm font-medium ${isPositive ? 'text-green-500' : 'text-red-500'}`}>
              {change.percent > 0 ? '+' : ''}{change.percent.toFixed(1)}%
            </span>
          </div>
        )}
      </div>

      {/* Subtitle */}
      {subtitle && (
        <div className="text-sm text-gray-400 dark:text-gray-500 mb-2">{subtitle}</div>
      )}

      {/* Change Details */}
      {change && change.label && (
        <div className="text-sm">
          <span className={isPositive ? 'text-green-500 dark:text-green-400' : 'text-red-500 dark:text-red-400'}>
            {change.value}
          </span>
          <span className="text-gray-400 dark:text-gray-500 ml-1">{change.label}</span>
        </div>
      )}

      {/* Secondary Change */}
      {secondaryChange && (
        <div className="text-sm flex items-center gap-1">
          <span className={isSecondaryPositive ? 'text-green-500 dark:text-green-400' : 'text-red-500 dark:text-red-400'}>
            {secondaryChange.value}
          </span>
          {secondaryChange.percent !== 0 && (
            <>
              {isSecondaryPositive ? (
                <ArrowDown className="w-3 h-3 text-red-500 dark:text-red-400 rotate-180" />
              ) : (
                <ArrowDown className="w-3 h-3 text-red-500 dark:text-red-400" />
              )}
              <span className={isSecondaryPositive ? 'text-red-500 dark:text-red-400' : 'text-red-500 dark:text-red-400'}>
                {Math.abs(secondaryChange.percent).toFixed(2)}%
              </span>
            </>
          )}
          {secondaryChange.label && (
            <span className="text-gray-400 dark:text-gray-500 ml-1">{secondaryChange.label}</span>
          )}
        </div>
      )}
    </div>
  );
}
