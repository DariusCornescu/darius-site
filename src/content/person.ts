import type { Localized } from '@/i18n/types'

export type Capability = {
  id: string
  index: string
  title: Localized<string>
  summary: Localized<string>
  details: Localized<string[]>
  proofSlug: string
  proofLabel: Localized<string>
}

export const person = {
  name: 'Darius Cornescu',
  fullName: 'Darius Constantin Cornescu',
  location: { en: 'Bucharest, Romania', ro: 'București, România' },
  email: 'cornescudarius27@gmail.com',
  headline: {
    en: 'AI Engineer & Software Builder.',
    ro: 'Inginer AI și dezvoltator de produse software.',
  },
  intro: {
    en: 'I build AI agents at KlusAI and research medical computer vision at the University of Bucharest.',
    ro: 'Dezvolt agenți AI la KlusAI și fac cercetare în analiza imaginilor medicale la Universitatea din București.',
  },
  links: [
    { label: 'GitHub', href: 'https://github.com/DariusCornescu' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/cornescu-darius' },
    {
      label: 'World Athletics',
      href: 'https://worldathletics.org/athletes/romania/darius-constantin-cornescu-14988725',
    },
  ],
  certification: {
    name: 'Claude Certified Architect – Foundations',
    issuer: 'Anthropic',
    note: {
      en: 'Prompt architecture, grounding, tool use, and safe production workflows.',
      ro: 'Arhitectură de prompturi, grounding, tool use și fluxuri sigure în producție.',
    },
  },
}

export const capabilities: Capability[] = [
  {
    id: 'agentic-ai',
    index: '01',
    title: {
      en: 'AI agents in production',
      ro: 'Agenți AI în producție',
    },
    summary: {
      en: 'Designing workflows where an LLM helps with language and structure, while deterministic rules decide what is legally or operationally allowed.',
      ro: 'Proiectez fluxuri în care modelul ajută la limbaj și structurare, iar regulile deterministe decid ce este permis juridic sau operațional.',
    },
    details: {
      en: [
        'Speech-to-structured-document flows with human verification steps',
        'Knowledge grounding from authoritative sources with zero-retention boundaries',
        'Deciding which tasks require human review',
      ],
      ro: [
        'Fluxuri din audio în documente structurate, cu validare umană explicită',
        'Grounding din surse autoritative, fără păstrarea datelor',
        'Stabilirea sarcinilor care cer verificare umană',
      ],
    },
    proofSlug: 'medos',
    proofLabel: { en: 'MedOS @ KlusAI', ro: 'MedOS @ KlusAI' },
  },
  {
    id: 'search-rag',
    index: '02',
    title: {
      en: 'Search and retrieval',
      ro: 'Căutarea și regăsirea informației',
    },
    summary: {
      en: 'Treating latency and token spend as first-class design constraints, running cheap checks first and deep reasoning only when the query demands it.',
      ro: 'Tratez latența și costul per interogare ca cerințe de arhitectură. Folosesc filtre rapide mai întâi și raționament LLM doar acolo unde e nevoie.',
    },
    details: {
      en: [
        'Query decomposition into structured filters + semantic signals',
        'BM25 + dense embeddings + Reciprocal Rank Fusion (RRF)',
        'Complexity routers that call an LLM judge only for the hard queries',
      ],
      ro: [
        'Descompunere de interogări în filtre structurate și semnale semantice',
        'BM25 + embeddings + Reciprocal Rank Fusion (RRF)',
        'Routere de complexitate care cer judecata unui LLM doar la interogările grele',
      ],
    },
    proofSlug: 'intent-qualification',
    proofLabel: { en: 'Intent Qualification', ro: 'Intent Qualification' },
  },
  {
    id: 'applied-ml',
    index: '03',
    title: {
      en: 'Medical computer vision',
      ro: 'Analiza imaginilor medicale',
    },
    summary: {
      en: 'End-to-end training and audit pipelines where data hygiene, leakage-free splits, and explainability come before the leaderboard score.',
      ro: 'Pipeline-uri complete de antrenare și audit în care igiena datelor, split-urile fără data leakage și explicabilitatea sunt mai importante decât scorul din clasament.',
    },
    details: {
      en: [
        'Medical segmentation & classification (CNNs, SegFormer, ConvNeXt, Swin, DINOv2)',
        'Near-duplicate removal, lesion-level splits, paired statistical tests',
        'Grad-CAM explainability, calibration, and model distillation for serving',
      ],
      ro: [
        'Segmentare și clasificare medicală (CNN, SegFormer, ConvNeXt, Swin, DINOv2)',
        'Eliminarea imaginilor aproape identice, split-uri pe leziune și teste statistice pereche',
        'Explicabilitate Grad-CAM, calibrare și distilare pentru inferență rapidă',
      ],
    },
    proofSlug: 'dermalens',
    proofLabel: { en: 'DermaLens v1 → v2', ro: 'DermaLens v1 → v2' },
  },
  {
    id: 'fullstack-mobile',
    index: '04',
    title: {
      en: 'Web and mobile development',
      ro: 'Aplicații web și mobile',
    },
    summary: {
      en: 'Taking products from zero to real users: web platforms with payments and performance budgets, and native mobile apps built for unreliable networks.',
      ro: 'Duc produse de la zero la utilizatori reali: platforme web cu plăți și bugete stricte de performanță și aplicații mobile care merg și fără internet stabil.',
    },
    details: {
      en: [
        'TypeScript / Next.js / React, Python / Django / FastAPI, PostgreSQL & MongoDB',
        'Android (Kotlin) + Flutter UI, on-device voice matching, real-time sync',
        'Automated PDF generation, QR check-in, Stripe flows, Lighthouse budgets',
      ],
      ro: [
        'TypeScript / Next.js / React, Python / Django / FastAPI, PostgreSQL & MongoDB',
        'Android (Kotlin) + Flutter UI, potrivire vocală locală, sincronizare live',
        'Generare automată de PDF-uri, bilete QR, plăți Stripe, bugete Lighthouse',
      ],
    },
    proofSlug: 'asmm-mimesiss',
    proofLabel: { en: 'ASMM & ListManager', ro: 'ASMM & ListManager' },
  },
]

export const skillGroups: { group: Localized<string>; items: string[] }[] = [
  {
    group: { en: 'AI & ML', ro: 'AI & ML' },
    items: ['Python', 'PyTorch', 'TensorFlow', 'timm', 'LLM Workflows', 'RAG & BM25', 'Embeddings', 'Grad-CAM', 'OpenCV / scikit-image'],
  },
  {
    group: { en: 'Backend & Data', ro: 'Backend & Date' },
    items: ['Django', 'FastAPI', 'PostgreSQL', 'pgvector', 'Celery', 'MongoDB', 'Docker', 'SQLite'],
  },
  {
    group: { en: 'Frontend & Product', ro: 'Frontend & Produs' },
    items: ['TypeScript', 'Next.js', 'React', 'HTMX', 'Alpine.js', 'Tailwind CSS', 'Three.js', 'Stripe', 'Playwright'],
  },
  {
    group: { en: 'Mobile & Foundations', ro: 'Mobile & Fundamente' },
    items: ['Kotlin (Android)', 'Flutter', 'Offline-First Sync', 'SWI-Prolog (KRR)', 'CVRP / Optimization', 'Git / CI'],
  },
]
