'use client';

import { Check, Copy, Loader2 } from 'lucide-react';
import * as React from 'react';
import { createHighlighter, type Highlighter } from 'shiki';

let highlighterPromise: Promise<Highlighter> | null = null;

function getHighlighter() {
  if (!highlighterPromise) {
    highlighterPromise = import('@shikijs/themes/github-dark').then(({ default: githubDark }) =>
      createHighlighter({
        themes: [githubDark],
        langs: [],
      }),
    );
  }
  return highlighterPromise;
}

async function highlight(language: string | undefined, code: string): Promise<string> {
  const hl = await getHighlighter();
  const lang = language && hl.getLoadedLanguages().includes(language as never) ? language : 'plaintext';
  if (lang === 'plaintext' && language) {
    try {
      const hlLoaded = await getHighlighter();
      await hlLoaded.loadLanguage(language as never).catch(() => undefined);
      const has = hlLoaded.getLoadedLanguages().includes(language as never);
      if (has) {
        return hlLoaded.codeToHtml(code, {
          lang: language as never,
          theme: 'github-dark',
        });
      }
    } catch {
      /* idioma no soportado */
    }
  }
  return hl.codeToHtml(code, { lang: lang as never, theme: 'github-dark' });
}

export function CodeBlock({
  language,
  code,
}: {
  language: string | undefined;
  code: string;
}) {
  return <CodeBlockInner key={`${language ?? ''}\u0000${code}`} language={language} code={code} />;
}

function CodeBlockInner({
  language,
  code,
}: {
  language: string | undefined;
  code: string;
}) {
  const [html, setHtml] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    void highlight(language, code).then((h) => {
      if (alive) setHtml(h);
    });
    return () => {
      alive = false;
    };
  }, [code, language]);

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="group relative overflow-hidden rounded-xl border border-border bg-[#0d1117]">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5">
        <span className="font-mono text-[11px] uppercase tracking-wider text-fg-faint">
          {language ?? 'text'}
        </span>
        <button
          onClick={copy}
          className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-fg-faint transition-colors hover:bg-white/10 hover:text-fg"
          aria-label="Copiar código"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      {html ? (
        <div
          className="overflow-x-auto px-4 py-3 text-[13px] leading-relaxed [&_pre]:bg-transparent [&_pre]:p-0"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <div className="flex items-center gap-2 px-4 py-3 text-fg-faint">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span className="font-mono text-xs">Resaltando…</span>
        </div>
      )}
    </div>
  );
}
