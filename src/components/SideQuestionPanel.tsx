'use client';

import React, { useState } from 'react';
import { MessageCircle, Pin, PinOff, Send, X } from 'lucide-react';
import { MarkdownMath } from './MarkdownMath';
import type { SideThread } from '@/lib/types';

interface SideQuestionPanelProps {
  stepId: string;
  stepTitle: string;
  thread?: SideThread;
  allThreads: SideThread[];
  citation?: string;
  docked: boolean;
  onToggleDock: () => void;
  onSelectThread: (stepId: string, title: string) => void;
  onClearCitation: () => void;
  onClose: () => void;
  onSend: (payload: {
    stepId: string;
    stepTitle: string;
    question: string;
    citation?: string;
  }) => Promise<void>;
}

export function SideQuestionPanel({
  stepId,
  stepTitle,
  thread,
  allThreads,
  citation,
  docked,
  onToggleDock,
  onSelectThread,
  onClearCitation,
  onClose,
  onSend,
}: SideQuestionPanelProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    setSending(true);
    try {
      await onSend({
        stepId,
        stepTitle,
        question: input.trim(),
        citation,
      });
      setInput('');
      onClearCitation();
    } finally {
      setSending(false);
    }
  };

  const containerClass = docked ? 'lh-right-dock' : 'lh-floating-side';

  return (
    <aside className={containerClass} aria-label="Side Questions">
      <div className="lh-dock-header">
        <div className="lh-dock-title">
          <MessageCircle size={14} />
          <span>Side Question</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="lh-icon-btn"
            title={docked ? 'Unpin to floating window' : 'Pin to right panel'}
            onClick={onToggleDock}
          >
            {docked ? <PinOff size={14} /> : <Pin size={14} />}
          </button>
          <button
            type="button"
            className="lh-icon-btn"
            title="Close side question"
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {allThreads.length > 1 && (
        <div
          style={{
            padding: '8px 14px',
            borderBottom: '1px solid var(--border-hairline)',
            display: 'flex',
            gap: 6,
            overflowX: 'auto',
          }}
        >
          {allThreads.map((t) => (
            <button
              key={t.stepId}
              type="button"
              className="lh-topic-chip"
              onClick={() => onSelectThread(t.stepId, t.title)}
              style={
                t.stepId === stepId
                  ? {
                      borderColor: 'var(--accent-ochre-border)',
                      color: 'var(--ink-primary)',
                    }
                  : undefined
              }
            >
              {t.title} ({t.messages.length})
            </button>
          ))}
        </div>
      )}

      <div className="lh-dock-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div
          style={{
            fontSize: 12,
            color: 'var(--ink-muted)',
            paddingBottom: 8,
            borderBottom: '1px solid var(--border-hairline)',
          }}
        >
          Step: <strong style={{ color: 'var(--ink-secondary)' }}>{stepTitle}</strong>
          <div style={{ marginTop: 2 }}>
            Ask clarifications here without losing your place or spoiling active checks.
          </div>
        </div>

        {(!thread || thread.messages.length === 0) && (
          <div
            style={{
              margin: '24px 0',
              textAlign: 'center',
              color: 'var(--ink-muted)',
              fontSize: 13.5,
            }}
          >
            No side questions on this step yet.
          </div>
        )}

        {thread?.messages.map((m) => (
          <div
            key={m.id}
            style={{
              alignSelf: m.role === 'learner' ? 'flex-end' : 'flex-start',
              maxWidth: m.role === 'learner' ? '86%' : '100%',
              padding: m.role === 'learner' ? '9px 12px' : '2px 0',
              borderRadius: m.role === 'learner' ? 11 : 0,
              background: m.role === 'learner' ? 'var(--bg-surface)' : 'transparent',
              border:
                m.role === 'learner' ? '1px solid var(--border-subtle)' : 'none',
              fontSize: 13.8,
              lineHeight: 1.58,
            }}
          >
            {m.citation && (
              <div
                style={{
                  fontSize: 11.5,
                  color: 'var(--ink-muted)',
                  borderLeft: '2px solid var(--accent-ochre)',
                  paddingLeft: 8,
                  marginBottom: 6,
                  fontStyle: 'italic',
                }}
              >
                “{m.citation}”
              </div>
            )}
            <MarkdownMath content={m.content} />
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        style={{
          padding: 12,
          borderTop: '1px solid var(--border-hairline)',
          background: 'var(--bg-surface)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        {citation && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '5px 9px',
              borderRadius: 7,
              background: 'var(--bg-inset)',
              borderLeft: '2px solid var(--accent-ochre)',
              fontSize: 11.5,
              color: 'var(--ink-secondary)',
            }}
          >
            <span
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              “{citation}”
            </span>
            <button
              type="button"
              onClick={onClearCitation}
              style={{ border: 'none', background: 'transparent', color: 'var(--ink-muted)' }}
            >
              <X size={12} />
            </button>
          </div>
        )}
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            className="lh-input"
            placeholder="Ask a quick clarification..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
          />
          <button
            type="submit"
            className="lh-primary-btn"
            style={{ padding: '0 12px' }}
            disabled={!input.trim() || sending}
          >
            <Send size={14} />
          </button>
        </div>
      </form>
    </aside>
  );
}
