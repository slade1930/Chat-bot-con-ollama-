export type Role = 'user' | 'assistant' | 'system';

export type MessageStatus = 'pending' | 'streaming' | 'complete' | 'interrupted' | 'error';

export interface Conversation {
  id: string;
  title: string;
  folder_id: string | null;
  model: string | null;
  agent_key: string | null;
  temperature: number | null;
  system_prompt: string | null;
  is_pinned: boolean;
  is_starred: boolean;
  is_archived: boolean;
  summary: string | null;
  settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: Role;
  content: string;
  parent_id: string | null;
  model: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  status: MessageStatus;
  sequence: number;
  created_at: string;
  citations?: Citation[];
  attachments?: DocumentInfo[];
}

export interface Citation {
  document_id: string;
  title: string;
  snippet: string;
}

export interface DocumentInfo {
  id: string;
  filename: string;
  status: 'processing' | 'ready' | 'error';
  size_bytes: number;
  chunk_count: number;
  content_hash: string;
  error: string | null;
  metadata: Record<string, unknown>;
}

export interface Folder {
  id: string;
  name: string;
  position: number;
}

export interface ModelInfo {
  name: string;
  size: number;
  sizeGigabytes: number;
  family: string | null;
  contextLength: number | null;
  ram: number | null;
  loaded: boolean;
  kind: 'chat' | 'embedding';
}

export interface ChatExport {
  version: number;
  conversation: {
    title: string;
    model: string | null;
    agent_key: string | null;
    temperature: number | null;
    system_prompt: string | null;
    created_at: string;
  };
  messages: {
    role: Role;
    content: string;
    model: string | null;
    created_at: string;
  }[];
}

// ---- WebSocket protocolo ----

export type WsEvent =
  | { type: 'message_start'; message_id: string; model: string }
  | { type: 'token'; message_id: string; delta: string }
  | { type: 'tool_call'; id: string; name: string; args: Record<string, unknown>; requires_approval: boolean }
  | { type: 'tool_status'; id: string; status: string; progress?: number }
  | { type: 'tool_result'; id: string; ok: boolean; truncated_output?: string }
  | { type: 'citation'; message_id: string; document_id: string; title: string; snippet: string }
  | { type: 'message_complete'; message_id: string; model: string; input_tokens: number; output_tokens: number; latency_ms: number }
  | { type: 'interrupted'; message_id: string }
  | { type: 'error'; code: string; message: string }
  | { type: 'pong' };

export interface ChatStartPayload {
  conversation_id: string;
  content: string;
  parent_id?: string;
  model?: string;
  temperature?: number;
  system_prompt?: string;
  attachments?: string[];
}

export interface Agent {
  key: string;
  name: string;
  description: string;
  icon: string;
  system_prompt: string;
  default_model: string | null;
  temperature: number;
  tools: string[];
  is_builtin: boolean;
  is_active: boolean;
}
