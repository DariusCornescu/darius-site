import type { Project } from './types'

export const medos: Project = {
  slug: 'medos',
  name: 'MedOS',
  kicker: 'Clinic operating system at KlusAI',
  pitch: 'The medical vertical of KlusAI kOS: patients, consultations, dictation, the consent ceremony and the clinic’s legal document pack in one Hub.',
  status: 'Live',
  year: '2026',
  role: 'Software engineer, KlusAI', // TODO confirm role
  stack: ['Django 6', 'PostgreSQL + pgvector', 'HTMX', 'Alpine.js', 'Celery', 'Tailwind v4', 'LLM gateway'],
  accent: '#5fc9a4',
  chapters: [
    { title: 'For clinics', body: 'Clinics, hospitals, dental and psychiatric practices run patients, interventions and appointments from one workspace, scoped strictly per organisation.' },
    { title: 'Consent, done properly', body: 'A guided consent ceremony and generated legal documents, so the paperwork a procedure needs is ready before the patient is.' },
    { title: 'AI with guardrails', body: 'Dictation with speaker attribution, a clinical knowledge base with hybrid search, and PII anonymisation before anything reaches a model.' },
  ],
}
