'use client';

import { useState } from 'react';
import { MessageSquare, X } from 'lucide-react';
import AIChat from './AIChat';
import { motion, AnimatePresence } from 'framer-motion';

interface ChatPanelProps {
  portfolioContext?: any;
  type: 'dashboard' | 'recommendations';
}

export default function ChatPanel({ portfolioContext, type }: ChatPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Toggle Button - Fixed to right side */}
      {!isOpen && (
        <motion.button
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          onClick={() => setIsOpen(true)}
          className="fixed right-0 top-1/2 -translate-y-1/2 z-40 bg-gradient-to-br from-purple-600 via-violet-600 to-indigo-700 text-white p-4 rounded-l-xl shadow-2xl hover:shadow-purple-500/50 transition-all duration-300 hover:scale-105 group"
          aria-label="Open AI Chat"
        >
          <div className="flex flex-col items-center gap-2">
            <MessageSquare className="h-6 w-6 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
              AI Chat
            </span>
          </div>
        </motion.button>
      )}

      {/* Slide-in Chat Panel */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40"
            />

            {/* Chat Panel */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed right-0 top-0 h-full w-full md:w-[500px] lg:w-[600px] bg-gradient-to-br from-slate-900 via-purple-900/20 to-slate-900 shadow-2xl z-50 flex flex-col"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-purple-500/20 bg-gradient-to-r from-purple-600/10 via-violet-600/10 to-indigo-600/10 backdrop-blur-xl">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-br from-purple-600 to-violet-600 rounded-lg">
                    <MessageSquare className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">AI Assistant</h2>
                    <p className="text-xs text-purple-300">
                      {type === 'dashboard' ? 'Portfolio Analysis' : 'Investment Recommendations'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-2 hover:bg-purple-500/20 rounded-lg transition-colors group"
                  aria-label="Close chat"
                >
                  <X className="h-5 w-5 text-purple-300 group-hover:text-white transition-colors" />
                </button>
              </div>

              {/* Chat Content */}
              <div className="flex-1 overflow-hidden">
                <AIChat portfolioContext={portfolioContext} theme="purple" />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
