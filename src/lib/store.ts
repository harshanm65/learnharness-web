import fs from 'node:fs';
import path from 'node:path';
import { buildSeedGraph, buildSeedSessions } from './demo-engine';
import {
  createDefaultPromptOverrides,
  DEFAULT_PROMPT_SEGMENTS,
} from './prompts';
import type {
  AppSettings,
  GraphData,
  ProviderId,
  PublicAppSettings,
  SessionRecord,
  SessionSummary,
} from './types';

function getDataDir(): string {
  return process.env.LEARNHARNESS_DATA_DIR
    ? path.resolve(process.env.LEARNHARNESS_DATA_DIR)
    : path.join(process.cwd(), 'data');
}

function getSessionsDir(): string {
  return path.join(getDataDir(), 'sessions');
}

function getGraphPath(): string {
  return path.join(getDataDir(), 'graph.json');
}

function getSettingsPath(): string {
  return path.join(getDataDir(), 'settings.json');
}

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function atomicWriteJson(filePath: string, data: unknown): void {
  ensureDir(path.dirname(filePath));
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function ensureSeeded(): void {
  const dataDir = getDataDir();
  const markerPath = path.join(dataDir, '.seeded');
  if (fs.existsSync(markerPath)) return;

  ensureDir(getSessionsDir());

  if (!fs.existsSync(getGraphPath())) {
    atomicWriteJson(getGraphPath(), buildSeedGraph());
  }

  const existingSessions = fs
    .readdirSync(getSessionsDir())
    .filter((f) => f.endsWith('.json'));
  if (existingSessions.length === 0) {
    for (const session of buildSeedSessions()) {
      atomicWriteJson(path.join(getSessionsDir(), `${session.id}.json`), session);
    }
  }

  if (!fs.existsSync(getSettingsPath())) {
    atomicWriteJson(getSettingsPath(), createDefaultSettings());
  }

  fs.writeFileSync(markerPath, new Date().toISOString(), 'utf8');
}

export function createDefaultSettings(): AppSettings {
  return {
    provider: 'demo',
    model: 'gpt-4o-mini',
    apiKey: '',
    customBaseUrl: 'http://localhost:11434/v1',
    theme: 'dark',
    autoExtractGraph: false,
    prompts: createDefaultPromptOverrides(),
  };
}

export function readSettings(): AppSettings {
  ensureSeeded();
  const settingsPath = getSettingsPath();
  const defaults = createDefaultSettings();
  if (!fs.existsSync(settingsPath)) return defaults;

  try {
    const raw = JSON.parse(fs.readFileSync(settingsPath, 'utf8')) as Partial<AppSettings>;
    return {
      ...defaults,
      ...raw,
      prompts: {
        ...defaults.prompts,
        ...(raw.prompts ?? {}),
      },
    };
  } catch {
    return defaults;
  }
}

export function writeSettings(next: AppSettings): AppSettings {
  ensureSeeded();
  atomicWriteJson(getSettingsPath(), next);
  return next;
}

export function getEnvApiKey(provider: ProviderId): string | undefined {
  switch (provider) {
    case 'openai':
      return process.env.OPENAI_API_KEY?.trim() || undefined;
    case 'anthropic':
      return process.env.ANTHROPIC_API_KEY?.trim() || undefined;
    case 'gemini':
      return process.env.GEMINI_API_KEY?.trim() || undefined;
    case 'custom':
      return process.env.CUSTOM_LLM_API_KEY?.trim() || undefined;
    default:
      return undefined;
  }
}

export function resolveEffectiveApiKey(settings: AppSettings): string | undefined {
  return settings.apiKey?.trim() || getEnvApiKey(settings.provider);
}

export function toPublicSettings(settings: AppSettings): PublicAppSettings {
  const key = settings.apiKey?.trim() ?? '';
  const apiKeyPreview =
    key.length > 8
      ? `${key.slice(0, 4)}••••${key.slice(-4)}`
      : key.length > 0
        ? '••••••••'
        : '';

  const defaultPrompts = Object.fromEntries(
    Object.entries(DEFAULT_PROMPT_SEGMENTS).map(([k, v]) => [
      k,
      { title: v.title, description: v.description, content: v.content },
    ])
  ) as PublicAppSettings['defaultPrompts'];

  return {
    provider: settings.provider,
    model: settings.model,
    customBaseUrl: settings.customBaseUrl ?? process.env.CUSTOM_LLM_BASE_URL ?? 'http://localhost:11434/v1',
    theme: settings.theme,
    autoExtractGraph: settings.autoExtractGraph,
    prompts: settings.prompts,
    hasSavedApiKey: key.length > 0,
    apiKeyPreview,
    envConfigured: {
      openai: Boolean(getEnvApiKey('openai')),
      anthropic: Boolean(getEnvApiKey('anthropic')),
      gemini: Boolean(getEnvApiKey('gemini')),
      custom: Boolean(getEnvApiKey('custom') || process.env.CUSTOM_LLM_BASE_URL),
    },
    defaultPrompts,
  };
}

function safeSessionPath(id: string): string {
  const cleanId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanId) {
    throw new Error('Invalid session ID');
  }
  return path.join(getSessionsDir(), `${cleanId}.json`);
}

