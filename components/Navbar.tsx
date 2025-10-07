'use client';

import { Search, Plus, User, Sparkles } from 'lucide-react';
import { useState } from 'react';
import AddAssetModal from './AddAssetModal';
import ManualPortfolioEntry from './ManualPortfolioEntry';
import RealEstateForm from './RealEstateForm';
import CashForm from './CashForm';

export default function Navbar() {
  const [searchQuery, setSearchQuery] = useState('');
  const [showAssetModal, setShowAssetModal] = useState(false);
  const [selectedAssetType, setSelectedAssetType] = useState<'securities' | 'real-estate' | 'cash' | null>(null);

  const handleAssetTypeSelect = (type: 'securities' | 'real-estate' | 'cash') => {
    setSelectedAssetType(type);
    setShowAssetModal(false);
  };

  const handleCloseAllModals = () => {
    setShowAssetModal(false);
    setSelectedAssetType(null);
  };

  const handleBackToAssetModal = () => {
    setSelectedAssetType(null);
    setShowAssetModal(true);
  };

  return (
    <>
      <nav className="sticky top-0 z-50 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-[75%] 2xl:max-w-[1600px] mx-auto px-6 py-4">
          <div className="flex items-center justify-between gap-8">
            {/* Left Section: Logo & Navigation */}
            <div className="flex items-center gap-8">
              {/* Logo */}
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-purple-600 to-blue-500 rounded-lg flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <span className="text-xl font-bold text-gray-900">Portfolio AI</span>
              </div>

              {/* Navigation Links */}
              <div className="flex items-center gap-1">
                <a
                  href="/dashboard"
                  className="px-4 py-2 text-sm font-medium text-purple-600 bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors"
                >
                  Dashboard
                </a>
                <a
                  href="/recommendations"
                  className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Recommendations
                </a>
              </div>
            </div>

            {/* Middle Section: AI Search Bar */}
            <div className="flex-1 max-w-2xl">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Ask AI anything about your portfolio..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* Right Section: Actions & Profile */}
            <div className="flex items-center gap-4">
              {/* Add Asset Button */}
              <button
                onClick={() => setShowAssetModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors shadow-sm hover:shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>Add Asset</span>
              </button>

              {/* Profile Icon */}
              <button className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 transition-colors">
                <User className="w-5 h-5 text-gray-600" />
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Modals */}
      <AddAssetModal
        isOpen={showAssetModal}
        onClose={handleCloseAllModals}
        onSelectType={handleAssetTypeSelect}
      />

      {selectedAssetType === 'securities' && (
        <ManualPortfolioEntry
          onClose={handleCloseAllModals}
          onBack={handleBackToAssetModal}
        />
      )}

      {selectedAssetType === 'real-estate' && (
        <RealEstateForm
          onClose={handleCloseAllModals}
          onBack={handleBackToAssetModal}
        />
      )}

      {selectedAssetType === 'cash' && (
        <CashForm
          onClose={handleCloseAllModals}
          onBack={handleBackToAssetModal}
        />
      )}
    </>
  );
}
