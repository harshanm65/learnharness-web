import { WorkspaceShell } from '@/components/WorkspaceShell';
import {
  listSessions,
  readGraph,
  readSettings,
  toPublicSettings,
} from '@/lib/store';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const sessions = listSessions();
  const graph = readGraph();
  const settings = toPublicSettings(readSettings());

  return (
    <WorkspaceShell
      initialSessions={sessions}
      initialGraph={graph}
      initialSettings={settings}
    />
  );
}
