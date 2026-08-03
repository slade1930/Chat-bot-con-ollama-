import type { ChatExport, Conversation, DocumentInfo, Folder, Message, ModelInfo } from '@/types';

const BASE = '/api';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? body.message ?? detail;
    } catch {
      /* ignore */
    }
    throw new ApiError(String(detail), res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  // Chats
  listChats: () => request<Conversation[]>('/chats'),
  createChat: (data?: Partial<Conversation>) =>
    request<Conversation>('/chats', { method: 'POST', body: JSON.stringify(data ?? {}) }),
  getChat: (id: string) => request<Conversation>(`/chats/${id}`),
  updateChat: (id: string, data: Partial<Conversation>) =>
    request<Conversation>(`/chats/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteChat: (id: string) => request<void>(`/chats/${id}`, { method: 'DELETE' }),
  duplicateChat: (id: string) => request<Conversation>(`/chats/${id}/duplicate`, { method: 'POST' }),
  exportChat: (id: string) => request<ChatExport>(`/chats/${id}/export`),

  // Mensajes
  listMessages: (chatId: string) => request<Message[]>(`/chats/${chatId}/messages`),

  // Carpetas
  listFolders: () => request<Folder[]>('/folders'),
  createFolder: (name: string) =>
    request<Folder>('/folders', { method: 'POST', body: JSON.stringify({ name }) }),
  renameFolder: (id: string, name: string) =>
    request<Folder>(`/folders/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) }),
  deleteFolder: (id: string) => request<void>(`/folders/${id}`, { method: 'DELETE' }),

  // Modelos
  listModels: () => request<ModelInfo[]>('/models'),
  listLoadedModels: () => request<string[]>('/models/loaded'),
  loadModel: (name: string) => request<{ loaded: boolean }>(`/models/${encodeURIComponent(name)}/load`, { method: 'POST' }),

  // Archivos / RAG
  uploadFiles: (chatId: string, files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    return fetch(`${BASE}/chats/${chatId}/files`, { method: 'POST', body: form }).then(async (res) => {
      if (!res.ok) throw new ApiError(String(res.statusText), res.status);
      return (await res.json()) as DocumentInfo[];
    });
  },
  listFiles: (chatId: string) => request<DocumentInfo[]>(`/chats/${chatId}/files`),
  deleteFile: (documentId: string) => request<void>(`/files/${documentId}`, { method: 'DELETE' }),
  summarizeChat: (chatId: string, model?: string) =>
    request<{ summary: string }>(`/chats/${chatId}/summarize`, {
      method: 'POST',
      body: JSON.stringify({ model }),
    }),

  // Utilidades
  importChat: (payload: ChatExport) =>
    request<Conversation>('/chats/import', { method: 'POST', body: JSON.stringify(payload) }),
};
