'use client';

import React, { useMemo } from 'react';
import katex from 'katex';

interface MarkdownMathProps {
  content: string;
  className?: string;
}

function renderLatex(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
    });
  } catch {
    return expr;
  }
}

function renderInline(text: string): React.ReactNode[] {
  // Split inline LaTeX ($...$), inline code (`...`), bold (**...**), italic (*...*)
  const tokenRegex =
    /(\$(?!\$)(?:\\.|[^$\\])+\$|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
      const html = renderLatex(part.slice(1, -1), false);
      return (
        <span
          key={idx}
          className="lh-math-inline"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{renderInline(part.slice(2, -2))}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{renderInline(part.slice(1, -1))}</em>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function MarkdownMath({ content, className }: MarkdownMathProps) {
  const blocks = useMemo(() => {
    const out: React.ReactNode[] = [];
    // Extract fenced code blocks and $$...$$ display math blocks first
    const segmentRegex = /(```[\w-]*\n[\s\S]*?```|\$\$[\s\S]*?\$\$)/g;
    const segments = content.split(segmentRegex);

    let keyCounter = 0;
    for (const seg of segments) {
      if (!seg || !seg.trim()) continue;

      if (seg.startsWith('```') && seg.endsWith('```')) {
        const inner = seg.replace(/^```[\w-]*\n?/, '').replace(/```$/, '');
        out.push(
          <pre key={`b_${keyCounter++}`}>
            <code>{inner}</code>
          </pre>
        );
        continue;
      }

      if (seg.startsWith('$$') && seg.endsWith('$$')) {
        const html = renderLatex(seg.slice(2, -2), true);
        out.push(
          <div
            key={`b_${keyCounter++}`}
            className="lh-math-display"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
        continue;
      }

      const paragraphs = seg.split(/\n{2,}/);
      for (const rawPara of paragraphs) {
        const para = rawPara.trim();
        if (!para) continue;

        const lines = para.split('\n');
        const isBulletList = lines.every((l) => /^[-*•]\s+/.test(l.trim()));
        if (isBulletList) {
          out.push(
            <ul key={`b_${keyCounter++}`}>
              {lines.map((l, i) => (
                <li key={i}>{renderInline(l.trim().replace(/^[-*•]\s+/, ''))}</li>
              ))}
            </ul>
          );
          continue;
        }

        const isOrderedList = lines.every((l) => /^\d+\.\s+/.test(l.trim()));
        if (isOrderedList) {
          out.push(
            <ol key={`b_${keyCounter++}`}>
              {lines.map((l, i) => (
                <li key={i}>{renderInline(l.trim().replace(/^\d+\.\s+/, ''))}</li>
              ))}
            </ol>
          );
          continue;
        }

        out.push(
          <p key={`b_${keyCounter++}`}>
            {lines.map((line, i) => (
              <React.Fragment key={i}>
                {i > 0 && <br />}
                {renderInline(line)}
              </React.Fragment>
            ))}
          </p>
        );
      }
    }
    return out;
  }, [content]);

  return <div className={className}>{blocks}</div>;
}
