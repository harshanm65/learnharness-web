import { nanoid } from 'nanoid';
import type {
  GraphData,
  GraphSource,
  PropositionNode,
} from './types';

export interface ExtractedPropositionInput {
  tempId?: string;
  existingId?: string;
  claim: string;
  domain: string;
  isFoundation?: boolean;
}

export interface ExtractedChainInput {
  premiseRefs: string[]; // tempIds, existingIds, or exact claims
  conclusionRef: string;
  relation: string;
  explanation: string;
}

export interface ExtractionPayload {
  propositions: ExtractedPropositionInput[];
  chains: ExtractedChainInput[];
}

export function normalizeClaim(claim: string): string {
  return claim
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[.,;:!?]+$/g, '')
    .trim();
}

export function mergeExtractionIntoGraph(
  graph: GraphData,
  source: Omit<GraphSource, 'createdAt'> & { createdAt?: string },
  payload: ExtractionPayload
): { graph: GraphData; addedNodes: number; addedChains: number } {
  const now = new Date().toISOString();
  const nextNodes = graph.nodes.map((n) => ({
    ...n,
    sourceIds: [...n.sourceIds],
    sessionIds: [...n.sessionIds],
  }));
  const nextChains = graph.chains.map((c) => ({ ...c, premiseIds: [...c.premiseIds] }));
  const nextSources = [...graph.sources];

  const existingSourceIdx = nextSources.findIndex((s) => s.id === source.id);
  const resolvedSource: GraphSource = {
    id: source.id,
    title: source.title,
    kind: source.kind,
    sessionId: source.sessionId,
    createdAt: source.createdAt ?? now,
  };
  if (existingSourceIdx === -1) {
    nextSources.unshift(resolvedSource);
  } else {
    nextSources[existingSourceIdx] = {
      ...nextSources[existingSourceIdx],
      title: source.title,
    };
  }

  const byId = new Map<string, PropositionNode>();
  const byNormClaim = new Map<string, PropositionNode>();
  for (const node of nextNodes) {
    byId.set(node.id, node);
    byNormClaim.set(normalizeClaim(node.claim), node);
  }

  const refToNodeId = new Map<string, string>();
  let addedNodes = 0;

  for (const prop of payload.propositions) {
    const cleanClaim = prop.claim.trim();
    if (!cleanClaim) continue;
    const norm = normalizeClaim(cleanClaim);

    let target: PropositionNode | undefined;
    if (prop.existingId && byId.has(prop.existingId)) {
      target = byId.get(prop.existingId);
    } else if (byNormClaim.has(norm)) {
      target = byNormClaim.get(norm);
    }

    if (target) {
      if (!target.sourceIds.includes(source.id)) {
        target.sourceIds.push(source.id);
      }
      if (source.sessionId && !target.sessionIds.includes(source.sessionId)) {
        target.sessionIds.push(source.sessionId);
      }
    } else {
      target = {
        id: `prop_${nanoid(8)}`,
        claim: cleanClaim,
        domain: prop.domain.trim() || source.title,
        sourceIds: [source.id],
        sessionIds: source.sessionId ? [source.sessionId] : [],
        isFoundation: Boolean(prop.isFoundation),
        createdAt: now,
      };
      nextNodes.push(target);
      byId.set(target.id, target);
      byNormClaim.set(norm, target);
      addedNodes += 1;
    }

    if (prop.tempId) refToNodeId.set(prop.tempId, target.id);
    if (prop.existingId) refToNodeId.set(prop.existingId, target.id);
    refToNodeId.set(norm, target.id);
    refToNodeId.set(cleanClaim, target.id);
  }

  const resolveRef = (ref: string): string | undefined => {
    const trimmed = ref.trim();
    if (!trimmed) return undefined;
    if (refToNodeId.has(trimmed)) return refToNodeId.get(trimmed);
    if (byId.has(trimmed)) return trimmed;
    const norm = normalizeClaim(trimmed);
    if (refToNodeId.has(norm)) return refToNodeId.get(norm);
    return byNormClaim.get(norm)?.id;
  };

  const chainSig = (premiseIds: string[], conclusionId: string) =>
    `${[...premiseIds].sort().join('+')}->${conclusionId}`;

  const existingChainSigs = new Set(
    nextChains.map((c) => chainSig(c.premiseIds, c.conclusionId))
  );

  let addedChains = 0;
  for (const chain of payload.chains) {
    const conclusionId = resolveRef(chain.conclusionRef);
    if (!conclusionId) continue;

    const premiseIds = Array.from(
      new Set(
        chain.premiseRefs
          .map(resolveRef)
          .filter((id): id is string => Boolean(id) && id !== conclusionId)
      )
    );
    if (premiseIds.length === 0) continue;

    const sig = chainSig(premiseIds, conclusionId);
    if (existingChainSigs.has(sig)) continue;
    existingChainSigs.add(sig);

    nextChains.push({
      id: `chain_${nanoid(8)}`,
      premiseIds,
      conclusionId,
      relation: chain.relation.trim() || 'entails',
      explanation: chain.explanation.trim() || 'Follows directly from the premise(s).',
      sourceId: source.id,
      createdAt: now,
    });
    addedChains += 1;
  }

  return {
    graph: {
      nodes: nextNodes,
      chains: nextChains,
      sources: nextSources,
      updatedAt: now,
    },
    addedNodes,
    addedChains,
  };
}

