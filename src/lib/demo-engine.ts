import { nanoid } from 'nanoid';
import type {
  GraphData,
  LessonPlan,
  PracticeProblem,
  SessionRecord,
  TranscriptEntry,
} from './types';

export function buildSeedGraph(): GraphData {
  const now = new Date().toISOString();
  const gdSourceId = 'src_gradient_descent';
  const bayesSourceId = 'src_bayesian_inference';
  const attnSourceId = 'src_self_attention';

  return {
    sources: [
      {
        id: gdSourceId,
        title: 'Gradient descent',
        kind: 'session',
        sessionId: 'sess_demo_gd',
        createdAt: now,
      },
      {
        id: bayesSourceId,
        title: 'Bayesian inference',
        kind: 'notes',
        createdAt: now,
      },
      {
        id: attnSourceId,
        title: 'Transformers & attention',
        kind: 'notes',
        createdAt: now,
      },
    ],
    nodes: [
      // Cluster 1: Stochastic Gradient Descent
      {
        id: 'prop_gd_1',
        claim: 'The full empirical loss is the average over all N training examples: f(x) = (1/N) ∑ ℓ_i(x).',
        domain: 'Gradient descent',
        sourceIds: [gdSourceId],
        sessionIds: ['sess_demo_gd'],
        isFoundation: true,
        createdAt: now,
      },
      {
        id: 'prop_gd_2',
        claim: 'Differentiation is linear, so ∇f(x) equals the average of individual example gradients (1/N) ∑ ∇ℓ_i(x).',
        domain: 'Gradient descent',
        sourceIds: [gdSourceId],
        sessionIds: ['sess_demo_gd'],
        isFoundation: false,
        createdAt: now,
      },
      {
        id: 'prop_gd_3',
        claim: 'Sampling an example index I uniformly gives probability 1/N to every example.',
        domain: 'Gradient descent',
        sourceIds: [gdSourceId],
        sessionIds: ['sess_demo_gd'],
        isFoundation: true,
        createdAt: now,
      },
      {
        id: 'prop_gd_4',
        claim: 'A single random gradient ĝ = ∇ℓ_I(x) is an unbiased estimator of the full gradient: E[ĝ] = ∇f(x).',
        domain: 'Gradient descent',
        sourceIds: [gdSourceId],
        sessionIds: ['sess_demo_gd'],
        isFoundation: false,
        createdAt: now,
      },
      {
        id: 'prop_gd_5',
        claim: 'Unbiasedness means errors cancel on average across draws, not that any individual gradient points downhill.',
        domain: 'Gradient descent',
        sourceIds: [gdSourceId],
        sessionIds: ['sess_demo_gd'],
        isFoundation: false,
        createdAt: now,
      },
      {
        id: 'prop_gd_6',
        claim: 'Averaging B independent sample gradients preserves unbiasedness while shrinking estimator variance by a factor of 1/B.',
        domain: 'Gradient descent',
        sourceIds: [gdSourceId],
        sessionIds: ['sess_demo_gd'],
        isFoundation: false,
        createdAt: now,
      },
      {
        id: 'prop_gd_7',
        claim: 'For an L-smooth objective, gradient descent is guaranteed to decrease loss whenever step size satisfies 0 < α < 2/L.',
        domain: 'Gradient descent',
        sourceIds: [gdSourceId],
        sessionIds: ['sess_demo_gd'],
        isFoundation: false,
        createdAt: now,
      },

      // Cluster 2: Bayesian Inference
      {
        id: 'prop_by_1',
        claim: 'Joint probability factorizes symmetrically: P(H, E) = P(E | H) P(H) = P(H | E) P(E).',
        domain: 'Bayesian inference',
        sourceIds: [bayesSourceId],
        sessionIds: [],
        isFoundation: true,
        createdAt: now,
      },
      {
        id: 'prop_by_2',
        claim: 'Bayes’ theorem updates belief in hypothesis H after evidence E via P(H | E) = P(E | H) P(H) / P(E).',
        domain: 'Bayesian inference',
        sourceIds: [bayesSourceId],
        sessionIds: [],
        isFoundation: false,
        createdAt: now,
      },
      {
        id: 'prop_by_3',
        claim: 'The marginal likelihood P(E) acts as a normalizing constant across all mutually exclusive hypotheses.',
        domain: 'Bayesian inference',
        sourceIds: [bayesSourceId],
        sessionIds: [],
        isFoundation: true,
        createdAt: now,
      },
      {
        id: 'prop_by_4',
        claim: 'Posterior odds equal prior odds multiplied by the Bayes factor P(E | H₁) / P(E | H₀).',
        domain: 'Bayesian inference',
        sourceIds: [bayesSourceId],
        sessionIds: [],
        isFoundation: false,
        createdAt: now,
      },
      {
        id: 'prop_by_5',
        claim: 'When base rates are very low, even a highly sensitive test yields mostly false positives unless the false-positive rate is smaller than the prior.',
        domain: 'Bayesian inference',
        sourceIds: [bayesSourceId],
        sessionIds: [],
        isFoundation: false,
        createdAt: now,
      },

      // Cluster 3: Transformers & Self-Attention
      {
        id: 'prop_at_1',
        claim: 'Dot product q · k measures directional alignment between a query vector and a key vector.',
        domain: 'Transformers & attention',
        sourceIds: [attnSourceId],
        sessionIds: [],
        isFoundation: true,
        createdAt: now,
      },
      {
        id: 'prop_at_2',
        claim: 'If entries of q and k have zero mean and unit variance, the dot product q · k has variance d_k.',
        domain: 'Transformers & attention',
        sourceIds: [attnSourceId],
        sessionIds: [],
        isFoundation: false,
        createdAt: now,
      },
      {
        id: 'prop_at_3',
        claim: 'Dividing attention logits by √d_k keeps their variance near 1 so softmax avoids vanishing gradients.',
        domain: 'Transformers & attention',
        sourceIds: [attnSourceId],
        sessionIds: [],
        isFoundation: false,
        createdAt: now,
      },
      {
        id: 'prop_at_4',
        claim: 'Softmax over scaled dot products turns pairwise similarity scores into a convex combination of value vectors.',
        domain: 'Transformers & attention',
        sourceIds: [attnSourceId],
        sessionIds: [],
        isFoundation: false,
        createdAt: now,
      },
    ],
    chains: [
      {
        id: 'chain_gd_1',
        premiseIds: ['prop_gd_1'],
        conclusionId: 'prop_gd_2',
        relation: 'by linearity',
        explanation: 'The gradient of a sum is the sum of the gradients, and the scalar 1/N factors straight out.',
        sourceId: gdSourceId,
        createdAt: now,
      },
      {
        id: 'chain_gd_2',
        premiseIds: ['prop_gd_2', 'prop_gd_3'],
        conclusionId: 'prop_gd_4',
        relation: 'jointly entails',
        explanation: 'Weighting each example gradient by its uniform probability 1/N matches the exact formula for ∇f(x).',
        sourceId: gdSourceId,
        createdAt: now,
      },
      {
        id: 'chain_gd_3',
        premiseIds: ['prop_gd_4'],
        conclusionId: 'prop_gd_5',
        relation: 'clarifies',
        explanation: 'Expectation averages over all possible random choices; individual realizations can still deviate wildly.',
        sourceId: gdSourceId,
        createdAt: now,
      },
      {
        id: 'chain_gd_4',
        premiseIds: ['prop_gd_4', 'prop_gd_5'],
        conclusionId: 'prop_gd_6',
        relation: 'motivates',
        explanation: 'Averaging B independent draws keeps the same expectation while cutting noise variance by 1/B.',
        sourceId: gdSourceId,
        createdAt: now,
      },
      {
        id: 'chain_gd_5',
        premiseIds: ['prop_gd_2'],
        conclusionId: 'prop_gd_7',
        relation: 'bounds step size',
        explanation: 'Bounding curvature by L yields a quadratic upper envelope minimized at α = 1/L and strictly decreasing below 2/L.',
        sourceId: gdSourceId,
        createdAt: now,
      },
      {
        id: 'chain_by_1',
        premiseIds: ['prop_by_1'],
        conclusionId: 'prop_by_2',
        relation: 'dividing by P(E)',
        explanation: 'Rearranging the symmetric factorization directly produces Bayes’ rule.',
        sourceId: bayesSourceId,
        createdAt: now,
      },
      {
        id: 'chain_by_2',
        premiseIds: ['prop_by_2', 'prop_by_3'],
        conclusionId: 'prop_by_4',
        relation: 'cancels P(E)',
        explanation: 'Taking the ratio of two posteriors cancels the shared normalizing denominator P(E).',
        sourceId: bayesSourceId,
        createdAt: now,
      },
      {
        id: 'chain_by_3',
        premiseIds: ['prop_by_4'],
        conclusionId: 'prop_by_5',
        relation: 'explains base-rate trap',
        explanation: 'When prior odds are tiny (e.g. 1:999), a moderate Bayes factor still leaves posterior odds below 1.',
        sourceId: bayesSourceId,
        createdAt: now,
      },
      {
        id: 'chain_at_1',
        premiseIds: ['prop_at_1'],
        conclusionId: 'prop_at_2',
        relation: 'summing d_k terms',
        explanation: 'Summing d_k independent unit-variance products accumulates total variance equal to d_k.',
        sourceId: attnSourceId,
        createdAt: now,
      },
      {
        id: 'chain_at_2',
        premiseIds: ['prop_at_2'],
        conclusionId: 'prop_at_3',
        relation: 'rescales std dev',
        explanation: 'Dividing by √d_k divides variance by d_k, preventing softmax saturation in high dimensions.',
        sourceId: attnSourceId,
        createdAt: now,
      },
      {
        id: 'chain_at_3',
        premiseIds: ['prop_at_1', 'prop_at_3'],
        conclusionId: 'prop_at_4',
        relation: 'combines into',
        explanation: 'Normalized weights from scaled alignment select a weighted blend of value representations.',
        sourceId: attnSourceId,
        createdAt: now,
      },
    ],
    updatedAt: now,
  };
}

