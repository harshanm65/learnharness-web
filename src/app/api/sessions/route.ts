import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import { createDemoSessionEntries } from '@/lib/demo-engine';
import {
  generateLivePracticeProblem,
  isLiveLlmReady,
  runLiveTeachingTurn,
} from '@/lib/llm';
import {
  listSessions,
  readGraph,
  readSettings,
  summarizeSession,
  writeSession,
} from '@/lib/store';
import type { LessonPlan, QuestionCard, SessionRecord, TranscriptEntry } from '@/lib/types';

const CreateSessionSchema = z.object({
  topic: z.string().min(2).max(400),
  kind: z.enum(['teaching', 'practice']).default('teaching'),
  selectedGraphNodeIds: z.array(z.string()).optional(),
});

export async function GET() {
  const sessions = listSessions();
  return NextResponse.json({ sessions });
}

export async function POST(req: Request) {
  try {
    const body = CreateSessionSchema.parse(await req.json());
    const settings = readSettings();
    const graph = readGraph();
    const now = new Date().toISOString();
    const useLive = isLiveLlmReady(settings);
    const id = `sess_${nanoid(10)}`;

    const selectedClaims = (body.selectedGraphNodeIds ?? [])
      .map((nodeId) => graph.nodes.find((n) => n.id === nodeId)?.claim)
      .filter((c): c is string => Boolean(c));

    if (!useLive) {
      const demo = createDemoSessionEntries(body.topic.trim(), body.kind, selectedClaims);
      const record: SessionRecord = {
        id,
        title: demo.title,
        topic: body.topic.trim(),
        kind: body.kind,
        phase: demo.phase,
        mode: 'demo',
        demoTrackId: demo.demoTrackId,
        demoStepIndex: 0,
        plan: demo.plan,
        entries: demo.entries,
        sideThreads: {},
        extractedEntryIds: [],
        selectedGraphNodeIds: body.selectedGraphNodeIds,
        createdAt: now,
        updatedAt: now,
      };
      writeSession(record);
      return NextResponse.json({ session: record, summary: summarizeSession(record) }, { status: 201 });
    }

    // Live LLM mode
    const cleanTitle =
      body.topic.trim().length > 48
        ? `${body.topic.trim().slice(0, 48)}…`
        : body.topic.trim();

    if (body.kind === 'practice') {
      const generated = await generateLivePracticeProblem(
        settings,
        body.topic.trim(),
        selectedClaims
      );
      const entries: TranscriptEntry[] = [
        {
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'prose',
          content:
            selectedClaims.length > 0
              ? `Here is a transfer problem targeting ${selectedClaims.length} selected proposition${selectedClaims.length > 1 ? 's' : ''} from your knowledge graph.`
              : `Here is a practice problem on **${body.topic.trim()}**. Trace your reasoning in the thinking field before submitting.`,
          createdAt: now,
        },
        {
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'problem',
          content: '',
          problem: {
            id: `prob_${nanoid(6)}`,
            title: generated.title,
            difficulty: generated.difficulty,
            prompt: generated.prompt,
            hints: generated.hints,
            revealedHints: 0,
            solution: generated.solution,
            status: 'active',
            attempts: [],
            relatedNodeIds: body.selectedGraphNodeIds,
          },
          createdAt: now,
        },
      ];

      const record: SessionRecord = {
        id,
        title: `Practice: ${cleanTitle}`,
        topic: body.topic.trim(),
        kind: 'practice',
        phase: 'practice',
        mode: 'live',
        entries,
        sideThreads: {},
        extractedEntryIds: [],
        selectedGraphNodeIds: body.selectedGraphNodeIds,
        createdAt: now,
        updatedAt: now,
      };
      writeSession(record);
      return NextResponse.json({ session: record, summary: summarizeSession(record) }, { status: 201 });
    }

    // Live teaching session starts in probing phase
    const draftSession: SessionRecord = {
      id,
      title: cleanTitle,
      topic: body.topic.trim(),
      kind: 'teaching',
      phase: 'probing',
      mode: 'live',
      entries: [],
      sideThreads: {},
      extractedEntryIds: [],
      selectedGraphNodeIds: body.selectedGraphNodeIds,
      createdAt: now,
      updatedAt: now,
    };

    const firstTurn = await runLiveTeachingTurn(
      settings,
      draftSession,
      graph,
      `Learner started a new teaching session wanting to understand: "${body.topic.trim()}". Begin by probing their current understanding concisely.`
    );

    const entries: TranscriptEntry[] = [];
    if (firstTurn.prose.trim()) {
      entries.push({
        id: `ent_${nanoid(6)}`,
        role: 'tutor',
        kind: 'prose',
        planNodeId: firstTurn.activePlanNodeId,
        content: firstTurn.prose.trim(),
        createdAt: now,
      });
    }
    if (firstTurn.callout) {
      entries.push({
        id: `ent_${nanoid(6)}`,
        role: 'tutor',
        kind: 'callout',
        planNodeId: firstTurn.activePlanNodeId,
        calloutTitle: firstTurn.callout.title,
        content: firstTurn.callout.content,
        createdAt: now,
      });
    }
    if (firstTurn.question) {
      const q: QuestionCard = {
        id: `q_${nanoid(6)}`,
        ...firstTurn.question,
      };
      entries.push({
        id: `ent_${nanoid(6)}`,
        role: 'tutor',
        kind: 'question',
        planNodeId: q.planNodeId ?? firstTurn.activePlanNodeId,
        content: '',
        question: q,
        createdAt: now,
      });
    }

    const plan: LessonPlan | undefined = firstTurn.plan
      ? { ...firstTurn.plan, updatedAt: now }
      : undefined;

    draftSession.phase = firstTurn.phase;
    draftSession.plan = plan;
    draftSession.entries = entries;
    writeSession(draftSession);

    return NextResponse.json(
      { session: draftSession, summary: summarizeSession(draftSession) },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create session';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
