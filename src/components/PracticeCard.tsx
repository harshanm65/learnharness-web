'use client';

import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, Lightbulb } from 'lucide-react';
import { MarkdownMath } from './MarkdownMath';
import type { PracticeProblem } from '@/lib/types';

interface PracticeCardProps {
  problem: PracticeProblem;
  isLatest: boolean;
  disabled?: boolean;
  onAttempt: (payload: {
    problemId: string;
    answer: string;
    confidence: number;
    thinking: string;
  }) => Promise<void>;
  onHint: (problemId: string) => Promise<void>;
  onConclude: (problemId: string) => Promise<void>;
  onNextProblem: () => Promise<void>;
}

export function PracticeCard({
  problem,
  isLatest,
  disabled,
  onAttempt,
  onHint,
  onConclude,
  onNextProblem,
}: PracticeCardProps) {
  const [answer, setAnswer] = useState('');
  const [confidence, setConfidence] = useState(55);
  const [thinking, setThinking] = useState('');
  const [busy, setBusy] = useState(false);

  const isConcluded = problem.status === 'concluded';
  const hasMoreHints = problem.revealedHints < problem.hints.length;
  const hasSolved = problem.attempts.some((a) => a.isSolved);

  const handleSubmitAttempt = async () => {
    if (!answer.trim() || busy || disabled) return;
    setBusy(true);
    try {
      await onAttempt({
        problemId: problem.id,
        answer: answer.trim(),
        confidence,
        thinking,
      });
      setAnswer('');
      setThinking('');
    } finally {
      setBusy(false);
    }
  };

  const handleHint = async () => {
    if (!hasMoreHints || busy || disabled) return;
    setBusy(true);
    try {
      await onHint(problem.id);
    } finally {
      setBusy(false);
    }
  };

  const handleConclude = async () => {
    if (isConcluded || busy || disabled) return;
    setBusy(true);
    try {
      await onConclude(problem.id);
    } finally {
      setBusy(false);
    }
  };

  const handleNext = async () => {
    if (busy || disabled) return;
    setBusy(true);
    try {
      await onNextProblem();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="lh-card" aria-label={`Practice problem: ${problem.title}`}>
      <div className="lh-card-header">
        <span className="lh-card-label">
          PRACTICE · {problem.difficulty.toUpperCase()}
        </span>
        <span
          style={{
            fontFamily: 'var(--font-mono), monospace',
            fontSize: 11,
            color: isConcluded ? 'var(--accent-sage)' : 'var(--accent-ochre)',
            textTransform: 'uppercase',
          }}
        >
          {isConcluded ? `CONCLUDED (${problem.outcome ?? 'done'})` : 'ACTIVE'}
        </span>
      </div>

      <h3
        style={{
          margin: '0 0 10px',
          fontFamily: 'var(--font-serif), Georgia, serif',
          fontSize: 21,
          fontWeight: 500,
        }}
      >
        {problem.title}
      </h3>

      <MarkdownMath content={problem.prompt} className="lh-card-prompt" />

      {problem.revealedHints > 0 && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            marginBottom: 16,
          }}
        >
          {problem.hints.slice(0, problem.revealedHints).map((hint, idx) => (
            <div key={idx} className="lh-callout" style={{ padding: '10px 14px' }}>
              <span className="lh-callout-title">Hint {idx + 1}:</span>
              <MarkdownMath content={hint} />
            </div>
          ))}
        </div>
      )}

      {problem.attempts.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            marginBottom: 16,
          }}
        >
          {problem.attempts.map((att, idx) => (
            <div
              key={att.id}
              className={`lh-verdict-banner ${att.isSolved ? 'correct' : ''}`}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontFamily: 'var(--font-mono), monospace',
                  fontSize: 11,
                  color: 'var(--ink-muted)',
                }}
              >
                <span>ATTEMPT #{idx + 1}</span>
                <span>CONFIDENCE {att.confidence}%</span>
              </div>
              <div style={{ color: 'var(--ink-primary)' }}>
                <MarkdownMath content={att.answer} />
              </div>
              {att.thinking && (
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  <em>Thinking:</em> “{att.thinking}”
                </div>
              )}
              <div
                style={{
                  marginTop: 4,
                  paddingTop: 8,
                  borderTop: '1px solid var(--border-hairline)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <MarkdownMath content={att.feedback} />
              </div>
            </div>
          ))}
        </div>
      )}

      {!isConcluded ? (
        <>
          <div style={{ marginBottom: 12 }}>
            <label className="lh-field-label" htmlFor={`prob-ans-${problem.id}`}>
              Your Solution / Answer
            </label>
            <textarea
              id={`prob-ans-${problem.id}`}
              className="lh-textarea"
              placeholder="Write your derivation or final answer..."
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              disabled={busy || disabled}
            />
          </div>

          <div className="lh-confidence-row">
            <label className="lh-confidence-label" htmlFor={`prob-conf-${problem.id}`}>
              Confidence
            </label>
            <input
              id={`prob-conf-${problem.id}`}
              type="range"
              min={0}
              max={100}
              step={5}
              value={confidence}
              onChange={(e) => setConfidence(Number(e.target.value))}
              className="lh-slider"
              style={{
                background: `linear-gradient(to right, var(--accent-ochre) 0%, var(--accent-ochre) ${confidence}%, var(--border-subtle) ${confidence}%, var(--border-subtle) 100%)`,
              }}
            />
            <span className="lh-confidence-val">{confidence}%</span>
          </div>

          <div className="lh-thinking-box">
            <label className="lh-field-label" htmlFor={`prob-think-${problem.id}`}>
              Your Thinking (optional)
            </label>
            <textarea
              id={`prob-think-${problem.id}`}
              className="lh-textarea"
              style={{ minHeight: 62 }}
              placeholder="What clues or concepts came to mind? Where did you hesitate?"
              value={thinking}
              onChange={(e) => setThinking(e.target.value)}
              disabled={busy || disabled}
            />
          </div>

          <div className="lh-card-actions">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="lh-secondary-btn"
                disabled={!hasMoreHints || busy || disabled}
                onClick={() => void handleHint()}
              >
                <Lightbulb size={14} />
                {hasMoreHints
                  ? `Hint (${problem.revealedHints}/${problem.hints.length})`
                  : 'All hints shown'}
              </button>
              <button
                type="button"
                className="lh-secondary-btn"
                disabled={busy || disabled}
                onClick={() => void handleConclude()}
              >
                {hasSolved ? <CheckCircle2 size={14} /> : <Eye size={14} />}
                Conclude & Reveal Solution
              </button>
            </div>

            <button
              type="button"
              className="lh-primary-btn"
              disabled={!answer.trim() || busy || disabled}
              onClick={() => void handleSubmitAttempt()}
            >
              {busy ? 'Checking…' : 'Check attempt'}
            </button>
          </div>
        </>
      ) : (
        <div>
          <div className="lh-why-box" style={{ marginTop: 0, color: 'var(--ink-primary)' }}>
            <span className="lh-field-label">Committed Reference Solution</span>
            <MarkdownMath content={problem.solution} />
          </div>

          {isLatest && (
            <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="lh-primary-btn"
                disabled={busy || disabled}
                onClick={() => void handleNext()}
              >
                {busy ? 'Generating…' : 'Next problem'}
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