export function deleteNodeFromGraph(graph: GraphData, nodeId: string): GraphData {
  const nodes = graph.nodes.filter((n) => n.id !== nodeId);
  const chains = graph.chains.filter(
    (c) => c.conclusionId !== nodeId && !c.premiseIds.includes(nodeId)
  );
  return {
    ...graph,
    nodes,
    chains,
    updatedAt: new Date().toISOString(),
  };
}

export function deleteSourceFromGraph(graph: GraphData, sourceId: string): GraphData {
  const survivingNodes: PropositionNode[] = [];
  const removedNodeIds = new Set<string>();

  for (const node of graph.nodes) {
    const remainingSources = node.sourceIds.filter((s) => s !== sourceId);
    if (remainingSources.length === 0) {
      removedNodeIds.add(node.id);
    } else {
      survivingNodes.push({ ...node, sourceIds: remainingSources });
    }
  }

  const chains = graph.chains.filter(
    (c) =>
      c.sourceId !== sourceId &&
      !removedNodeIds.has(c.conclusionId) &&
      !c.premiseIds.some((pid) => removedNodeIds.has(pid))
  );

  const sources = graph.sources.filter((s) => s.id !== sourceId);

  return {
    nodes: survivingNodes,
    chains,
    sources,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Deterministic heuristic extractor used in Demo Mode or when no LLM key is configured.
 * Splits markdown notes or tutor prose into atomic claims and sequential/causal chains.
 */
export function heuristicExtractKnowledge(
  text: string,
  domainTitle: string
): ExtractionPayload {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, (m) => m.replace(/\n/g, ' '))
    .replace(/^#+\s*/gm, '')
    .trim();

  const rawCandidates = cleaned
    .split(/\n+/)
    .flatMap((line) => {
      const stripped = line.replace(/^[-*•\d.)\s]+/, '').trim();
      if (!stripped) return [];
      if (stripped.length <= 165) return [stripped];
      return stripped
        .split(/(?<=[.!?])\s+(?=[A-Z0-9$\\])/)
        .map((s) => s.trim());
    })
    .filter((s) => s.length >= 24 && s.length <= 220 && !s.endsWith('?'));

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of rawCandidates) {
    const norm = normalizeClaim(item);
    if (seen.has(norm)) continue;
    seen.add(norm);
    unique.push(item.replace(/^\*\*([^*]+)\*\*:\s*/, '$1: '));
    if (unique.length >= 7) break;
  }

  if (unique.length === 0 && cleaned.length > 8) {
    unique.push(cleaned.slice(0, 180));
  }

  const propositions: ExtractedPropositionInput[] = unique.map((claim, idx) => ({
    tempId: `p${idx + 1}`,
    claim,
    domain: domainTitle,
    isFoundation: idx === 0,
  }));

  const chains: ExtractedChainInput[] = [];
  const relationKeywords: Array<{ pattern: RegExp; label: string }> = [
    { pattern: /\b(therefore|thus|hence|implies|entails|so)\b/i, label: 'implies' },
    { pattern: /\b(because|since|given|depends on)\b/i, label: 'supports' },
    { pattern: /\b(bound|limit|converg|guarante)\b/i, label: 'bounds' },
    { pattern: /\b(decompos|split|factor|combin)\b/i, label: 'decomposes' },
  ];

  for (let i = 1; i < propositions.length; i++) {
    const curr = propositions[i];
    const matched = relationKeywords.find((rk) => rk.pattern.test(curr.claim));
    const premiseRefs =
      i >= 2 && i % 3 === 0
        ? [propositions[i - 2].tempId!, propositions[i - 1].tempId!]
        : [propositions[i - 1].tempId!];

    chains.push({
      premiseRefs,
      conclusionRef: curr.tempId!,
      relation: matched ? matched.label : 'leads to',
      explanation:
        premiseRefs.length > 1
          ? `Combining the prior premises yields: ${curr.claim}`
          : `Follows directly from the preceding proposition in ${domainTitle}.`,
    });
  }

  return { propositions, chains };
}
