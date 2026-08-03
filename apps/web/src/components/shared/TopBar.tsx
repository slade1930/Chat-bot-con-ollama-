'use client';

import { Command, Moon, PanelLeft, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import * as React from 'react';

import { AgentSelector, ModelSelector } from '@/components/shared/Selectors';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useConversations } from '@/lib/hooks/useApi';
import { useChatStore } from '@/stores/chatStore';
import { useUiStore } from '@/stores/uiStore';

const useHydrated = () =>
  React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

export function TopBar() {
  const { theme, setTheme } = useTheme();
  const mounted = useHydrated();
  const { sidebarOpen, setSidebar, setCommandPalette } = useUiStore();
  const { conversationId } = useChatStore();
  const { data: chats } = useConversations();
  const activeTitle = chats?.find((c) => c.id === conversationId)?.title;

  return (
    <header className="relative z-10 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface/70 px-3 backdrop-blur-xl">
      <div className="flex min-w-0 items-center gap-2">
        {!sidebarOpen && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setSidebar(true)}
                className="rounded-lg p-1.5 text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
                aria-label="Mostrar panel"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>Mostrar panel (⌘B)</TooltipContent>
          </Tooltip>
        )}
        <AgentSelector />
        <ModelSelector />
      </div>

      <div className="pointer-events-none absolute left-1/2 top-1/2 hidden max-w-[40%] -translate-x-1/2 -translate-y-1/2 truncate text-sm font-medium text-fg-muted md:block">
        {activeTitle}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="rounded-lg p-2 text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
              aria-label="Cambiar tema"
            >
              {mounted && (theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />)}
            </button>
          </TooltipTrigger>
          <TooltipContent>Cambiar tema (⌘⇧L)</TooltipContent>
        </Tooltip>
        <button
          onClick={() => setCommandPalette(true)}
          className="flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg-faint transition-colors hover:bg-surface-2 hover:text-fg"
          aria-label="Abrir comandos"
        >
          <Command className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Comandos</span>
          <kbd className="ml-1 hidden rounded border border-border bg-surface-2 px-1 text-[10px] sm:inline">⌘K</kbd>
        </button>
      </div>
    </header>
  );
}
