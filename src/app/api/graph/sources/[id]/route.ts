import { NextResponse } from 'next/server';
import { deleteSourceFromGraph } from '@/lib/graph-engine';
import { readGraph, writeGraph } from '@/lib/store';

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const graph = readGraph();
  if (!graph.sources.some((s) => s.id === id)) {
    return NextResponse.json({ error: 'Source not found' }, { status: 404 });
  }
  const updated = writeGraph(deleteSourceFromGraph(graph, id));
  return NextResponse.json({ graph: updated });
}
