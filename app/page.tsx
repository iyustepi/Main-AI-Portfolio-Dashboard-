'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Upload, Link2, FileEdit } from 'lucide-react';
import ManualPortfolioEntry from '@/components/ManualPortfolioEntry';
import BrokerageConnection from '@/components/BrokerageConnection';

export default function Home() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [showBrokerageConnection, setShowBrokerageConnection] = useState(false);

  return (
    <div className="min-h-screen flex items-start justify-center pt-32 bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="text-center max-w-3xl px-6">
        <h1 className="text-6xl font-bold mb-6 text-black leading-tight">
          Get your portfolio to the next level with{' '}
          <span className="bg-gradient-to-r from-[#69C2E8] via-[#F9DFDF] to-[#06B996] bg-clip-text text-transparent">
            tailored AI optimization
          </span>
        </h1>
        <p className="text-xl text-gray-700 mb-6">
          Optimize your investment portfolio with AI-powered insights
        </p>
        <p className="text-lg text-gray-600 mb-14">
          📊 Access historical data • 🔄 Auto-sync • 🔒 Bank-level security
        </p>

        <button
          onClick={() => setIsDialogOpen(true)}
          className="group relative px-12 py-6 bg-purple-600 text-white text-2xl font-semibold rounded-2xl shadow-2xl hover:shadow-purple-500/50 hover:scale-105 transition-all duration-300 ease-out"
        >
          <span className="flex items-center gap-3">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            Import Your Portfolio
          </span>
          <div className="absolute inset-0 rounded-2xl bg-white opacity-0 group-hover:opacity-20 transition-opacity duration-300"></div>
        </button>

        {/* Profile button → goes directly to dashboard for test user */}
        <div className="mt-6">
          <a
            href="/dashboard"
            className="inline-flex items-center gap-2 px-6 py-3 border-2 border-purple-600 text-purple-600 rounded-xl font-semibold hover:bg-purple-50 transition-all"
            title="Open demo user's portfolio"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.121 17.804A13.937 13.937 0 0112 15c2.5 0 4.847.655 6.879 1.804M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Profile
          </a>
        </div>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-3xl font-bold text-center mb-6">
              Choose Import Method
            </DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <button className="group flex items-start gap-6 p-6 border-2 border-gray-200 rounded-xl hover:border-purple-500 hover:shadow-lg transition-all duration-300">
              <div className="flex-shrink-0 w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center group-hover:bg-purple-500 transition-colors">
                <Upload className="w-6 h-6 text-purple-600 group-hover:text-white" />
              </div>
              <div className="text-left">
                <h3 className="text-xl font-semibold mb-2">Manual Import (CSV)</h3>
                <p className="text-gray-600">Upload your portfolio data via CSV file</p>
              </div>
            </button>

            <button
              onClick={() => {
                setIsDialogOpen(false);
                setShowBrokerageConnection(true);
              }}
              className="group relative flex items-start gap-6 p-6 border-2 border-purple-300 rounded-xl hover:border-purple-500 hover:shadow-lg transition-all duration-300 bg-purple-50"
            >
              <div className="absolute top-3 right-3 bg-green-500 text-white text-xs font-bold px-2 py-1 rounded">
                RECOMMENDED
              </div>
              <div className="flex-shrink-0 w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center group-hover:bg-purple-500 transition-colors">
                <Link2 className="w-6 h-6 text-purple-600 group-hover:text-white" />
              </div>
              <div className="text-left">
                <h3 className="text-xl font-semibold mb-2">Connect to Your Portfolio</h3>
                <p className="text-gray-600">Link your brokerage account & access historical data</p>
              </div>
            </button>

            <button
              onClick={() => {
                setIsDialogOpen(false);
                setShowManualEntry(true);
              }}
              className="group flex items-start gap-6 p-6 border-2 border-gray-200 rounded-xl hover:border-purple-500 hover:shadow-lg transition-all duration-300"
            >
              <div className="flex-shrink-0 w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center group-hover:bg-purple-500 transition-colors">
                <FileEdit className="w-6 h-6 text-green-600 group-hover:text-white" />
              </div>
              <div className="text-left">
                <h3 className="text-xl font-semibold mb-2">Set Up Portfolio Manually</h3>
                <p className="text-gray-600">Enter your holdings one by one</p>
              </div>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {showManualEntry && (
        <ManualPortfolioEntry
          onClose={() => setShowManualEntry(false)}
          onBack={() => {
            setShowManualEntry(false);
            setIsDialogOpen(true);
          }}
        />
      )}

      {showBrokerageConnection && (
        <BrokerageConnection onClose={() => setShowBrokerageConnection(false)} />
      )}
    </div>
  );
}
