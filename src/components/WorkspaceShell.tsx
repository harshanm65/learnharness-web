'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  GitBranch,
  MessageCircle,
  Moon,
  Network,
  PanelLeft,
  Plus,
  Search,
  Send,
  Settings,
  Sparkles,
  Sun,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { KnowledgeGraphView } from './KnowledgeGraphView';
import { MarkdownMath } from './MarkdownMath';
import { PlanDagView } from './PlanDagView';
import { PracticeCard } from './PracticeCard';
import { QuestionCard } from './QuestionCard';
import { SettingsModal } from './SettingsModal';
import { SideQuestionPanel } from './SideQuestionPanel';
import type {
  GraphData,
  PublicAppSettings,
  SessionKind,
  SessionRecord,
  SessionSummary,
} from '@/lib/types';

interface WorkspaceShellProps {
  initialSessions: SessionSummary[];
  initialGraph: GraphData;
  initialSettings: PublicAppSettings;
}

const STARTER_TOPICS = [
  'Transformers & Self-Attention',
  'Why backpropagation uses the chain rule',
  'Eigenvalues and matrix diagonalization',
  'Bayesian updating and base rates',
];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function WorkspaceShell({
  initialSessions,
  initialGraph,
  initialSettings,
}: WorkspaceShellProps) {
  const [sessions, setSessions] = useState<SessionSummary[]>(initialSessions);
  const [graph, setGraph] = useState<GraphData>(initialGraph);
  const [settings, setSettings] = useState<PublicAppSettings>(initialSettings);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarFilter, setSidebarFilter] = useState<'all' | 'teaching' | 'practice'>('all');
  const [sidebarSearch, setSidebarSearch] = useState('');

  const [activeView, setActiveView] = useState<'home' | 'session' | 'graph'>('home');
  const [activeSession, setActiveSession] = useState<SessionRecord | null>(null);
  const [loadingSession, setLoadingSession] = useState(false);

  // Home composer
  const [newTopic, setNewTopic] = useState('');
  const [newKind, setNewKind] = useState<SessionKind>('teaching');
  const [creating, setCreating] = useState(false);

  // Session right panels
  const [showPlanDock, setShowPlanDock] = useState(true);
  const [sideState, setSideState] = useState<{
    open: boolean;
    docked: boolean;
    stepId: string;
    stepTitle: string;
    citation?: string;
  }>({
    open: false,
    docked: false,
    stepId: 'general',
    stepTitle: 'Current step',
  });

  // Session composer & extraction
  const [composerText, setComposerText] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [extracting, setExtracting] = useState(false);

  // Text-selection "Ask" floating button
  const [selectionPill, setSelectionPill] = useState<{
    text: string;
    x: number;
    y: number;
    stepId: string;
    stepTitle: string;
  } | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3600);
  }, []);

  // Sync theme to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  const toggleTheme = async () => {
    const nextTheme = settings.theme === 'dark' ? 'paper' : 'dark';
    setSettings((s) => ({ ...s, theme: nextTheme }));
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: nextTheme }),
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings);
      }
    } catch {
      // Keep optimistic theme locally
    }
  };

  const upsertSummary = useCallback((summary: SessionSummary) => {
    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== summary.id);
      return [summary, ...filtered];
    });
  }, []);

  const openSession = useCallback(
    async (sessionId: string) => {
      setLoadingSession(true);
      setActiveView('session');
      setSideState((s) => ({ ...s, open: false, citation: undefined }));
      try {
        const res = await fetch(`/api/sessions/${sessionId}`);
        if (!res.ok) throw new Error('Could not open session');
        const data = await res.json();
        setActiveSession(data.session);
        if (data.summary) upsertSummary(data.summary);
        setShowPlanDock(Boolean(data.session.plan));
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to load session');
      } finally {
        setLoadingSession(false);
      }
    },
    [notify, upsertSummary]
  );

  const handleCreateSession = useCallback(
    async (topic: string, kind: SessionKind, selectedGraphNodeIds?: string[]) => {
      const trimmed = topic.trim();
      if (!trimmed || creating) return;
      setCreating(true);
      try {
        const res = await fetch('/api/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic: trimmed,
            kind,
            selectedGraphNodeIds,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to start session');
        setActiveSession(data.session);
        if (data.summary) upsertSummary(data.summary);
        setActiveView('session');
        setNewTopic('');
        setShowPlanDock(Boolean(data.session.plan));
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to start session');
      } finally {
        setCreating(false);
      }
    },
    [creating, notify, upsertSummary]
  );

  const handleDeleteSession = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const res = await fetch(`/api/sessions/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeSession?.id === id) {
        setActiveSession(null);
        setActiveView('home');
      }
      notify('Session deleted.');
    }
  };

  const runSessionTurn = async (payload: Record<string, unknown>) => {
    if (!activeSession) return;
    const res = await fetch(`/api/sessions/${activeSession.id}/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Turn failed');
      return;
    }
    const prevHadPlan = Boolean(activeSession.plan);
    setActiveSession(data.session);
    if (data.summary) upsertSummary(data.summary);
    if (!prevHadPlan && data.session.plan) {
      setShowPlanDock(true);
    }

    if (
      settings.autoExtractGraph &&
      data.session.phase === 'completed' &&
      data.summary?.uncoveredProseCount > 0
    ) {
      void handleExtractSession(data.session.id);
    }

    window.setTimeout(() => {
      transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 60);
  };

  const handleExtractSession = async (sessionId?: string) => {
    const targetId = sessionId ?? activeSession?.id;
    if (!targetId || extracting) return;
    setExtracting(true);
    try {
      const res = await fetch(`/api/sessions/${targetId}/extract`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Extraction failed');
      setGraph(data.graph);
      if (data.session && activeSession?.id === targetId) {
        setActiveSession(data.session);
      }
      if (data.summary) upsertSummary(data.summary);
      if (data.addedNodes === 0 && data.addedChains === 0) {
        notify(data.message || 'Session prose is already captured in the Knowledge Graph.');
      } else {
        notify(
          `Extracted ${data.addedNodes} proposition${data.addedNodes === 1 ? '' : 's'} and ${data.addedChains} chain${data.addedChains === 1 ? '' : 's'} to your Knowledge Graph.`
        );
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Extraction failed');
    } finally {
      setExtracting(false);
    }
  };

  const handleSideQuestionSend = async (payload: {
    stepId: string;
    stepTitle: string;
    question: string;
    citation?: string;
  }) => {
    if (!activeSession) return;
    const res = await fetch(`/api/sessions/${activeSession.id}/side-chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Side question failed');
      return;
    }
    setActiveSession(data.session);
  };

  const handleTranscriptMouseUp = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      setSelectionPill(null);
      return;
    }
    const text = sel.toString().trim();
    if (text.length < 4 || text.length > 320) {
      setSelectionPill(null);
      return;
    }
    const anchorEl =
      sel.anchorNode instanceof HTMLElement
        ? sel.anchorNode
        : sel.anchorNode?.parentElement;
    const entryEl = anchorEl?.closest('[data-entry-id]') as HTMLElement | null;
    if (!entryEl) {
      setSelectionPill(null);
      return;
    }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    setSelectionPill({
      text,
      x: Math.min(window.innerWidth - 110, Math.max(16, rect.left + rect.width / 2 - 40)),
      y: Math.max(64, rect.top - 40),
      stepId: entryEl.dataset.entryId || 'general',
      stepTitle: entryEl.dataset.entryTitle || 'Lesson step',
    });
  };

  const filteredSessions = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    return sessions.filter((s) => {
      if (sidebarFilter !== 'all' && s.kind !== sidebarFilter) return false;
      if (q && !s.title.toLowerCase().includes(q) && !s.topic.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [sessions, sidebarFilter, sidebarSearch]);

  const activeSummary = useMemo(
    () => sessions.find((s) => s.id === activeSession?.id),
    [sessions, activeSession?.id]
  );

  const sideThreadsList = useMemo(
    () => (activeSession ? Object.values(activeSession.sideThreads) : []),
    [activeSession]
  );

  return (
    <div className="lh-shell">
      {/* Left Sidebar */}
      <aside className={`lh-sidebar ${sidebarOpen ? '' : 'collapsed'}`} aria-label="Workspace navigation">
        <div className="lh-sidebar-top">
          <button
            type="button"
            className="lh-brand"
            onClick={() => {
              setActiveView('home');
              setActiveSession(null);
            }}
          >
            <span className="lh-brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="7" cy="16" r="3.5" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="17" cy="8" r="3.5" stroke="var(--accent-ochre)" strokeWidth="1.8" />
                <path d="M9.8 13.6L14.2 10.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            <span className="lh-brand-title">LearnHarness</span>
          </button>

          <button
            type="button"
            className="lh-icon-btn"
            title="Collapse sidebar"
            onClick={() => setSidebarOpen(false)}
          >
            <PanelLeft size={16} />
          </button>
        </div>

        <nav className="lh-nav-actions">
          <button
            type="button"
            className={`lh-nav-action-btn ${activeView === 'home' && newKind === 'teaching' ? 'active' : ''}`}
            onClick={() => {
              setNewKind('teaching');
              setActiveView('home');
              setActiveSession(null);
            }}
          >
            <Plus size={14} />
            Teaching
          </button>
          <button
            type="button"
            className={`lh-nav-action-btn ${activeView === 'home' && newKind === 'practice' ? 'active' : ''}`}
            onClick={() => {
              setNewKind('practice');
              setActiveView('home');
              setActiveSession(null);
            }}
          >
            <Target size={14} />
            Practice
          </button>
          <button
            type="button"
            className={`lh-nav-action-btn ${activeView === 'graph' ? 'active' : ''}`}
            onClick={() => {
              setActiveView('graph');
              setActiveSession(null);
            }}
          >
            <Network size={14} />
            Knowledge Graph
            <span style={{ marginLeft: 'auto', opacity: 0.65 }}>{graph.nodes.length}</span>
          </button>
        </nav>

        <div className="lh-sidebar-search">
          <div className="lh-search-box">
            <Search size={13} />
            <input
              type="text"
              placeholder="Search sessions..."
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="lh-filter-tabs" role="tablist">
          {(['teaching', 'practice', 'all'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={sidebarFilter === tab}
              className={`lh-filter-tab ${sidebarFilter === tab ? 'active' : ''}`}
              onClick={() => setSidebarFilter(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="lh-session-list">
          {filteredSessions.length === 0 ? (
            <div style={{ padding: '18px 10px', fontSize: 12.5, color: 'var(--ink-muted)', textAlign: 'center' }}>
              No sessions match.
            </div>
          ) : (
            filteredSessions.map((s) => {
              const isSelected = activeView === 'session' && activeSession?.id === s.id;
              return (
                <div
                  key={s.id}
                  role="button"
                  tabIndex={0}
                  className={`lh-session-item ${isSelected ? 'active' : ''}`}
                  onClick={() => void openSession(s.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void openSession(s.id);
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="lh-session-item-title">{s.title}</div>
                    <div className="lh-session-item-meta">
                      {s.waitingForAnswer && <span className="lh-waiting-dot" title="Waiting for your answer" />}
                      <span>
                        {s.waitingForAnswer
                          ? 'Waiting for your answer'
                          : s.phase === 'completed'
                            ? 'Completed'
                            : s.kind === 'practice'
                              ? 'Practice'
                              : 'Teaching'}
                      </span>
                      <span>·</span>
                      <span>{formatRelativeTime(s.updatedAt)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="lh-session-del"
                    title="Delete session"
                    onClick={(e) => void handleDeleteSession(e, s.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="lh-sidebar-footer">
          <div className="lh-mode-pill">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <span className={`lh-mode-dot ${settings.provider === 'demo' ? 'demo' : ''}`} />
              {settings.provider === 'demo' ? 'DEMO MODE' : settings.provider.toUpperCase()}
            </span>
            <span style={{ color: 'var(--ink-muted)', maxWidth: 112, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {settings.provider === 'demo' ? 'built-in' : settings.model}
            </span>
          </div>

          <div className="lh-footer-row">
            <button
              type="button"
              className="lh-nav-action-btn"
              style={{ flex: 1, padding: '7px 8px' }}
              onClick={() => setShowSettings(true)}
            >
              <Settings size={14} />
              Settings
            </button>
            <button
              type="button"
              className="lh-icon-btn"
              title={`Switch to ${settings.theme === 'dark' ? 'Warm Paper' : 'Editorial Dark'} theme`}
              onClick={() => void toggleTheme()}
            >
              {settings.theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Stage */}
      <main className="lh-main">
        {/* HOME VIEW — Knowledge Constellation + "What do you want to learn?" Composer */}
        {activeView === 'home' && (
          <>
            <header className="lh-topbar">
              <div className="lh-topbar-left">
                {!sidebarOpen && (
                  <button
                    type="button"
                    className="lh-icon-btn"
                    title="Open sidebar"
                    onClick={() => setSidebarOpen(true)}
                  >
                    <PanelLeft size={16} />
                  </button>
                )}
                <h1 className="lh-page-title">Knowledge Constellation</h1>
              </div>
              <div className="lh-topbar-right">
                <button
                  type="button"
                  className="lh-pill-btn"
                  onClick={() => setShowSettings(true)}
                >
                  <Settings size={13} />
                  {settings.provider === 'demo' ? 'Demo Mode · Configure LLM' : settings.model}
                </button>
              </div>
            </header>

            <div className="lh-graph-stage">
              <KnowledgeGraphView
                graph={graph}
                showHomeComposer
                onGraphUpdated={setGraph}
                onStartFromSelection={handleCreateSession}
                onOpenSession={(id) => void openSession(id)}
                onNotify={notify}
              />

              {/* Floating Editorial Launch Composer */}
              <form
                className="lh-home-composer-overlay"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleCreateSession(newTopic, newKind);
                }}
              >
                <div className="lh-home-input-row">
                  <input
                    id="lh-home-topic-input"
                    type="text"
                    className="lh-home-input"
                    placeholder={
                      newKind === 'teaching'
                        ? 'What do you want to understand deeply?'
                        : 'What topic do you want to practice?'
                    }
                    value={newTopic}
                    onChange={(e) => setNewTopic(e.target.value)}
                    disabled={creating}
                  />
                  <button
                    id="lh-home-start-btn"
                    type="submit"
                    className="lh-primary-btn"
                    style={{ padding: '9px 14px' }}
                    disabled={!newTopic.trim() || creating}
                  >
                    {creating ? 'Starting…' : <ArrowUp size={16} />}
                  </button>
                </div>

                <div className="lh-home-controls">
                  <div className="lh-segmented" role="group" aria-label="Session mode">
                    <button
                      type="button"
                      className={newKind === 'teaching' ? 'active' : ''}
                      onClick={() => setNewKind('teaching')}
                    >
                      Teach
                    </button>
                    <button
                      type="button"
                      className={newKind === 'practice' ? 'active' : ''}
                      onClick={() => setNewKind('practice')}
                    >
                      Practice
                    </button>
                  </div>

                  <div className="lh-quick-topics">
                    {STARTER_TOPICS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className="lh-topic-chip"
                        onClick={() => setNewTopic(t)}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </form>
            </div>
          </>
        )}

        {/* DEDICATED KNOWLEDGE GRAPH VIEW */}
        {activeView === 'graph' && (
          <>
            <header className="lh-topbar">
              <div className="lh-topbar-left">
                {!sidebarOpen && (
                  <button
                    type="button"
                    className="lh-icon-btn"
                    onClick={() => setSidebarOpen(true)}
                  >
                    <PanelLeft size={16} />
                  </button>
                )}
                <h1 className="lh-page-title">Knowledge Graph</h1>
              </div>
              <div className="lh-topbar-right">
                <button
                  type="button"
                  className="lh-pill-btn"
                  onClick={() => setActiveView('home')}
                >
                  <BookOpen size={13} />
                  New Session
                </button>
              </div>
            </header>

            <KnowledgeGraphView
              graph={graph}
              onGraphUpdated={setGraph}
              onStartFromSelection={handleCreateSession}
              onOpenSession={(id) => void openSession(id)}
              onNotify={notify}
            />
          </>
        )}

        {/* ACTIVE TEACHING / PRACTICE SESSION VIEW */}
        {activeView === 'session' && (
          <>
            <header className="lh-topbar">
              <div className="lh-topbar-left">
                {!sidebarOpen && (
                  <button
                    type="button"
                    className="lh-icon-btn"
                    onClick={() => setSidebarOpen(true)}
                  >
                    <PanelLeft size={16} />
                  </button>
                )}
                <h1 className="lh-page-title">
                  {activeSession?.title ?? (loadingSession ? 'Loading session…' : 'Session')}
                </h1>
              </div>

              {activeSession && (
                <div className="lh-topbar-right">
                  {activeSession.plan && (
                    <button
                      type="button"
                      className={`lh-pill-btn ${showPlanDock ? 'active' : ''}`}
                      onClick={() => {
                        setShowPlanDock((v) => !v);
                        if (!showPlanDock && sideState.docked) {
                          setSideState((s) => ({ ...s, docked: false }));
                        }
                      }}
                    >
                      <GitBranch size={13} />
                      Plan
                    </button>
                  )}

                  {activeSession.kind === 'teaching' && (
                    <button
                      type="button"
                      className="lh-pill-btn"
                      disabled={extracting}
                      onClick={() => void handleExtractSession()}
                      title="Extract propositions and reasoning chains into Knowledge Graph"
                    >
                      <Sparkles size={13} />
                      {extracting
                        ? 'Extracting…'
                        : activeSummary && activeSummary.uncoveredProseCount > 0
                          ? `Extract (${activeSummary.uncoveredProseCount})`
                          : 'Graph synced'}
                    </button>
                  )}

                  <button
                    type="button"
                    className={`lh-pill-btn ${sideState.open ? 'active' : ''}`}
                    onClick={() => {
                      const existing = sideThreadsList[0];
                      setSideState((s) => ({
                        ...s,
                        open: !s.open,
                        stepId:
                          !s.open && existing
                            ? existing.stepId
                            : s.stepId ||
                              activeSession.entries[activeSession.entries.length - 1]?.id ||
                              'general',
                        stepTitle:
                          !s.open && existing ? existing.title : s.stepTitle,
                      }));
                    }}
                  >
                    <MessageCircle size={13} />
                    Side Q
                    {sideThreadsList.length > 0 && ` (${sideThreadsList.length})`}
                  </button>

                  <span className="lh-phase-badge">
                    <span
                      className={`lh-phase-ring ${
                        activeSession.phase === 'completed' ? 'completed' : ''
                      }`}
                    />
                    {activeSession.phase}
                  </span>
                </div>
              )}
            </header>

            <div className="lh-session-body">
              <div className="lh-transcript-column">
                <div
                  className="lh-transcript-scroll"
                  onMouseUp={handleTranscriptMouseUp}
                >
                  <div className="lh-transcript-inner">
                    {loadingSession && !activeSession && (
                      <p style={{ color: 'var(--ink-muted)' }}>Loading session…</p>
                    )}

                    {activeSession?.entries.map((entry, idx) => {
                      const planNodeTitle = entry.planNodeId
                        ? activeSession.plan?.nodes.find((n) => n.id === entry.planNodeId)?.title
                        : undefined;
                      const stepTitle = planNodeTitle || entry.calloutTitle || activeSession.title;
                      const sideCount = activeSession.sideThreads[entry.id]?.messages.length ?? 0;

                      if (entry.kind === 'phase-divider') {
                        return (
                          <div key={entry.id} className="lh-phase-divider">
                            <span>{entry.phaseLabel ?? entry.content}</span>
                          </div>
                        );
                      }

                      if (entry.kind === 'callout') {
                        return (
                          <div
                            key={entry.id}
                            className="lh-entry-row"
                            data-entry-id={entry.id}
                            data-entry-title={stepTitle}
                          >
                            <div className="lh-callout">
                              {entry.calloutTitle && (
                                <span className="lh-callout-title">{entry.calloutTitle}:</span>
                              )}
                              <MarkdownMath content={entry.content} />
                            </div>
                          </div>
                        );
                      }

                      if (entry.kind === 'prose') {
                        return (
                          <div
                            key={entry.id}
                            className="lh-entry-row"
                            data-entry-id={entry.id}
                            data-entry-title={stepTitle}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                            }}
                          >
                            <MarkdownMath
                              content={entry.content}
                              className={`lh-prose-block ${entry.role === 'learner' ? 'learner' : ''}`}
                            />
                            {entry.role === 'tutor' && (
                              <button
                                type="button"
                                className={`lh-icon-btn lh-entry-side-trigger ${
                                  sideCount > 0 ? 'has-messages' : ''
                                }`}
                                title="Ask a side question about this step"
                                onClick={() =>
                                  setSideState((s) => ({
                                    ...s,
                                    open: true,
                                    stepId: entry.id,
                                    stepTitle,
                                  }))
                                }
                              >
                                <MessageCircle size={14} />
                              </button>
                            )}
                          </div>
                        );
                      }

                      if (entry.kind === 'question' && entry.question) {
                        return (
                          <div key={entry.id} className="lh-entry-row">
                            <QuestionCard
                              question={entry.question}
                              onSubmit={async (payload) => {
                                await runSessionTurn({
                                  action: 'answer_question',
                                  ...payload,
                                });
                              }}
                            />
                          </div>
                        );
                      }

                      if (entry.kind === 'problem' && entry.problem) {
                        const isLatestProblem = !activeSession.entries
                          .slice(idx + 1)
                          .some((e) => e.kind === 'problem');
                        return (
                          <div key={entry.id} className="lh-entry-row">
                            <PracticeCard
                              problem={entry.problem}
                              isLatest={isLatestProblem}
                              onAttempt={async (payload) => {
                                await runSessionTurn({
                                  action: 'practice_attempt',
                                  ...payload,
                                });
                              }}
                              onHint={async (problemId) => {
                                await runSessionTurn({
                                  action: 'practice_hint',
                                  problemId,
                                });
                              }}
                              onConclude={async (problemId) => {
                                await runSessionTurn({
                                  action: 'practice_conclude',
                                  problemId,
                                });
                              }}
                              onNextProblem={async () => {
                                await runSessionTurn({ action: 'practice_next' });
                              }}
                            />
                          </div>
                        );
                      }

                      return null;
                    })}

                    <div ref={transcriptEndRef} />
                  </div>
                </div>

                {/* Bottom Steer / Free Message Composer */}
                {activeSession && (
                  <div className="lh-composer-wrap">
                    <form
                      className="lh-composer-form"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!composerText.trim() || sendingMessage) return;
                        setSendingMessage(true);
                        const msg = composerText.trim();
                        setComposerText('');
                        try {
                          await runSessionTurn({ action: 'message', content: msg });
                        } finally {
                          setSendingMessage(false);
                        }
                      }}
                    >
                      <input
                        type="text"
                        placeholder="Steer the lesson, ask to go deeper, or note what clicked..."
                        value={composerText}
                        onChange={(e) => setComposerText(e.target.value)}
                        disabled={sendingMessage}
                      />
                      <button
                        type="submit"
                        className="lh-primary-btn"
                        style={{ padding: '7px 12px' }}
                        disabled={!composerText.trim() || sendingMessage}
                      >
                        <Send size={14} />
                      </button>
                    </form>
                  </div>
                )}
              </div>

              {/* Right Dock: Interactive Minimal Dependency Plan DAG */}
              {activeSession?.plan && showPlanDock && !(sideState.open && sideState.docked) && (
                <aside className="lh-right-dock" aria-label="Minimal dependency plan">
                  <div className="lh-dock-header">
                    <div className="lh-dock-title">
                      <GitBranch size={14} />
                      <span>Dependency Plan</span>
                    </div>
                    <button
                      type="button"
                      className="lh-icon-btn"
                      title="Hide plan"
                      onClick={() => setShowPlanDock(false)}
                    >
                      <X size={15} />
                    </button>
                  </div>
                  <div className="lh-dock-body">
                    <PlanDagView plan={activeSession.plan} />
                  </div>
                </aside>
              )}

              {/* Side Question Companion (Docked or Floating) */}
              {activeSession && sideState.open && (
                <SideQuestionPanel
                  stepId={sideState.stepId}
                  stepTitle={sideState.stepTitle}
                  thread={activeSession.sideThreads[sideState.stepId]}
                  allThreads={sideThreadsList}
                  citation={sideState.citation}
                  docked={sideState.docked}
                  onToggleDock={() =>
                    setSideState((s) => ({ ...s, docked: !s.docked }))
                  }
                  onSelectThread={(stepId, stepTitle) =>
                    setSideState((s) => ({ ...s, stepId, stepTitle }))
                  }
                  onClearCitation={() =>
                    setSideState((s) => ({ ...s, citation: undefined }))
                  }
                  onClose={() =>
                    setSideState((s) => ({ ...s, open: false, citation: undefined }))
                  }
                  onSend={handleSideQuestionSend}
                />
              )}
            </div>
          </>
        )}
      </main>

      {/* Text-selection floating Ask pill */}
      {selectionPill && activeView === 'session' && (
        <button
          type="button"
          className="lh-selection-pill"
          style={{ left: selectionPill.x, top: selectionPill.y }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setSideState((s) => ({
              ...s,
              open: true,
              stepId: selectionPill.stepId,
              stepTitle: selectionPill.stepTitle,
              citation: selectionPill.text,
            }));
            setSelectionPill(null);
            window.getSelection()?.removeAllRanges();
          }}
        >
          <MessageCircle size={12} />
          Ask
        </button>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onClose={() => setShowSettings(false)}
          onSaved={(updated) => {
            setSettings(updated);
            notify(
              updated.provider === 'demo'
                ? 'Switched to Interactive Demo Mode.'
                : `Saved ${updated.provider} (${updated.model}) settings.`
            );
          }}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="lh-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
