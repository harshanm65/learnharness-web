import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import {
  heuristicExtractKnowledge,
  mergeExtractionIntoGraph,
} from '@/lib/graph-engine';
import { extractLiveKnowledge, isLiveLlmReady } from '@/lib/llm';
import { readGraph, readSettings, writeGraph } from '@/lib/store';

const ImportNotesSchema = z.object({
  title: z.string().min(1).max(120),
  content: z.string().min(12).max(100000),
});

export async function POST(req: Request) {
  try {
    const body = ImportNotesSchema.parse(await req.json());
    const settings = readSettings();
    const currentGraph = readGraph();

    const payload = isLiveLlmReady(settings)
      ? await extractLiveKnowledge(settings, body.content, body.title.trim(), currentGraph)
      : heuristicExtractKnowledge(body.content, body.title.trim());

    const sourceId = `src_notes_${nanoid(8)}`;
    const merged = mergeExtractionIntoGraph(
      currentGraph,
      {
        id: sourceId,
        title: body.title.trim(),
        kind: 'notes',
      },
      payload
    );

    writeGraph(merged.graph);
    return NextResponse.json(
      {
        addedNodes: merged.addedNodes,
        addedChains: merged.addedChains,
        sourceId,
        graph: merged.graph,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to import notes';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
