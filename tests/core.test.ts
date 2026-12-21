import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deleteNodeFromGraph,
  deleteSourceFromGraph,
  heuristicExtractKnowledge,
  mergeExtractionIntoGraph,
} from '../src/lib/graph-engine';
import {
  composeSystemPrompt,
  createDefaultPromptOverrides,
} from '../src/lib/prompts';
import {
  advanceDemoTeachingTurn,
  buildSeedGraph,
  buildSeedSessions,
  evaluateCalibrationNote,
} from '../src/lib/demo-engine';

test('mergeExtractionIntoGraph deduplicates equivalent propositions and chains', () => {
  const base = buildSeedGraph();
  const initialNodes = base.nodes.length;
  const initialChains = base.chains.length;

  const first = mergeExtractionIntoGraph(
    base,
    { id: 'src_test_notes', title: 'Test Notes', kind: 'notes' },
    {
      propositions: [
        {
          tempId: 'a',
          claim: 'Orthogonal matrices preserve Euclidean vector length.',
          domain: 'Linear Algebra',
          isFoundation: true,
        },
        {
          tempId: 'b',
          claim: 'Every eigenvalue of a real orthogonal matrix has magnitude 1.',
          domain: 'Linear Algebra',
        },
      ],
      chains: [
        {
          premiseRefs: ['a'],
          conclusionRef: 'b',
          relation: 'implies',
          explanation: 'Preserving ||Qx|| = ||x|| forces |λ| = 1 for any eigenvector.',
        },
      ],
    }
  );

  assert.equal(first.addedNodes, 2);
  assert.equal(first.addedChains, 1);
  assert.equal(first.graph.nodes.length, initialNodes + 2);
  assert.equal(first.graph.chains.length, initialChains + 1);

  // Re-importing equivalent claims from a second source merges provenance without duplicating nodes
  const second = mergeExtractionIntoGraph(
    first.graph,
    { id: 'src_test_notes_2', title: 'Test Notes 2', kind: 'notes' },
    {
      propositions: [
        {
          tempId: 'x',
          claim: 'Orthogonal matrices preserve Euclidean vector length',
          domain: 'Linear Algebra',
        },
      ],
      chains: [],
    }
  );

  assert.equal(second.addedNodes, 0);
  const shared = second.graph.nodes.find((n) =>
    n.claim.toLowerCase().includes('orthogonal matrices preserve')
  );
  assert.ok(shared);
  assert.equal(shared.sourceIds.length, 2);

  // Deleting first source keeps the shared proposition because second source still supports it
  const afterSourceDel = deleteSourceFromGraph(second.graph, 'src_test_notes');
  assert.ok(afterSourceDel.nodes.some((n) => n.id === shared.id));

  // Deleting node removes it and any dependent chains
  const afterNodeDel = deleteNodeFromGraph(afterSourceDel, shared.id);
  assert.ok(!afterNodeDel.nodes.some((n) => n.id === shared.id));
});

test('heuristicExtractKnowledge extracts propositions and chains from markdown notes', () => {
  const sample = `# Eigenvalues
- A nonzero vector v is an eigenvector of A if Av = λv for some scalar λ.
- Therefore, (A - λI)v = 0 has a nontrivial solution, which means det(A - λI) = 0.
- Because the determinant is a polynomial of degree n, an n×n matrix has at most n distinct eigenvalues.`;

  const extracted = heuristicExtractKnowledge(sample, 'Eigenvalues');
  assert.ok(extracted.propositions.length >= 3);
  assert.ok(extracted.chains.length >= 2);
  assert.equal(extracted.propositions[0].isFoundation, true);
});

test('composeSystemPrompt respects enabled custom overrides', () => {
  const settings = {
    provider: 'demo' as const,
    model: 'interactive-demo',
    theme: 'dark' as const,
    autoExtractGraph: false,
    prompts: createDefaultPromptOverrides(),
  };

  const defaultPrompt = composeSystemPrompt(settings, ['base', 'prober']);
  assert.ok(defaultPrompt.includes('obviously true'));

  settings.prompts.prober = {
    enabled: true,
    content: 'CUSTOM PROBER DIRECTIVE',
  };
  const customPrompt = composeSystemPrompt(settings, ['base', 'prober']);
  assert.ok(customPrompt.includes('CUSTOM PROBER DIRECTIVE'));
});

test('Demo Mode advances seeded gradient descent session and updates plan statuses', () => {
  const [gdSession] = buildSeedSessions();
  const next = advanceDemoTeachingTurn(gdSession, {
    isCorrect: true,
    confidence: 85,
    thinking: 'Linearity of differentiation applies directly.',
  });

  assert.equal(next.phase, 'teaching');
  assert.ok(next.plan);
  const sgdNode = next.plan.nodes.find((n) => n.id === 'gd_sgd');
  const momNode = next.plan.nodes.find((n) => n.id === 'gd_momentum');
  assert.equal(sgdNode?.status, 'completed');
  assert.equal(momNode?.status, 'current');
  assert.ok(next.newEntries.some((e) => e.kind === 'question'));

  const note = evaluateCalibrationNote(false, false, 85);
  assert.ok(note.toLowerCase().includes('high-confidence'));
});
