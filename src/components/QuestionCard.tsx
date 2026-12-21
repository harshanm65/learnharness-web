'use client';

import React, { useState } from 'react';
import { Check, ChevronDown, ChevronRight, X } from 'lucide-react';
import { MarkdownMath } from './MarkdownMath';
import type { QuestionCard as QuestionCardType } from '@/lib/types';

interface QuestionCardProps {
  question: QuestionCardType;
  disabled?: boolean;
  onSubmit: (payload: {
    questionId: string;
    choiceId?: string;
    freeText?: string;
    dontKnow?: boolean;
    confidence: number;
    thinking: string;
  }) => Promise<void>;
}

const KIND_LABELS: Record<QuestionCardType['kind'], string> = {
  probe: 'PROBE',
  prediction: 'PREDICTION',
  check: 'CHECK',
  recall: 'RECALL',
  explain: 'EXPLAIN',
};

export function QuestionCard({ question, disabled, onSubmit }: QuestionCardProps) {
  const [selectedChoice, setSelectedChoice] = useState<string>('');
  const [dontKnow, setDontKnow] = useState<boolean>(false);
  const [freeText, setFreeText] = useState<string>('');
  const [confidence, setConfidence] = useState<number>(50);
  const [thinking, setThinking] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [showWhy, setShowWhy] = useState<boolean>(false);

  const isAnswered = Boolean(question.answer);
  const hasChoices = Boolean(question.choices && question.choices.length > 0);

  const canSubmit =
    !isAnswered &&
    !disabled &&
    !submitting &&
    (hasChoices ? Boolean(selectedChoice) || dontKnow : freeText.trim().length > 0 || dontKnow);

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await onSubmit({
        questionId: question.id,
        choiceId: dontKnow ? undefined : selectedChoice || undefined,
        freeText: !hasChoices && !dontKnow ? freeText.trim() : undefined,
        dontKnow,
        confidence: dontKnow ? 0 : confidence,
        thinking,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  return (
    <section
      className="lh-card"
      aria-label={`${KIND_LABELS[question.kind]} card`}
      onKeyDown={handleKeyDown}
    >
      <div className="lh-card-header">
        <span className="lh-card-label">{KIND_LABELS[question.kind]}</span>
        {isAnswered && question.answer && (
          <span
            style={{
              fontFamily: 'var(--font-mono), monospace',
              fontSize: 11,
              color: 'var(--ink-muted)',
            }}
          >
            CONFIDENCE {question.answer.confidence}%
          </span>
        )}
      </div>

      <MarkdownMath content={question.prompt} className="lh-card-prompt" />

      {hasChoices ? (
        <div className="lh-choices" role="radiogroup">
          {question.choices!.map((choice) => {
            let stateClass = '';
            let icon: React.ReactNode = null;
            if (isAnswered && question.answer) {
              const wasPicked = question.answer.choiceId === choice.id;
              const isRight = question.correctChoiceId === choice.id;
              if (isRight) {
                stateClass = 'correct';
                icon = <Check size={11} strokeWidth={3} />;
              } else if (wasPicked && question.correctChoiceId && !isRight) {
                stateClass = 'wrong';
                icon = <X size={11} strokeWidth={3} />;
              } else if (wasPicked) {
                stateClass = 'selected';
              }
            } else if (!dontKnow && selectedChoice === choice.id) {
              stateClass = 'selected';
            }

            return (
              <button
                key={choice.id}
                type="button"
                className={`lh-choice-btn ${stateClass}`}
                disabled={isAnswered || disabled}
                onClick={() => {
                  setDontKnow(false);
                  setSelectedChoice(choice.id);
                }}
              >
                <span className="lh-choice-radio">{icon}</span>
                <MarkdownMath content={choice.text} />
              </button>
            );
          })}

          {!isAnswered && (
            <button
              type="button"
              className={`lh-choice-btn ${dontKnow ? 'selected' : ''}`}
              disabled={disabled}
              onClick={() => {
                setDontKnow(true);
                setSelectedChoice('');
              }}
              style={{ color: 'var(--ink-secondary)' }}
            >
              <span className="lh-choice-radio" />
              <span>I don&apos;t know</span>
            </button>
          )}
        </div>
      ) : !isAnswered ? (
        <div style={{ marginBottom: 16 }}>
          <label className="lh-field-label" htmlFor={`answer-${question.id}`}>
            Your Answer
          </label>
          <textarea
            id={`answer-${question.id}`}
            className="lh-textarea"
            placeholder="Write your explanation in your own words..."
            value={freeText}
            onChange={(e) => {
              setDontKnow(false);
              setFreeText(e.target.value);
            }}
            disabled={disabled}
          />
          <div style={{ marginTop: 8 }}>
            <button
              type="button"
              className={`lh-secondary-btn`}
              onClick={() => setDontKnow((v) => !v)}
              style={
                dontKnow
                  ? {
                      borderColor: 'var(--accent-ochre-border)',
                      background: 'var(--accent-ochre-soft)',
                    }
                  : undefined
              }
            >
              {dontKnow ? 'Marked: I don’t know' : 'I don’t know yet'}
            </button>
          </div>
        </div>
      ) : (
        question.answer?.freeText && (
          <div className="lh-why-box" style={{ marginBottom: 14, color: 'var(--ink-primary)' }}>
            <span className="lh-field-label">Your Answer</span>
            <MarkdownMath content={question.answer.freeText} />
          </div>
        )
      )}

      {!isAnswered ? (
        <>
          <div className="lh-confidence-row">
            <label
              className="lh-confidence-label"
              htmlFor={`confidence-${question.id}`}
            >
              Confidence
            </label>
            <input
              id={`confidence-${question.id}`}
              type="range"
              min={0}
              max={100}
              step={5}
              value={dontKnow ? 0 : confidence}
              disabled={dontKnow || disabled}
              onChange={(e) => setConfidence(Number(e.target.value))}
              className="lh-slider"
              style={{
                background: `linear-gradient(to right, var(--accent-ochre) 0%, var(--accent-ochre) ${
                  dontKnow ? 0 : confidence
                }%, var(--border-subtle) ${dontKnow ? 0 : confidence}%, var(--border-subtle) 100%)`,
              }}
            />
            <span className="lh-confidence-val">{dontKnow ? 0 : confidence}%</span>
          </div>

          <div className="lh-thinking-box">
            <label className="lh-field-label" htmlFor={`thinking-${question.id}`}>
              Your Thinking
            </label>
            <textarea
              id={`thinking-${question.id}`}
              className="lh-textarea"
              placeholder="Why this answer? Share your intuition, doubts, or half-formed ideas..."
              value={thinking}
              onChange={(e) => setThinking(e.target.value)}
              disabled={disabled}
            />
          </div>

          <div className="lh-card-actions">
            <span className="lh-shortcut-hint">⌘/Ctrl + Enter submits</span>
            <button
              id={`submit-${question.id}`}
              type="button"
              className="lh-primary-btn"
              disabled={!canSubmit}
              onClick={() => void handleSubmit()}
            >
              {submitting ? 'Evaluating…' : 'Submit answer'}
            </button>
          </div>
        </>
      ) : (
        question.answer && (
          <div>
            <div
              className={`lh-verdict-banner ${
                question.answer.isCorrect === true
                  ? 'correct'
                  : question.answer.isCorrect === false
                    ? 'wrong'
                    : ''
              }`}
            >
              <div>
                <strong>
                  {question.answer.dontKnow
                    ? 'Marked as unknown'
                    : question.answer.isCorrect === true
                      ? 'Correct'
                      : question.answer.isCorrect === false
                        ? 'Not quite — gap localized'
                        : 'Response recorded'}
                </strong>
                {question.answer.calibrationNote && (
                  <span style={{ color: 'var(--ink-secondary)', marginLeft: 8 }}>
                    {question.answer.calibrationNote}
                  </span>
                )}
              </div>
              {question.answer.thinking && (
                <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                  <em style={{ opacity: 0.85 }}>Your thinking:</em> “{question.answer.thinking}”
                </div>
              )}
            </div>

            {(question.whyExplanation || question.referenceAnswer) && (
              <div>
                <button
                  type="button"
                  className="lh-disclosure-btn"
                  onClick={() => setShowWhy((v) => !v)}
                >
                  {showWhy ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  {question.whyExplanation ? 'Why' : 'Reference answer'}
                </button>
                {showWhy && (
                  <div className="lh-why-box">
                    <MarkdownMath
                      content={question.whyExplanation ?? question.referenceAnswer ?? ''}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )
      )}
    </section>
  );
}
