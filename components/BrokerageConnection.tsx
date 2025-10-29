'use client';

import { useState } from 'react';
import { X, CheckCircle, TrendingUp, Clock } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import YodleeFastLink from '@/components/YodleeFastLink';
import PlaidLinkButton from '@/components/PlaidLinkButton';

interface BrokerageConnectionProps {
  onClose: () => void;
}

type Provider = 'yodlee' | 'plaid';

export default function BrokerageConnection({ onClose }: BrokerageConnectionProps) {
  const [portfolioName, setPortfolioName] = useState('');
  const [portfolioId, setPortfolioId] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<Provider>('yodlee');
  const [email] = useState('test.user@user.com'); // Demo user email
  const [userId] = useState('demo_user_001'); // For Plaid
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
      // Register Yodlee user if using Yodlee
      if (selectedProvider === 'yodlee') {
        const registerResponse = await fetch('/api/yodlee/auth/register-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            firstName: 'Test',
            lastName: 'User',
          }),
        });

        if (!registerResponse.ok) {
          const registerData = await registerResponse.json();
          // If user already exists, that's fine - continue
          if (!registerData.error?.includes('already exists')) {
            throw new Error(registerData.error || 'Failed to register with Yodlee');
          }
        }
      }

      // Create portfolio
      const apiEndpoint = selectedProvider === 'yodlee'
        ? '/api/yodlee/create-portfolio'
        : '/api/plaid/create-portfolio';

      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portfolioName,
          email: selectedProvider === 'yodlee' ? email : undefined,
          userId: selectedProvider === 'plaid' ? userId : undefined,
        }),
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

  const handleConnectionSuccess = () => {
    setIsSuccess(true);
    setTimeout(() => {
      window.location.href = '/dashboard';
    }, 2000);
  };

  const handleConnectionError = (err: any) => {
    setError(err?.message || 'Failed to connect account');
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
                  Connect your brokerage account securely to automatically import your holdings and access historical portfolio data.
                </p>
              </div>

              {/* Provider Selection */}
              <Tabs value={selectedProvider} onValueChange={(val) => setSelectedProvider(val as Provider)}>
                <TabsList className="grid w-full grid-cols-2 mb-6">
                  <TabsTrigger value="yodlee" className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" />
                    <span>Yodlee</span>
                    <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">Recommended</span>
                  </TabsTrigger>
                  <TabsTrigger value="plaid" className="flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    <span>Plaid</span>
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">Fallback</span>
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="yodlee">
                  <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <h4 className="font-semibold text-blue-900 mb-2">Why Yodlee?</h4>
                    <ul className="text-sm text-blue-800 space-y-1">
                      <li>✓ Access up to 90 days of historical portfolio data</li>
                      <li>✓ More financial institutions supported globally</li>
                      <li>✓ Comprehensive holdings tracking</li>
                      <li>✓ Automatic refresh & webhooks</li>
                    </ul>
                  </div>
                </TabsContent>

                <TabsContent value="plaid">
                  <div className="mb-4 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                    <h4 className="font-semibold text-gray-900 mb-2">Plaid Fallback</h4>
                    <p className="text-sm text-gray-700">
                      Use Plaid if your institution isn't available on Yodlee or if you prefer Plaid's interface.
                    </p>
                  </div>
                </TabsContent>
              </Tabs>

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

              {selectedProvider === 'yodlee' ? (
                <YodleeFastLink
                  email={email}
                  portfolioId={portfolioId}
                  onSuccess={handleConnectionSuccess}
                  onError={handleConnectionError}
                />
              ) : (
                <PlaidLinkButton
                  userId={userId}
                  portfolioId={portfolioId}
                  onSuccess={handleConnectionSuccess}
                  onError={handleConnectionError}
                />
              )}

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
