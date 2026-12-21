import { NextResponse } from 'next/server';
import { deleteNodeFromGraph } from '@/lib/graph-engine';
import { readGraph, writeGraph } from '@/lib/store';

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const graph = readGraph();
  if (!graph.nodes.some((n) => n.id === id)) {
    return NextResponse.json({ error: 'Node not found' }, { status: 404 });
  }
  const updated = writeGraph(deleteNodeFromGraph(graph, id));
  return NextResponse.json({ graph: updated });
}
