'use client';

import { useState } from 'react';
import { X, CheckCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import PlaidLinkButton from '@/components/PlaidLinkButton';

interface PlaidConnectionProps {
  onClose: () => void;
}

export default function PlaidConnection({ onClose }: PlaidConnectionProps) {
  const [portfolioName, setPortfolioName] = useState('');
  const [portfolioId, setPortfolioId] = useState<string | null>(null);
  const [userId] = useState('demo_user_001'); // Non-sensitive unique ID for Plaid
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleCreatePortfolio = async () => {
    if (!portfolioName.trim()) {
      setError('Please enter a portfolio name');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Create an empty portfolio first
      const airtableToken = process.env.NEXT_PUBLIC_AIRTABLE_TOKEN || '';
      const airtableBaseId = process.env.NEXT_PUBLIC_AIRTABLE_BASE_ID || '';

      // We'll need to create a new API endpoint for this, or modify the existing one
      // For now, let's use a simple approach: create via our API
      const response = await fetch('/api/plaid/create-portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portfolioName, userId }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create portfolio');
      }

      setPortfolioId(data.portfolioId);
    } catch (err: any) {
      console.error('Error creating portfolio:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlaidSuccess = () => {
    setIsSuccess(true);
    // Redirect to dashboard after a brief delay
    setTimeout(() => {
      window.location.href = '/dashboard';
    }, 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
          <h2 className="text-2xl font-bold">Connect Brokerage Account</h2>
          <button onClick={onClose} className="hover:bg-gray-100 p-2 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {isSuccess ? (
            <div className="flex flex-col items-center justify-center py-12">
              <CheckCircle className="w-16 h-16 text-green-500 mb-4" />
              <h3 className="text-2xl font-bold mb-2">Connection Successful!</h3>
              <p className="text-gray-600">Redirecting to your dashboard...</p>
            </div>
          ) : !portfolioId ? (
            <div className="space-y-6">
              <div>
                <p className="text-gray-600 mb-6">
                  Connect your brokerage account securely through Plaid to automatically import your holdings.
                </p>
                <p className="text-sm text-gray-500 mb-6">
                  Supported brokerages: Vanguard, Fidelity, Charles Schwab, Robinhood, E*TRADE, TD Ameritrade, and many more.
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Portfolio Name
                </label>
                <Input
                  placeholder="e.g., My Retirement Portfolio"
                  value={portfolioName}
                  onChange={(e) => setPortfolioName(e.target.value)}
                  className="w-full"
                />
              </div>

              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                  {error}
                </div>
              )}

              <Button
                onClick={handleCreatePortfolio}
                disabled={isLoading || !portfolioName.trim()}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white"
              >
                {isLoading ? 'Creating Portfolio...' : 'Continue'}
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold mb-2">Portfolio Created: {portfolioName}</h3>
                <p className="text-gray-600 mb-6">
                  Now connect your brokerage account to import your holdings automatically.
                </p>
              </div>

              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                  {error}
                </div>
              )}

              <PlaidLinkButton
                userId={userId}
                portfolioId={portfolioId}
                onSuccess={handlePlaidSuccess}
                onError={(err) => setError(err.message)}
              />

              <p className="text-xs text-gray-500 text-center">
                Your data is securely encrypted and we never store your brokerage credentials.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
