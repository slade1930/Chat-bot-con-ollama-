'use client';

import { create } from 'zustand';

import { api } from '@/lib/api/client';
import { chatSocket } from '@/lib/ws/client';
import type { Citation, Message, ModelInfo, WsEvent } from '@/types';

interface StreamingState {
  messageId: string;
  model: string;
  content: string;
  inputTokens: number;
  outputTokens: number;
  citations: Citation[];
}

interface ChatState {
  conversationId: string | null;
  messages: Message[];
  streaming: StreamingState | null;
  isStreaming: boolean;
  models: ModelInfo[];
  activeModel: string;
  activeAgent: string;
  error: string | null;

  setModels: (models: ModelInfo[]) => void;
  setActiveModel: (model: string) => void;
  setActiveAgent: (agent: string) => void;
  selectConversation: (id: string) => Promise<void>;
  clearConversation: () => void;
  startStream: (conversationId: string, content: string, parentId?: string, attachments?: string[]) => Promise<void>;
  ensureConversation: () => Promise<string | null>;
  send: (content: string, attachments?: string[]) => void;
  stop: () => void;
  handleWsEvent: (event: WsEvent) => void;
  removeStreaming: () => void;
  finalizeMessage: (id: string, status: Message['status']) => void;
  patchMessage: (id: string, patch: Partial<Message>) => void;
}

const DEFAULT_MODEL = 'qwen2.5:3b';

