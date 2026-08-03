import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import * as React from 'react';

import '@/styles/globals.css';
import { Providers } from '@/lib/providers';
import { RootChrome } from '@/components/shared/RootChrome';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'Slazx',
  description: 'Plataforma de IA local',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${inter.variable} dark`} suppressHydrationWarning>
      <body className="bg-bg text-fg antialiased">
        <Providers>
          <RootChrome>{children}</RootChrome>
        </Providers>
      </body>
    </html>
  );
}
