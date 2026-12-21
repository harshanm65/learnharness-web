export type SessionKind = 'teaching' | 'practice';

export type SessionPhase =
  | 'probing'
  | 'planning'
  | 'teaching'
  | 'practice'
  | 'completed';

export type QuestionKind = 'probe' | 'prediction' | 'check' | 'recall' | 'explain';

export interface QuestionChoice {
  id: string;
  text: string;
}

export interface QuestionAnswer {
  choiceId?: string;
  freeText?: string;
  dontKnow?: boolean;
  confidence: number; // 0 to 100
  thinking: string;
  submittedAt: string;
  isCorrect?: boolean;
  calibrationNote?: string;
}

export interface QuestionCard {
  id: string;
  kind: QuestionKind;
  prompt: string;
  choices?: QuestionChoice[];
  correctChoiceId?: string;
  whyExplanation?: string;
  referenceAnswer?: string;
  planNodeId?: string;
  answer?: QuestionAnswer;
}

export type PlanNodeStatus = 'held' | 'completed' | 'current' | 'upcoming';
export type PlanNodeKind = 'foundation' | 'derivation' | 'goal';

export interface PlanNode {
  id: string;
  title: string;
  summary: string;
  status: PlanNodeStatus;
  kind: PlanNodeKind;
}

export interface PlanEdge {
  from: string;
  to: string;
  label?: string;
}

export interface LessonPlan {
  title: string;
  goal: string;
  nodes: PlanNode[];
  edges: PlanEdge[];
  updatedAt: string;
}

export interface PracticeAttempt {
  id: string;
  answer: string;
  confidence: number;
  thinking: string;
  feedback: string;
  isSolved: boolean;
  createdAt: string;
}

export interface PracticeProblem {
  id: string;
  title: string;
  prompt: string;
  difficulty: 'foundational' | 'transfer' | 'synthesis';
  hints: string[];
  revealedHints: number;
  solution: string;
  status: 'active' | 'concluded';
  outcome?: 'solved' | 'guided' | 'revealed';
  attempts: PracticeAttempt[];
  relatedNodeIds?: string[];
}

export interface SideMessage {
  id: string;
  role: 'learner' | 'helper';
  content: string;
  citation?: string;
  createdAt: string;
}

export interface SideThread {
  stepId: string;
  title: string;
  messages: SideMessage[];
  updatedAt: string;
}

export interface TranscriptEntry {
  id: string;
  role: 'tutor' | 'learner' | 'system';
  kind: 'prose' | 'callout' | 'question' | 'problem' | 'phase-divider' | 'note';
  content: string;
  calloutTitle?: string;
  phaseLabel?: string;
  planNodeId?: string;
  question?: QuestionCard;
  problem?: PracticeProblem;
  createdAt: string;
}

export interface SessionRecord {
  id: string;
  title: string;
  topic: string;
  kind: SessionKind;
  phase: SessionPhase;
  mode: 'demo' | 'live';
  demoTrackId?: string;
  demoStepIndex?: number;
  plan?: LessonPlan;
  entries: TranscriptEntry[];
  sideThreads: Record<string, SideThread>;
  extractedEntryIds: string[];
  selectedGraphNodeIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SessionSummary {
  id: string;
  title: string;
  topic: string;
  kind: SessionKind;
  phase: SessionPhase;
  mode: 'demo' | 'live';
  waitingForAnswer: boolean;
  extractedCount: number;
  uncoveredProseCount: number;
  updatedAt: string;
  createdAt: string;
}

export interface PropositionNode {
  id: string;
  claim: string;
  domain: string;
  sourceIds: string[];
  sessionIds: string[];
  isFoundation: boolean;
  createdAt: string;
}

export interface ReasoningChain {
  id: string;
  premiseIds: string[];
  conclusionId: string;
  relation: string;
  explanation: string;
  sourceId: string;
  createdAt: string;
}

export interface GraphSource {
  id: string;
  title: string;
  kind: 'session' | 'notes';
  sessionId?: string;
  createdAt: string;
}

export interface GraphData {
  nodes: PropositionNode[];
  chains: ReasoningChain[];
  sources: GraphSource[];
  updatedAt: string;
}

export type ProviderId = 'demo' | 'openai' | 'anthropic' | 'gemini' | 'custom';

export type PromptSegmentKey =
  | 'base'
  | 'prober'
  | 'planner'
  | 'teacher'
  | 'practice'
  | 'side_helper'
  | 'extractor';

export interface PromptOverride {
  enabled: boolean;
  content: string;
}

export interface AppSettings {
  provider: ProviderId;
  model: string;
  apiKey?: string;
  customBaseUrl?: string;
  theme: 'dark' | 'paper';
  autoExtractGraph: boolean;
  prompts: Record<PromptSegmentKey, PromptOverride>;
}

export interface PublicAppSettings extends Omit<AppSettings, 'apiKey'> {
  hasSavedApiKey: boolean;
  apiKeyPreview: string;
  envConfigured: Record<Exclude<ProviderId, 'demo'>, boolean>;
  defaultPrompts: Record<PromptSegmentKey, { title: string; description: string; content: string }>;
}