export function buildSeedSessions(): SessionRecord[] {
  const now = new Date();
  const earlier = new Date(now.getTime() - 1000 * 60 * 14).toISOString();
  const recent = new Date(now.getTime() - 1000 * 60 * 2).toISOString();
  const yesterday = new Date(now.getTime() - 1000 * 60 * 60 * 19).toISOString();

  const gdPlan: LessonPlan = {
    title: 'Gradient descent & stochasticity',
    goal: 'Understand why minibatch SGD converges despite noisy steps and how curvature bounds step size.',
    updatedAt: recent,
    nodes: [
      {
        id: 'gd_step',
        title: 'The GD step',
        summary: 'Moving opposite the gradient decreases a smooth function locally.',
        status: 'held',
        kind: 'foundation',
      },
      {
        id: 'gd_quad',
        title: 'Local quadratic model',
        summary: 'Near a point, any smooth loss behaves like a quadratic bowl shaped by curvature.',
        status: 'completed',
        kind: 'derivation',
      },
      {
        id: 'gd_smooth',
        title: 'Smoothness & α < 2/L',
        summary: 'Lipschitz gradients bound curvature L, setting the hard stability ceiling α < 2/L.',
        status: 'completed',
        kind: 'derivation',
      },
      {
        id: 'gd_sgd',
        title: 'Gradient as expectation',
        summary: 'A random example or minibatch gradient is an unbiased estimate whose variance shrinks as 1/B.',
        status: 'current',
        kind: 'derivation',
      },
      {
        id: 'gd_momentum',
        title: 'Variance & momentum',
        summary: 'Exponential moving averages cancel oscillating noise while reinforcing consistent slope.',
        status: 'upcoming',
        kind: 'goal',
      },
    ],
    edges: [
      { from: 'gd_step', to: 'gd_quad' },
      { from: 'gd_quad', to: 'gd_smooth' },
      { from: 'gd_step', to: 'gd_sgd' },
      { from: 'gd_smooth', to: 'gd_momentum' },
      { from: 'gd_sgd', to: 'gd_momentum' },
    ],
  };

  const gdSession: SessionRecord = {
    id: 'sess_demo_gd',
    title: 'Gradient descent',
    topic: 'Why minibatch stochastic gradient descent works and how step size interacts with curvature',
    kind: 'teaching',
    phase: 'teaching',
    mode: 'demo',
    demoTrackId: 'gradient-descent',
    demoStepIndex: 0,
    plan: gdPlan,
    extractedEntryIds: ['ent_gd_prose_1'],
    sideThreads: {
      ent_gd_prose_1: {
        stepId: 'ent_gd_prose_1',
        title: 'Gradient as expectation',
        updatedAt: recent,
        messages: [
          {
            id: 'sm_1',
            role: 'learner',
            content: 'Does "unbiased" require the training set to be i.i.d. from the true population?',
            citation: 'Unbiased: the estimator’s expectation equals the quantity we want to estimate.',
            createdAt: recent,
          },
          {
            id: 'sm_2',
            role: 'helper',
            content:
              'Not for estimating the empirical gradient $\\nabla f(\\mathbf{x})$! Here the randomness comes purely from choosing the index $I$ uniformly from $\\{1, \\dots, N\\}$, regardless of how the dataset itself was collected.',
            createdAt: recent,
          },
        ],
      },
    },
    entries: [
      {
        id: 'ent_gd_div_1',
        role: 'system',
        kind: 'phase-divider',
        content: 'Probing completed — minimal dependency plan built',
        phaseLabel: 'TEACHING',
        createdAt: earlier,
      },
      {
        id: 'ent_gd_prose_1',
        role: 'tutor',
        kind: 'prose',
        planNodeId: 'gd_sgd',
        content: `Freeze the current parameters $\\mathbf{x}$. The full gradient is

$$\\mathbf{g} = \\nabla f(\\mathbf{x}) = \\frac{1}{N} \\sum_{i=1}^{N} \\nabla \\ell_i(\\mathbf{x}).$$

Choose one example $I$ uniformly and use its gradient as the estimate, $\\hat{\\mathbf{g}} = \\nabla \\ell_I(\\mathbf{x})$. Each example has probability $1/N$, so

$$\\mathbb{E}[\\hat{\\mathbf{g}}] = \\sum_{i=1}^{N} \\frac{1}{N} \\nabla \\ell_i(\\mathbf{x}) = \\mathbf{g}.$$`,
        createdAt: earlier,
      },
      {
        id: 'ent_gd_callout_1',
        role: 'tutor',
        kind: 'callout',
        planNodeId: 'gd_sgd',
        calloutTitle: 'Unbiased',
        content:
          'The estimator’s expectation equals the quantity we want to estimate. It does **not** mean each individual estimate is accurate.',
        createdAt: earlier,
      },
      {
        id: 'ent_gd_prose_2',
        role: 'tutor',
        kind: 'prose',
        planNodeId: 'gd_sgd',
        content: `For example, suppose two examples have derivatives $-2$ and $6$ at the current parameter. The full derivative is $2$. Uniform sampling returns either $-2$ or $6$, but

$$\\mathbb{E}[\\hat{g}] = \\frac{1}{2}(-2) + \\frac{1}{2}(6) = 2.$$

The individual errors are $-4$ and $+4$: they cancel **on average**. One estimate can even point opposite to the full gradient without making the estimator biased. Random error and systematic bias are different things.`,
        createdAt: earlier,
      },
      {
        id: 'ent_gd_q_1',
        role: 'tutor',
        kind: 'question',
        planNodeId: 'gd_sgd',
        content: '',
        question: {
          id: 'q_gd_1',
          kind: 'prediction',
          planNodeId: 'gd_sgd',
          prompt:
            'For $f(\\mathbf{x}) = \\frac{1}{N} \\sum_i \\ell_i(\\mathbf{x})$, what is $\\nabla f$, and what is the nature of a minibatch estimate of it?',
          choices: [
            {
              id: 'a',
              text: 'There’s no expectation here — the training examples are fixed, not random.',
            },
            {
              id: 'b',
              text: 'A minibatch estimate is systematically biased, pointing in a subtly wrong direction.',
            },
            {
              id: 'c',
              text: 'It’s $\\frac{1}{N} \\sum_i \\nabla \\ell_i$, and a minibatch average is an unbiased estimate whose variance shrinks as the batch grows.',
            },
          ],
          correctChoiceId: 'c',
          whyExplanation:
            'Linearity of differentiation gives $\\nabla f = \\frac{1}{N}\\sum_i \\nabla \\ell_i$. Averaging $B$ randomly drawn example gradients preserves the exact expectation $\\nabla f$ while cutting variance by $1/B$ (sampling with replacement).',
        },
        createdAt: recent,
      },
    ],
    createdAt: earlier,
    updatedAt: recent,
  };

  const practiceSession: SessionRecord = {
    id: 'sess_demo_bayes_practice',
    title: 'Bayesian updating practice',
    topic: 'Applying Bayes factors and base rates without being prompted by name',
    kind: 'practice',
    phase: 'practice',
    mode: 'demo',
    demoTrackId: 'bayes-practice',
    demoStepIndex: 0,
    extractedEntryIds: [],
    sideThreads: {},
    selectedGraphNodeIds: ['prop_by_2', 'prop_by_4', 'prop_by_5'],
    entries: [
      {
        id: 'ent_pr_intro',
        role: 'tutor',
        kind: 'prose',
        content:
          'Here is a transfer problem drawn from your knowledge graph. Work through it in your own words — use the thinking box to trace how you set up the calculation.',
        createdAt: yesterday,
      },
      {
        id: 'ent_pr_prob_1',
        role: 'tutor',
        kind: 'problem',
        content: '',
        problem: {
          id: 'prob_bayes_1',
          title: 'The Quiet Server Alert',
          difficulty: 'transfer',
          prompt: `A production monitoring daemon flags anomalous memory leaks. Genuine leaks occur on only $0.2\\%$ of deployed builds ($1$ in $500$).

When a build actually has a leak, the monitor fires $95\\%$ of the time. When a build is healthy, it still fires a false alarm $1\\%$ of the time.

**Your build just triggered an alert.** Roughly what is the probability that it actually has a memory leak — closer to $16\\%$, $50\\%$, or $95\\%$? Derive it cleanly.`,
          hints: [
            'Write the prior odds first: how many healthy builds exist for every leaky build?',
            'Compute the likelihood ratio (Bayes factor): how many times more likely is an alert under a leak ($0.95$) than under a healthy build ($0.01$)?',
            'Multiply prior odds ($1 : 499$) by the Bayes factor ($95 : 1$) to get posterior odds $95 : 499$, then convert odds to probability $\\frac{95}{95 + 499}$.',
          ],
          revealedHints: 0,
          solution: `Convert to odds so the normalizing constant disappears:

- **Prior odds** of a leak: $\\frac{P(L)}{P(\\neg L)} = \\frac{0.002}{0.998} = \\frac{1}{499}$.
- **Bayes factor** for an alert $A$: $\\frac{P(A \\mid L)}{P(A \\mid \\neg L)} = \\frac{0.95}{0.01} = 95$.
- **Posterior odds**: $\\frac{95}{499} \\approx 0.1904$.
- **Posterior probability**: $P(L \\mid A) = \\frac{95}{95 + 499} = \\frac{95}{594} \\approx 16.0\\%$.

Even with $95\\%$ sensitivity and $99\\%$ specificity, the $1$-in-$500$ base rate means roughly $5$ out of $6$ alerts are still false alarms.`,
          status: 'active',
          attempts: [],
          relatedNodeIds: ['prop_by_4', 'prop_by_5'],
        },
        createdAt: yesterday,
      },
    ],
    createdAt: yesterday,
    updatedAt: yesterday,
  };

  return [gdSession, practiceSession];
}

