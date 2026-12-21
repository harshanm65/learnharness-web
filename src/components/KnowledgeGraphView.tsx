'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  GitBranch,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { GraphData, PropositionNode } from '@/lib/types';

interface KnowledgeGraphViewProps {
  graph: GraphData;
  showHomeComposer?: boolean;
  onGraphUpdated: (graph: GraphData) => void;
  onStartFromSelection?: (topic: string, kind: 'teaching' | 'practice', nodeIds: string[]) => Promise<void>;
  onOpenSession?: (sessionId: string) => void;
  onNotify: (msg: string) => void;
}

interface NodePos {
  x: number;
  y: number;
  clusterIdx: number;
}

const CLUSTER_COLORS = [
  'var(--cluster-1)',
  'var(--cluster-2)',
  'var(--cluster-3)',
  'var(--cluster-4)',
];

function computeConstellationLayout(graph: GraphData): {
  positions: Map<string, NodePos>;
  clusters: Array<{ name: string; cx: number; cy: number; r: number; color: string }>;
} {
  const positions = new Map<string, NodePos>();
  const domains = Array.from(new Set(graph.nodes.map((n) => n.domain || 'General')));
  const count = Math.max(1, domains.length);
  const centerX = 680;
  const centerY = 345;
  const orbitRx = count === 1 ? 0 : Math.min(410, 290 + count * 34);
  const orbitRy = count === 1 ? 0 : Math.min(145, 115 + count * 10);

  // Depth per node inside its cluster based on chains
  const depthMap = new Map<string, number>();
  for (const n of graph.nodes) depthMap.set(n.id, 0);
  for (let pass = 0; pass < 5; pass++) {
    for (const c of graph.chains) {
      const maxP = Math.max(...c.premiseIds.map((id) => depthMap.get(id) ?? 0), 0);
      if ((depthMap.get(c.conclusionId) ?? 0) <= maxP) {
        depthMap.set(c.conclusionId, maxP + 1);
      }
    }
  }

  const clusters: Array<{ name: string; cx: number; cy: number; r: number; color: string }> = [];

  domains.forEach((domain, dIdx) => {
    // Arrange clusters horizontally / gently arced so top toolbar and bottom composer remain clear
    const angle =
      count === 3
        ? [-Math.PI * 0.88, -Math.PI * 0.12, Math.PI * 0.5][dIdx]
        : (dIdx / count) * Math.PI * 2 - Math.PI / 4;
    const cx = centerX + Math.cos(angle) * orbitRx;
    const cy =
      count === 3 && dIdx === 2
        ? centerY + 115
        : centerY + Math.sin(angle) * orbitRy - (count === 3 ? 25 : 0);

    const clusterNodes = graph.nodes.filter((n) => (n.domain || 'General') === domain);
    const byDepth = new Map<number, PropositionNode[]>();
    for (const node of clusterNodes) {
      const d = depthMap.get(node.id) ?? 0;
      const arr = byDepth.get(d) ?? [];
      arr.push(node);
      byDepth.set(d, arr);
    }

    const depths = Array.from(byDepth.keys()).sort((a, b) => a - b);
    const rowSpacing = 64;
    const colSpacing = 178;
    const totalH = Math.max(0, (depths.length - 1) * rowSpacing);

    depths.forEach((d, rowIdx) => {
      const row = byDepth.get(d) ?? [];
      const totalW = Math.max(0, (row.length - 1) * colSpacing);
      row.forEach((node, colIdx) => {
        positions.set(node.id, {
          x: cx - totalW / 2 + colIdx * colSpacing,
          y: cy - totalH / 2 + rowIdx * rowSpacing,
          clusterIdx: dIdx,
        });
      });
    });

    clusters.push({
      name: domain,
      cx,
      cy,
      r: Math.max(145, Math.min(225, 108 + clusterNodes.length * 16)),
      color: CLUSTER_COLORS[dIdx % CLUSTER_COLORS.length],
    });
  });

  return { positions, clusters };
}

