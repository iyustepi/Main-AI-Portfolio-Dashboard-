'use client';

import { DarkModeProvider } from '@/contexts/DarkModeContext';
import { ReactNode } from 'react';

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <DarkModeProvider>
      {children}
    </DarkModeProvider>
  );
}