export function evaluateCalibrationNote(
  isCorrect: boolean | undefined,
  dontKnow: boolean | undefined,
  confidence: number
): string {
  if (dontKnow) {
    return 'Honest boundary marked — we will build this step cleanly from what you already hold.';
  }
  if (isCorrect === true && confidence >= 75) {
    return 'Well-calibrated: high confidence matched a solid answer.';
  }
  if (isCorrect === true && confidence < 50) {
    return 'Right answer, low confidence — worth locking in why this feels inevitable before moving on.';
  }
  if (isCorrect === false && confidence >= 70) {
    return 'High-confidence surprise — this is the most valuable moment to repair a hidden assumption.';
  }
  if (isCorrect === false) {
    return 'Gap localized cleanly at a single step — easy to repair right here.';
  }
  return 'Recorded your reasoning and confidence.';
}

/**
 * Generates an initial session turn in Demo Mode for any user topic.
 */
export function createDemoSessionEntries(
  topic: string,
  kind: 'teaching' | 'practice',
  selectedClaims: string[] = []
): {
  title: string;
  phase: SessionRecord['phase'];
  demoTrackId: string;
  plan?: LessonPlan;
  entries: TranscriptEntry[];
} {
  const now = new Date().toISOString();
  const lower = topic.toLowerCase();

  if (kind === 'practice') {
    const contextNote =
      selectedClaims.length > 0
        ? `Drawing directly from ${selectedClaims.length} proposition${selectedClaims.length > 1 ? 's' : ''} in your knowledge graph.`
        : `Let’s test active recall and transfer on **${topic}** without naming the trick upfront.`;

    const problem: PracticeProblem = {
      id: `prob_${nanoid(6)}`,
      title: `${topic.slice(0, 42)} — Transfer Challenge`,
      difficulty: 'transfer',
      prompt: `Consider a concrete scenario involving **${topic}**:\n\nSuppose a colleague claims that simply increasing scale or sample count automatically fixes a systematic bias in **${topic}**. Construct a short counterexample or derivation explaining **why** that fails, and identify the exact mechanism that actually governs the error.`,
      hints: [
        'Separate random noise (variance across individual observations) from systematic offset (bias in the underlying objective or model).',
        'Ask what happens to each term as the number of observations grows large.',
        'State the invariant that stays nonzero even in the infinite-sample limit, and what structural change removes it.',
      ],
      revealedHints: 0,
      solution: `Increasing sample count reduces **variance** (typically as $O(1/N)$), because zero-mean random fluctuations cancel on average. However, **systematic bias** lives in the expectation itself: averaging more biased measurements simply converges more tightly to the *wrong* value. Fixing it requires changing the estimator, representation, or objective structure — not just scaling data volume.`,
      status: 'active',
      attempts: [],
    };

    return {
      title: `Practice: ${topic.slice(0, 44)}`,
      phase: 'practice',
      demoTrackId: 'generic-practice',
      entries: [
        {
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'prose',
          content: contextNote,
          createdAt: now,
        },
        {
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'problem',
          content: '',
          problem,
          createdAt: now,
        },
      ],
    };
  }

  // Teaching session — check if user chose Transformers/Attention or a general topic
  if (lower.includes('attention') || lower.includes('transformer')) {
    return {
      title: 'Transformers & Self-Attention',
      phase: 'probing',
      demoTrackId: 'transformers',
      entries: [
        {
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'prose',
          content:
            'Before I map out the shortest path to **scaled dot-product self-attention**, let’s locate where your intuition already feels rock-solid.',
          createdAt: now,
        },
        {
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'question',
          content: '',
          question: {
            id: `q_${nanoid(6)}`,
            kind: 'probe',
            prompt:
              'Given two vectors $\\mathbf{q}, \\mathbf{k} \\in \\mathbb{R}^d$ whose entries are independent with mean $0$ and variance $1$, how does the variance of their dot product $\\mathbf{q} \\cdot \\mathbf{k}$ scale with dimension $d$?',
            choices: [
              { id: 'a', text: 'It stays constant at $1$ regardless of $d$.' },
              { id: 'b', text: 'It grows linearly with $d$ (so the standard deviation grows as $\\sqrt{d}$).' },
              { id: 'c', text: 'It shrinks as $1/d$ because positive and negative terms cancel.' },
            ],
            correctChoiceId: 'b',
            whyExplanation:
              'Each product $q_i k_i$ has variance $1$, and summing $d$ independent terms adds their variances: $\\mathrm{Var}(\\sum_{i=1}^d q_i k_i) = d$.',
          },
          createdAt: now,
        },
      ],
    };
  }

  // Universal adaptive demo track for any custom topic
  const cleanTitle = topic.length > 48 ? `${topic.slice(0, 48).trim()}…` : topic;
  return {
    title: cleanTitle,
    phase: 'probing',
    demoTrackId: 'universal-teaching',
    entries: [
      {
        id: `ent_${nanoid(6)}`,
        role: 'tutor',
        kind: 'prose',
        content: `Let’s build **${topic}** from what already feels completely self-evident to you. First, a quick diagnostic probe so I can prune what you already hold and map the minimal dependency tree.`,
        createdAt: now,
      },
      {
        id: `ent_${nanoid(6)}`,
        role: 'tutor',
        kind: 'question',
        content: '',
        question: {
          id: `q_${nanoid(6)}`,
          kind: 'probe',
          prompt: `Which statement best describes where your intuition currently sits on **${topic}**?`,
          choices: [
            {
              id: 'a',
              text: 'I know the name and rough motivation, and want the core mechanism derived from first principles.',
            },
            {
              id: 'b',
              text: 'I can use the basic formulas or patterns, but want to see *why* they have to take that form.',
            },
            {
              id: 'c',
              text: 'I have a specific edge case or conceptual tension I want to resolve deeply.',
            },
          ],
          whyExplanation:
            'Probing locates your exact held boundary so the lesson skips redundant foundations and starts right at the edge of your intuition.',
        },
        createdAt: now,
      },
    ],
  };
}

