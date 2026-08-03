'use client';

import * as React from 'react';

import { CommandPalette, useCommandShortcuts } from '@/components/shared/CommandPalette';

export function RootChrome({ children }: { children: React.ReactNode }) {
  useCommandShortcuts();
  return (
    <>
      <CommandPalette />
      {children}
    </>
  );
}
