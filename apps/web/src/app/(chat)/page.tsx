'use client';

import { motion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';

import { Composer } from '@/components/chat/Composer';
import { MessageList } from '@/components/chat/MessageList';
import { useChatStore } from '@/stores/chatStore';

const SUGGESTIONS = [
  'Explícame los conceptos de SQL con ejemplos',
  'Diseña una página de aterrizaje para una cafetería',
  'Traduce y mejora este texto profesional',
  'Ayúdame a depurar este error de TypeScript',
];

function EmptyState() {
  const send = useChatStore((s) => s.send);

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="flex w-full max-w-2xl flex-col items-center text-center"
      >
        <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 shadow-2xl ring-soft">
          <Sparkles className="h-7 w-7 text-white" />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">¿En qué puedo ayudarte hoy?</h1>
        <p className="mt-2 text-sm text-fg-muted">
          Pregunta cualquier cosa o elige una sugerencia para comenzar.
        </p>

        <div className="mt-10 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
          {SUGGESTIONS.map((s, i) => (
            <motion.button
              key={s}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: 0.05 * i }}
              whileHover={{ y: -2 }}
              onClick={() => send(s)}
              className="group flex items-start justify-between gap-3 rounded-2xl border border-border bg-surface p-4 text-left text-sm text-fg transition-colors hover:border-accent/40 hover:bg-surface-2"
            >
              <span className="leading-relaxed">{s}</span>
              <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-fg-faint transition-colors group-hover:text-accent" />
            </motion.button>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

export default function ChatPage() {
  const conversationId = useChatStore((s) => s.conversationId);
  const messages = useChatStore((s) => s.messages);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {conversationId ? (
        <>
          <MessageList messages={messages} />
          <div className="shrink-0 px-4 pb-4 pt-2">
            <Composer />
          </div>
        </>
      ) : (
        <>
          <EmptyState />
          <div className="shrink-0 px-4 pb-4 pt-2">
            <Composer />
          </div>
        </>
      )}
    </div>
  );
}
