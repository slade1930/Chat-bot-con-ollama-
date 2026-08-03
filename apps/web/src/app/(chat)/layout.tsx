'use client';

import { AnimatePresence, motion } from 'framer-motion';
import * as React from 'react';

import { Sidebar } from '@/components/sidebar/Sidebar';
import { TopBar } from '@/components/shared/TopBar';
import { useUiStore } from '@/stores/uiStore';

const SIDEBAR_WIDTH = 288;

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);

  return (
    <div className="flex h-dvh overflow-hidden bg-bg">
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.aside
            key="sidebar"
            initial={{ x: -SIDEBAR_WIDTH }}
            animate={{ x: 0 }}
            exit={{ x: -SIDEBAR_WIDTH }}
            transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
            style={{ width: SIDEBAR_WIDTH }}
            className="z-20 flex shrink-0 overflow-hidden border-r border-border bg-surface"
          >
            <Sidebar />
          </motion.aside>
        )}
      </AnimatePresence>

      <main className="relative flex min-w-0 flex-1 flex-col bg-bg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_50%_-12%,color-mix(in_srgb,var(--color-accent)_14%,transparent),transparent),radial-gradient(30%_25%_at_85%_100%,color-mix(in_srgb,var(--color-accent-2)_7%,transparent),transparent)]"
        />
        <TopBar />
        <div className="relative z-10 flex min-h-0 flex-1 flex-col">{children}</div>
      </main>
    </div>
  );
}
