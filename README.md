# LearnHarness Web

An adaptive AI learning harness built as a full-stack Next.js web application — inspired by the pedagogical concepts of [amosblomqvist/learnharness](https://github.com/amosblomqvist/learnharness).

Instead of dumping long explanations, LearnHarness Web treats understanding as a structured graph of self-evident propositions:

1. **Measure (Probe)** — Diagnostic probes pinpoint where your current understanding ends and clarify your concrete goal.
2. **Plan (Minimal Dependency DAG)** — Constructs the shortest dependency path from propositions you already hold to your goal, displayed as an interactive DAG.
3. **Teach (One Reasoning Step at a Time)** — Crisp prose with LaTeX math, callouts, and calibrated Prediction / Check / Recall cards featuring a **0–100% Confidence Slider** and **Your Thinking** think-out-loud reflection.
4. **Practice (Active Transfer)** — Poses varied problems without naming the technique upfront, offers progressive hints, evaluates attempts against your reasoning, and reveals a committed reference solution upon conclusion.
5. **Side Questions** — Highlight any passage or click the step margin icon to open a docked or floating clarification thread anchored to that step without interrupting active checks.
6. **Persistent Knowledge Graph** — Extracts objective propositions and jointly-entailing reasoning chains from teaching sessions or imported Markdown notes into an interactive pan/zoom constellation and Chains browser. Launch targeted Practice sessions directly from selected graph nodes.
7. **Inspectable & Editable Prompts** — Every agent prompt segment (`base`, `prober`, `planner`, `teacher`, `practice`, `side_helper`, `extractor`) can be viewed, overridden, and reset inside Settings.

---

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Interactive Demo Mode (Zero API Key Required)

Out of the box, LearnHarness Web runs in **Interactive Demo Mode** with:
- A seeded Knowledge Graph across *Gradient Descent*, *Bayesian Inference*, and *Transformers & Attention*
- A live mid-lesson Teaching session on *Gradient Descent* (with LaTeX, Plan DAG, Prediction card, and Side Questions)
- An active Practice session on *Bayesian Updating*
- Interactive Demo Tracks for *Transformers & Self-Attention* and any custom topic you type

### Connecting a Live LLM Provider

Open **Settings → Models & Providers** in the UI, or copy `.env.example` to `.env.local` and set one of:

- `OPENAI_API_KEY` (OpenAI)
- `ANTHROPIC_API_KEY` (Anthropic)
- `GEMINI_API_KEY` (Google Gemini)
- `CUSTOM_LLM_BASE_URL` + optional `CUSTOM_LLM_API_KEY` (Ollama, vLLM, OpenRouter, LM Studio, DeepSeek)

All sessions, knowledge graph records, and settings persist atomically as plain JSON files under `./data/` (gitignored; override via `LEARNHARNESS_DATA_DIR`).

---

## Scripts

```bash
npm run dev        # Start Next.js dev server
npm run build      # Production build
npm run typecheck  # TypeScript strict check
npm run lint       # ESLint check
npm test           # Run core domain & graph unit tests
```

## Architecture

- `src/app/` — Next.js App Router pages, Editorial Vanilla CSS design system (`Editorial Dark` + `Warm Paper`), and REST API routes under `src/app/api/`
- `src/components/` — `WorkspaceShell`, `QuestionCard`, `PracticeCard`, `PlanDagView`, `SideQuestionPanel`, `KnowledgeGraphView`, `MarkdownMath`, `SettingsModal`
- `src/lib/` — Domain types, inspectable prompt composition, deterministic Knowledge Graph merge/dedup/deletion engine, atomic disk persistence, Demo Mode runtime, and multi-provider server-side LLM proxy

## Inspiration

Pedagogical design concepts — probing held boundaries, minimal dependency plans, single-step teaching with confidence & think-out-loud reflection, active practice with committed solutions, step-anchored side questions, and proposition/chain knowledge graphs — are inspired by [LearnHarness](https://github.com/amosblomqvist/learnharness). This repository is an original, clean-room web-first implementation.
