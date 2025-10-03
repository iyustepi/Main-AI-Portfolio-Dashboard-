'use client';

import { ChevronDown } from 'lucide-react';

interface Portfolio {
  id: string;
  name: string;
}

interface PortfolioSelectorProps {
  portfolios: Portfolio[];
  selectedPortfolioId: string;
  onSelect: (portfolioId: string) => void;
}

export default function PortfolioSelector({
  portfolios,
  selectedPortfolioId,
  onSelect,
}: PortfolioSelectorProps) {
  const selectedPortfolio = portfolios.find(p => p.id === selectedPortfolioId);

  if (portfolios.length <= 1) {
    // Don't show dropdown if there's only one portfolio
    return (
      <h1 className="text-3xl font-bold text-gray-900">
        {selectedPortfolio?.name || 'My Portfolio'}
      </h1>
    );
  }

  return (
    <div className="relative">
      <button
        className="flex items-center gap-2 text-3xl font-bold text-gray-900 hover:text-gray-700 transition-colors"
        onClick={() => {
          // For now, just show the first portfolio
          // In a full implementation, this would show a dropdown
        }}
      >
        {selectedPortfolio?.name || 'My Portfolio'}
        <ChevronDown className="w-6 h-6" />
      </button>
      {/* TODO: Add dropdown menu for selecting different portfolios */}
    </div>
  );
}
