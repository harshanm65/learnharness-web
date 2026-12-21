import { z } from 'zod';
import { composeSystemPrompt } from './prompts';
import { resolveEffectiveApiKey } from './store';
import type {
  AppSettings,
  GraphData,
  PracticeProblem,
  SessionRecord,
  SideThread,
} from './types';
import type { ExtractionPayload } from './graph-engine';

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export const DEFAULT_MODELS_BY_PROVIDER: Record<AppSettings['provider'], string[]> = {
  demo: ['interactive-demo'],
  openai: ['gpt-4o-mini', 'gpt-4o', 'o3-mini'],
  anthropic: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
  gemini: ['gemini-2.5-flash', 'gemini-2.5-pro'],
  custom: ['llama3.1', 'qwen2.5', 'deepseek-chat'],
};

export function isLiveLlmReady(settings: AppSettings): boolean {
  if (settings.provider === 'demo') return false;
  if (settings.provider === 'custom') {
    const baseUrl = settings.customBaseUrl?.trim() || process.env.CUSTOM_LLM_BASE_URL?.trim();
    return Boolean(baseUrl);
  }
  return Boolean(resolveEffectiveApiKey(settings));
}

export async function callLlmChat(
  settings: AppSettings,
  messages: LlmMessage[],
  options: { jsonMode?: boolean; temperature?: number } = {}
): Promise<string> {
  const apiKey = resolveEffectiveApiKey(settings);
  const temperature = options.temperature ?? 0.35;

  if (settings.provider === 'openai' || settings.provider === 'custom') {
    const baseUrl =
      settings.provider === 'openai'
        ? 'https://api.openai.com/v1'
        : (settings.customBaseUrl?.trim() || process.env.CUSTOM_LLM_BASE_URL || 'http://localhost:11434/v1').replace(/\/+$/, '');

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const body: Record<string, unknown> = {
      model: settings.model || 'gpt-4o-mini',
      messages,
      temperature,
    };
    if (options.jsonMode && settings.provider === 'openai') {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`LLM request failed (${res.status}): ${errText.slice(0, 240)}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) throw new Error('Empty response from OpenAI-compatible provider.');
    return content;
  }

  if (settings.provider === 'anthropic') {
    if (!apiKey) throw new Error('Missing Anthropic API key.');
    const systemText = messages
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n\n');
    const chatMessages = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role, content: m.content }));

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: settings.model || 'claude-3-5-sonnet-latest',
        max_tokens: 2048,
        temperature,
        system: systemText,
        messages: chatMessages,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Anthropic request failed (${res.status}): ${errText.slice(0, 240)}`);
    }

    const json = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    const text = json.content?.find((c) => c.type === 'text')?.text;
    if (!text) throw new Error('Empty response from Anthropic.');
    return text;
  }

  if (settings.provider === 'gemini') {
    if (!apiKey) throw new Error('Missing Gemini API key.');
    const model = settings.model || 'gemini-2.5-flash';
    const systemText = messages
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n\n');
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: systemText ? { parts: [{ text: systemText }] } : undefined,
          contents,
          generationConfig: {
            temperature,
            ...(options.jsonMode ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini request failed (${res.status}): ${errText.slice(0, 240)}`);
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
    if (!text) throw new Error('Empty response from Gemini.');
    return text;
  }

  throw new Error('Demo provider cannot execute live LLM calls.');
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error('Could not parse structured JSON from LLM output.');
  }
}

const PlanSchema = z.object({
  title: z.string(),
  goal: z.string(),
  nodes: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        summary: z.string(),
        status: z.enum(['held', 'completed', 'current', 'upcoming']),
        kind: z.enum(['foundation', 'derivation', 'goal']),
      })
    )
    .min(2),
  edges: z.array(
    z.object({
      from: z.string(),
      to: z.string(),
      label: z.string().optional(),
    })
  ),
});

const QuestionSchema = z.object({
  kind: z.enum(['probe', 'prediction', 'check', 'recall', 'explain']),
  prompt: z.string(),
  planNodeId: z.string().optional(),
  choices: z
    .array(
      z.object({
        id: z.string(),
        text: z.string(),
      })
    )
    .optional(),
  correctChoiceId: z.string().optional(),
  whyExplanation: z.string().optional(),
  referenceAnswer: z.string().optional(),
});

const TeachingTurnResponseSchema = z.object({
  phase: z.enum(['probing', 'teaching', 'completed']),
  prose: z.string(),
  callout: z
    .object({
      title: z.string(),
      content: z.string(),
    })
    .nullable()
    .optional(),
  plan: PlanSchema.nullable().optional(),
  question: QuestionSchema.nullable().optional(),
  activePlanNodeId: z.string().optional(),
});

export type LiveTeachingTurnResult = z.infer<typeof TeachingTurnResponseSchema>;

function formatSessionHistoryForLlm(session: SessionRecord): string {
  const lines: string[] = [];
  lines.push(`Topic: ${session.topic}`);
  lines.push(`Current phase: ${session.phase}`);

  if (session.plan) {
    lines.push(
      `Current plan nodes: ${session.plan.nodes
        .map((n) => `${n.id}(${n.title}: ${n.status})`)
        .join(', ')}`
    );
  }

  for (const entry of session.entries.slice(-14)) {
    if (entry.kind === 'prose') {
      lines.push(`[${entry.role.toUpperCase()}]: ${entry.content}`);
    } else if (entry.kind === 'callout') {
      lines.push(`[CALLOUT - ${entry.calloutTitle ?? 'Note'}]: ${entry.content}`);
    } else if (entry.kind === 'question' && entry.question) {
      const q = entry.question;
      lines.push(`[QUESTION (${q.kind})]: ${q.prompt}`);
      if (q.choices) {
        lines.push(`Choices: ${q.choices.map((c) => `${c.id}) ${c.text}`).join(' | ')}`);
      }
      if (q.answer) {
        const chosen = q.answer.dontKnow
          ? "I don't know"
          : q.answer.choiceId
            ? `Choice ${q.answer.choiceId}`
            : q.answer.freeText ?? '';
        lines.push(
          `[LEARNER ANSWER]: ${chosen} (confidence: ${q.answer.confidence}%, correct: ${String(q.answer.isCorrect ?? 'open')})`
        );
        if (q.answer.thinking) {
          lines.push(`[LEARNER THINKING]: ${q.answer.thinking}`);
        }
      }
    }
  }

  const sideUpdates = Object.values(session.sideThreads).flatMap((t) =>
    t.messages.slice(-2).map((m) => `[SIDE ${m.role} on ${t.title}]: ${m.content}`)
  );
  if (sideUpdates.length > 0) {
    lines.push('Recent side-question context:\n' + sideUpdates.join('\n'));
  }

  return lines.join('\n\n');
}

export async function runLiveTeachingTurn(
  settings: AppSettings,
  session: SessionRecord,
  graph: GraphData,
  learnerContextNote: string
): Promise<LiveTeachingTurnResult> {
  const promptKeys: Array<'base' | 'prober' | 'planner' | 'teacher'> =
    session.phase === 'probing'
      ? ['base', 'prober', 'planner']
      : ['base', 'teacher', 'planner'];

  const systemPrompt = `${composeSystemPrompt(settings, promptKeys)}

Return ONLY valid JSON matching this exact shape:
{
  "phase": "probing" | "teaching" | "completed",
  "prose": "Markdown + LaTeX explanation for this single reasoning step",
  "callout": { "title": "Optional crisp term or invariant", "content": "Short definition" } | null,
  "plan": {
    "title": "Short plan title",
    "goal": "Concrete goal",
    "nodes": [{ "id": "short_id", "title": "2-5 words", "summary": "1 sentence", "status": "held"|"completed"|"current"|"upcoming", "kind": "foundation"|"derivation"|"goal" }],
    "edges": [{ "from": "id1", "to": "id2" }]
  } | null,
  "activePlanNodeId": "id of node currently being taught",
  "question": {
    "kind": "probe" | "prediction" | "check" | "recall" | "explain",
    "prompt": "Question text with optional LaTeX",
    "planNodeId": "optional node id",
    "choices": [{ "id": "a", "text": "..." }, { "id": "b", "text": "..." }, { "id": "c", "text": "..." }],
    "correctChoiceId": "b",
    "whyExplanation": "Concise explanation revealed after answering",
    "referenceAnswer": "Reference answer for free-form recall/explain"
  } | null
}
Note: omit "choices" & "correctChoiceId" if posing a free-form "recall" or "explain" question. Omit "question" only when phase is "completed".`;

  const relatedGraphClaims = graph.nodes
    .filter((n) =>
      session.selectedGraphNodeIds?.length
        ? session.selectedGraphNodeIds.includes(n.id)
        : n.domain.toLowerCase().includes(session.topic.toLowerCase().slice(0, 10))
    )
    .slice(0, 8)
    .map((n) => `- ${n.claim}`);

  const userPrompt = `${
    relatedGraphClaims.length > 0
      ? `Previously recorded propositions in learner's knowledge graph:\n${relatedGraphClaims.join('\n')}\n\n`
      : ''
  }${formatSessionHistoryForLlm(session)}\n\nLatest learner event: ${learnerContextNote}`;

  const raw = await callLlmChat(
    settings,
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { jsonMode: true }
  );

  const parsed = extractJsonObject(raw);
  return TeachingTurnResponseSchema.parse(parsed);
}

const PracticeProblemResponseSchema = z.object({
  title: z.string(),
  difficulty: z.enum(['foundational', 'transfer', 'synthesis']),
  prompt: z.string(),
  hints: z.array(z.string()).min(1).max(4),
  solution: z.string(),
});

export async function generateLivePracticeProblem(
  settings: AppSettings,
  topic: string,
  selectedClaims: string[],
  previousTitles: string[] = []
): Promise<Omit<PracticeProblem, 'id' | 'revealedHints' | 'status' | 'attempts'>> {
  const systemPrompt = `${composeSystemPrompt(settings, ['practice'])}

Return ONLY valid JSON:
{
  "title": "Short evocative problem title",
  "difficulty": "foundational" | "transfer" | "synthesis",
  "prompt": "Problem statement with Markdown + LaTeX (do NOT name the formula/theorem upfront)",
  "hints": ["Gentle nudge", "Structural clue", "Nearly complete setup"],
  "solution": "Complete, clear derivation"
}`;

  const userPrompt = `Topic: ${topic}
${selectedClaims.length > 0 ? `Target propositions from knowledge graph:\n${selectedClaims.map((c) => `- ${c}`).join('\n')}` : ''}
${previousTitles.length > 0 ? `Avoid repeating these problems: ${previousTitles.join(', ')}` : ''}`;

  const raw = await callLlmChat(
    settings,
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { jsonMode: true }
  );

  return PracticeProblemResponseSchema.parse(extractJsonObject(raw));
}

const PracticeEvalSchema = z.object({
  isSolved: z.boolean(),
  feedback: z.string(),
});

export async function evaluateLivePracticeAttempt(
  settings: AppSettings,
  problem: PracticeProblem,
  answer: string,
  confidence: number,
  thinking: string
): Promise<{ isSolved: boolean; feedback: string }> {
  const systemPrompt = `${composeSystemPrompt(settings, ['practice'])}

Evaluate the learner's attempt against the committed solution without spoiling the full solution if they haven't solved it yet.
Return ONLY valid JSON: { "isSolved": boolean, "feedback": "Concise, specific feedback addressing their reasoning" }`;

  const userPrompt = `Problem: ${problem.prompt}
Committed reference solution: ${problem.solution}
Learner answer: ${answer}
Learner confidence: ${confidence}%
Learner thinking: ${thinking || '(none provided)'}`;

  const raw = await callLlmChat(
    settings,
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { jsonMode: true }
  );

  return PracticeEvalSchema.parse(extractJsonObject(raw));
}

export async function runLiveSideQuestion(
  settings: AppSettings,
  session: SessionRecord,
  thread: SideThread,
  questionText: string,
  citation?: string
): Promise<string> {
  const systemPrompt = composeSystemPrompt(settings, ['side_helper']);
  const lessonExcerpt = session.entries
    .filter((e) => e.kind === 'prose' || e.kind === 'callout')
    .slice(-6)
    .map((e) => e.content)
    .join('\n\n');

  const messages: LlmMessage[] = [
    { role: 'system', content: systemPrompt },
    {
      role: 'user',
      content: `Current lesson excerpt (for context only — do not spoil any open checks):\n${lessonExcerpt}\n\nSide conversation history:\n${thread.messages
        .slice(-6)
        .map((m) => `${m.role}: ${m.content}`)
        .join('\n')}\n\n${citation ? `Cited passage: "${citation}"\n` : ''}Learner's side question: ${questionText}`,
    },
  ];

  return callLlmChat(settings, messages, { temperature: 0.3 });
}

