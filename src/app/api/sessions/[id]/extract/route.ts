import { NextResponse } from 'next/server';
import {
  heuristicExtractKnowledge,
  mergeExtractionIntoGraph,
} from '@/lib/graph-engine';
import { extractLiveKnowledge, isLiveLlmReady } from '@/lib/llm';
import {
  readGraph,
  readSession,
  readSettings,
  summarizeSession,
  writeGraph,
  writeSession,
} from '@/lib/store';

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = readSession(id);
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    const extractedSet = new Set(session.extractedEntryIds ?? []);
    const uncoveredEntries = session.entries.filter(
      (e) =>
        e.role === 'tutor' &&
        (e.kind === 'prose' || e.kind === 'callout') &&
        e.content.trim().length > 0 &&
        !extractedSet.has(e.id)
    );

    if (uncoveredEntries.length === 0) {
      return NextResponse.json({
        addedNodes: 0,
        addedChains: 0,
        message: 'All tutor prose in this session is already extracted.',
        graph: readGraph(),
        session,
        summary: summarizeSession(session),
      });
    }

    const sourceText = uncoveredEntries
      .map((e) =>
        e.kind === 'callout' && e.calloutTitle
          ? `${e.calloutTitle}: ${e.content}`
          : e.content
      )
      .join('\n\n');

    const settings = readSettings();
    const currentGraph = readGraph();

    const payload = isLiveLlmReady(settings)
      ? await extractLiveKnowledge(settings, sourceText, session.title, currentGraph)
      : heuristicExtractKnowledge(sourceText, session.title);

    const sourceId = `src_session_${session.id}`;
    const merged = mergeExtractionIntoGraph(
      currentGraph,
      {
        id: sourceId,
        title: session.title,
        kind: 'session',
        sessionId: session.id,
      },
      payload
    );

    writeGraph(merged.graph);
    session.extractedEntryIds = Array.from(
      new Set([...(session.extractedEntryIds ?? []), ...uncoveredEntries.map((e) => e.id)])
    );
    writeSession(session);

    return NextResponse.json({
      addedNodes: merged.addedNodes,
      addedChains: merged.addedChains,
      graph: merged.graph,
      session,
      summary: summarizeSession(session),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Extraction failed';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
