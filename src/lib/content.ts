// All the site's words and facts live here. Change this file, not the components.
// Items marked TODO need a fact or a choice only Darius can give.

// The public address of the site. Set NEXT_PUBLIC_SITE_URL in the deployment.
export const site = {
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
}

export const person = {
  name: 'Darius Cornescu',
  fullName: 'Darius Constantin Cornescu',
  born: '2004-09-27',
  tagline: 'Sprinter turned software builder.',
  intro:
    'I spent years learning to be fast for 60 metres. Now I build products: medical platforms, AI pipelines and event systems. Same habits, different track.',
  location: 'Cluj-Napoca, Romania', // TODO confirm
  nationality: 'ROU',
  honour: 'Romanian U20 indoor champion, 60 m',
  availability: '', // TODO e.g. 'Available for freelance work from Q1 2027'. Hidden while empty.
  cv: '', // TODO path to the CV, e.g. '/darius-cornescu-cv.pdf' (file goes in public/). Hidden while empty.
  email: 'hello@example.com', // TODO real contact address
  links: [
    { label: 'World Athletics', href: 'https://worldathletics.org/athletes/romania/darius-constantin-cornescu-14988725' },
    { label: 'GitHub', href: 'https://github.com/' }, // TODO your GitHub handle
    { label: 'LinkedIn', href: 'https://www.linkedin.com/' }, // TODO your LinkedIn
  ],
}

export type PersonalBest = { event: string; mark: string; date: string; where: string; note?: string }

export const athletics = {
  headline: 'Built on the track',
  summary:
    'Sprinter from CSȘ Ploiești, coached by Maria and Florin Andrei, later racing for CSU Cluj-Napoca. Romanian U20 champion indoors over 60 m and with the 4×100 m relay.',
  clubs: [
    { name: 'CSȘ Ploiești', years: 'until 2023', coaches: 'Maria Andrei, Florin Andrei' },
    { name: 'CSU Cluj-Napoca', years: '2024', coaches: '' }, // TODO coach
  ],
  personalBests: [
    { event: '60 m', mark: '6.91', date: '4 Mar 2023', where: 'Romanian U20 Indoor Championships, București', note: 'Gold' },
    { event: '100 m', mark: '10.87', date: '23 Jul 2022', where: '' }, // TODO competition name
    { event: '200 m', mark: '22.41', date: '30 Jun 2024', where: 'Romanian Championships, Cluj Arena' },
    { event: '4×100 m', mark: '41.92', date: '16 Jul 2022', where: 'Denizli, Türkiye' }, // TODO competition name
    { event: '4×400 m', mark: '3:21.24', date: '9 Jul 2023', where: 'Craiova' },
  ] satisfies PersonalBest[],
  // The story beats, in order. Each one becomes a pinned moment on the homepage.
  moments: [
    {
      year: '2022',
      title: 'Three medals in one weekend',
      body: 'U20 National Championships in Cluj-Napoca: national title with the 4×100 m relay (43.02), silver in the 100 m (10.99) and silver with the 4×400 m relay (3:21.65).',
      stat: '10.99',
      statLabel: '100 m silver',
    },
    {
      year: '2022',
      title: 'Racing abroad',
      body: 'A 41.92 relay in Denizli, Türkiye, and a 10.87 personal best over 100 m the same month.',
      stat: '10.87',
      statLabel: '100 m personal best',
    },
    {
      year: '2023',
      title: 'National champion indoors',
      body: 'Romanian U20 Indoor Championships in București: first place in the 60 m in 6.91, still my personal best.',
      stat: '6.91',
      statLabel: '60 m, U20 national title',
    },
    {
      year: '2024',
      title: 'A new club, a new city',
      body: 'Racing for CSU Cluj-Napoca at the senior Romanian Championships while starting to build software full time.',
      stat: '22.41',
      statLabel: '200 m season best',
    },
  ],
  sources: [
    { label: 'World Athletics profile', href: 'https://worldathletics.org/athletes/romania/darius-constantin-cornescu-14988725' },
    { label: 'Jurnalist Sportiv, 3 Jul 2022', href: 'https://jurnalistsportiv.ro/stafeta-de-4x100m-a-clubului-sportiv-scolar-ploiesti-campioana-a-romaniei-la-u20/' },
    { label: 'Prahova Business, 4 Jul 2022', href: 'https://www.prahovabusiness.ro/css-ploiesti-campioana-a-romaniei-la-stafeta-4x100-metri-baieti/' },
    { label: 'CS Universitatea Cluj, 9 May 2024', href: 'https://u-cluj.ro/concursul-atletic-memorial-cluj-napoca-ajuns-la-editia-28/' },
  ],
}

// What I'm doing right now. Shown next to the contact details.
export const now = [
  'Researching skin-lesion segmentation and classification for DermaLens 2.0.', // TODO confirm
  'Building clinic software at KlusAI.', // TODO confirm what you want to say publicly
]

export const bridge =
  'Sprinting taught me that speed is built from details nobody sees: the start, the drive, the last ten metres. I build software the same way. Small, measured, repeated until it is fast.'

export type ProjectChapter = { title: string; body: string }
// A measured result, written like a line on a results sheet: say what was
// measured, the number, what it was before, and how it was measured.
export type ProjectMetric = { label: string; value: string; baseline?: string; method?: string }
export type Project = {
  slug: string
  name: string
  kicker: string
  pitch: string
  status: 'Live' | 'In progress' | 'Research' | 'Next'
  year: string
  role: string
  stack: string[]
  accent: string
  chapters: ProjectChapter[]
  link?: { label: string; href: string }
  result?: string // the one headline number, shown on the project card
  metrics?: ProjectMetric[] // TODO add real, sourced numbers for the projects that have none yet
}

