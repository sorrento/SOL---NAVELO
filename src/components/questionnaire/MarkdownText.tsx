import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export const MarkdownText: React.FC<{ content: string; inline?: boolean }> = ({ content, inline = false }) => {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children }) => (inline ? <>{children}</> : <p style={{ margin: '0 0 4px 0' }}>{children}</p>),
        strong: ({ children }) => <strong style={{ fontWeight: 700 }}>{children}</strong>,
        em: ({ children }) => <em style={{ fontStyle: 'italic' }}>{children}</em>,
        code: ({ children }) => (
          <code
            style={{
              backgroundColor: '#f1f5f9',
              color: '#0f172a',
              padding: '1px 5px',
              borderRadius: '4px',
              fontSize: '0.88em',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              border: '1px solid #e2e8f0'
            }}
          >
            {children}
          </code>
        ),
        a: ({ href, children }) => (
          <a href={href} target="_blank" rel="noreferrer" style={{ color: '#1e3a8a', textDecoration: 'underline' }}>
            {children}
          </a>
        ),
        ul: ({ children }) => <ul style={{ margin: '4px 0 6px 18px', padding: 0 }}>{children}</ul>,
        ol: ({ children }) => <ol style={{ margin: '4px 0 6px 18px', padding: 0 }}>{children}</ol>,
        li: ({ children }) => <li style={{ marginBottom: '2px' }}>{children}</li>
      }}
    >
      {content}
    </ReactMarkdown>
  );
};