export const useChatStore = create<ChatState>((set, get) => ({
  conversationId: null,
  messages: [],
  streaming: null,
  isStreaming: false,
  models: [],
  activeModel: DEFAULT_MODEL,
  activeAgent: 'general',
  error: null,

  setModels: (models) => {
    const current = get().activeModel;
    const chatModels = models.filter((m) => m.kind === 'chat');
    const exists = chatModels.some((m) => m.name === current);
    set({
      models,
      activeModel: exists ? current : (chatModels[0]?.name ?? DEFAULT_MODEL),
    });
  },

  setActiveModel: (model) => {
    set({ activeModel: model });
    void api.loadModel(model).catch(() => undefined);
  },
  setActiveAgent: (agent) => set({ activeAgent: agent }),

  clearConversation: () => set({ conversationId: null, messages: [], streaming: null, isStreaming: false }),

  selectConversation: async (id) => {
    const existing = get().conversationId;
    if (existing !== id) {
      chatSocket.sendStop(existing ?? '');
    }
    set({ conversationId: id, streaming: null, isStreaming: false, error: null });
    try {
      const messages = await api.listMessages(id);
      set({ messages });
    } catch {
      set({ messages: [], error: 'No se pudieron cargar los mensajes.' });
    }
  },

  send: (content, attachments?: string[]) => {
    const { conversationId, activeModel, isStreaming, messages, streaming } = get();
    if (isStreaming) return;
    const text = content.trim();
    if (!text) return;

    if (!conversationId) {
      // Nuevo chat: lo creamos y luego enviamos
      void (async () => {
        try {
          const chat = await api.createChat({ model: activeModel, agent_key: get().activeAgent });
          set({ conversationId: chat.id });
          await get().startStream(chat.id, text, undefined, attachments);
        } catch (e) {
          set({ error: e instanceof Error ? e.message : 'Error al crear el chat.' });
        }
      })();
      return;
    }

    void get().startStream(conversationId, text, messages.length ? undefined : streaming?.messageId, attachments);
  },

  ensureConversation: async (): Promise<string | null> => {
    const existing = get().conversationId;
    if (existing) return existing;
    try {
      const chat = await api.createChat({ model: get().activeModel, agent_key: get().activeAgent });
      set({ conversationId: chat.id });
      return chat.id;
    } catch (e) {
      set({ error: e instanceof Error ? e.message : 'Error al crear el chat.' });
      return null;
    }
  },

  startStream: async (conversationId: string, content: string, parentId?: string, attachments?: string[]) => {
    const { messages } = get();
    const userMessage: Message = {
      id: crypto.randomUUID(),
      conversation_id: conversationId,
      role: 'user',
      content,
      parent_id: parentId ?? null,
      model: null,
      input_tokens: null,
      output_tokens: null,
      status: 'complete',
      sequence: messages.length + 1,
      created_at: new Date().toISOString(),
    };
    set({ messages: [...messages, userMessage], error: null });

    chatSocket.connect();
    chatSocket.sendStart({
      conversation_id: conversationId,
      content,
      parent_id: parentId,
      model: get().activeModel,
      temperature: 0.7,
      attachments,
    });
  },

  stop: () => {
    const { conversationId } = get();
    if (conversationId) chatSocket.sendStop(conversationId);
  },

  handleWsEvent: (event) => {
    const state = get();
    switch (event.type) {
      case 'message_start': {
        const placeholder: Message = {
          id: event.message_id,
          conversation_id: state.conversationId ?? '',
          role: 'assistant',
          content: '',
          parent_id: null,
          model: event.model,
          input_tokens: 0,
          output_tokens: 0,
          status: 'streaming',
          sequence: state.messages.length + 1,
          created_at: new Date().toISOString(),
        };
        set({
          messages: [...state.messages.filter((m) => m.status !== 'streaming'), placeholder],
          streaming: {
            messageId: event.message_id,
            model: event.model,
            content: '',
            inputTokens: 0,
            outputTokens: 0,
            citations: [],
          },
          isStreaming: true,
        });
        break;
      }
      case 'citation': {
        if (!state.streaming || state.streaming.messageId !== event.message_id) return;
        const citation: Citation = { document_id: event.document_id, title: event.title, snippet: event.snippet };
        const citations = [...state.streaming.citations.filter((c) => c.document_id !== citation.document_id), citation];
        set({ streaming: { ...state.streaming, citations } });
        break;
      }
      case 'token': {
        if (!state.streaming || state.streaming.messageId !== event.message_id) return;
        const updated: StreamingState = {
          ...state.streaming,
          content: state.streaming.content + event.delta,
          outputTokens: state.streaming.outputTokens + 1,
        };
        set({
          streaming: updated,
          messages: state.messages.map((m) =>
            m.id === event.message_id ? { ...m, content: updated.content } : m,
          ),
        });
        break;
      }
      case 'message_complete': {
        const content = state.streaming?.content ?? '';
        const citations = state.streaming?.citations ?? [];
        const final = { content, inputTokens: event.input_tokens, outputTokens: event.output_tokens };
        set({
          streaming: null,
          isStreaming: false,
          messages: state.messages.map((m) =>
            m.id === event.message_id
              ? {
                  ...m,
                  content: final.content,
                  input_tokens: event.input_tokens,
                  output_tokens: event.output_tokens,
                  status: 'complete',
                  citations: citations.length ? citations : undefined,
                }
              : m,
          ),
        });
        break;
      }
      case 'interrupted': {
        set({
          streaming: null,
          isStreaming: false,
          messages: state.messages.map((m) =>
            m.id === event.message_id ? { ...m, status: 'interrupted' } : m,
          ),
        });
        break;
      }
      case 'error': {
        set({ isStreaming: false, streaming: null, error: event.message });
        break;
      }
      default:
        break;
    }
  },

  removeStreaming: () =>
    set({
      streaming: null,
      isStreaming: false,
      messages: get().messages.map((m) =>
        m.status === 'streaming' ? { ...m, status: 'interrupted' } : m,
      ),
    }),

  finalizeMessage: (id, status) => {
    const { messages } = get();
    const target = messages.find((m) => m.id === id);
    const content = target?.content ?? '';
    set({
      streaming: null,
      isStreaming: false,
      messages: messages.map((m) =>
        m.id === id ? { ...m, status, content: status === 'complete' ? content : m.content } : m,
      ),
    });
  },

  patchMessage: (id, patch) =>
    set({ messages: get().messages.map((m) => (m.id === id ? { ...m, ...patch } : m)) }),
}));

// Suscripción única al socket
if (typeof window !== 'undefined') {
  chatSocket.subscribe((event) => useChatStore.getState().handleWsEvent(event));
}
