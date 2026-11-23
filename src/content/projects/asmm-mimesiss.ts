import type { Project } from './types'

export const asmmMimesiss: Project = {
  slug: 'asmm-mimesiss',
  name: 'ASMM × MIMESISS',
  kicker: 'Student association & congress platform',
  pitch: 'The ASMM website and the MIMESISS congress platform: registration, online payments and QR check-in, wrapped in scroll-told project stories.',
  status: 'Live',
  year: '2025–2026',
  role: 'Full-stack developer & designer', // TODO confirm role
  stack: ['Next.js 16', 'React 19', 'TypeScript', 'MongoDB', 'Clerk', 'Stripe', 'Three.js', 'Vercel'],
  accent: '#7fa2ff',
  link: { label: 'asmm.ro', href: 'https://asmm.ro' },
  result: 'LCP 8 s → under 4 s',
  metrics: [
    { label: 'Largest Contentful Paint', value: '< 4 s', baseline: '≈ 8 s', method: 'Lighthouse, event pages' },
    { label: 'Cumulative Layout Shift', value: '0', method: 'Lighthouse, event pages' },
  ],
  chapters: [
    { title: 'The problem', body: 'Workshops, payments and attendance lived in spreadsheets and chat threads. Organisers needed one place, and attendees needed a ticket that worked at the door.' },
    { title: 'What I built', body: 'Sign-up, workshop registration within limits and windows, Stripe payments, a personal QR code per attendee, and a phone scanner for staff with a manual fallback for browsers without BarcodeDetector.' },
    { title: 'Stories, not lists', body: 'Each ASMM project page became a scroll story: a pinned stage, cross-fading photographs, and a 3D neuron scene for MIMESISS, built in a web worker so it stays smooth on phones.' },
    { title: 'Measured', body: 'Lighthouse budgets on every story route. On the event pages, LCP dropped from about 8 s to under 4 s and layout shift went to zero.' },
  ],
}
