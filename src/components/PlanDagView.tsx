'use client';

import React, { useMemo, useState } from 'react';
import type { LessonPlan, PlanNode } from '@/lib/types';

interface PlanDagViewProps {
  plan: LessonPlan;
}

interface PositionedNode {
  node: PlanNode;
  x: number;
  y: number;
  width: number;
  height: number;
}

function computeDagLayout(plan: LessonPlan): {
  nodes: PositionedNode[];
  svgWidth: number;
  svgHeight: number;
} {
  const depth = new Map<string, number>();
  const incoming = new Map<string, string[]>();
  for (const n of plan.nodes) {
    depth.set(n.id, 0);
    incoming.set(n.id, []);
  }
  for (const edge of plan.edges) {
    const list = incoming.get(edge.to);
    if (list) list.push(edge.from);
  }

  // Relax topological layers
  for (let pass = 0; pass < plan.nodes.length; pass++) {
    for (const edge of plan.edges) {
      const fromD = depth.get(edge.from) ?? 0;
      const toD = depth.get(edge.to) ?? 0;
      if (toD <= fromD) {
        depth.set(edge.to, fromD + 1);
      }
    }
  }

  const layers = new Map<number, PlanNode[]>();
  let maxLayer = 0;
  for (const n of plan.nodes) {
    const d = depth.get(n.id) ?? 0;
    maxLayer = Math.max(maxLayer, d);
    const arr = layers.get(d) ?? [];
    arr.push(n);
    layers.set(d, arr);
  }

  const nodeWidth = 166;
  const nodeHeight = 46;
  const colGap = 16;
  const rowGap = 34;
  const padX = 14;
  const padY = 14;

  let maxCols = 1;
  for (const arr of layers.values()) {
    maxCols = Math.max(maxCols, arr.length);
  }

  const svgWidth = Math.max(310, maxCols * nodeWidth + (maxCols - 1) * colGap + padX * 2);
  const svgHeight = (maxLayer + 1) * nodeHeight + maxLayer * rowGap + padY * 2;

  const positioned: PositionedNode[] = [];
  for (let layerIdx = 0; layerIdx <= maxLayer; layerIdx++) {
    const arr = layers.get(layerIdx) ?? [];
    const totalW = arr.length * nodeWidth + (arr.length - 1) * colGap;
    const startX = (svgWidth - totalW) / 2;
    const y = padY + layerIdx * (nodeHeight + rowGap);

    arr.forEach((node, idx) => {
      positioned.push({
        node,
        x: startX + idx * (nodeWidth + colGap),
        y,
        width: nodeWidth,
        height: nodeHeight,
      });
    });
  }

  return { nodes: positioned, svgWidth, svgHeight };
}

function statusColors(status: PlanNode['status']) {
  switch (status) {
    case 'current':
      return {
        fill: 'var(--accent-ochre-soft)',
        stroke: 'var(--accent-ochre)',
        text: 'var(--ink-primary)',
        tag: 'CURRENT',
      };
    case 'completed':
      return {
        fill: 'var(--accent-sage-soft)',
        stroke: 'var(--accent-sage)',
        text: 'var(--ink-primary)',
        tag: 'VERIFIED',
      };
    case 'held':
      return {
        fill: 'var(--bg-surface)',
        stroke: 'var(--accent-slate)',
        text: 'var(--ink-secondary)',
        tag: 'HELD',
      };
    default:
      return {
        fill: 'var(--bg-surface)',
        stroke: 'var(--border-subtle)',
        text: 'var(--ink-secondary)',
        tag: 'UPCOMING',
      };
  }
}

