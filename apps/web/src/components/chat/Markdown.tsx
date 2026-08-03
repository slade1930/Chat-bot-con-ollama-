'use client';

import rehypeKatex from 'rehype-katex';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import ReactMarkdown from 'react-markdown';

import { CodeBlock } from './CodeBlock';
import { MermaidBlock } from './MermaidBlock';

function isMermaid(lang: string | undefined): boolean {
  return ['mermaid', 'mmd'].includes((lang ?? '').toLowerCase());
}

export function Markdown({ content }: { content: string }) {
  return (
    <div className="markdown min-w-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeSanitize]}
        components={{
          code(props) {
            const { children, className, ...rest } = props;
            const match = /language-([\w-]+)/.exec(className ?? '');
            const lang = match?.[1] ?? undefined;
            const code = String(children ?? '').replace(/\n$/, '');
            if (match && isMermaid(lang)) {
              return <MermaidBlock code={code} />;
            }
            if (match) {
              return <CodeBlock language={lang} code={code} />;
            }
            return (
              <code className={className} {...rest}>
                {children}
              </code>
            );
          },
          a(props) {
            const { href, children, ...rest } = props;
            return (
              <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