export function listSessions(): SessionSummary[] {
  ensureSeeded();
  const dir = getSessionsDir();
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
  const summaries: SessionSummary[] = [];

  for (const file of files) {
    try {
      const record = JSON.parse(
        fs.readFileSync(path.join(dir, file), 'utf8')
      ) as SessionRecord;
      summaries.push(summarizeSession(record));
    } catch {
      // Skip corrupted session files rather than crashing the sidebar
    }
  }

  return summaries.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function summarizeSession(record: SessionRecord): SessionSummary {
  const hasOpenQuestion = record.entries.some(
    (e) => e.kind === 'question' && e.question && !e.question.answer
  );
  const hasActiveProblem = record.entries.some(
    (e) => e.kind === 'problem' && e.problem && e.problem.status === 'active'
  );
  const proseIds = record.entries
    .filter((e) => e.role === 'tutor' && (e.kind === 'prose' || e.kind === 'callout'))
    .map((e) => e.id);
  const extractedSet = new Set(record.extractedEntryIds ?? []);
  const uncoveredProseCount = proseIds.filter((id) => !extractedSet.has(id)).length;

  return {
    id: record.id,
    title: record.title,
    topic: record.topic,
    kind: record.kind,
    phase: record.phase,
    mode: record.mode,
    waitingForAnswer: hasOpenQuestion || hasActiveProblem,
    extractedCount: extractedSet.size,
    uncoveredProseCount,
    updatedAt: record.updatedAt,
    createdAt: record.createdAt,
  };
}

export function readSession(id: string): SessionRecord | null {
  ensureSeeded();
  const filePath = safeSessionPath(id);
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as SessionRecord;
  } catch {
    return null;
  }
}

export function writeSession(record: SessionRecord): SessionRecord {
  ensureSeeded();
  record.updatedAt = new Date().toISOString();
  atomicWriteJson(safeSessionPath(record.id), record);
  return record;
}

export function deleteSession(id: string): boolean {
  ensureSeeded();
  const filePath = safeSessionPath(id);
  if (!fs.existsSync(filePath)) return false;
  fs.unlinkSync(filePath);
  return true;
}

export function readGraph(): GraphData {
  ensureSeeded();
  const graphPath = getGraphPath();
  if (!fs.existsSync(graphPath)) {
    const seed = buildSeedGraph();
    atomicWriteJson(graphPath, seed);
    return seed;
  }
  try {
    return JSON.parse(fs.readFileSync(graphPath, 'utf8')) as GraphData;
  } catch {
    return buildSeedGraph();
  }
}

export function writeGraph(graph: GraphData): GraphData {
  ensureSeeded();
  atomicWriteJson(getGraphPath(), graph);
  return graph;
}
