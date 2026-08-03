'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { MessageSquare, Moon, PanelLeft, Plus, Search, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import * as React from 'react';

import { useConversations, useCreateChat } from '@/lib/hooks/useApi';
import { useChatStore } from '@/stores/chatStore';
import { useUiStore } from '@/stores/uiStore';

export function CommandPalette() {
  const commandPaletteOpen = useUiStore((s) => s.commandPaletteOpen);
  const setCommandPalette = useUiStore((s) => s.setCommandPalette);
  const [query, setQuery] = React.useState('');
  const { data: chats } = useConversations();
  const createChat = useCreateChat();
  const { selectConversation } = useChatStore();
  const { setTheme, theme } = useTheme();
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const setSidebar = useUiStore((s) => s.setSidebar);

  const filtered = React.useMemo(
    () => (chats ?? []).filter((c) => c.title.toLowerCase().includes(query.toLowerCase())).slice(0, 8),
    [chats, query],
  );

  const close = () => {
    setQuery('');
    setCommandPalette(false);
  };

  const items = [
    {
      id: 'new',
      label: 'Nueva conversación',
      hint: '⌘N',
      icon: <Plus className="h-4 w-4" />,
      run: () => {
        createChat.mutate(undefined, { onSuccess: (chat) => void selectConversation(chat.id) });
        close();
      },
    },
    {
      id: 'sidebar',
      label: sidebarOpen ? 'Ocultar panel' : 'Mostrar panel',
      hint: '⌘B',
      icon: <PanelLeft className="h-4 w-4" />,
      run: () => {
        setSidebar(!sidebarOpen);
        close();
      },
    },
    {
      id: 'theme',
      label: theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro',
      hint: '⌘⇧L',
      icon: theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
      run: () => {
        setTheme(theme === 'dark' ? 'light' : 'dark');
        close();
      },
    },
  ];

  return (
    <AnimatePresence>
      {commandPaletteOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={close}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="glass-strong fixed left-1/2 top-[18%] z-50 w-[90vw] max-w-xl -translate-x-1/2 rounded-2xl border border-border shadow-2xl ring-soft"
          >
            <div className="flex items-center gap-2 border-b border-border px-4">
              <Search className="h-4 w-4 text-fg-faint" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && items.length) items[0].run();
                  if (e.key === 'Escape') close();
                }}
                placeholder="¿Qué quieres hacer?"
                className="w-full bg-transparent py-3.5 text-sm text-fg placeholder:text-fg-faint outline-none"
              />
            </div>
            <div className="max-h-[300px] overflow-y-auto p-2">
              {items.map((item) => (
                <button
                  key={item.id}
                  onClick={item.run}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-fg transition-colors hover:bg-surface-2"
                >
                  <span className="text-fg-muted">{item.icon}</span>
                  <span className="flex-1 text-left">{item.label}</span>
                  <kbd className="rounded border border-border bg-surface-2 px-1.5 py-0.5 text-[10px] text-fg-faint">
                    {item.hint}
                  </kbd>
                </button>
              ))}
              {filtered.length > 0 && (
                <>
                  <div className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-fg-faint">
                    Conversaciones
                  </div>
                  {filtered.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        void selectConversation(c.id);
                        close();
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-fg transition-colors hover:bg-surface-2"
                    >
                      <MessageSquare className="h-4 w-4 text-fg-muted" />
                      <span className="flex-1 truncate text-left">{c.title}</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export function useCommandShortcuts() {
  const { setCommandPalette, toggleSidebar } = useUiStore();
  const { clearConversation } = useChatStore();
  const createChat = useCreateChat();
  const { setTheme, theme } = useTheme();

  const themeRef = React.useRef(theme);
  React.useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPalette(true);
      } else if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setTheme(themeRef.current === 'dark' ? 'light' : 'dark');
      } else if (mod && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        clearConversation();
        createChat.mutate(undefined);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setCommandPalette, toggleSidebar, clearConversation, createChat, setTheme]);
}
