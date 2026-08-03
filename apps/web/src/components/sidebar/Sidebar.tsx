'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronRight,
  Copy,
  Cpu,
  Download,
  Folder,
  FolderPlus,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  PanelLeft,
  Pencil,
  Pin,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  useConversations,
  useCreateFolder,
  useCreateChat,
  useDeleteChat,
  useDeleteFolder,
  useDuplicateChat,
  useFolders,
  useModelsQuery,
  useRenameFolder,
  useUpdateChat,
} from '@/lib/hooks/useApi';
import { api } from '@/lib/api/client';
import { useChatStore } from '@/stores/chatStore';
import { useUiStore } from '@/stores/uiStore';
import type { Conversation } from '@/types';
import { cn } from '@/lib/utils';

function ChatActions({ chat, onAction }: { chat: Conversation; onAction: () => void }) {
  const deleteChat = useDeleteChat();
  const updateChat = useUpdateChat();
  const duplicateChat = useDuplicateChat();
  const { data: folders } = useFolders();

  const toggle = (field: 'is_pinned' | 'is_starred') =>
    updateChat.mutate({ id: chat.id, data: { [field]: !chat[field] } });

  const exportChat = async () => {
    try {
      const data = await api.exportChat(chat.id);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${chat.title.replace(/[^\w\s-]/g, '').trim() || 'chat'}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      /* error de exportación */
    }
    onAction();
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        onClick={(e) => e.stopPropagation()}
        className="rounded-md p-1 text-fg-faint opacity-0 transition-all hover:bg-surface-2 hover:text-fg group-hover:opacity-100"
      >
        <MoreHorizontal className="h-4 w-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => toggle('is_starred')}>
          <Star className={chat.is_starred ? 'fill-warning text-warning' : ''} />
          {chat.is_starred ? 'Quitar favorito' : 'Marcar favorito'}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => toggle('is_pinned')}>
          <Pin className={chat.is_pinned ? 'fill-accent text-accent' : ''} />
          {chat.is_pinned ? 'Desfijar' : 'Fijar arriba'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => duplicateChat.mutate(chat.id, { onSuccess: onAction })}>
          <Copy /> Duplicar
        </DropdownMenuItem>
        {folders?.map((f) => (
          <DropdownMenuItem
            key={f.id}
            onClick={() => updateChat.mutate({ id: chat.id, data: { folder_id: f.id } }, { onSuccess: onAction })}
          >
            <Folder /> Mover a {f.name}
          </DropdownMenuItem>
        ))}
        {chat.folder_id && (
          <DropdownMenuItem
            onClick={() => updateChat.mutate({ id: chat.id, data: { folder_id: null } }, { onSuccess: onAction })}
          >
            <Folder /> Quitar de carpeta
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={exportChat}>
          <Download /> Exportar
        </DropdownMenuItem>
        <DropdownMenuItem
          className="text-danger focus:bg-danger/10 focus:text-danger"
          onClick={() => deleteChat.mutate(chat.id, { onSuccess: onAction })}
        >
          <Trash2 /> Eliminar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ChatRow({
  chat,
  active,
  onSelect,
  onAction,
}: {
  chat: Conversation;
  active: boolean;
  onSelect: () => void;
  onAction: () => void;
}) {
  const [renaming, setRenaming] = React.useState(false);
  const updateChat = useUpdateChat();
  const [name, setName] = React.useState(chat.title);

  const commitRename = () => {
    const title = name.trim();
    if (title && title !== chat.title) {
      updateChat.mutate({ id: chat.id, data: { title } }, { onSuccess: onAction });
    }
    setRenaming(false);
  };

  return (
    <div
      className={cn(
        'group relative flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg py-[7px] pl-3 pr-1.5 text-sm transition-colors',
        active
          ? 'bg-accent/10 text-fg'
          : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
      )}
      onClick={() => !renaming && onSelect()}
    >
      {active && (
        <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-gradient-to-b from-accent to-accent-2" />
      )}
      <MessageSquare
        className={cn('h-4 w-4 shrink-0', active ? 'text-accent' : 'text-fg-faint group-hover:text-fg-muted')}
      />
      {renaming ? (
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitRename}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitRename();
            if (e.key === 'Escape') setRenaming(false);
          }}
          onClick={(e) => e.stopPropagation()}
          className="w-full min-w-0 rounded-md bg-surface px-1.5 py-0.5 text-sm outline-none ring-1 ring-accent/50"
        />
      ) : (
        <span className="min-w-0 flex-1 truncate">{chat.title}</span>
      )}
      {chat.is_starred && <Star className="h-3.5 w-3.5 shrink-0 fill-warning text-warning" />}
      <ChatActions chat={chat} onAction={onAction} />
      {active && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setRenaming(true);
          }}
          className="hidden shrink-0 text-fg-faint hover:text-fg"
          aria-label="Renombrar"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

function SectionHeader({ title, count }: { title: string; count?: number }) {
  return (
    <div className="flex items-center gap-1.5 px-3 pb-1 pt-4">
      <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-faint">{title}</span>
      {typeof count === 'number' && count > 0 && (
        <span className="rounded-full bg-surface-2 px-1.5 py-px text-[9px] font-medium leading-4 text-fg-faint">
          {count}
        </span>
      )}
    </div>
  );
}

function Section({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <div className="mb-0.5">
      <SectionHeader title={title} count={count} />
      <div className="mt-0.5 space-y-px px-1.5">{children}</div>
    </div>
  );
}

export function Sidebar() {
  const { data: chats, isLoading } = useConversations();
  const queryClient = useQueryClient();
  const { data: folders } = useFolders();
  const { models, loaded } = useModelsQuery();
  const createChat = useCreateChat();
  const createFolder = useCreateFolder();
  const renameFolder = useRenameFolder();
  const deleteFolder = useDeleteFolder();
  const { conversationId, selectConversation, activeModel } = useChatStore();
  const { setSidebar } = useUiStore();
  const [query, setQuery] = React.useState('');
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const fileRef = React.useRef<HTMLInputElement>(null);

  const sorted = React.useMemo(() => {
    const list = [...(chats ?? [])];
    list.sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || b.updated_at.localeCompare(a.updated_at));
    return list.filter(
      (c) => c.title.toLowerCase().includes(query.toLowerCase()) || query === '',
    );
  }, [chats, query]);

  const pinned = sorted.filter((c) => c.is_pinned);
  const starred = sorted.filter((c) => !c.is_pinned && c.is_starred);
  const recent = sorted.filter((c) => !c.is_pinned && !c.is_starred && !c.folder_id);
  const inFolders = sorted.filter((c) => c.folder_id);

  const onNewChat = () => {
    createChat.mutate(undefined, {
      onSuccess: (chat) => {
        void selectConversation(chat.id);
      },
    });
  };

  const onImport = async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      await api.importChat(data);
      queryClient.invalidateQueries({ queryKey: ['chats'] });
    } catch {
      /* formato inválido */
    }
  };

  const toggleFolder = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const currentModel = models.find((m) => m.name === activeModel);
  const modelInRam = loaded.includes(activeModel);

  return (
    <div className="flex h-full w-full flex-col bg-gradient-to-b from-surface to-[hsl(0_0%_5.5%)]">
      <div className="flex items-center gap-2.5 px-4 pb-2 pt-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent-2 shadow-[0_0_0_1px_rgb(255_255_255/0.08)_inset,0_6px_20px_-6px_color-mix(in_srgb,var(--color-accent)_70%,transparent)]">
          <Sparkles className="h-[18px] w-[18px] text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-semibold tracking-tight text-fg">Slazx</span>
            <span className="rounded-md border border-border bg-surface-2 px-1.5 py-px text-[9px] font-semibold uppercase tracking-wider text-fg-faint">
              beta
            </span>
          </div>
          <p className="text-[10px] text-fg-faint">IA local · Ollama</p>
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => setSidebar(false)}
              className="rounded-lg p-1.5 text-fg-faint transition-colors hover:bg-surface-2 hover:text-fg"
              aria-label="Colapsar panel"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent>Colapsar panel (⌘B)</TooltipContent>
        </Tooltip>
      </div>

      <div className="px-3 pb-2 pt-1.5">
        <Button
          className="btn-gradient w-full justify-start gap-2 border-0 text-white shadow-[0_0_0_1px_rgb(255_255_255/0.10)_inset,0_10px_28px_-10px_color-mix(in_srgb,var(--color-accent)_70%,transparent)] hover:brightness-110"
          onClick={onNewChat}
          disabled={createChat.isPending}
        >
          {createChat.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Nueva conversación
        </Button>
      </div>

      <div className="flex items-center gap-1.5 px-3 pb-1 pt-1">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-faint" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar chats…"
            className="h-8 rounded-lg pl-8 text-xs"
          />
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => fileRef.current?.click()}
              className="rounded-lg p-1.5 text-fg-faint transition-colors hover:bg-surface-2 hover:text-fg"
              aria-label="Importar conversación"
            >
              <Upload className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent>Importar conversación (JSON)</TooltipContent>
        </Tooltip>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onImport(f);
            e.target.value = '';
          }}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2 pt-0.5">
        <AnimatePresence initial={false}>
          {isLoading ? (
            <div className="flex justify-center py-10 text-fg-faint">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : sorted.length === 0 ? (
            <div className="px-4 py-12 text-center text-xs text-fg-faint">
              {query ? 'Sin resultados' : 'Empieza una conversación'}
            </div>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pb-2">
              {pinned.length > 0 && (
                <Section title="Fijados" count={pinned.length}>
                  {pinned.map((c) => (
                    <ChatRow key={c.id} chat={c} active={c.id === conversationId} onSelect={() => void selectConversation(c.id)} onAction={() => undefined} />
                  ))}
                </Section>
              )}
              {starred.length > 0 && (
                <Section title="Favoritos" count={starred.length}>
                  {starred.map((c) => (
                    <ChatRow key={c.id} chat={c} active={c.id === conversationId} onSelect={() => void selectConversation(c.id)} onAction={() => undefined} />
                  ))}
                </Section>
              )}
              {recent.length > 0 && (
                <Section title="Recientes" count={recent.length}>
                  {recent.map((c) => (
                    <ChatRow key={c.id} chat={c} active={c.id === conversationId} onSelect={() => void selectConversation(c.id)} onAction={() => undefined} />
                  ))}
                </Section>
              )}

              <Section title="Carpetas" count={folders?.length}>
                <div className="space-y-px">
                  {folders?.map((folder) => {
                    const items = inFolders.filter((c) => c.folder_id === folder.id);
                    const isOpen = expanded.has(folder.id);
                    return (
                      <div key={folder.id} className="group">
                        <div
                          className="flex w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-[7px] text-sm text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
                          onClick={() => toggleFolder(folder.id)}
                        >
                          <ChevronRight className={cn('h-3.5 w-3.5 shrink-0 transition-transform duration-200', isOpen && 'rotate-90')} />
                          <Folder className="h-4 w-4 shrink-0 text-fg-faint" />
                          <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                          <span className="rounded-full bg-surface-2 px-1.5 text-[9px] font-medium text-fg-faint">
                            {items.length}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const name = window.prompt('Nuevo nombre de carpeta', folder.name);
                              if (name?.trim()) renameFolder.mutate({ id: folder.id, name: name.trim() });
                            }}
                            className="hidden rounded p-1 text-fg-faint hover:text-fg group-hover:block"
                            aria-label="Renombrar carpeta"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm(`¿Eliminar carpeta "${folder.name}"?`)) deleteFolder.mutate(folder.id);
                            }}
                            className="hidden rounded p-1 text-fg-faint hover:text-danger group-hover:block"
                            aria-label="Eliminar carpeta"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.18, ease: 'easeOut' }}
                              className="overflow-hidden"
                            >
                              <div className="mt-0.5 space-y-px border-l border-border pl-3">
                                {items.map((c) => (
                                  <ChatRow key={c.id} chat={c} active={c.id === conversationId} onSelect={() => void selectConversation(c.id)} onAction={() => undefined} />
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                  <button
                    onClick={() => {
                      const name = window.prompt('Nombre de la nueva carpeta');
                      if (name?.trim()) createFolder.mutate(name.trim());
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-[7px] text-sm text-fg-faint transition-colors hover:bg-surface-2 hover:text-fg"
                  >
                    <FolderPlus className="h-4 w-4" />
                    Nueva carpeta
                  </button>
                </div>
              </Section>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="shrink-0 border-t border-border-soft px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-7 w-7 items-center justify-center rounded-lg bg-surface-2 ring-1 ring-border">
            <Cpu className="h-3.5 w-3.5 text-accent" />
            <span
              className={cn(
                'absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full ring-2 ring-surface',
                modelInRam ? 'bg-success' : 'bg-warning',
              )}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-medium text-fg-muted">{currentModel?.name ?? activeModel}</p>
            <p className="text-[10px] text-fg-faint">
              {modelInRam ? 'Modelo en memoria' : 'Se cargará al usar'}
            </p>
          </div>
          <span className="rounded-md border border-border bg-surface-2 px-1.5 py-px text-[9px] font-medium uppercase tracking-wider text-fg-faint">
            v0.1
          </span>
        </div>
      </div>
    </div>
  );
}
