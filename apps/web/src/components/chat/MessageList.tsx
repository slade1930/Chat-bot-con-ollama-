'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Check, Copy, FileText, RefreshCw, User } from 'lucide-react';
import * as React from 'react';

import { Markdown } from '@/components/chat/Markdown';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { Message } from '@/types';

function AssistantAvatar() {
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent-2 text-white shadow-lg">
      <Bot className="h-4.5 w-4.5" />
    </div>
  );
}

function UserAvatar() {
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-fg-muted ring-1 ring-border">
      <User className="h-4 w-4" />
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <button
      onClick={() => {
        void navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
      className="rounded-md p-1 text-fg-faint transition-colors hover:bg-surface-2 hover:text-fg"
      aria-label="Copiar mensaje"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1 py-1">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-fg-faint"
          animate={{ opacity: [0.3, 1, 0.3], y: [0, -2, 0] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }}
        />
      ))}
    </div>
  );
}

function CitationChips({ message }: { message: Message }) {
  const citations = message.citations ?? [];
  if (!citations.length) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5 pl-1">
      <span className="text-[10px] font-medium uppercase tracking-wide text-fg-faint">Fuentes</span>
      {citations.map((c) => (
        <Tooltip key={c.document_id}>
          <TooltipTrigger asChild>
            <span className="inline-flex max-w-[220px] cursor-help items-center gap-1 rounded-lg border border-border bg-surface-2 px-2 py-0.5 text-[11px] text-fg-muted transition-colors hover:border-accent/40 hover:text-fg">
              <FileText className="h-3 w-3 shrink-0 text-accent" />
              <span className="truncate">{c.title}</span>
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <p className="text-[11px] leading-relaxed">“{c.snippet}”</p>
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}

export function MessageItem({ message }: { message: Message }) {
  const isUser = message.role === 'user';
  const isStreaming = message.status === 'streaming';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className={`group flex w-full gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
    >
      {isUser ? <UserAvatar /> : <AssistantAvatar />}
      <div className={`flex max-w-[85%] flex-col gap-1.5 ${isUser ? 'items-end' : 'items-start'}`}>
        <div className="flex items-center gap-2 px-1">
          <span className="text-xs font-medium text-fg-muted">{isUser ? 'Tú' : 'Slazx'}</span>
          {!isUser && message.model && (
            <span className="rounded-md border border-border bg-surface-2 px-1.5 py-0.5 text-[10px] text-fg-faint">
              {message.model}
            </span>
          )}
        </div>

        <div
          className={`rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
            isUser
              ? 'rounded-tr-md bg-accent text-white shadow-[0_1px_0_rgb(255_255_255/0.1)_inset,0_8px_24px_-10px_color-mix(in_srgb,var(--color-accent)_50%,transparent)]'
              : 'rounded-tl-md'
          }`}
        >
          {isStreaming && !message.content ? (
            <TypingDots />
          ) : (
            <>
              {isUser ? <p className="whitespace-pre-wrap">{message.content}</p> : <Markdown content={message.content} />}
              {isStreaming && message.content && <TypingDots />}
            </>
          )}
        </div>

        {message.status === 'error' && (
          <p className="px-1 text-xs text-danger">Ocurrió un error al generar la respuesta.</p>
        )}
        {message.status === 'interrupted' && (
          <p className="px-1 text-xs text-fg-faint">Generación detenida.</p>
        )}
        {!isUser && <CitationChips message={message} />}

        <div
          className={`flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 ${
            isUser ? 'flex-row-reverse' : ''
          }`}
        >
          <CopyButton text={message.content} />
          {!isUser && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  className="rounded-md p-1 text-fg-faint transition-colors hover:bg-surface-2 hover:text-fg"
                  aria-label="Regenerar respuesta"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent>Regenerar (próximamente)</TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function MessageList({ messages }: { messages: Message[] }) {
  const endRef = React.useRef<HTMLDivElement>(null);
  const stickToBottom = React.useRef(true);

  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  React.useEffect(() => {
    if (stickToBottom.current) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages]);

  return (
    <div onScroll={onScroll} className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
        <AnimatePresence initial={false}>
          {messages.map((m) => (
            <MessageItem key={m.id} message={m} />
          ))}
        </AnimatePresence>
        <div ref={endRef} />
      </div>
    </div>
  );
}