/**
 * Advances a Demo Mode session after the learner answers a question or sends a message.
 */
export function advanceDemoTeachingTurn(
  session: SessionRecord,
  lastAnswer?: {
    isCorrect?: boolean;
    dontKnow?: boolean;
    confidence: number;
    thinking: string;
    choiceText?: string;
    freeText?: string;
  }
): {
  phase: SessionRecord['phase'];
  plan?: LessonPlan;
  nextStepIndex: number;
  newEntries: TranscriptEntry[];
} {
  const now = new Date().toISOString();
  const step = session.demoStepIndex ?? 0;

  const rawThinking = lastAnswer?.thinking?.trim() ?? '';
  const trimmedThinking =
    rawThinking.length <= 180
      ? rawThinking
      : `${rawThinking.slice(0, 180).replace(/\s+\S*$/, '')}…`;
  const thinkingAck = trimmedThinking
    ? `Looking at your reasoning (*"${trimmedThinking}"*), `
    : '';

  // Track 1: Seeded Gradient Descent session
  if (session.demoTrackId === 'gradient-descent') {
    if (step === 0) {
      const repair =
        lastAnswer?.isCorrect === true
          ? `${thinkingAck}you nailed both halves: linearity gives the exact average gradient, and averaging $B$ independent samples keeps the expectation intact while shrinking variance by $1/B$.`
          : `${thinkingAck}let’s lock that distinction down right here: the dataset is fixed, **our random choice of index $I$** is what creates the expectation $\\mathbb{E}[\\hat{\\mathbf{g}}] = \\nabla f(\\mathbf{x})$. Because each sample is unbiased, averaging $B$ of them stays unbiased and cuts noise variance by $1/B$.`;

      const updatedPlan: LessonPlan | undefined = session.plan
        ? {
            ...session.plan,
            updatedAt: now,
            nodes: session.plan.nodes.map((n) =>
              n.id === 'gd_sgd'
                ? { ...n, status: 'completed' }
                : n.id === 'gd_momentum'
                ? { ...n, status: 'current' }
                : n
            ),
          }
        : undefined;

      return {
        phase: 'teaching',
        plan: updatedPlan,
        nextStepIndex: 1,
        newEntries: [
          {
            id: `ent_${nanoid(6)}`,
            role: 'tutor',
            kind: 'prose',
            planNodeId: 'gd_momentum',
            content: `${repair}\n\nNow watch what happens across *consecutive* noisy steps. If you maintain a velocity vector $\\mathbf{v}_t = \\beta \\mathbf{v}_{t-1} + (1-\\beta)\\hat{\\mathbf{g}}_t$, every step blends recent gradients with exponential weights:`,
            createdAt: now,
          },
          {
            id: `ent_${nanoid(6)}`,
            role: 'tutor',
            kind: 'callout',
            planNodeId: 'gd_momentum',
            calloutTitle: 'Momentum as temporal averaging',
            content:
              'Random noise pointing $+\\epsilon$ on one step and $-\\epsilon$ on the next cancels inside $\\mathbf{v}_t$, while the true downhill drift $\\nabla f(\\mathbf{x})$ adds constructively across steps.',
            createdAt: now,
          },
          {
            id: `ent_${nanoid(6)}`,
            role: 'tutor',
            kind: 'question',
            planNodeId: 'gd_momentum',
            content: '',
            question: {
              id: `q_${nanoid(6)}`,
              kind: 'check',
              planNodeId: 'gd_momentum',
              prompt:
                'Suppose the loss surface is a narrow ravine: steep across the walls (alternating $+10, -10$ gradients) and gentle along the valley floor (steady $-0.5$ gradient). What does momentum $\\mathbf{v}_t$ do to those two directions?',
              choices: [
                {
                  id: 'a',
                  text: 'It amplifies the steep wall oscillations because $\\pm 10$ has larger magnitude.',
                },
                {
                  id: 'b',
                  text: 'It cancels the alternating wall components while accumulating the steady $-0.5$ valley drift.',
                },
                {
                  id: 'c',
                  text: 'It slows both directions equally by multiplying every step by $(1 - \\beta)$.',
                },
              ],
              correctChoiceId: 'b',
              whyExplanation:
                'Opposite signs cancel in an exponential moving average, whereas consistent signs reinforce — effectively damping high-curvature zigzagging while accelerating along low-curvature valleys.',
            },
            createdAt: now,
          },
        ],
      };
    }

    const finalPlan: LessonPlan | undefined = session.plan
      ? {
          ...session.plan,
          updatedAt: now,
          nodes: session.plan.nodes.map((n) => ({ ...n, status: 'completed' })),
        }
      : undefined;

    return {
      phase: 'completed',
      plan: finalPlan,
      nextStepIndex: 2,
      newEntries: [
        {
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'prose',
          planNodeId: 'gd_momentum',
          content: `${
            lastAnswer?.isCorrect
              ? 'Exactly right — opposite-sign oscillations cancel while consistent downhill components reinforce.'
              : 'Look at the signs: $+10$ followed by $-10$ cancels in the running average, while $-0.5, -0.5, -0.5$ stacks up.'
          }\n\nEverything in our dependency map now connects into one picture: linearity makes random gradients unbiased, minibatch size $B$ trades compute for $1/B$ variance reduction, smoothness $L$ sets the stability wall $\\alpha < 2/L$, and momentum averages out residual noise across time.\n\nYou can click **Extract to Graph** in the top bar to save these new propositions and reasoning chains into your persistent Knowledge Graph, or switch to **Settings** to connect a live OpenAI, Anthropic, Gemini, or local LLM key for open-ended sessions.`,
          createdAt: now,
        },
      ],
    };
  }

  // Track 2: Transformers & Self-Attention
  if (session.demoTrackId === 'transformers') {
    if (step === 0) {
      const plan: LessonPlan = {
        title: 'Scaled dot-product self-attention',
        goal: 'See why self-attention scales q·k by 1/√d_k and maps alignments into contextual value blends.',
        updatedAt: now,
        nodes: [
          {
            id: 'tf_dot',
            title: 'Dot product alignment',
            summary: 'Inner product q · k measures directional similarity between query and key.',
            status: 'held',
            kind: 'foundation',
          },
          {
            id: 'tf_var',
            title: 'Variance scales as d_k',
            summary: 'Summing d_k independent unit-variance products gives variance d_k.',
            status: lastAnswer?.isCorrect ? 'held' : 'current',
            kind: 'derivation',
          },
          {
            id: 'tf_scale',
            title: 'Scaling by 1/√d_k',
            summary: 'Dividing by √d_k keeps logits O(1) so softmax stays in its high-gradient regime.',
            status: lastAnswer?.isCorrect ? 'current' : 'upcoming',
            kind: 'derivation',
          },
          {
            id: 'tf_blend',
            title: 'Contextual value blend',
            summary: 'Softmax weights form a convex combination of value vectors V.',
            status: 'upcoming',
            kind: 'goal',
          },
        ],
        edges: [
          { from: 'tf_dot', to: 'tf_var' },
          { from: 'tf_var', to: 'tf_scale' },
          { from: 'tf_scale', to: 'tf_blend' },
        ],
      };

      return {
        phase: 'teaching',
        plan,
        nextStepIndex: 1,
        newEntries: [
          {
            id: `ent_${nanoid(6)}`,
            role: 'system',
            kind: 'phase-divider',
            content: 'Minimal dependency plan ready',
            phaseLabel: 'TEACHING',
            createdAt: now,
          },
          {
            id: `ent_${nanoid(6)}`,
            role: 'tutor',
            kind: 'prose',
            planNodeId: 'tf_scale',
            content: `${thinkingAck}${
              lastAnswer?.isCorrect
                ? 'you already hold the variance scaling fact — so I’ve pruned it as held in the plan.'
                : 'here is the missing link: summing $d_k$ independent terms of variance $1$ yields $\\mathrm{Var}(\\mathbf{q}\\cdot\\mathbf{k}) = d_k$, meaning typical dot products have magnitude around $\\sqrt{d_k}$.'
            }\n\nNow feed those logits into $\\mathrm{softmax}(z_j) = \\frac{e^{z_j}}{\\sum_m e^{z_m}}$. When $d_k = 512$, typical logits swing around $\\pm 22$, so $e^{22}$ swamps every other term.`,
            createdAt: now,
          },
          {
            id: `ent_${nanoid(6)}`,
            role: 'tutor',
            kind: 'callout',
            planNodeId: 'tf_scale',
            calloutTitle: 'Softmax saturation',
            content:
              'When one logit dominates by $\\gg 1$, softmax collapses toward a one-hot spike where $\\frac{\\partial \\mathrm{softmax}}{\\partial z} \\approx 0$ — starving backpropagation of gradients.',
            createdAt: now,
          },
          {
            id: `ent_${nanoid(6)}`,
            role: 'tutor',
            kind: 'question',
            planNodeId: 'tf_scale',
            content: '',
            question: {
              id: `q_${nanoid(6)}`,
              kind: 'prediction',
              planNodeId: 'tf_scale',
              prompt:
                'To bring the variance of the scaled logit $\\frac{\\mathbf{q}\\cdot\\mathbf{k}}{c}$ back to $1$, what must the divisor $c$ be?',
              choices: [
                { id: 'a', text: '$c = d_k$, because the variance was $d_k$.' },
                { id: 'b', text: '$c = \\sqrt{d_k}$, because dividing a random variable by $c$ divides its variance by $c^2$.' },
                { id: 'c', text: '$c = \\log(d_k)$, to match the exponential inside softmax.' },
              ],
              correctChoiceId: 'b',
              whyExplanation:
                '$\\mathrm{Var}(X / c) = \\mathrm{Var}(X) / c^2$. Setting $d_k / c^2 = 1$ forces $c = \\sqrt{d_k}$.',
            },
            createdAt: now,
          },
        ],
      };
    }

    const donePlan: LessonPlan | undefined = session.plan
      ? {
          ...session.plan,
          updatedAt: now,
          nodes: session.plan.nodes.map((n) => ({ ...n, status: 'completed' })),
        }
      : undefined;

    return {
      phase: 'completed',
      plan: donePlan,
      nextStepIndex: 2,
      newEntries: [
        {
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'prose',
          planNodeId: 'tf_blend',
          content: `That’s the exact click: $\\mathrm{Var}(X/c) = \\mathrm{Var}(X)/c^2$, so dividing by $\\sqrt{d_k}$ keeps logits unit-scale regardless of head dimension. From there, the entire attention equation feels inevitable:\n\n$$\\mathrm{Attention}(Q, K, V) = \\mathrm{softmax}\\!\\left(\\frac{QK^\\top}{\\sqrt{d_k}}\\right) V$$\n\nEvery row of the softmax matrix is a probability distribution over tokens, producing a context-dependent weighted blend of the value vectors $V$.`,
          createdAt: now,
        },
      ],
    };
  }

  // Track 3: Universal adaptive demo for any user topic
  if (step === 0) {
    const topic = session.topic;
    const plan: LessonPlan = {
      title: session.title,
      goal: `Make the core mechanism and invariants of ${topic} feel self-evident.`,
      updatedAt: now,
      nodes: [
        {
          id: 'u_found',
          title: 'Held intuition',
          summary: `Core motivating problem behind ${topic}.`,
          status: 'held',
          kind: 'foundation',
        },
        {
          id: 'u_mech',
          title: 'Core mechanism',
          summary: 'The minimal generative rule that produces the behavior.',
          status: 'current',
          kind: 'derivation',
        },
        {
          id: 'u_bound',
          title: 'Boundary & failure mode',
          summary: 'Where the simplifying assumptions break down.',
          status: 'upcoming',
          kind: 'derivation',
        },
        {
          id: 'u_goal',
          title: 'Self-evident synthesis',
          summary: `Deriving ${topic} cleanly from first principles.`,
          status: 'upcoming',
          kind: 'goal',
        },
      ],
      edges: [
        { from: 'u_found', to: 'u_mech' },
        { from: 'u_mech', to: 'u_bound' },
        { from: 'u_bound', to: 'u_goal' },
      ],
    };

    return {
      phase: 'teaching',
      plan,
      nextStepIndex: 1,
      newEntries: [
        {
          id: `ent_${nanoid(6)}`,
          role: 'system',
          kind: 'phase-divider',
          content: 'Minimal dependency plan built from your probe',
          phaseLabel: 'TEACHING',
          createdAt: now,
        },
        {
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'prose',
          planNodeId: 'u_mech',
          content: `${thinkingAck}I’ve mapped a minimal 4-node dependency path in the **Plan** panel for **${topic}**.\n\nWhen a concept feels opaque, it is almost always because two separate ideas are fused together: **(1) the invariant** that must hold true, and **(2) the local update or construction** that preserves it. Isolating the invariant turns memorized rules into obvious consequences.`,
          createdAt: now,
        },
        {
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'callout',
          planNodeId: 'u_mech',
          calloutTitle: 'Demo Mode tip',
          content:
            'You are currently running in **Interactive Demo Mode** (no API key needed). Connect OpenAI, Anthropic, Gemini, or a local Ollama endpoint in **Settings** anytime to run live bespoke AI derivations on any subject.',
          createdAt: now,
        },
        {
          id: `ent_${nanoid(6)}`,
          role: 'tutor',
          kind: 'question',
          planNodeId: 'u_mech',
          content: '',
          question: {
            id: `q_${nanoid(6)}`,
            kind: 'explain',
            planNodeId: 'u_mech',
            prompt: `In your own words, what is the single core invariant or problem that **${topic}** is trying to solve — and what breaks if you remove it?`,
            referenceAnswer:
              'A strong explanation states both the target quantity/behavior being preserved and the exact failure mode that appears without the mechanism.',
          },
          createdAt: now,
        },
      ],
    };
  }

  const completedPlan: LessonPlan | undefined = session.plan
    ? {
        ...session.plan,
        updatedAt: now,
        nodes: session.plan.nodes.map((n) => ({ ...n, status: 'completed' })),
      }
    : undefined;

  return {
    phase: 'completed',
    plan: completedPlan,
    nextStepIndex: step + 1,
    newEntries: [
      {
        id: `ent_${nanoid(6)}`,
        role: 'tutor',
        kind: 'prose',
        planNodeId: 'u_goal',
        content: `Great articulation${
          lastAnswer?.freeText ? ` — anchoring on *"${lastAnswer.freeText.slice(0, 120)}"*` : ''
        } connects the mechanism directly to its failure mode.\n\nTry clicking **Extract to Graph** above to persist these propositions into your Knowledge Graph, or open **Settings → Models & Providers** to switch from Demo Mode to your live LLM provider.`,
        createdAt: now,
      },
    ],
  };
}

