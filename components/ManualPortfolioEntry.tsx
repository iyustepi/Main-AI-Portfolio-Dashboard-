'use client';

import { useState, useEffect, useRef } from 'react';
import { X, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

interface Security {
  id: string;
  symbol: string;
  name: string;
  quantity: string;
  price: number;
  marketValue: string;
  searchQuery: string;
}

interface ManualPortfolioEntryProps {
  onClose: () => void;
  onBack: () => void;
}

interface SearchResult {
  symbol: string;
  description: string;
  displaySymbol: string;
  type: string;
}

export default function ManualPortfolioEntry({ onClose, onBack }: ManualPortfolioEntryProps) {
  const [accountNickname, setAccountNickname] = useState('');
  const [isTaxFree, setIsTaxFree] = useState(false);
  const [securities, setSecurities] = useState<Security[]>([
    { id: '1', symbol: '', name: '', quantity: '', price: 0, marketValue: '', searchQuery: '' }
  ]);
  const [searchResults, setSearchResults] = useState<{ [key: string]: SearchResult[] }>({});
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<{ [key: string]: boolean }>({});
  const searchDebounceRef = useRef<{ [key: string]: ReturnType<typeof setTimeout> | undefined }>({});
  const searchErrorRef = useRef<{ [key: string]: string | null }>({});
  const abortControllersRef = useRef<{ [key: string]: AbortController | undefined }>({});

  const handleAddSecurity = () => {
    setSecurities([
      ...securities,
      { id: Date.now().toString(), symbol: '', name: '', quantity: '', price: 0, marketValue: '', searchQuery: '' }
    ]);
  };

  const handleDeleteSecurity = (id: string) => {
    setSecurities(securities.filter(sec => sec.id !== id));
  };

  const handleSearchChange = (id: string, query: string) => {
    setSecurities(securities.map(sec =>
      sec.id === id ? { ...sec, searchQuery: query } : sec
    ));

    // Clear any existing debounce timer for this row
    if (searchDebounceRef.current[id]) {
      clearTimeout(searchDebounceRef.current[id]);
    }

    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setActiveDropdown(null);
      setSearchResults({ ...searchResults, [id]: [] });
      searchErrorRef.current[id] = null;
      return;
    }

    setIsLoading({ ...isLoading, [id]: true });

    searchDebounceRef.current[id] = setTimeout(async () => {
      // Cancel any in-flight request for this row
      if (abortControllersRef.current[id]) {
        abortControllersRef.current[id]?.abort();
      }
      const controller = new AbortController();
      abortControllersRef.current[id] = controller;
      try {
        const response = await fetch(`/api/stocks/search?q=${encodeURIComponent(trimmed)}` , { signal: controller.signal });
        const data = await response.json();

        if (response.status === 429 && (data?.error || data?.note)) {
          const note = data?.note || data?.error || 'Rate limited. Try again shortly.';
          searchErrorRef.current[id] = note;
          setSearchResults(prev => ({ ...prev, [id]: [] }));
        } else if (data.result && data.result.length > 0) {
          setSearchResults(prev => ({ ...prev, [id]: data.result.slice(0, 8) }));
        } else {
          setSearchResults(prev => ({ ...prev, [id]: [] }));
        }
        // Clear any previous error on success response (even if empty)
        if (response.status !== 429) {
          searchErrorRef.current[id] = null;
        }
        // Keep dropdown open after response so user can see results or "No results"
        setActiveDropdown(id);
      } catch (error: any) {
        if (error?.name === 'AbortError') return;
        console.error('Search error:', error);
        // Try to surface provider message if present (e.g., Alpha Vantage rate limit)
        let message = 'Search failed';
        try {
          // Best-effort read from already parsed response isn't possible here; show generic hint
          message = 'Search failed (possibly rate-limited). Please wait a few seconds and try again.';
        } catch {}
        searchErrorRef.current[id] = message;
        setActiveDropdown(id);
      } finally {
        setIsLoading(prev => ({ ...prev, [id]: false }));
      }
    }, 600);
  };

  const handleSelectStock = async (id: string, result: SearchResult) => {
    try {
      const quoteResponse = await fetch(`/api/market-data/realtime?symbol=${result.symbol}`);
      const quoteData = await quoteResponse.json();

      setSecurities(securities.map(sec => {
        if (sec.id === id) {
          return {
            ...sec,
            symbol: result.symbol,
            name: result.description,
            searchQuery: `${result.description} / ${result.symbol}`,
            price: quoteData.price || 0
          };
        }
        return sec;
      }));

      setActiveDropdown(null);
      setSearchResults(prev => ({ ...prev, [id]: [] }));
    } catch (error) {
      console.error('Quote fetch error:', error);
    }
  };

  const handleQuantityChange = (id: string, quantity: string) => {
    // Prevent negative values
    const numValue = parseFloat(quantity || '0');
    if (numValue < 0) return;

    setSecurities(securities.map(sec => {
      if (sec.id === id) {
        const marketValue = sec.price > 0 ? (numValue * sec.price).toFixed(2) : '';
        return { ...sec, quantity, marketValue };
      }
      return sec;
    }));
  };

  const handleMarketValueChange = (id: string, marketValue: string) => {
    // Prevent negative values
    const numValue = parseFloat(marketValue || '0');
    if (numValue < 0) return;

    setSecurities(securities.map(sec => {
      if (sec.id === id) {
        const quantity = sec.price > 0 ? (numValue / sec.price).toFixed(4) : '';
        return { ...sec, marketValue, quantity };
      }
      return sec;
    }));
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              ←
            </button>
            <h2 className="text-xl font-semibold">Add Securities</h2>
          </div>
          <button onClick={onClose} className="hover:bg-gray-100 p-2 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {/* Account Information */}
          <div className="mb-8">
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Account information</h3>
            <div className="flex items-end gap-4">
              <div className="flex-1">
                <label className="block text-sm font-medium mb-2">Account nickname *</label>
                <Input
                  placeholder="E.g. Fidelity 401(k)"
                  value={accountNickname}
                  onChange={(e) => setAccountNickname(e.target.value)}
                  className="w-full"
                />
              </div>
              <div className="flex items-center gap-2 pb-2">
                <span className="text-sm text-gray-600">Tax-free</span>
                <button
                  onClick={() => setIsTaxFree(!isTaxFree)}
                  className={`w-12 h-6 rounded-full transition-colors ${
                    isTaxFree ? 'bg-purple-500' : 'bg-gray-300'
                  }`}
                >
                  <div
                    className={`w-5 h-5 bg-white rounded-full transition-transform ${
                      isTaxFree ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Securities */}
          <div>
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Securities</h3>
            <div className="space-y-3">
              {securities.map((security, index) => (
                <div key={security.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-12 md:col-span-4 relative">
                      <label className="block text-sm text-gray-600 mb-1">Series name</label>
                      <Input
                        placeholder="E.g. Apple Inc / AAPL"
                        value={security.searchQuery}
                        onChange={(e) => handleSearchChange(security.id, e.target.value)}
                        className="w-full"
                      />
                      {security.symbol && (
                        <div className="text-sm text-gray-500 mt-1">{security.symbol}</div>
                      )}

                      {/* Dropdown / Feedback */}
                      {activeDropdown === security.id && (
                        <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                          {isLoading[security.id] ? (
                            <div className="px-4 py-3 text-sm text-gray-500">Searching…</div>
                          ) : searchErrorRef.current[security.id] ? (
                            <div className="px-4 py-3 text-sm text-red-600">{searchErrorRef.current[security.id]}</div>
                          ) : searchResults[security.id] && searchResults[security.id].length > 0 ? (
                            searchResults[security.id].map((result, idx) => (
                              <button
                                key={idx}
                                onClick={() => handleSelectStock(security.id, result)}
                                className="w-full text-left px-4 py-3 hover:bg-purple-50 transition-colors border-b border-gray-100 last:border-b-0"
                              >
                                <div className="font-medium">{result.description}</div>
                                <div className="text-sm text-gray-500">{result.symbol}</div>
                              </button>
                            ))
                          ) : (
                            <div className="px-4 py-3 text-sm text-gray-500">No results</div>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="col-span-4 md:col-span-2">
                      <label className="block text-sm text-gray-600 mb-1">Quantity *</label>
                      <Input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={security.quantity}
                        onChange={(e) => handleQuantityChange(security.id, e.target.value)}
                        className="w-full"
                      />
                    </div>
                    <div className="col-span-4 md:col-span-2">
                      <label className="block text-sm text-gray-600 mb-1">Price</label>
                      <div className="flex items-center h-10 px-3 rounded-md border border-gray-200 bg-gray-50 text-gray-500">
                        $ {security.price.toFixed(2)}
                      </div>
                    </div>
                    <div className="col-span-4 md:col-span-3">
                      <label className="block text-sm text-gray-600 mb-1">Market value *</label>
                      <div className="flex items-center gap-2">
                        <span className="text-gray-500">$</span>
                        <Input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={security.marketValue}
                          onChange={(e) => handleMarketValueChange(security.id, e.target.value)}
                          className="flex-1"
                        />
                      </div>
                    </div>
                    <div className="col-span-12 md:col-span-1 flex md:justify-end md:items-end">
                      <button
                        onClick={() => handleDeleteSecurity(security.id)}
                        className="hover:bg-gray-100 p-2 rounded-lg transition-colors h-10"
                      >
                        <Trash2 className="w-4 h-4 text-gray-400" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={handleAddSecurity}
              className="mt-4 w-full py-3 border-2 border-purple-500 text-purple-500 rounded-lg font-medium hover:bg-purple-50 transition-colors"
            >
              Add securities all at once
            </button>

            <button className="mt-2 text-purple-500 text-sm hover:underline">
              Report an issue
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 flex justify-end">
          <Button
            className="bg-purple-600 hover:bg-purple-700 text-white px-8 py-2 rounded-lg"
            onClick={async () => {
              try {
                const payload = {
                  accountNickname,
                  isTaxFree,
                  securities: securities
                    .filter(s => s.symbol && (s.quantity || s.marketValue))
                    .map(s => ({
                      symbol: s.symbol,
                      name: s.name,
                      quantity: s.quantity,
                      price: s.price,
                      marketValue: s.marketValue,
                    })),
                };
                const res = await fetch('/api/airtable/save-portfolio', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(payload),
                });
                const data = await res.json();
                if (!res.ok) {
                  const detailMsg = typeof data?.details === 'string' ? `\nDetails: ${data.details}` : '';
                  alert(`Save failed: ${data?.error || 'Unknown error'}${detailMsg}`);
                  console.error('Airtable save error', data);
                } else {
                  // Redirect to dashboard on success
                  window.location.href = '/dashboard';
                }
              } catch (e: any) {
                alert(`Save failed: ${e?.message || e}`);
              }
            }}
          >
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}
