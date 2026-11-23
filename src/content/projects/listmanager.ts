import type { Project } from './types'

export const listmanager: Project = {
  slug: 'listmanager',
  name: 'ListManager',
  kicker: 'Voice-driven inventory app',
  pitch: 'Walk the warehouse and say what’s missing. The app finds each product, groups it by distributor and hands you one PDF per supplier.',
  status: 'Live',
  year: '2025',
  role: 'Mobile & backend developer', // TODO confirm
  stack: ['Android (native)', 'Flutter UI', 'FastAPI', 'PDF generation'],
  accent: '#b59cff',
  chapters: [
    { title: 'The problem', body: 'Store staff wrote missing products on paper, then rewrote them per distributor. Slow, and things got lost.' },
    { title: 'Speak, don’t type', body: 'Voice commands add items while walking. Unknown products can be added on the spot with their distributor.' },
    { title: 'One PDF per supplier', body: 'At the end of the round the app generates restocking lists grouped by distributor, ready to send.' },
  ],
}