export const projects: Project[] = [
  {
    slug: 'asmm-mimesiss',
    name: 'ASMM × MIMESISS',
    kicker: 'Student association & congress platform',
    pitch: 'The ASMM website and the MIMESISS congress platform: registration, online payments and QR check-in, wrapped in scroll-told project stories.',
    status: 'Live',
    year: '2025–2026',
    role: 'Full-stack developer & designer', // TODO confirm role
    stack: ['Next.js 16', 'React 19', 'TypeScript', 'MongoDB', 'Clerk', 'Stripe', 'Three.js', 'Vercel'],
    accent: '#2f5bd3',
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
  },
  {
    slug: 'medos',
    name: 'MedOS',
    kicker: 'Clinic operating system at KlusAI',
    pitch: 'The medical vertical of KlusAI kOS: patients, consultations, dictation, the consent ceremony and the clinic’s legal document pack in one Hub.',
    status: 'Live',
    year: '2026',
    role: 'Software engineer, KlusAI', // TODO confirm role
    stack: ['Django 6', 'PostgreSQL + pgvector', 'HTMX', 'Alpine.js', 'Celery', 'Tailwind v4', 'LLM gateway'],
    accent: '#1f8a70',
    chapters: [
      { title: 'For clinics', body: 'Clinics, hospitals, dental and psychiatric practices run patients, interventions and appointments from one workspace, scoped strictly per organisation.' },
      { title: 'Consent, done properly', body: 'A guided consent ceremony and generated legal documents, so the paperwork a procedure needs is ready before the patient is.' },
      { title: 'AI with guardrails', body: 'Dictation with speaker attribution, a clinical knowledge base with hybrid search, and PII anonymisation before anything reaches a model.' },
    ],
  },
  {
    slug: 'intent-qualification',
    name: 'Intent Qualification',
    kicker: 'Natural-language company search',
    pitch: 'Ask “logistics companies in Romania with over 50 employees” and get ranked, qualified matches: a four-stage pipeline that only spends what the query needs.',
    status: 'Live',
    year: '2026',
    role: 'Built for Veridion', // TODO confirm
    stack: ['Python', 'LLMs', 'BM25', 'Embeddings', 'Reciprocal rank fusion'],
    accent: '#c27c0e',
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
  },
  {
    slug: 'listmanager',
    name: 'ListManager',
    kicker: 'Voice-driven inventory app',
    pitch: 'Walk the warehouse and say what’s missing. The app finds each product, groups it by distributor and hands you one PDF per supplier.',
    status: 'Live',
    year: '2025',
    role: 'Mobile & backend developer', // TODO confirm
    stack: ['Android (native)', 'Flutter UI', 'FastAPI', 'PDF generation'],
    accent: '#7a4fd1',
    chapters: [
      { title: 'The problem', body: 'Store staff wrote missing products on paper, then rewrote them per distributor. Slow, and things got lost.' },
      { title: 'Speak, don’t type', body: 'Voice commands add items while walking. Unknown products can be added on the spot with their distributor.' },
      { title: 'One PDF per supplier', body: 'At the end of the round the app generates restocking lists grouped by distributor, ready to send.' },
    ],
  },
  {
    slug: 'dermalens',
    name: 'DermaLens 2.0',
    kicker: 'Skin-lesion research',
    pitch: 'Segmentation and classification of dermoscopy images on ISIC 2018 and 2019, built around strict data hygiene so the results can be trusted.',
    status: 'Research',
    year: '2026',
    role: 'Researcher & engineer', // TODO confirm, add paper link when published
    stack: ['Python', 'Jupyter', 'scikit-image', 'pandas', 'ISIC datasets'],
    accent: '#c2410c',
    chapters: [
      { title: 'Two tasks', body: 'Lesion segmentation on ISIC 2018 Task 1 and classification on ISIC 2019, over 25,000 training images.' },
      { title: 'Data you can trust', body: 'Raw data is immutable. Every dataset has a manifest, and splits are grouped by lesion and patient so the same lesion never leaks between train and test.' },
      { title: 'Towards a paper', body: 'Audits and exploratory analysis come first. The models and the write-up follow.' },
    ],
  },
  {
    slug: 'studio-factory',
    name: 'Studio Factory',
    kicker: 'What’s next · KlusAI',
    pitch: 'A software factory where AI agents and people ship together: the machine reports its work, people answer its decisions, and every number links to the pull request behind it.',
    status: 'Next',
    year: '2026 →',
    role: 'Engineering, KlusAI', // TODO confirm what you want to say publicly
    stack: ['Django', 'Signed event protocol', 'AI agents', 'Linear'],
    accent: '#111111',
    chapters: [
      { title: 'A factory, not a chatbot', body: 'Agents pick up issues, open pull requests and report progress as signed events. Nothing runs without a lease.' },
      { title: 'People decide', body: 'When an agent needs a choice, it lands in a decision inbox. An operator answers and the factory carries on.' },
      { title: 'Measured fairly', body: 'Team scorecards count outcomes such as merged work, lead time and rework, never keystrokes or presence.' },
    ],
  },
]

export const skills = [
  { group: 'Product', items: ['Next.js', 'React', 'TypeScript', 'Django', 'HTMX'] },
  { group: 'Data & AI', items: ['Python', 'LLM pipelines', 'RAG', 'Embeddings', 'pgvector'] },
  { group: 'Platform', items: ['PostgreSQL', 'MongoDB', 'Stripe', 'Vercel', 'CI/CD'] },
  { group: 'Mobile', items: ['Android', 'Flutter', 'FastAPI'] },
]
