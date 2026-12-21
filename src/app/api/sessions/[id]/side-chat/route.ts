import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import { isLiveLlmReady, runLiveSideQuestion } from '@/lib/llm';
import { readSession, readSettings, writeSession } from '@/lib/store';

const SideChatSchema = z.object({
  stepId: z.string().min(1),
  stepTitle: z.string().default('Current step'),
  question: z.string().min(1).max(2000),
  citation: z.string().max(500).optional(),
});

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

    const body = SideChatSchema.parse(await req.json());
    const settings = readSettings();
    const now = new Date().toISOString();

    if (!session.sideThreads[body.stepId]) {
      session.sideThreads[body.stepId] = {
        stepId: body.stepId,
        title: body.stepTitle,
        messages: [],
        updatedAt: now,
      };
    }

    const thread = session.sideThreads[body.stepId];
    thread.messages.push({
      id: `sm_${nanoid(6)}`,
      role: 'learner',
      content: body.question.trim(),
      citation: body.citation?.trim() || undefined,
      createdAt: now,
    });

    let answerText: string;
    if (isLiveLlmReady(settings)) {
      answerText = await runLiveSideQuestion(
        settings,
        session,
        thread,
        body.question.trim(),
        body.citation?.trim()
      );
    } else {
      const qLower = body.question.toLowerCase();
      if (qLower.includes('variance') || qLower.includes('batch')) {
        answerText =
          'For $B$ independent draws with variance $\\sigma^2$, the sample mean has variance $\\sigma^2 / B$ — so doubling the batch halves the variance, while standard deviation shrinks as $1/\\sqrt{B}$.';
      } else if (qLower.includes('unbiased') || qLower.includes('bias')) {
        answerText =
          'Unbiased means $\\mathbb{E}[\\hat{\\theta}] = \\theta$ across repeated random draws. Individual draws can still be noisy; bias is a systematic shift that survives averaging.';
      } else if (qLower.includes('bayes') || qLower.includes('odds')) {
        answerText =
          'Odds are simply $\\frac{p}{1-p}$. Working in odds lets you multiply directly by the likelihood ratio $\\frac{P(E\\mid H)}{P(E\\mid \\neg H)}$ without computing the normalizing denominator $P(E)$.';
      } else {
        answerText = `Good side question on **${thread.title}**${
          body.citation ? ` regarding *"${body.citation.slice(0, 80)}"*` : ''
        }. Keeping this thread separate lets you clarify terminology without losing your place in the main derivation. Connect a live LLM key in **Settings** for bespoke side-question answers on any topic.`;
      }
    }

    thread.messages.push({
      id: `sm_${nanoid(6)}`,
      role: 'helper',
      content: answerText.trim(),
      createdAt: new Date().toISOString(),
    });
    thread.updatedAt = new Date().toISOString();

    writeSession(session);
    return NextResponse.json({ thread, session });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Side question failed';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
