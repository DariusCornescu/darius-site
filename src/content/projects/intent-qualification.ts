import type { Project } from './types'

export const intentQualification: Project = {
  slug: 'intent-qualification',
  name: 'Intent Qualification',
  kicker: 'Natural-language company search',
  pitch: 'Ask “logistics companies in Romania with over 50 employees” and get ranked, qualified matches: a four-stage pipeline that only spends what the query needs.',
  status: 'Live',
  year: '2026',
  role: 'Built for Veridion', // TODO confirm
  stack: ['Python', 'LLMs', 'BM25', 'Embeddings', 'Reciprocal rank fusion'],
  accent: '#e0a94a',
  medium: 'web',
  cover: { src: '/projects/intent-qualification/cover.png', alt: 'Search screen with a natural-language query and ranked companies' },
  gallery: [
    { src: '/projects/intent-qualification/pipeline.png', alt: 'Diagram of the four stages: parse, filter, rank, qualify', caption: 'Each query only goes as deep as it needs to.', frame: 'figure', wide: true },
    { src: '/projects/intent-qualification/results.png', alt: 'Ranked results with the reason each company matched' },
    { src: '/projects/intent-qualification/eval.png', alt: 'Evaluation chart: precision per stage', frame: 'figure' },
  ],
  result: '$0.0004 · 200 ms per query',
  metrics: [
    { label: 'Query parsing cost', value: '≈ $0.0004', method: 'Per query, LLM parsing stage' },
    { label: 'Query parsing latency', value: '≈ 200 ms', method: 'Per query, LLM parsing stage' },
    { label: 'Hard filters', value: '< 1 ms', method: 'Across all 477 companies' },
  ],
  chapters: [
    { title: 'Understand the question', body: 'An LLM turns the sentence into structured filters and semantic signals, then regex and a taxonomy validate them. About $0.0004 and 200 ms.' },
    { title: 'Cheap checks first', body: 'Location, revenue, headcount and industry codes filter the 477 companies in under a millisecond.' },
    { title: 'Rank, then reason', body: 'BM25 and embeddings fused across five signals rank the rest. Only complex queries reach the final LLM qualification step.' },
  ],
}