export function KnowledgeGraphView({
  graph,
  showHomeComposer = false,
  onGraphUpdated,
  onStartFromSelection,
  onOpenSession,
  onNotify,
}: KnowledgeGraphViewProps) {
  const [viewMode, setViewMode] = useState<'canvas' | 'chains'>('canvas');
  const [search, setSearch] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [pickedForPractice, setPickedForPractice] = useState<string[]>([]);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importTitle, setImportTitle] = useState('');
  const [importContent, setImportContent] = useState('');
  const [importing, setImporting] = useState(false);

  // Pan & zoom state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number }>({
    active: false,
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
  });

  const layout = useMemo(() => computeConstellationLayout(graph), [graph]);
  const query = search.trim().toLowerCase();

  const matchingIds = useMemo(() => {
    if (!query) return null;
    return new Set(
      graph.nodes
        .filter(
          (n) =>
            n.claim.toLowerCase().includes(query) ||
            n.domain.toLowerCase().includes(query)
        )
        .map((n) => n.id)
    );
  }, [graph.nodes, query]);

  const selectedNode = useMemo(
    () => graph.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [graph.nodes, selectedNodeId]
  );

  const incomingChains = useMemo(
    () =>
      selectedNode
        ? graph.chains.filter((c) => c.conclusionId === selectedNode.id)
        : [],
    [graph.chains, selectedNode]
  );

  const outgoingChains = useMemo(
    () =>
      selectedNode
        ? graph.chains.filter((c) => c.premiseIds.includes(selectedNode.id))
        : [],
    [graph.chains, selectedNode]
  );

  const nodeById = useMemo(
    () => new Map(graph.nodes.map((n) => [n.id, n])),
    [graph.nodes]
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-node-interactive="true"]')) return;
    dragRef.current = {
      active: true,
      sx: e.clientX,
      sy: e.clientY,
      ox: pan.x,
      oy: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.ox + (e.clientX - dragRef.current.sx),
      y: dragRef.current.oy + (e.clientY - dragRef.current.sy),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.08 : 0.92;
    setZoom((z) => Math.max(0.55, Math.min(2.2, Number((z * factor).toFixed(2)))));
  };

  const togglePickNode = (id: string) => {
    setPickedForPractice((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleImportNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importTitle.trim() || importContent.trim().length < 12 || importing) return;
    setImporting(true);
    try {
      const res = await fetch('/api/graph/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: importTitle.trim(),
          content: importContent.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import failed');
      onGraphUpdated(data.graph);
      setShowImportModal(false);
      setImportTitle('');
      setImportContent('');
      onNotify(
        `Imported ${data.addedNodes} proposition${data.addedNodes === 1 ? '' : 's'} and ${data.addedChains} reasoning chain${data.addedChains === 1 ? '' : 's'}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to import notes');
    } finally {
      setImporting(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    if (!importTitle.trim()) {
      setImportTitle(file.name.replace(/\.(md|markdown|txt)$/i, ''));
    }
    setImportContent(text);
  };

  const handleDeleteNode = async (id: string) => {
    const res = await fetch(`/api/graph/nodes/${id}`, { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      onGraphUpdated(data.graph);
      setSelectedNodeId(null);
      setPickedForPractice((prev) => prev.filter((x) => x !== id));
      onNotify('Proposition removed from Knowledge Graph.');
    }
  };

  const handleDeleteSource = async (id: string) => {
    const res = await fetch(`/api/graph/sources/${id}`, { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      onGraphUpdated(data.graph);
      onNotify('Source removed (propositions supported elsewhere were preserved).');
    }
  };

  return (
    <div className="lh-graph-stage">
      {/* Floating top toolbar */}
      <div className="lh-graph-toolbar">
        <div className="lh-search-box" style={{ width: 210 }}>
          <Search size={14} />
          <input
            type="text"
            placeholder="Search propositions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <button
          type="button"
          className={`lh-pill-btn ${viewMode === 'chains' ? 'active' : ''}`}
          onClick={() => setViewMode((m) => (m === 'canvas' ? 'chains' : 'canvas'))}
        >
          {viewMode === 'canvas' ? <Layers size={13} /> : <GitBranch size={13} />}
          {viewMode === 'canvas' ? 'Chains' : 'Canvas'}
        </button>

        <button
          type="button"
          className="lh-pill-btn"
          onClick={() => setShowImportModal(true)}
        >
          <Upload size={13} />
          Import notes
        </button>

        {viewMode === 'canvas' && (
          <div style={{ display: 'flex', gap: 2 }}>
            <button
              type="button"
              className="lh-icon-btn"
              title="Zoom in"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z * 1.15).toFixed(2))))}
            >
              <ZoomIn size={14} />
            </button>
            <button
              type="button"
              className="lh-icon-btn"
              title="Zoom out"
              onClick={() => setZoom((z) => Math.max(0.55, Number((z * 0.87).toFixed(2))))}
            >
              <ZoomOut size={14} />
            </button>
          </div>
        )}

        {pickedForPractice.length > 0 && onStartFromSelection && (
          <button
            type="button"
            className="lh-primary-btn"
            style={{ padding: '5px 11px', fontSize: 12 }}
            onClick={() => {
              const firstDomain =
                nodeById.get(pickedForPractice[0])?.domain ?? 'Selected propositions';
              void onStartFromSelection(firstDomain, 'practice', pickedForPractice);
              setPickedForPractice([]);
            }}
          >
            <Sparkles size={13} />
            Practice ({pickedForPractice.length})
          </button>
        )}
      </div>

      {/* Stats pill top-right */}
      <div
        style={{
          position: 'absolute',
          top: 18,
          right: 20,
          zIndex: 12,
          fontFamily: 'var(--font-mono), monospace',
          fontSize: 11,
          color: 'var(--ink-muted)',
        }}
      >
        {graph.nodes.length} propositions · {graph.chains.length} chains
      </div>

      {viewMode === 'canvas' ? (
        <div
          className="lh-graph-canvas-wrap"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onWheel={handleWheel}
        >
          <svg
            width="100%"
            height="100%"
            viewBox="0 0 1360 760"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <marker
                id="lh-kg-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ink-muted)" />
              </marker>
              {layout.clusters.map((cl, idx) => (
                <radialGradient key={idx} id={`lh-cluster-grad-${idx}`}>
                  <stop offset="0%" stopColor={cl.color} />
                  <stop offset="100%" stopColor="transparent" />
                </radialGradient>
              ))}
            </defs>

            <g
              transform={`translate(${pan.x + 680 * (1 - zoom)}, ${
                pan.y + 380 * (1 - zoom)
              }) scale(${zoom})`}
            >
              {/* Soft domain halos */}
              {layout.clusters.map((cl, idx) => (
                <g key={cl.name}>
                  <circle cx={cl.cx} cy={cl.cy} r={cl.r} fill={`url(#lh-cluster-grad-${idx})`} />
                  <text
                    x={cl.cx}
                    y={cl.cy - cl.r + 24}
                    textAnchor="middle"
                    fill="var(--ink-muted)"
                    fontSize="11"
                    fontFamily="var(--font-mono), monospace"
                    letterSpacing="0.08em"
                    style={{ textTransform: 'uppercase' }}
                  >
                    {cl.name}
                  </text>
                </g>
              ))}

              {/* Reasoning chain edges (with joint-premise junctions) */}
              {graph.chains.map((chain) => {
                const targetPos = layout.positions.get(chain.conclusionId);
                if (!targetPos) return null;
                const premisePositions = chain.premiseIds
                  .map((id) => layout.positions.get(id))
                  .filter((p): p is NodePos => Boolean(p));
                if (premisePositions.length === 0) return null;

                const isHighlighted =
                  selectedNodeId === chain.conclusionId ||
                  (selectedNodeId !== null && chain.premiseIds.includes(selectedNodeId));

                const stroke = isHighlighted
                  ? 'var(--accent-ochre)'
                  : 'var(--border-subtle)';

                if (premisePositions.length === 1) {
                  const p = premisePositions[0];
                  return (
                    <line
                      key={chain.id}
                      x1={p.x}
                      y1={p.y}
                      x2={targetPos.x}
                      y2={targetPos.y}
                      stroke={stroke}
                      strokeWidth={isHighlighted ? 1.8 : 1.1}
                      markerEnd="url(#lh-kg-arrow)"
                    />
                  );
                }

                // Joint premises converge into a small junction dot before entering conclusion
                const jx =
                  (premisePositions.reduce((sum, p) => sum + p.x, 0) /
                    premisePositions.length +
                    targetPos.x) /
                  2;
                const jy =
                  (premisePositions.reduce((sum, p) => sum + p.y, 0) /
                    premisePositions.length +
                    targetPos.y) /
                  2;

                return (
                  <g key={chain.id}>
                    {premisePositions.map((p, idx) => (
                      <line
                        key={idx}
                        x1={p.x}
                        y1={p.y}
                        x2={jx}
                        y2={jy}
                        stroke={stroke}
                        strokeWidth={isHighlighted ? 1.6 : 1}
                      />
                    ))}
                    <circle cx={jx} cy={jy} r={2.8} fill={stroke} />
                    <line
                      x1={jx}
                      y1={jy}
                      x2={targetPos.x}
                      y2={targetPos.y}
                      stroke={stroke}
                      strokeWidth={isHighlighted ? 1.8 : 1.1}
                      markerEnd="url(#lh-kg-arrow)"
                    />
                  </g>
                );
              })}

              {/* Proposition star nodes */}
              {graph.nodes.map((node) => {
                const pos = layout.positions.get(node.id);
                if (!pos) return null;
                const isSelected = selectedNodeId === node.id;
                const isPicked = pickedForPractice.includes(node.id);
                const dimmed = matchingIds !== null && !matchingIds.has(node.id);
                const shortLabel =
                  node.claim.length > 34 ? `${node.claim.slice(0, 33)}…` : node.claim;

                return (
                  <g
                    key={node.id}
                    data-node-interactive="true"
                    transform={`translate(${pos.x}, ${pos.y})`}
                    style={{ cursor: 'pointer', opacity: dimmed ? 0.2 : 1 }}
                    onClick={() => setSelectedNodeId(node.id)}
                  >
                    {(isSelected || isPicked) && (
                      <circle
                        r={11}
                        fill="none"
                        stroke={isPicked ? 'var(--accent-sage)' : 'var(--accent-ochre)'}
                        strokeWidth={1.6}
                      />
                    )}
                    <circle
                      r={node.isFoundation ? 5.2 : 4.2}
                      fill={
                        isSelected
                          ? 'var(--accent-ochre)'
                          : node.isFoundation
                            ? 'var(--ink-primary)'
                            : 'var(--ink-secondary)'
                      }
                    />
                    <text
                      y={15}
                      textAnchor="middle"
                      fill={isSelected ? 'var(--ink-primary)' : 'var(--ink-secondary)'}
                      fontSize="9.5"
                      fontFamily="var(--font-sans), sans-serif"
                    >
                      {shortLabel}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>

          {/* Selected Node Inspector Drawer */}
          {selectedNode && (
            <div
              className="lh-card"
              style={{
                position: 'absolute',
                top: 72,
                right: 20,
                width: 340,
                maxWidth: 'calc(100% - 40px)',
                maxHeight: showHomeComposer ? 'calc(100% - 220px)' : 'calc(100% - 96px)',
                overflowY: 'auto',
                padding: '16px 18px',
                zIndex: 20,
              }}
            >
              <div className="lh-card-header" style={{ marginBottom: 8 }}>
                <span className="lh-card-label">
                  {selectedNode.isFoundation ? 'FOUNDATION' : 'PROPOSITION'} · {selectedNode.domain}
                </span>
                <button
                  type="button"
                  className="lh-icon-btn"
                  onClick={() => setSelectedNodeId(null)}
                >
                  <X size={14} />
                </button>
              </div>

              <p
                style={{
                  margin: '0 0 12px',
                  fontSize: 14.5,
                  lineHeight: 1.55,
                  color: 'var(--ink-primary)',
                }}
              >
                {selectedNode.claim}
              </p>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                <button
                  type="button"
                  className="lh-secondary-btn"
                  style={{ padding: '5px 10px', fontSize: 12 }}
                  onClick={() => togglePickNode(selectedNode.id)}
                >
                  <Plus size={12} />
                  {pickedForPractice.includes(selectedNode.id)
                    ? 'Selected for Practice'
                    : 'Select for Practice'}
                </button>
                {selectedNode.sessionIds[0] && onOpenSession && (
                  <button
                    type="button"
                    className="lh-secondary-btn"
                    style={{ padding: '5px 10px', fontSize: 12 }}
                    onClick={() => onOpenSession(selectedNode.sessionIds[0])}
                  >
                    Source session
                    <ArrowRight size={12} />
                  </button>
                )}
                <button
                  type="button"
                  className="lh-icon-btn"
                  title="Delete proposition"
                  onClick={() => void handleDeleteNode(selectedNode.id)}
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {incomingChains.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <span className="lh-field-label">Derived From</span>
                  {incomingChains.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--bg-inset)',
                        border: '1px solid var(--border-hairline)',
                        fontSize: 12.5,
                        marginBottom: 6,
                      }}
                    >
                      {c.premiseIds.map((pid) => (
                        <div key={pid} style={{ color: 'var(--ink-primary)', marginBottom: 3 }}>
                          • {nodeById.get(pid)?.claim ?? pid}
                        </div>
                      ))}
                      <div style={{ color: 'var(--ink-muted)', marginTop: 4 }}>
                        <strong style={{ color: 'var(--accent-ochre)' }}>{c.relation}:</strong>{' '}
                        {c.explanation}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {outgoingChains.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <span className="lh-field-label">Leads To</span>
                  {outgoingChains.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--bg-inset)',
                        border: '1px solid var(--border-hairline)',
                        fontSize: 12.5,
                        marginBottom: 6,
                      }}
                    >
                      <div style={{ color: 'var(--ink-primary)' }}>
                        → {nodeById.get(c.conclusionId)?.claim ?? c.conclusionId}
                      </div>
                      <div style={{ color: 'var(--ink-muted)', marginTop: 3 }}>
                        {c.explanation}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Chains & Sources Browser View */
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: showHomeComposer ? '76px 28px 180px' : '76px 28px 40px',
          }}
        >
          <div style={{ maxWidth: 880, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 22 }}>
            {graph.sources.map((src) => {
              const srcChains = graph.chains.filter((c) => c.sourceId === src.id);
              const srcNodes = graph.nodes.filter((n) => n.sourceIds.includes(src.id));
              if (
                query &&
                !src.title.toLowerCase().includes(query) &&
                !srcNodes.some((n) => n.claim.toLowerCase().includes(query))
              ) {
                return null;
              }

              return (
                <section key={src.id} className="lh-card">
                  <div className="lh-card-header">
                    <div>
                      <span className="lh-card-label">
                        {src.kind === 'notes' ? 'IMPORTED NOTES' : 'TEACHING SESSION'} · {srcNodes.length} PROPOSITIONS
                      </span>
                      <h3
                        style={{
                          margin: '4px 0 0',
                          fontFamily: 'var(--font-serif), Georgia, serif',
                          fontSize: 20,
                          fontWeight: 500,
                        }}
                      >
                        {src.title}
                      </h3>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {onStartFromSelection && srcNodes.length > 0 && (
                        <button
                          type="button"
                          className="lh-secondary-btn"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          onClick={() =>
                            void onStartFromSelection(
                              src.title,
                              'practice',
                              srcNodes.map((n) => n.id)
                            )
                          }
                        >
                          Practice source
                        </button>
                      )}
                      <button
                        type="button"
                        className="lh-icon-btn"
                        title="Remove source"
                        onClick={() => void handleDeleteSource(src.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {srcChains.length === 0 ? (
                    <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                      {srcNodes.map((n) => (
                        <div key={n.id} style={{ padding: '4px 0' }}>
                          • {n.claim}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {srcChains.map((c) => (
                        <div
                          key={c.id}
                          style={{
                            padding: '11px 14px',
                            borderRadius: 10,
                            background: 'var(--bg-inset)',
                            border: '1px solid var(--border-hairline)',
                            fontSize: 13.5,
                          }}
                        >
                          <div style={{ color: 'var(--ink-secondary)' }}>
                            {c.premiseIds.map((pid, idx) => (
                              <div key={pid}>
                                {idx > 0 && (
                                  <span
                                    style={{
                                      fontFamily: 'var(--font-mono), monospace',
                                      fontSize: 10.5,
                                      color: 'var(--accent-ochre)',
                                      marginRight: 6,
                                    }}
                                  >
                                    AND
                                  </span>
                                )}
                                {nodeById.get(pid)?.claim ?? pid}
                              </div>
                            ))}
                          </div>
                          <div
                            style={{
                              margin: '6px 0',
                              fontFamily: 'var(--font-mono), monospace',
                              fontSize: 11,
                              color: 'var(--accent-ochre)',
                            }}
                          >
                            ↓ {c.relation}
                          </div>
                          <div style={{ color: 'var(--ink-primary)', fontWeight: 500 }}>
                            {nodeById.get(c.conclusionId)?.claim ?? c.conclusionId}
                          </div>
                          <div style={{ marginTop: 5, fontSize: 12.5, color: 'var(--ink-muted)' }}>
                            {c.explanation}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* Import Markdown Notes Modal */}
      {showImportModal && (
        <div className="lh-modal-backdrop" onClick={() => setShowImportModal(false)}>
          <form
            className="lh-modal"
            style={{ width: 'min(620px, 100%)' }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleImportNotes(e)}
          >
            <div className="lh-modal-header">
              <h2>Import Markdown Notes into Knowledge Graph</h2>
              <button
                type="button"
                className="lh-icon-btn"
                onClick={() => setShowImportModal(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="lh-modal-body">
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                Upload a <code>.md</code> / <code>.txt</code> file or paste notes below. The extractor distills objective propositions and reasoning chains and merges them with your existing graph.
              </p>

              <div>
                <label className="lh-field-label" htmlFor="import-file">
                  Load from file (optional)
                </label>
                <input
                  id="import-file"
                  type="file"
                  accept=".md,.markdown,.txt"
                  onChange={(e) => void handleFileUpload(e)}
                  style={{ fontSize: 13 }}
                />
              </div>

              <div>
                <label className="lh-field-label" htmlFor="import-title">
                  Source Title / Domain
                </label>
                <input
                  id="import-title"
                  className="lh-input"
                  placeholder="e.g., Linear Algebra — Eigenvalues"
                  value={importTitle}
                  onChange={(e) => setImportTitle(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="lh-field-label" htmlFor="import-content">
                  Notes Content (Markdown or Plain Text)
                </label>
                <textarea
                  id="import-content"
                  className="lh-textarea"
                  style={{ minHeight: 190 }}
                  placeholder="Paste lecture notes, definitions, or derivations..."
                  value={importContent}
                  onChange={(e) => setImportContent(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="lh-modal-footer">
              <button
                type="button"
                className="lh-secondary-btn"
                onClick={() => setShowImportModal(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="lh-primary-btn"
                disabled={importing || !importTitle.trim() || importContent.trim().length < 12}
              >
                {importing ? 'Extracting…' : 'Extract into Graph'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
