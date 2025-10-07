'use client';

import { X, FileText, Home, Wallet } from 'lucide-react';

interface AddAssetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectType: (type: 'securities' | 'real-estate' | 'cash') => void;
}

export default function AddAssetModal({ isOpen, onClose, onSelectType }: AddAssetModalProps) {
  if (!isOpen) return null;

  const assetTypes = [
    {
      id: 'securities' as const,
      icon: <FileText className="w-6 h-6" />,
      title: 'Securities',
      description: 'Brokerage accounts for stocks, mutual funds, bonds, ETFs, options, crypto, etc.',
    },
    {
      id: 'real-estate' as const,
      icon: <Home className="w-6 h-6" />,
      title: 'Real estate',
      description: 'Home, investment properties, etc.',
    },
    {
      id: 'cash' as const,
      icon: <Wallet className="w-6 h-6" />,
      title: 'Cash',
      description: 'Savings, checking, etc.',
    },
  ];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Add a net worth asset</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <h3 className="text-sm font-medium text-gray-700 mb-4">Add by asset type</h3>

          <div className="space-y-3">
            {assetTypes.map((type) => (
              <button
                key={type.id}
                onClick={() => onSelectType(type.id)}
                className="w-full flex items-center justify-between p-4 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-gray-300 transition-all group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600 group-hover:bg-blue-100 transition-colors">
                    {type.icon}
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-gray-900 mb-1">{type.title}</div>
                    <div className="text-sm text-gray-500">{type.description}</div>
                  </div>
                </div>
                <div className="text-gray-400 group-hover:text-gray-600 transition-colors">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
