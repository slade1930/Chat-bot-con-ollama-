'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { api } from '@/lib/api/client';
import type { Conversation, ModelInfo } from '@/types';

export const keys = {
  chats: ['chats'] as const,
  chat: (id: string) => ['chats', id] as const,
  messages: (id: string) => ['messages', id] as const,
  folders: ['folders'] as const,
  models: ['models'] as const,
};

// ---- Consultas ---------------------------------------------------------------

export function useConversations() {
  return useQuery({ queryKey: keys.chats, queryFn: api.listChats });
}

export function useFolders() {
  return useQuery({ queryKey: keys.folders, queryFn: api.listFolders });
}

export function useModels() {
  return useQuery({
    queryKey: keys.models,
    queryFn: api.listModels,
    refetchInterval: 30_000,
  });
}

export function useMessages(conversationId: string | null) {
  return useQuery({
    queryKey: keys.messages(conversationId ?? ''),
    queryFn: () => api.listMessages(conversationId!),
    enabled: Boolean(conversationId),
  });
}

// ---- Mutaciones --------------------------------------------------------------

export function useCreateChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data?: Partial<Conversation>) => api.createChat(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.chats }),
  });
}

export function useDeleteChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteChat(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.chats }),
  });
}

export function useUpdateChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Conversation> }) => api.updateChat(id, data),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: keys.chats });
      if (updated) qc.setQueryData(keys.chat(updated.id), updated);
    },
  });
}

export function useDuplicateChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.duplicateChat(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.chats }),
  });
}

export function useCreateFolder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.createFolder(name),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.folders }),
  });
}

export function useRenameFolder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => api.renameFolder(id, name),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.folders }),
  });
}

export function useDeleteFolder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteFolder(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.folders }),
  });
}

export function useModelsQuery(): { models: ModelInfo[]; loaded: string[] } {
  const { data } = useModels();
  return { models: data ?? [], loaded: (data ?? []).filter((m) => m.loaded).map((m) => m.name) };
}
