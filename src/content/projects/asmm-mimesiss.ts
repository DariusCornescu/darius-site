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
  medium: 'web',
  cover: { src: '/projects/asmm-mimesiss/cover.png', alt: 'MIMESISS congress homepage, first screen' },
  gallery: [
    { src: '/projects/asmm-mimesiss/registration.png', alt: 'Workshop registration: choosing workshops within seat limits', caption: 'Registration checks seat limits and time windows before payment.', wide: true },
    { src: '/projects/asmm-mimesiss/ticket.png', alt: 'Attendee ticket with personal QR code on a phone', caption: 'Every attendee gets a personal QR ticket.', frame: 'phone' },
    { src: '/projects/asmm-mimesiss/scanner.png', alt: 'Staff QR scanner at the door, with the manual lookup fallback', caption: 'Staff scan at the door; browsers without BarcodeDetector fall back to manual lookup.', frame: 'phone' },
    { src: '/projects/asmm-mimesiss/story.png', alt: 'One of the scroll-told ASMM project pages', wide: true },
    { src: '/projects/asmm-mimesiss/lighthouse.png', alt: 'Lighthouse report for an event page after the performance work', caption: 'Event pages after the performance pass.', frame: 'figure' },
  ],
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
