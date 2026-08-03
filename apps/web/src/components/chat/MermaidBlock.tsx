'use client';

import { Play } from 'lucide-react';
import * as React from 'react';

export function MermaidBlock({ code }: { code: string }) {
  const [html, setHtml] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const mermaid = (await import('mermaid')).default;
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'dark' });
        const { svg } = await mermaid.render(`mm-${crypto.randomUUID().slice(0, 8)}`, code);
        if (alive) setHtml(svg);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Error al renderizar diagrama');
      }
    })();
    return () => {
      alive = false;
    };
  }, [code]);

  if (error) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger">
        <Play className="h-3.5 w-3.5" />
        {error}
      </div>
    );
  }

  if (!html) {
    return (
      <div className="mermaid-container">
        <div className="text-sm text-fg-faint">Renderizando diagrama…</div>
      </div>
    );
  }

  return (
    <iframe
      className="mermaid-container h-auto w-full"
      sandbox=""
      title="Diagrama Mermaid"
      srcDoc={`<!doctype html><html><head><style>body{margin:0;display:flex;justify-content:center;background:transparent}svg{max-width:100%;height:auto}</style></head><body>${html}</body></html>`}
    />
  );
}
