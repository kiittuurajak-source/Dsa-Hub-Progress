'use client';
// Renders an answer exactly as written in the JSON: GitHub-style Markdown (tables, bold, lists, inline code, ``` code blocks)
// and every single line break. The text itself is never changed — only how it is drawn.
import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';

const LIST_OR_TABLE = /^\s*([-*•]\s|\d+[.)]\s|\|)/;

// A few answers contain little ASCII diagrams (e.g. the inheritance trees). Markdown would squash their leading spaces,
// so those paragraphs are drawn as preformatted text. Fenced ``` blocks and normal paragraphs are left untouched.
export function preformatDiagrams(text: string): string {
  return text
    .split(/(```[\s\S]*?```)/g)
    .map((part) => {
      if (part.startsWith('```')) return part;
      return part
        .split(/(\n\s*\n)/g)
        .map((block) => {
          const lines = block.split('\n');
          if (lines.length < 2) return block;
          if (LIST_OR_TABLE.test(lines[0]) || lines[0].trimStart().startsWith('**')) return block;
          const indentedPlain = lines.slice(1).some((l) => /^\s+\S/.test(l) && !LIST_OR_TABLE.test(l));
          return indentedPlain ? '```\n' + block + '\n```' : block;
        })
        .join('');
    })
    .join('');
}

export default function TechMarkdown({ text }: { text: string }) {
  return (
    <div className="tech-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        components={{ table: ({ node: _node, ...props }) => <div className="tech-table-wrap"><table {...props} /></div> }}
      >
        {preformatDiagrams(text)}
      </ReactMarkdown>
    </div>
  );
}