export function PlanDagView({ plan }: PlanDagViewProps) {
  const layout = useMemo(() => computeDagLayout(plan), [plan]);
  const [selectedId, setSelectedId] = useState<string>(() => {
    return (
      plan.nodes.find((n) => n.status === 'current')?.id ??
      plan.nodes[0]?.id ??
      ''
    );
  });

  const byId = useMemo(() => {
    const map = new Map<string, PositionedNode>();
    for (const p of layout.nodes) map.set(p.node.id, p);
    return map;
  }, [layout]);

  const selectedNode =
    plan.nodes.find((n) => n.id === selectedId) ??
    plan.nodes.find((n) => n.status === 'current') ??
    plan.nodes[0];

  return (
    <div className="lh-dag-container">
      <div className="lh-dag-goal">
        <strong>Lesson Goal</strong>
        {plan.goal}
      </div>

      <div className="lh-dag-svg-wrap">
        <svg
          width="100%"
          viewBox={`0 0 ${layout.svgWidth} ${layout.svgHeight}`}
          role="img"
          aria-label={`Minimal dependency plan for ${plan.title}`}
        >
          <defs>
            <marker
              id="lh-dag-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ink-muted)" />
            </marker>
          </defs>

          {plan.edges.map((edge, idx) => {
            const from = byId.get(edge.from);
            const to = byId.get(edge.to);
            if (!from || !to) return null;
            const x1 = from.x + from.width / 2;
            const y1 = from.y + from.height;
            const x2 = to.x + to.width / 2;
            const y2 = to.y;
            const midY = (y1 + y2) / 2;

            return (
              <path
                key={`${edge.from}-${edge.to}-${idx}`}
                d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2 - 3}`}
                fill="none"
                stroke="var(--border-strong)"
                strokeWidth="1.3"
                markerEnd="url(#lh-dag-arrow)"
              />
            );
          })}

          {layout.nodes.map(({ node, x, y, width, height }) => {
            const colors = statusColors(node.status);
            const isSelected = selectedNode?.id === node.id;
            const displayLabel =
              node.title.length > 25 ? `${node.title.slice(0, 24)}…` : node.title;

            return (
              <g
                key={node.id}
                onClick={() => setSelectedId(node.id)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={x}
                  y={y}
                  width={width}
                  height={height}
                  rx={8}
                  fill={colors.fill}
                  stroke={colors.stroke}
                  strokeWidth={isSelected ? 2 : 1.2}
                  strokeDasharray={node.status === 'held' ? '4 2.5' : undefined}
                />
                <text
                  x={x + width / 2}
                  y={y + 20}
                  textAnchor="middle"
                  fill={colors.text}
                  fontSize="11.5"
                  fontWeight={node.status === 'current' ? 600 : 500}
                  fontFamily="var(--font-sans), sans-serif"
                >
                  {displayLabel}
                </text>
                <text
                  x={x + width / 2}
                  y={y + 35}
                  textAnchor="middle"
                  fill="var(--ink-muted)"
                  fontSize="9"
                  fontFamily="var(--font-mono), monospace"
                  letterSpacing="0.06em"
                >
                  {node.kind === 'goal' ? `GOAL · ${colors.tag}` : colors.tag}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="lh-dag-legend">
        <span>
          <i className="lh-legend-dot" style={{ background: 'var(--accent-slate)' }} />
          Held
        </span>
        <span>
          <i className="lh-legend-dot" style={{ background: 'var(--accent-sage)' }} />
          Verified
        </span>
        <span>
          <i className="lh-legend-dot" style={{ background: 'var(--accent-ochre)' }} />
          Current
        </span>
        <span>
          <i className="lh-legend-dot" style={{ background: 'var(--border-strong)' }} />
          Upcoming
        </span>
      </div>

      {selectedNode && (
        <div className="lh-dag-node-detail">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 4,
            }}
          >
            <strong style={{ fontSize: 13.5 }}>{selectedNode.title}</strong>
            <span
              style={{
                fontFamily: 'var(--font-mono), monospace',
                fontSize: 10,
                textTransform: 'uppercase',
                color: 'var(--ink-muted)',
              }}
            >
              {selectedNode.status}
            </span>
          </div>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
            {selectedNode.summary}
          </p>
        </div>
      )}
    </div>
  );
}
