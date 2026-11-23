import type { Project } from './types'

export const studioFactory: Project = {
  slug: 'studio-factory',
  name: 'Studio Factory',
  kicker: 'What’s next · KlusAI',
  pitch: 'A software factory where AI agents and people ship together: the machine reports its work, people answer its decisions, and every number links to the pull request behind it.',
  status: 'Next',
  year: '2026 →',
  role: 'Engineering, KlusAI', // TODO confirm what you want to say publicly
  stack: ['Django', 'Signed event protocol', 'AI agents', 'Linear'],
  accent: '#b5c96a',
  chapters: [
    { title: 'A factory, not a chatbot', body: 'Agents pick up issues, open pull requests and report progress as signed events. Nothing runs without a lease.' },
    { title: 'People decide', body: 'When an agent needs a choice, it lands in a decision inbox. An operator answers and the factory carries on.' },
    { title: 'Measured fairly', body: 'Team scorecards count outcomes such as merged work, lead time and rework, never keystrokes or presence.' },
  ],
}
