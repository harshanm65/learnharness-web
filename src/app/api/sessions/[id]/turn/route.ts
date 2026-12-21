import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import {
  advanceDemoTeachingTurn,
  evaluateCalibrationNote,
  evaluateDemoPracticeAttempt,
} from '@/lib/demo-engine';
import {
  evaluateLivePracticeAttempt,
  generateLivePracticeProblem,
  isLiveLlmReady,
  runLiveTeachingTurn,
} from '@/lib/llm';
import {
  readGraph,
  readSession,
  readSettings,
  summarizeSession,
  writeSession,
} from '@/lib/store';
import type { LessonPlan, QuestionCard, TranscriptEntry } from '@/lib/types';

const TurnSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('answer_question'),
    questionId: z.string(),
    choiceId: z.string().optional(),
    freeText: z.string().optional(),
    dontKnow: z.boolean().optional(),
    confidence: z.number().min(0).max(100),
    thinking: z.string().default(''),
  }),
  z.object({
    action: z.literal('message'),
    content: z.string().min(1).max(4000),
  }),
  z.object({
    action: z.literal('practice_attempt'),
    problemId: z.string(),
    answer: z.string().min(1).max(4000),
    confidence: z.number().min(0).max(100),
    thinking: z.string().default(''),
  }),
  z.object({
    action: z.literal('practice_hint'),
    problemId: z.string(),
  }),
  z.object({
    action: z.literal('practice_conclude'),
    problemId: z.string(),
    outcome: z.enum(['solved', 'guided', 'revealed']).optional(),
  }),
  z.object({
    action: z.literal('practice_next'),
  }),
]);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = readSession(id);
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    const body = TurnSchema.parse(await req.json());
    const settings = readSettings();
    const graph = readGraph();
    const now = new Date().toISOString();
    const useLive = isLiveLlmReady(settings);

    // Practice: reveal next hint
    if (body.action === 'practice_hint') {
      const entry = session.entries.find(
        (e) => e.kind === 'problem' && e.problem?.id === body.problemId
      );
      if (!entry?.problem) {
        return NextResponse.json({ error: 'Problem not found' }, { status: 404 });
      }
      entry.problem.revealedHints = Math.min(
        entry.problem.hints.length,
        entry.problem.revealedHints + 1
      );
      writeSession(session);
      return NextResponse.json({ session, summary: summarizeSession(session) });
    }

    // Practice: conclude and reveal committed solution
    if (body.action === 'practice_conclude') {
      const entry = session.entries.find(
        (e) => e.kind === 'problem' && e.problem?.id === body.problemId
      );
      if (!entry?.problem) {
        return NextResponse.json({ error: 'Problem not found' }, { status: 404 });
      }
      const hadSolvedAttempt = entry.problem.attempts.some((a) => a.isSolved);
      entry.problem.status = 'concluded';
      entry.problem.outcome =
        body.outcome ??
        (hadSolvedAttempt
          ? entry.problem.revealedHints > 0
            ? 'guided'
            : 'solved'
          : 'revealed');
      writeSession(session);
      return NextResponse.json({ session, summary: summarizeSession(session) });
    }

    // Practice: evaluate learner attempt
    if (body.action === 'practice_attempt') {
      const entry = session.entries.find(
        (e) => e.kind === 'problem' && e.problem?.id === body.problemId
      );
      if (!entry?.problem) {
        return NextResponse.json({ error: 'Problem not found' }, { status: 404 });
      }

      const evalResult = useLive
        ? await evaluateLivePracticeAttempt(
            settings,
            entry.problem,
            body.answer,
            body.confidence,
            body.thinking
          )
        : evaluateDemoPracticeAttempt(
            entry.problem,
            body.answer,
            body.confidence,
            body.thinking
          );

      entry.problem.attempts.push({
        id: `att_${nanoid(6)}`,
        answer: body.answer.trim(),
        confidence: body.confidence,
        thinking: body.thinking.trim(),
        feedback: evalResult.feedback,
        isSolved: evalResult.isSolved,
        createdAt: now,
      });

      writeSession(session);
      return NextResponse.json({ session, summary: summarizeSession(session) });
    }

    // Practice: generate next problem
    if (body.action === 'practice_next') {
      const previousTitles = session.entries
        .filter((e) => e.kind === 'problem' && e.problem)
        .map((e) => e.problem!.title);
      const selectedClaims = (session.selectedGraphNodeIds ?? [])
        .map((nid) => graph.nodes.find((n) => n.id === nid)?.claim)
        .filter((c): c is string => Boolean(c));

      if (useLive) {
        const nextProb = await generateLivePracticeProblem(
          settings,
          session.topic,
          selectedClaims,
          previousTitles
        );
        session.entries.push({
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'problem',
          content: '',
          problem: {
            id: `prob_${nanoid(6)}`,
            title: nextProb.title,
            difficulty: nextProb.difficulty,
            prompt: nextProb.prompt,
            hints: nextProb.hints,
            revealedHints: 0,
            solution: nextProb.solution,
            status: 'active',
            attempts: [],
            relatedNodeIds: session.selectedGraphNodeIds,
          },
          createdAt: now,
        });
      } else {
        session.entries.push({
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'problem',
          content: '',
          problem: {
            id: `prob_${nanoid(6)}`,
            title: `Follow-up Transfer #${previousTitles.length + 1}`,
            difficulty: 'synthesis',
            prompt: `Suppose two independent noisy detectors both fire on the same rare event (base rate $1\\%$): Detector A has a $10\\times$ Bayes factor and Detector B has a $5\\times$ Bayes factor. What are the new posterior odds, and what single assumption could silently break this multiplication?`,
            hints: [
              'Start with prior odds $1 : 99$.',
              'Multiply by both Bayes factors in sequence: $10 \\times 5 = 50$.',
              'Think about conditional independence: what if both detectors rely on the exact same noisy feature?',
            ],
            revealedHints: 0,
            solution: `Under conditional independence given the hypothesis, Bayes factors multiply: posterior odds $= \\frac{1}{99} \\times 10 \\times 5 = \\frac{50}{99}$ (about $33.6\\%$ probability). The hidden trap is **conditional dependence**: if Detector B simply reuses Detector A’s underlying signal, multiplying them double-counts the same evidence.`,
            status: 'active',
            attempts: [],
          },
          createdAt: now,
        });
      }

      writeSession(session);
      return NextResponse.json({ session, summary: summarizeSession(session) });
    }

    // Teaching / Probing: answer an open question card
    if (body.action === 'answer_question') {
      const qEntry = session.entries.find(
        (e) => e.kind === 'question' && e.question?.id === body.questionId
      );
      if (!qEntry?.question) {
        return NextResponse.json({ error: 'Question not found' }, { status: 404 });
      }
      const q = qEntry.question;
      const isCorrect =
        body.dontKnow
          ? false
          : q.correctChoiceId
            ? body.choiceId === q.correctChoiceId
            : undefined;

      const calibrationNote = evaluateCalibrationNote(
        isCorrect,
        body.dontKnow,
        body.confidence
      );

      q.answer = {
        choiceId: body.dontKnow ? undefined : body.choiceId,
        freeText: body.freeText?.trim() || undefined,
        dontKnow: body.dontKnow,
        confidence: body.confidence,
        thinking: body.thinking.trim(),
        submittedAt: now,
        isCorrect,
        calibrationNote,
      };

      const choiceText = q.choices?.find((c) => c.id === body.choiceId)?.text;

      if (!useLive) {
        const next = advanceDemoTeachingTurn(session, {
          isCorrect,
          dontKnow: body.dontKnow,
          confidence: body.confidence,
          thinking: body.thinking.trim(),
          choiceText,
          freeText: body.freeText?.trim(),
        });
        session.phase = next.phase;
        if (next.plan) session.plan = next.plan;
        session.demoStepIndex = next.nextStepIndex;
        session.entries.push(...next.newEntries);
        writeSession(session);
        return NextResponse.json({ session, summary: summarizeSession(session) });
      }

      const turn = await runLiveTeachingTurn(
        settings,
        session,
        graph,
        `Learner submitted an answer to the ${q.kind} question: ${
          body.dontKnow
            ? "I don't know"
            : choiceText
              ? `"${choiceText}" (correct: ${String(isCorrect)})`
              : `"${body.freeText ?? ''}"`
        } at ${body.confidence}% confidence. Thinking: "${body.thinking.trim() || 'none'}".`
      );

      appendLiveTurn(session, turn, now);
      writeSession(session);
      return NextResponse.json({ session, summary: summarizeSession(session) });
    }

    // Free-form learner message / steer
    if (body.action === 'message') {
      session.entries.push({
        id: `ent_${nanoid(6)}`,
        role: 'learner',
        kind: 'prose',
        content: body.content.trim(),
        createdAt: now,
      });

      if (!useLive) {
        session.entries.push({
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'prose',
          content: `Good note — *"${body.content.trim().slice(0, 140)}"*. In Demo Mode, answer the open card above to advance the scripted derivation, or open **Settings** to connect OpenAI, Anthropic, Gemini, or a local model for live free-form tutoring.`,
          createdAt: now,
        });
        writeSession(session);
        return NextResponse.json({ session, summary: summarizeSession(session) });
      }

      const turn = await runLiveTeachingTurn(
        settings,
        session,
        graph,
        `Learner wrote a message: "${body.content.trim()}". Respond directly and advance one reasoning step if appropriate.`
      );
      appendLiveTurn(session, turn, now);
      writeSession(session);
      return NextResponse.json({ session, summary: summarizeSession(session) });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to process turn';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

function appendLiveTurn(
  session: ReturnType<typeof readSession> & object,
  turn: Awaited<ReturnType<typeof runLiveTeachingTurn>>,
  now: string
) {
  if (session.phase === 'probing' && turn.phase === 'teaching') {
    session.entries.push({
      id: `ent_${nanoid(6)}`,
      role: 'system',
      kind: 'phase-divider',
      content: 'Probing completed — minimal dependency plan ready',
      phaseLabel: 'TEACHING',
      createdAt: now,
    });
  }

  session.phase = turn.phase;
  if (turn.plan) {
    const plan: LessonPlan = { ...turn.plan, updatedAt: now };
    session.plan = plan;
  }

  const newEntries: TranscriptEntry[] = [];
  if (turn.prose.trim()) {
    newEntries.push({
      id: `ent_${nanoid(6)}`,
      role: 'tutor',
      kind: 'prose',
      planNodeId: turn.activePlanNodeId,
      content: turn.prose.trim(),
      createdAt: now,
    });
  }
  if (turn.callout) {
    newEntries.push({
      id: `ent_${nanoid(6)}`,
      role: 'tutor',
      kind: 'callout',
      planNodeId: turn.activePlanNodeId,
      calloutTitle: turn.callout.title,
      content: turn.callout.content,
      createdAt: now,
    });
  }
  if (turn.question) {
    const q: QuestionCard = {
      id: `q_${nanoid(6)}`,
      ...turn.question,
    };
    newEntries.push({
      id: `ent_${nanoid(6)}`,
      role: 'tutor',
      kind: 'question',
      planNodeId: q.planNodeId ?? turn.activePlanNodeId,
      content: '',
      question: q,
      createdAt: now,
    });
  }
  session.entries.push(...newEntries);
}
