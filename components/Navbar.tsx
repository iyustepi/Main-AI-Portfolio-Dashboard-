'use client';

import { Search, Plus, User, Sparkles, Settings, CreditCard, UserCircle, Moon } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useDarkMode } from '@/contexts/DarkModeContext';
import AddAssetModal from './AddAssetModal';
import ManualPortfolioEntry from './ManualPortfolioEntry';
import RealEstateForm from './RealEstateForm';
import CashForm from './CashForm';

export default function Navbar() {
  const [searchQuery, setSearchQuery] = useState('');
  const [showAssetModal, setShowAssetModal] = useState(false);
  const [selectedAssetType, setSelectedAssetType] = useState<'securities' | 'real-estate' | 'cash' | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const { isDarkMode, toggleDarkMode } = useDarkMode();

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

  // Close profile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    };

    if (showProfileMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showProfileMenu]);

  return (
    <>
      <nav className="sticky top-0 z-50 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 shadow-sm">
        <div className="max-w-[75%] 2xl:max-w-[1600px] mx-auto px-6 py-3">
          <div className="flex items-center justify-between gap-8">
            {/* Left Section: Logo & Navigation */}
            <div className="flex items-center gap-8">
              {/* Logo */}
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-purple-600 to-blue-500 rounded-lg flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <span className="text-xl font-bold text-gray-900 dark:text-white">Portfolio AI</span>
              </div>

              {/* Navigation Links */}
              <div className="flex items-center gap-1">
                {(() => {
                  const pathname = usePathname();
                  const isDashboard = pathname === '/dashboard';
                  const isDashboardAI = pathname === '/dashboardAI';
                  const isRecommendations = pathname === '/recommendations';
                  const isRecommendationAI = pathname === '/recommendationAI';
                  const activeClasses = 'px-4 py-2 text-sm font-medium text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/30 rounded-lg hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-colors';
                  const inactiveClasses = 'px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors';
                  return (
                    <>
                      <a href="/dashboard" className={isDashboard ? activeClasses : inactiveClasses}>Dashboard</a>
                      <a href="/dashboardAI" className={isDashboardAI ? activeClasses : inactiveClasses}>Dashboard AI</a>
                      <a href="/recommendations" className={isRecommendations ? activeClasses : inactiveClasses}>Recommendations</a>
                      <a href="/recommendationAI" className={isRecommendationAI ? activeClasses : inactiveClasses}>Recommendation AI</a>
                    </>
                  );
                })()}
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
                  className="w-full pl-12 pr-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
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
                className="flex items-center gap-2 px-4 py-1.5 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors shadow-sm hover:shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>Add Asset</span>
              </button>

              {/* Profile Icon with Dropdown */}
              <div className="relative" ref={profileMenuRef}>
                <button
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="w-9 h-9 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                >
                  <User className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                </button>

                {/* Dropdown Menu */}
                {showProfileMenu && (
                  <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-2 z-50">
                    <button className="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center gap-3 text-gray-700 dark:text-gray-300">
                      <UserCircle className="w-4 h-4" />
                      <span className="text-sm">My Account</span>
                    </button>
                    <button className="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center gap-3 text-gray-700 dark:text-gray-300">
                      <CreditCard className="w-4 h-4" />
                      <span className="text-sm">My Subscription</span>
                    </button>
                    <button className="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center gap-3 text-gray-700 dark:text-gray-300">
                      <Settings className="w-4 h-4" />
                      <span className="text-sm">Settings</span>
                    </button>
                    <div className="border-t border-gray-200 dark:border-gray-700 my-2"></div>
                    <button
                      onClick={toggleDarkMode}
                      className="w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center justify-between text-gray-700 dark:text-gray-300"
                    >
                      <div className="flex items-center gap-3">
                        <Moon className="w-4 h-4" />
                        <span className="text-sm">Dark Mode</span>
                      </div>
                      <div className={`w-11 h-6 rounded-full transition-colors ${isDarkMode ? 'bg-purple-600' : 'bg-gray-300'} relative`}>
                        <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${isDarkMode ? 'translate-x-5' : ''}`}></div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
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
