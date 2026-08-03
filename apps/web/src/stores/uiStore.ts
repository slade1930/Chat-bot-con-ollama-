'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UiState {
  sidebarOpen: boolean;
  commandPaletteOpen: boolean;
  toggleSidebar: () => void;
  setSidebar: (open: boolean) => void;
  setCommandPalette: (open: boolean) => void;
}

export const useUiStore = create<UiState>()((set) => ({
  sidebarOpen: true,
  commandPaletteOpen: false,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebar: (open) => set({ sidebarOpen: open }),
  setCommandPalette: (open) => set({ commandPaletteOpen: open }),
}));

interface SettingsState {
  theme: 'dark' | 'light';
  autoTitle: boolean;
  defaultModel: string | null;
  defaultAgent: string;
  setTheme: (theme: 'dark' | 'light') => void;
  setDefaultModel: (model: string | null) => void;
  setDefaultAgent: (agent: string) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'dark',
      autoTitle: true,
      defaultModel: null,
      defaultAgent: 'general',
      setTheme: (theme) => set({ theme }),
      setDefaultModel: (defaultModel) => set({ defaultModel }),
      setDefaultAgent: (defaultAgent) => set({ defaultAgent }),
    }),
    { name: 'slazx-settings' },
  ),
);
