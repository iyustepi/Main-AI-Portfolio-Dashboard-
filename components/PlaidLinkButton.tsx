'use client';

import { useEffect, useState } from 'react';
import { usePlaidLink } from 'react-plaid-link';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

interface PlaidLinkButtonProps {
  userId: string;
  portfolioId: string;
  onSuccess?: () => void;
  onError?: (error: any) => void;
}

export default function PlaidLinkButton({
  userId,
  portfolioId,
  onSuccess,
  onError,
}: PlaidLinkButtonProps) {
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch link token on component mount
  useEffect(() => {
    const fetchLinkToken = async () => {
      try {
        const response = await fetch('/api/plaid/create-link-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to create link token');
        }

        setLinkToken(data.link_token);
      } catch (err: any) {
        console.error('Error fetching link token:', err);
        setError(err.message);
        onError?.(err);
      }
    };

    fetchLinkToken();
  }, [userId, onError]);

  // Handle successful Plaid Link flow
  const handleOnSuccess = async (publicToken: string, metadata: any) => {
    setLoading(true);
    setError(null);

    try {
      // Exchange public token for access token
      const response = await fetch('/api/plaid/exchange-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ publicToken, portfolioId }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to exchange token');
      }

      // Trigger sync of holdings
      const syncResponse = await fetch('/api/plaid/sync-holdings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portfolioId }),
      });

      const syncData = await syncResponse.json();

      if (!syncResponse.ok) {
        throw new Error(syncData.error || 'Failed to sync holdings');
      }

      onSuccess?.();
    } catch (err: any) {
      console.error('Error in Plaid flow:', err);
      setError(err.message);
      onError?.(err);
    } finally {
      setLoading(false);
    }
  };

  // Configure Plaid Link
  const config = {
    token: linkToken,
    onSuccess: handleOnSuccess,
  };

  const { open, ready } = usePlaidLink(config);

  if (error) {
    return (
      <div className="text-sm text-red-500">
        Error: {error}
      </div>
    );
  }

  return (
    <Button
      onClick={() => open()}
      disabled={!ready || loading}
      className="w-full"
    >
      {loading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Connecting...
        </>
      ) : (
        'Connect Brokerage Account'
      )}
    </Button>
  );
}
