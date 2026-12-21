'use client';

import React, { useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { PROMPT_SEGMENT_ORDER } from '@/lib/prompts';
import type { PromptSegmentKey, ProviderId, PublicAppSettings } from '@/lib/types';

interface SettingsModalProps {
  settings: PublicAppSettings;
  onClose: () => void;
  onSaved: (updated: PublicAppSettings) => void;
}

const PROVIDER_MODELS: Record<ProviderId, string[]> = {
  demo: ['interactive-demo'],
  openai: ['gpt-4o-mini', 'gpt-4o', 'o3-mini'],
  anthropic: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
  gemini: ['gemini-2.5-flash', 'gemini-2.5-pro'],
  custom: ['llama3.1', 'qwen2.5', 'deepseek-chat'],
};

export function SettingsModal({ settings, onClose, onSaved }: SettingsModalProps) {
  const [tab, setTab] = useState<'models' | 'prompts' | 'appearance'>('models');
  const [provider, setProvider] = useState<ProviderId>(settings.provider);
  const [model, setModel] = useState<string>(settings.model);
  const [apiKeyInput, setApiKeyInput] = useState<string>('');
  const [clearApiKey, setClearApiKey] = useState<boolean>(false);
  const [customBaseUrl, setCustomBaseUrl] = useState<string>(
    settings.customBaseUrl ?? 'http://localhost:11434/v1'
  );
  const [theme, setTheme] = useState<'dark' | 'paper'>(settings.theme);
  const [autoExtractGraph, setAutoExtractGraph] = useState<boolean>(
    settings.autoExtractGraph
  );
  const [prompts, setPrompts] = useState(settings.prompts);
  const [activePromptKey, setActivePromptKey] = useState<PromptSegmentKey>('base');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleProviderChange = (next: ProviderId) => {
    setProvider(next);
    const suggestions = PROVIDER_MODELS[next];
    if (suggestions && suggestions.length > 0) {
      setModel(suggestions[0]);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          model,
          apiKey: apiKeyInput.trim() || undefined,
          clearApiKey,
          customBaseUrl,
          theme,
          autoExtractGraph,
          prompts,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save settings');
      }
      onSaved(data.settings);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const currentMeta = settings.defaultPrompts[activePromptKey];
  const currentOverride = prompts[activePromptKey] ?? {
    enabled: false,
    content: currentMeta.content,
  };

  return (
    <div className="lh-modal-backdrop" onClick={onClose}>
      <div
        className="lh-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="lh-modal-header">
          <h2>Settings & Inspectable Prompts</h2>
          <button type="button" className="lh-icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 8,
            padding: '10px 20px',
            borderBottom: '1px solid var(--border-hairline)',
            background: 'var(--bg-sidebar)',
          }}
        >
          {(
            [
              ['models', 'Models & Providers'],
              ['prompts', 'System Prompts'],
              ['appearance', 'Appearance & Graph'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`lh-pill-btn ${tab === id ? 'active' : ''}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="lh-modal-body">
          {error && (
            <div className="lh-verdict-banner wrong" role="alert">
              {error}
            </div>
          )}

          {tab === 'models' && (
            <>
              <div className="lh-callout">
                <span className="lh-callout-title">Your keys, your server.</span>
                Keys saved here stay on disk in local <code>data/settings.json</code> (gitignored) or can be provided via environment variables (<code>OPENAI_API_KEY</code>, <code>ANTHROPIC_API_KEY</code>, <code>GEMINI_API_KEY</code>, <code>CUSTOM_LLM_BASE_URL</code>). Choose <strong>Interactive Demo Mode</strong> anytime to explore with zero keys.
              </div>

              <div className="lh-form-grid">
                <div>
                  <label className="lh-field-label" htmlFor="lh-provider-select">
                    Provider
                  </label>
                  <select
                    id="lh-provider-select"
                    className="lh-select"
                    value={provider}
                    onChange={(e) => handleProviderChange(e.target.value as ProviderId)}
                  >
                    <option value="demo">Interactive Demo Mode (No API key)</option>
                    <option value="openai">
                      OpenAI {settings.envConfigured.openai ? '(env key detected)' : ''}
                    </option>
                    <option value="anthropic">
                      Anthropic {settings.envConfigured.anthropic ? '(env key detected)' : ''}
                    </option>
                    <option value="gemini">
                      Google Gemini {settings.envConfigured.gemini ? '(env key detected)' : ''}
                    </option>
                    <option value="custom">
                      Custom OpenAI-Compatible (Ollama / OpenRouter / vLLM)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="lh-field-label" htmlFor="lh-model-input">
                    Model ID
                  </label>
                  <input
                    id="lh-model-input"
                    className="lh-input"
                    list="lh-model-suggestions"
                    value={model}
                    disabled={provider === 'demo'}
                    onChange={(e) => setModel(e.target.value)}
                  />
                  <datalist id="lh-model-suggestions">
                    {PROVIDER_MODELS[provider].map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>
              </div>

              {provider !== 'demo' && (
                <>
                  {provider === 'custom' && (
                    <div>
                      <label className="lh-field-label" htmlFor="lh-custom-url">
                        Base URL (OpenAI-compatible /v1)
                      </label>
                      <input
                        id="lh-custom-url"
                        className="lh-input"
                        placeholder="http://localhost:11434/v1"
                        value={customBaseUrl}
                        onChange={(e) => setCustomBaseUrl(e.target.value)}
                      />
                    </div>
                  )}

                  <div>
                    <label className="lh-field-label" htmlFor="lh-api-key">
                      API Key {settings.hasSavedApiKey && !clearApiKey ? `(saved: ${settings.apiKeyPreview})` : ''}
                    </label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        id="lh-api-key"
                        type="password"
                        className="lh-input"
                        placeholder={
                          settings.envConfigured[provider]
                            ? 'Using environment variable (enter to override)'
                            : 'Paste provider API key...'
                        }
                        value={apiKeyInput}
                        onChange={(e) => {
                          setClearApiKey(false);
                          setApiKeyInput(e.target.value);
                        }}
                      />
                      {settings.hasSavedApiKey && !clearApiKey && (
                        <button
                          type="button"
                          className="lh-secondary-btn"
                          onClick={() => {
                            setClearApiKey(true);
                            setApiKeyInput('');
                          }}
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {tab === 'prompts' && (
            <>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                Every agent instruction segment is visible and overridable. Toggle{' '}
                <strong>Use custom override</strong> on any segment to tailor how the harness probes, plans, teaches, practices, or extracts knowledge.
              </p>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {PROMPT_SEGMENT_ORDER.map((key) => {
                  const meta = settings.defaultPrompts[key];
                  const isOverridden = prompts[key]?.enabled;
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`lh-topic-chip`}
                      onClick={() => setActivePromptKey(key)}
                      style={
                        activePromptKey === key
                          ? {
                              borderColor: 'var(--accent-ochre-border)',
                              background: 'var(--accent-ochre-soft)',
                              color: 'var(--ink-primary)',
                            }
                          : undefined
                      }
                    >
                      {meta.title} {isOverridden ? '· Custom' : ''}
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  padding: 14,
                  borderRadius: 11,
                  background: 'var(--bg-inset)',
                  border: '1px solid var(--border-hairline)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong style={{ fontSize: 14 }}>{currentMeta.title}</strong>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                      {currentMeta.description}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 12.5,
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={currentOverride.enabled}
                        onChange={(e) =>
                          setPrompts((prev) => ({
                            ...prev,
                            [activePromptKey]: {
                              ...currentOverride,
                              enabled: e.target.checked,
                            },
                          }))
                        }
                      />
                      Use custom override
                    </label>
                    <button
                      type="button"
                      className="lh-secondary-btn"
                      style={{ padding: '5px 10px', fontSize: 12 }}
                      onClick={() =>
                        setPrompts((prev) => ({
                          ...prev,
                          [activePromptKey]: {
                            enabled: false,
                            content: currentMeta.content,
                          },
                        }))
                      }
                    >
                      <RotateCcw size={12} />
                      Reset
                    </button>
                  </div>
                </div>

                <textarea
                  className="lh-textarea"
                  style={{
                    minHeight: 200,
                    fontFamily: 'var(--font-mono), monospace',
                    fontSize: 12.5,
                    opacity: currentOverride.enabled ? 1 : 0.78,
                  }}
                  value={currentOverride.enabled ? currentOverride.content : currentMeta.content}
                  readOnly={!currentOverride.enabled}
                  onChange={(e) =>
                    setPrompts((prev) => ({
                      ...prev,
                      [activePromptKey]: {
                        enabled: true,
                        content: e.target.value,
                      },
                    }))
                  }
                />
              </div>
            </>
          )}

          {tab === 'appearance' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <span className="lh-field-label">Theme</span>
                <div className="lh-form-grid">
                  <button
                    type="button"
                    className={`lh-choice-btn ${theme === 'dark' ? 'selected' : ''}`}
                    onClick={() => setTheme('dark')}
                  >
                    <span className="lh-choice-radio" />
                    <div>
                      <strong>Editorial Dark</strong>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                        Warm charcoal ink with ochre calibration accents.
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    className={`lh-choice-btn ${theme === 'paper' ? 'selected' : ''}`}
                    onClick={() => setTheme('paper')}
                  >
                    <span className="lh-choice-radio" />
                    <div>
                      <strong>Warm Paper</strong>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                        Sunlit archival ivory with espresso serif ink.
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: 'var(--bg-inset)',
                  border: '1px solid var(--border-hairline)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={autoExtractGraph}
                  onChange={(e) => setAutoExtractGraph(e.target.checked)}
                />
                <div>
                  <strong style={{ fontSize: 13.5 }}>Auto-extract propositions on session finish</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    Automatically extract tutor prose into your persistent Knowledge Graph when a lesson completes.
                  </div>
                </div>
              </label>
            </div>
          )}
        </div>

        <div className="lh-modal-footer">
          <button type="button" className="lh-secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="lh-primary-btn"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
