import { NextResponse } from 'next/server';
import { readGraph } from '@/lib/store';

export async function GET() {
  return NextResponse.json({ graph: readGraph() });
}
