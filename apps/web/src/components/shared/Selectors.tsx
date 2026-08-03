'use client';

import { Bot, Check, Cpu, Loader2 } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useModelsQuery } from '@/lib/hooks/useApi';
import { useChatStore } from '@/stores/chatStore';
import { cn } from '@/lib/utils';

const AGENTS = [
  { key: 'general', name: 'General', icon: 'sparkles' },
  { key: 'programador', name: 'Programador', icon: 'code' },
  { key: 'analista', name: 'Analista', icon: 'chart' },
  { key: 'escritor', name: 'Escritor', icon: 'pen' },
  { key: 'traductor', name: 'Traductor', icon: 'languages' },
  { key: 'investigador', name: 'Investigador', icon: 'search' },
  { key: 'matematico', name: 'Matemático', icon: 'sigma' },
  { key: 'devops', name: 'DevOps', icon: 'server' },
  { key: 'dba', name: 'Bases de Datos', icon: 'database' },
  { key: 'linux', name: 'Linux', icon: 'terminal' },
];

function triggerCls(active = false) {
  return cn(
    'flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all',
    active
      ? 'border-accent/40 bg-accent/10 text-fg'
      : 'border-border bg-surface text-fg-muted hover:border-border-soft hover:bg-surface-2 hover:text-fg',
  );
}

export function ModelSelector() {
  const { models } = useModelsQuery();
  const { activeModel, setActiveModel } = useChatStore();
  const current = models.find((m) => m.name === activeModel);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={triggerCls(Boolean(current?.loaded))}>
        {models.length === 0 ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-fg-faint" />
        ) : (
          <Cpu className={cn('h-3.5 w-3.5', current?.loaded ? 'text-accent' : 'text-fg-faint')} />
        )}
        <span className="max-w-[160px] truncate">{current?.name ?? activeModel}</span>
        {current?.loaded && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-96 w-64 overflow-y-auto">
        <DropdownMenuLabel className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-faint">
          Modelos disponibles
        </DropdownMenuLabel>
        {models.filter((m) => m.kind === 'chat').map((m) => (
          <DropdownMenuItem key={m.name} onClick={() => setActiveModel(m.name)}>
            <Cpu className={cn('h-4 w-4', m.name === activeModel && 'text-accent')} />
            <span className="flex-1">{m.name}</span>
            {m.loaded && <span className="text-[10px] font-medium text-success">en RAM</span>}
            <span className="text-[10px] text-fg-faint">{m.sizeGigabytes} GB</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AgentSelector() {
  const { activeAgent, setActiveAgent } = useChatStore();
  const current = AGENTS.find((a) => a.key === activeAgent) ?? AGENTS[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={triggerCls()}>
        <Bot className="h-3.5 w-3.5 text-accent-2" />
        <span className="max-w-[120px] truncate">{current.name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-96 w-56 overflow-y-auto">
        <DropdownMenuLabel className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-faint">
          Agente
        </DropdownMenuLabel>
        {AGENTS.map((a) => (
          <DropdownMenuItem key={a.key} onClick={() => setActiveAgent(a.key)}>
            <span className="flex-1">{a.name}</span>
            {a.key === activeAgent && <Check className="h-3.5 w-3.5 text-accent" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