const ExtractionResponseSchema = z.object({
  propositions: z.array(
    z.object({
      tempId: z.string().optional(),
      existingId: z.string().optional(),
      claim: z.string(),
      domain: z.string(),
      isFoundation: z.boolean().optional(),
    })
  ),
  chains: z.array(
    z.object({
      premiseRefs: z.array(z.string()).min(1),
      conclusionRef: z.string(),
      relation: z.string(),
      explanation: z.string(),
    })
  ),
});

export async function extractLiveKnowledge(
  settings: AppSettings,
  sourceText: string,
  domainTitle: string,
  existingGraph: GraphData
): Promise<ExtractionPayload> {
  const systemPrompt = `${composeSystemPrompt(settings, ['extractor'])}

Return ONLY valid JSON:
{
  "propositions": [
    { "tempId": "p1", "existingId": "optional existing prop_ id if equivalent", "claim": "Atomic claim", "domain": "${domainTitle}", "isFoundation": true|false }
  ],
  "chains": [
    { "premiseRefs": ["p1"], "conclusionRef": "p2", "relation": "implies", "explanation": "1 sentence why premise(s) entail conclusion" }
  ]
}`;

  const existingPreview = existingGraph.nodes
    .slice(0, 35)
    .map((n) => `${n.id}: ${n.claim}`)
    .join('\n');

  const raw = await callLlmChat(
    settings,
    [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `Existing propositions (reuse existingId when semantically equivalent):\n${existingPreview || '(none)'}\n\nSource text (${domainTitle}):\n${sourceText.slice(0, 12000)}`,
      },
    ],
    { jsonMode: true, temperature: 0.2 }
  );

  return ExtractionResponseSchema.parse(extractJsonObject(raw));
}
