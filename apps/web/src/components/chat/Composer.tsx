'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, FileText, Loader2, Paperclip, Square, X } from 'lucide-react';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { api } from '@/lib/api/client';
import { useChatStore } from '@/stores/chatStore';

interface Attachment {
  id: string;
  name: string;
}

const MAX_FILE_SIZE = 20 * 1024 * 1024;

export function Composer() {
  const [value, setValue] = React.useState('');
  const [isDragging, setIsDragging] = React.useState(false);
  const [attachments, setAttachments] = React.useState<Attachment[]>([]);
  const [uploading, setUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const { send, stop, isStreaming, ensureConversation } = useChatStore();

  const autosize = React.useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, []);

  React.useEffect(autosize, [value, autosize]);

  const uploadFiles = async (files: File[]) => {
    const valid = files.filter((f) => f.size <= MAX_FILE_SIZE);
    const oversized = files.length - valid.length;
    if (!valid.length) {
      setUploadError(oversized ? 'Algunos archivos superan los 20 MB.' : 'No se pudo subir el archivo.');
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const chatId = await ensureConversation();
      if (!chatId) {
        setUploadError('No se pudo crear la conversación.');
        return;
      }
      const docs = await api.uploadFiles(chatId, valid);
      const ready = docs.filter((d) => d.status === 'ready').map((d) => ({ id: d.id, name: d.filename }));
      const failed = docs.filter((d) => d.status === 'error');
      if (failed.length) {
        setUploadError(`No se pudo leer: ${failed.map((d) => d.filename).join(', ')}`);
      }
      if (ready.length) setAttachments((prev) => [...prev, ...ready]);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : 'Error al subir los archivos.');
    } finally {
      setUploading(false);
    }
  };

  const submit = () => {
    const text = value.trim();
    if (!text || isStreaming || uploading) return;
    send(text, attachments.length ? attachments.map((a) => a.id) : undefined);
    setValue('');
    setAttachments([]);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div
      className="relative mx-auto w-full max-w-3xl"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length) void uploadFiles(files);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        accept=".txt,.md,.csv,.json,.pdf,.docx,.doc,.html,.xml"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) void uploadFiles(files);
          e.target.value = '';
        }}
      />

      <AnimatePresence>
        {isDragging && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl border-2 border-dashed border-accent/60 bg-accent/10 backdrop-blur-sm"
          >
            <div className="flex flex-col items-center gap-2 text-accent">
              <Paperclip className="h-8 w-8" />
              <span className="text-sm font-medium">Suelta tus archivos aquí</span>
              <span className="text-xs text-fg-faint">TXT, MD, CSV, JSON, PDF, DOCX… (máx. 20 MB)</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="glass-strong rounded-2xl border border-border p-2 shadow-2xl transition-colors focus-within:border-accent/40">
        <AnimatePresence>
          {(attachments.length > 0 || uploading) && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap items-center gap-1.5 px-1 pb-1 pt-1">
                {attachments.map((a) => (
                  <span
                    key={a.id}
                    className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 py-1 pl-2 pr-1 text-xs text-fg-muted"
                  >
                    <FileText className="h-3.5 w-3.5 text-accent" />
                    <span className="max-w-[180px] truncate">{a.name}</span>
                    <button
                      className="rounded p-0.5 text-fg-faint transition-colors hover:bg-surface hover:text-fg"
                      onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== a.id))}
                      aria-label={`Quitar ${a.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {uploading && (
                  <span className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-2 py-1 text-xs text-fg-muted">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                    Subiendo…
                  </span>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={isStreaming ? 'Generando…' : 'Escribe un mensaje…  (Enter para enviar)'}
          rows={1}
          className="max-h-[220px] w-full resize-none bg-transparent px-3 py-2 text-[15px] leading-relaxed text-fg placeholder:text-fg-faint outline-none"
          disabled={isStreaming}
        />
        {uploadError && <p className="px-3 pb-1 text-xs text-danger">{uploadError}</p>}
        <div className="flex items-center justify-between px-1 pt-1">
          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Adjuntar archivos"
                  disabled={uploading || isStreaming}
                  onClick={() => inputRef.current?.click()}
                >
                  <Paperclip className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Adjuntar archivos (PDF, DOCX, TXT…)</TooltipContent>
            </Tooltip>
          </div>
          <div className="flex items-center gap-2">
            {value.length > 0 && (
              <Button variant="ghost" size="icon-sm" aria-label="Limpiar" onClick={() => setValue('')}>
                <X className="h-4 w-4" />
              </Button>
            )}
            {isStreaming ? (
              <Button size="icon" variant="secondary" aria-label="Detener generación" onClick={stop}>
                <Square className="h-4 w-4 fill-current" />
              </Button>
            ) : (
              <motion.div whileTap={{ scale: 0.9 }}>
                <Button
                  size="icon"
                  aria-label="Enviar mensaje"
                  onClick={submit}
                  disabled={!value.trim() || uploading}
                  className="disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
              </motion.div>
            )}
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-fg-faint">
        Slazx puede cometer errores. Verifica la información importante.
      </p>
    </div>
  );
}
