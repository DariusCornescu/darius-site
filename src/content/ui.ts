import type { Localized } from '@/i18n/types'

export const ui = {
  nav: {
    home: { en: 'Home', ro: 'Acasă' },
    work: { en: 'Work', ro: 'Proiecte' },
    next: { en: 'Next', ro: 'Viitor' },
    about: { en: 'About', ro: 'Despre' },
  },
  // What the browser tab says. The English ones repeat the metadata of each page.
  titles: {
    home: { en: 'AI Engineer & Software Builder', ro: 'Inginer AI și dezvoltator de software' },
    work: { en: 'Work', ro: 'Proiecte' },
    next: { en: 'Next (2026–2028)', ro: 'Viitor (2026–2028)' },
    about: { en: 'About', ro: 'Despre' },
    missingPage: { en: 'Page not found', ro: 'Pagina nu există' },
    missingProject: { en: 'Project not found', ro: 'Proiectul nu există' },
  },
  pillars: {
    caseStudy: { en: 'View project', ro: 'Vezi proiectul' },
    labKicker: { en: 'Interactive lab', ro: 'Laborator interactiv' },
    nextTitle: { en: 'The 2026–2028 roadmap and open directions.', ro: 'Planul 2026–2028 și direcții deschise.' },
    nextSubtitle: {
      en: 'I want to make it easier for people to check how AI systems reach a decision.',
      ro: 'Vreau ca oamenii să poată verifica mai ușor cum ajunge un sistem AI la o decizie.',
    },
    contactKicker: { en: 'Let’s talk', ro: 'Hai să vorbim' },
  },
  work: {
    headlineLead: { en: 'I take products from', ro: 'Duc produsele de la' },
    headlineMark: { en: 'idea to launch', ro: 'idee la lansare' },
    sub: {
      en: 'Junior Agentic AI Engineer at KlusAI, where I lead the team building a medical system that has just gone into production.',
      ro: 'Junior Agentic AI Engineer la KlusAI, unde conduc echipa care dezvoltă un sistem medical abia intrat în producție.',
    },
    shipped: { en: 'Projects', ro: 'Proiecte' },
    research: { en: 'Research & open source', ro: 'Cercetare & open source' },
    researchNote: {
      en: 'Intent Qualification runs live in your browser, in the lab below. DermaLens shows its measured results there.',
      ro: 'Intent Qualification rulează live în browser, în laboratorul de mai jos. DermaLens își arată acolo rezultatele măsurate.',
    },
    also: { en: 'Also', ro: 'Și altele' },
    tryDemo: { en: 'Try the demo', ro: 'Încearcă demo-ul' },
    demoSoon: { en: 'See the results', ro: 'Vezi rezultatele' },
  },
  reel: {
    region: { en: 'Projects and activities', ro: 'Proiecte și activități' },
    previous: { en: 'Previous card', ro: 'Cardul anterior' },
    next: { en: 'Next card', ro: 'Cardul următor' },
    pause: { en: 'Pause', ro: 'Pauză' },
    play: { en: 'Play', ro: 'Pornește' },
  },
  common: {
    backToWork: { en: '← Back to all work', ro: '← Înapoi la proiecte' },
    role: { en: 'Role', ro: 'Rol' },
    period: { en: 'Period', ro: 'Perioadă' },
    status: { en: 'Status', ro: 'Status' },
    metricsTitle: { en: 'Results', ro: 'Rezultate' },
    galleryTitle: { en: 'Screens & research figures', ro: 'Capturi & figuri de cercetare' },
    readOnGithub: { en: 'Code and full write-up on GitHub', ro: 'Codul și descrierea completă pe GitHub' },
    screenshotSoon: { en: 'Visual preview coming soon', ro: 'Captură în pregătire' },
  },
} satisfies Record<string, Record<string, Localized<string>>>
