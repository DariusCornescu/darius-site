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
  medium: 'mobile',
  cover: { src: '/projects/listmanager/cover.png', alt: 'Shared shopping list on Android, live across devices' },
  gallery: [
    { src: '/projects/listmanager/voice.png', alt: 'Voice capture: saying a product and the matched suggestions', caption: 'Speak, and the on-device ranker finds the product.' },
    { src: '/projects/listmanager/catalog.png', alt: 'Product catalog grouped by distributor' },
    { src: '/projects/listmanager/offline.png', alt: 'Offline queue: changes waiting to sync' },
    { src: '/projects/listmanager/pdf.png', alt: 'Generated restocking PDF for one distributor', caption: 'One PDF per distributor at the end of the round.', frame: 'figure', wide: true },
  ],
  chapters: [
    { title: 'The problem', body: 'Store staff wrote missing products on paper, then rewrote them per distributor. Slow, and things got lost.' },
    { title: 'Speak, don’t type', body: 'Voice commands add items while walking. Unknown products can be added on the spot with their distributor.' },
    { title: 'One PDF per supplier', body: 'At the end of the round the app generates restocking lists grouped by distributor, ready to send.' },
  ],
}
