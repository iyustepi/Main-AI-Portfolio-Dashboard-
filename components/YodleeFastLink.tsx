'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

interface YodleeFastLinkProps {
  email: string;
  portfolioId: string;
  onSuccess?: () => void;
  onError?: (error: any) => void;
}

// Extend Window interface to include fastlink
declare global {
  interface Window {
    fastlink?: {
      open: (config: any) => void;
      close: () => void;
    };
  }
}

export default function YodleeFastLink({
  email,
  portfolioId,
  onSuccess,
  onError,
}: YodleeFastLinkProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fastLinkReady, setFastLinkReady] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [fastLinkUrl, setFastLinkUrl] = useState<string | null>(null);
  const [fastLinkOpen, setFastLinkOpen] = useState(false);

  // Load FastLink script
  useEffect(() => {
    // Check if script already exists
    if (document.getElementById('yodlee-fastlink-script')) {
      setFastLinkReady(true);
      return;
    }

    const script = document.createElement('script');
    script.id = 'yodlee-fastlink-script';
    script.src = 'https://cdn.yodlee.com/fastlink/v4/initialize.js';
    script.async = true;
    script.onload = () => {
      console.log('FastLink script loaded successfully');
      setFastLinkReady(true);
    };
    script.onerror = () => {
      console.error('Failed to load FastLink script');
      setError('Failed to load Yodlee FastLink. Please try again.');
      onError?.(new Error('Failed to load FastLink script'));
    };

    document.body.appendChild(script);

    return () => {
      // Clean up
      const existingScript = document.getElementById('yodlee-fastlink-script');
      if (existingScript) {
        existingScript.remove();
      }
    };
  }, [onError]);

  // Fetch FastLink token when component mounts
  useEffect(() => {
    if (!fastLinkReady) {
      console.log('⏳ FastLink script not ready yet, waiting...');
      return;
    }

    const fetchToken = async () => {
      console.log('🔵 Fetching FastLink token for email:', email);
      try {
        const response = await fetch('/api/yodlee/fastlink/get-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });

        console.log('📡 FastLink token API response status:', response.status);
        const data = await response.json();
        console.log('📡 FastLink token API response data:', data);

        if (!response.ok) {
          throw new Error(data.error || `Failed to get FastLink token (${response.status})`);
        }

        if (!data.accessToken || !data.fastLinkUrl) {
          throw new Error('Invalid response: missing accessToken or fastLinkUrl');
        }

        console.log('✅ FastLink token fetched successfully');
        console.log('   - Token length:', data.accessToken.length);
        console.log('   - FastLink URL:', data.fastLinkUrl);

        setAccessToken(data.accessToken);
        setFastLinkUrl(data.fastLinkUrl);
      } catch (err: any) {
        console.error('❌ Error fetching FastLink token:', err);
        console.error('   Error details:', err.message);
        const errorMessage = err.message || 'Failed to get FastLink token';
        setError(errorMessage);
        onError?.(err);
      }
    };

    fetchToken();
  }, [email, fastLinkReady, onError]);

  // Close FastLink properly
  const closeFastLink = () => {
    try {
      if (window.fastlink) {
        window.fastlink.close();
      }
      setFastLinkOpen(false);
      setLoading(false);
      console.log('FastLink closed and cleaned up');
    } catch (err) {
      console.error('Error closing FastLink:', err);
    }
  };

  // Clean up on unmount
  useEffect(() => {
    return () => {
      closeFastLink();
    };
  }, []);

  const handleOpenFastLink = () => {
    console.log('🔵 handleOpenFastLink called');
    console.log('State:', { fastLinkOpen, fastLinkReady, accessToken: !!accessToken, loading });

    // Prevent multiple instances
    if (fastLinkOpen) {
      console.warn('FastLink is already open');
      setError('FastLink is already open. Please close it first.');
      return;
    }

    if (!window.fastlink) {
      setError('FastLink library not loaded. Please refresh the page.');
      console.error('window.fastlink is undefined');
      return;
    }

    if (!accessToken || !fastLinkUrl) {
      setError('FastLink is not ready. Please try again.');
      console.error('Missing credentials:', { accessToken: !!accessToken, fastLinkUrl: !!fastLinkUrl });
      return;
    }

    // Close any existing instance first
    closeFastLink();

    setLoading(true);
    setError(null);

    // Verify container exists
    const container = document.getElementById('fastlink-container');
    if (!container) {
      setError('FastLink container not found. Please refresh the page.');
      console.error('Container element #fastlink-container not found in DOM');
      setLoading(false);
      return;
    }

    console.log('=== Opening FastLink ===');
    console.log('FastLink URL:', fastLinkUrl);
    console.log('Access Token:', accessToken ? 'Present (length: ' + accessToken.length + ')' : 'Missing');
    console.log('Container:', container);
    console.log('=====================');

    setFastLinkOpen(true);

    try {
      window.fastlink.open({
        fastLinkURL: fastLinkUrl,
        accessToken: accessToken, // No "Bearer" prefix - just the token
        params: {
          configName: 'Aggregation',
        },
        onSuccess: async (data: any) => {
          console.log('✓ FastLink success:', data);
          setLoading(true);

          try {
            // Sync holdings after successful account connection
            const syncResponse = await fetch('/api/yodlee/sync-holdings', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ portfolioId, email }),
            });

            const syncData = await syncResponse.json();

            if (!syncResponse.ok) {
              throw new Error(syncData.error || 'Failed to sync holdings');
            }

            console.log('✓ Holdings synced successfully:', syncData);
            closeFastLink();
            onSuccess?.();
          } catch (err: any) {
            console.error('❌ Error syncing holdings:', err);
            setError(err.message);
            closeFastLink();
            onError?.(err);
          }
        },
        onError: (error: any) => {
          console.error('❌ FastLink error:', error);
          setError(`Connection failed: ${error.message || 'Unknown error'}`);
          closeFastLink();
          onError?.(error);
        },
        onClose: () => {
          console.log('FastLink closed by user');
          closeFastLink();
        },
        onEvent: (event: any) => {
          console.log('FastLink event:', event);
        },
      }, 'fastlink-container'); // Container ID is the SECOND PARAMETER

      console.log('✓ FastLink.open() called successfully');
    } catch (err: any) {
      console.error('❌ Exception opening FastLink:', err);
      setError(`Failed to open FastLink: ${err.message}`);
      closeFastLink();
      onError?.(err);
    }
  };

  if (error) {
    return (
      <div className="space-y-4">
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
          {error}
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => {
              closeFastLink();
              setError(null);
            }}
            variant="outline"
            className="flex-1"
          >
            Reset
          </Button>
          <Button
            onClick={() => {
              closeFastLink();
              setError(null);
            }}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
          >
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Container for FastLink iframe - will be shown when FastLink opens */}
      <div
        id="fastlink-container"
        className={fastLinkOpen ? 'fixed inset-0 z-[9999]' : 'hidden'}
      ></div>

      <div className="space-y-2">
        <Button
          onClick={handleOpenFastLink}
          disabled={!fastLinkReady || !accessToken || loading || fastLinkOpen}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Connecting...
            </>
          ) : !fastLinkReady || !accessToken ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading...
            </>
          ) : fastLinkOpen ? (
            'FastLink is Open...'
          ) : (
            'Connect with Yodlee'
          )}
        </Button>
        {fastLinkOpen && (
          <Button
            onClick={closeFastLink}
            variant="outline"
            className="w-full"
          >
            Close FastLink
          </Button>
        )}
      </div>
    </>
  );
}