export function evaluateDemoPracticeAttempt(
  problem: PracticeProblem,
  answer: string,
  confidence: number,
  thinking: string
): { feedback: string; isSolved: boolean } {
  const combined = `${answer} ${thinking}`.toLowerCase();
  if (problem.id === 'prob_bayes_1') {
    const mentionsSixteen =
      combined.includes('16') ||
      combined.includes('95/594') ||
      combined.includes('0.16') ||
      (combined.includes('95') && combined.includes('499'));
    if (mentionsSixteen) {
      return {
        isSolved: true,
        feedback: `Spot on (${confidence}% confidence)! You balanced the $95\\times$ Bayes factor against the $1:499$ prior odds to arrive at $\\frac{95}{594} \\approx 16\\%$. You can click **Conclude & Reveal Solution** to compare your derivation side by side.`,
      };
    }
    return {
      isSolved: false,
      feedback:
        'Not quite yet — check the base rate! Out of $500$ builds, expect roughly $1$ leaky build (which almost certainly alerts) versus $499$ healthy builds (of which $1\\% \\approx 5$ trigger false alarms). Compare $1$ true positive against $\\sim 5$ false positives, or reveal a hint if you want a nudge.',
    };
  }

  const mentionsDistinction =
    combined.includes('bias') ||
    combined.includes('variance') ||
    combined.includes('expectation') ||
    answer.trim().length > 45;

  if (mentionsDistinction) {
    return {
      isSolved: true,
      feedback:
        'Strong reasoning — you separated what shrinks with sample size from what stays systematically biased in expectation. Click **Conclude & Reveal Solution** to inspect the full reference derivation.',
    };
  }

  return {
    isSolved: false,
    feedback:
      'Try spelling out *which* error term shrinks as sample count grows and *which* error term survives even with infinite data. You can reveal a hint anytime.',
  };
}
