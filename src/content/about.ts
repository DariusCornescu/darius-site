import type { Localized } from '@/i18n/types'

export type Degree = {
  years: string
  degree: Localized<string>
  field: Localized<string>
  institution: Localized<string>
  faculty: Localized<string>
  city: Localized<string>
  current?: boolean
  note?: Localized<string>
  thesis?: {
    title: Localized<string>
    summary: Localized<string>
    supervisor?: string
    projectSlug?: string
  }
}

export type ActivityCategory = 'hackathon' | 'competition' | 'volunteering' | 'award'

export type ActivityEntry = {
  id: string
  year: string
  category: ActivityCategory
  title: Localized<string>
  role: Localized<string>
  result: Localized<string>
  scope: Localized<string>
  summary: Localized<string>
  tags: string[]
  projectSlug?: string
}

export type HonourScope = 'podium' | 'intl-senior' | 'award'

export type PersonalPhoto = {
  src: string
  objectPosition?: string
  alt: Localized<string>
}

export type PersonalInterest = {
  id: string
  title: Localized<string>
  summary: Localized<string>
  notes: Localized<string[]>
  photos?: PersonalPhoto[]
  principles?: { label: Localized<string>; detail: Localized<string> }[]
  anchor?: { href: string; label: Localized<string> }
}

export const personalInterests: PersonalInterest[] = [
  {
    id: 'cooking',
    title: { en: 'Cooking from scratch', ro: 'Gătitul de la zero' },
    summary: {
      en: 'My favourite way to switch off from screens. Real ingredients, testing proportions, and putting something good on the table for the people around me.',
      ro: 'Modul meu preferat de a mă deconecta de la ecrane. Ingrediente reale, proporții testate și mâncare bună pusă pe masă pentru cei din jur.',
    },
    notes: {
      en: [
        'Everyday dinners and weekend desserts, including berry cheesecake made from scratch.',
        'I enjoy cooking by feel once I understand why a recipe works.',
        'My favourite reset after a long week — phone away, apron on, kitchen full of steam.',
      ],
      ro: [
        'Mese simple în timpul săptămânii și deserturi în weekend, inclusiv cheesecake cu fructe de pădure făcut de la zero.',
        'Îmi place să gătesc după instinct odată ce înțeleg de ce funcționează o rețetă.',
        'Cel mai bun reset după o săptămână lungă — telefonul deoparte și bucătăria plină de abur.',
      ],
    },
    photos: [
      {
        src: '/cinema/frame-29.jpg',
        objectPosition: '50% 62%',
        alt: {
          en: 'Darius preparing a cheesecake crust on a wooden kitchen counter',
          ro: 'Darius pregătind blatul de cheesecake pe blatul din bucătărie',
        },
      },
      {
        src: '/cinema/frame-30.jpg',
        objectPosition: '50% 56%',
        alt: {
          en: 'Homemade cheesecake slice topped with berry sauce on a white plate',
          ro: 'Felie de cheesecake făcut în casă cu sos de fructe de pădure pe farfurie',
        },
      },
    ],
  },
  {
    id: 'mountains',
    title: { en: 'Mountains & trails', ro: 'Munte & trasee' },
    summary: {
      en: 'Whenever I want to clear my head, I leave the city for Carpathian ridges — steep trails, cold air, and none of the usual noise.',
      ro: 'Ori de câte ori vreau să-mi limpezesc mintea, las orașul pentru crestele Carpaților — poteci abrupte, aer rece și zero zgomot de fundal.',
    },
    notes: {
      en: [
        'Bucegi plateau loops, exposed ridges, and long forest approaches.',
        'Early starts before the crowds, keeping a steady pace instead of rushing.',
        'The best views always come after the steepest part of the climb.',
      ],
      ro: [
        'Trasee pe platoul Bucegi, creste expuse și urcări lungi prin pădure.',
        'Plecări devreme înainte de aglomerație, în ritm constant, fără grabă.',
        'Cele mai frumoase priveliști vin mereu după cea mai grea bucată de urcare.',
      ],
    },
    photos: [
      {
        src: '/about/ascent-ridge.jpg',
        objectPosition: '50% 45%',
        alt: {
          en: 'Darius hiking toward an open ridge in the Bucegi Mountains',
          ro: 'Darius urcând spre o creastă deschisă din Munții Bucegi',
        },
      },
      {
        src: '/cinema/frame-18.jpg',
        objectPosition: '50% 56%',
        alt: {
          en: 'Darius standing on a mountain viewpoint overlooking the valley and Coștila peak',
          ro: 'Darius pe un punct de belvedere privind valea și vârful Coștila',
        },
      },
    ],
  },
  {
    id: 'movement',
    title: { en: 'Movement & daily rhythm', ro: 'Mișcare & ritm zilnic' },
    summary: {
      en: 'More than a decade of sprinting leaves a habit you never lose: staying in motion keeps my energy steady and my head sharp.',
      ro: 'Peste un deceniu de sprint lasă un obicei pe care nu-l mai pierzi: mișcarea îmi ține energia constantă și mintea limpede.',
    },
    notes: {
      en: [
        'I trust quiet consistency far more than short bursts of motivation.',
        'Clean form, unglamorous reps, and earning a proper night of sleep.',
        'Official results, seasons, and clubs live right below in the Track Log.',
      ],
      ro: [
        'Am mult mai multă încredere în consecvența liniștită decât în vârfuri scurte de motivație.',
        'Tehnică curată, repetări simple și un somn bun câștigat pe bune.',
        'Rezultatele oficiale, sezoanele și cluburile sunt imediat mai jos, în Arhiva de Atletism.',
      ],
    },
    principles: [
      {
        label: { en: 'Pace', ro: 'Ritm' },
        detail: {
          en: 'Sustainable effort every week beats burning out in a day.',
          ro: 'Efort sustenabil săptămână de săptămână, în locul epuizării de o zi.',
        },
      },
      {
        label: { en: 'Consistency', ro: 'Consecvență' },
        detail: {
          en: 'Showing up on the unexciting days is what compounds.',
          ro: 'Prezența în zilele obișnuite este ce se adună în timp.',
        },
      },
      {
        label: { en: 'Clarity', ro: 'Claritate' },
        detail: {
          en: 'Stepping outside solves problems that staring at a screen cannot.',
          ro: 'Ieșitul afară rezolvă lucruri pe care privitul în ecran nu le poate rezolva.',
        },
      },
    ],
    anchor: {
      href: '#track-log',
      label: { en: 'Jump to Track Log ↓', ro: 'Vezi Arhiva de Atletism ↓' },
    },
  },
]

export const bio = {
  lead: {
    en: 'Before writing production software, I spent more than a decade measuring progress in hundredths of a second on the track.',
    ro: 'Înainte să scriu software în producție, am petrecut peste un deceniu măsurând progresul în sutimi de secundă pe pista de atletism.',
  },
  paragraphs: {
    en: [
      'Sprinting taught me that speed is never an accident. It comes from the unglamorous details nobody sees: the start, posture under fatigue, and repeating small adjustments until they hold under pressure. Mountain climbing carries the same lesson: steady footholds, patience on steep pitches, and respect for elevation.',
      'Today I apply the same habits to AI engineering and software: clean data before fancy models, explicit guardrails before shipping LLMs to real users, and measured numbers instead of guesses. I’m based in Bucharest, pursuing an MSc in Artificial Intelligence at the University of Bucharest while working as a Junior Agentic AI Engineer at KlusAI.',
    ],
    ro: [
      'Sprintul m-a învățat că viteza nu e niciodată întâmplătoare. Vine din detaliile invizibile: startul, tehnica sub oboseală și ajustările mici repetate până rezistă sub presiune. Muntele are aceeași regulă: pași siguri, răbdare pe pante abrupte și respect pentru altitudine.',
      'Astăzi aplic aceleași obiceiuri în ingineria AI și în software: date curate înainte de modele complicate, guardrails explicite înainte să pui un LLM în fața utilizatorilor și cifre măsurate în loc de presupuneri. Locuiesc în București, urmez masterul de Inteligență Artificială la Universitatea din București și lucrez ca Junior Agentic AI Engineer la KlusAI.',
    ],
  },
}

export const education: Degree[] = [
  {
    years: '2026 – 2028',
    degree: { en: 'MSc', ro: 'Master' },
    field: { en: 'Artificial Intelligence', ro: 'Inteligență Artificială' },
    institution: { en: 'University of Bucharest', ro: 'Universitatea din București' },
    faculty: {
      en: 'Faculty of Mathematics and Computer Science',
      ro: 'Facultatea de Matematică și Informatică',
    },
    city: { en: 'Bucharest', ro: 'București' },
    current: true,
    thesis: {
      title: { en: 'DermaLens 2.0 (in progress)', ro: 'DermaLens 2.0 (în lucru)' },
      summary: {
        en: 'Segmentation-aware skin-lesion triage combining pseudo-mask ensembles, Vision Transformers, clinical metadata, and calibrated probability estimation on ISIC 2018/2019.',
        ro: 'Triaj dermatologic ghidat de segmentare, combinând ansambluri de pseudo-măști, Vision Transformers, metadate clinice și probabilități calibrate pe ISIC 2018/2019.',
      },
      projectSlug: 'dermalens',
    },
  },
  {
    years: '2023 – 2026',
    degree: { en: 'BSc', ro: 'Licență' },
    field: { en: 'Artificial Intelligence', ro: 'Inteligență Artificială' },
    institution: { en: 'Babeș-Bolyai University', ro: 'Universitatea Babeș-Bolyai' },
    faculty: {
      en: 'Faculty of Mathematics and Computer Science',
      ro: 'Facultatea de Matematică și Informatică',
    },
    city: { en: 'Cluj-Napoca', ro: 'Cluj-Napoca' },
    note: {
      en: 'Merit-Based Scholarship for Academic Excellence (2024–2025)',
      ro: 'Bursă de merit pentru excelență academică (2024–2025)',
    },
    thesis: {
      title: {
        en: 'Skin Lesion Classification Using Deep Learning with Explainability Techniques',
        ro: 'Skin Lesion Classification Using Deep Learning with Explainability Techniques',
      },
      supervisor: 'Prof. Univ. Dr. Camelia Chira',
      summary: {
        en: 'Controlled 60-run empirical study across 4 CNN backbones, 3 training protocols, and 5 data tiers on ISIC 2019 with lesion-level leakage-free splits, Grad-CAM explainability, and an end-to-end web app.',
        ro: 'Studiu empiric controlat cu 60 de rulări (4 arhitecturi CNN × 3 protocoale × 5 niveluri de date) pe ISIC 2019 cu split-uri fără leakage, explicabilitate Grad-CAM și aplicație web completă.',
      },
      projectSlug: 'dermalens',
    },
  },
  {
    years: '2019 – 2023',
    degree: { en: 'High School', ro: 'Liceu' },
    field: { en: 'Mathematics & Computer Science', ro: 'Matematică-Informatică' },
    institution: {
      en: '“Alexandru Ioan Cuza” National College',
      ro: 'Colegiul Național „Alexandru Ioan Cuza”',
    },
    faculty: { en: 'Computer Science profile · GPA 9.46/10', ro: 'Profil Informatică · Medie 9,46/10' },
    city: { en: 'Ploiești', ro: 'Ploiești' },
  },
]

export const activities: ActivityEntry[] = [
  {
    id: 'romania-fara-dosar',
    year: '2024',
    category: 'hackathon',
    title: {
      en: 'Hackathon „România fără dosar”',
      ro: 'Hackathon „România fără dosar”',
    },
    role: {
      en: 'Team Leader & UI Developer',
      ro: 'Team Leader & UI Developer',
    },
    result: {
      en: '5th place',
      ro: 'Locul 5',
    },
    scope: {
      en: 'Public services AI · Student team',
      ro: 'AI servicii publice · Echipă studenți',
    },
    summary: {
      en: 'Led a student team building an intelligent virtual assistant helping citizens navigate Romanian public-sector procedures without paperwork friction.',
      ro: 'Am coordonat o echipă studențească pentru a construi un asistent virtual inteligent care ajută cetățenii să navigheze procedurile administrative fără birocrație.',
    },
    tags: ['Hackathon', 'Team Lead', 'UI / UX', 'Public Services AI'],
  },
  {
    id: 'veridion-challenge',
    year: '2026',
    category: 'competition',
    title: {
      en: 'Veridion Technical Challenge',
      ro: 'Veridion Technical Challenge',
    },
    role: {
      en: 'ML / NLP Engineer',
      ro: 'Inginer ML / NLP',
    },
    result: {
      en: '4-stage pipeline',
      ro: 'Pipeline 4 etape',
    },
    scope: {
      en: '477 real profiles · <1 ms filters',
      ro: '477 companii reale · filtre <1 ms',
    },
    summary: {
      en: 'Built the Intent Qualification Pipeline over 477 real companies: <1 ms deterministic hard filters, BM25 + embeddings + RRF ranking, and an LLM that judges only the best matches of complex queries.',
      ro: 'Am construit pipeline-ul Intent Qualification peste 477 de companii reale: filtre hard deterministe <1 ms, ordonare BM25 + embeddings + RRF și un LLM care judecă doar cele mai bune potriviri ale interogărilor complexe.',
    },
    tags: ['NLP', 'Search & RAG', 'Cost-aware LLM'],
    projectSlug: 'intent-qualification',
  },
  {
    id: 'unibuc-speech-mask',
    year: '2026',
    category: 'competition',
    title: {
      en: 'UniBuc Speech Mask · Kaggle Competition',
      ro: 'UniBuc Speech Mask · Competiție Kaggle',
    },
    role: {
      en: 'MSc AI · University of Bucharest',
      ro: 'Master AI · Universitatea din București',
    },
    result: {
      en: 'From scratch',
      ro: 'De la zero',
    },
    scope: {
      en: 'Spectrograms · CNN / ResNet',
      ro: 'Spectrograme · CNN / ResNet',
    },
    summary: {
      en: 'Trained CNN and residual networks from scratch on spectrograms, with k-NN and logistic regression as baselines, for the MSc Practical Machine Learning competition.',
      ro: 'Am antrenat de la zero rețele CNN și reziduale pe spectrograme, cu k-NN și regresie logistică drept referință, pentru competiția Kaggle de la master.',
    },
    tags: ['Kaggle', 'PyTorch Audio', 'Spectrograms'],
  },
  {
    id: 'asmm-mimesiss',
    year: '2026',
    category: 'volunteering',
    title: {
      en: 'ASMM × MIMESISS · Medical Student Association',
      ro: 'ASMM × MIMESISS · Asociația Studenților în Medicină',
    },
    role: {
      en: 'Full-Stack Builder · Community Partner',
      ro: 'Dezvoltator Full-Stack · Partener Comunitate',
    },
    result: {
      en: 'Live · asmm.ro',
      ro: 'Live · asmm.ro',
    },
    scope: {
      en: 'Production live · Stripe & QR',
      ro: 'Live în producție · Stripe & QR',
    },
    summary: {
      en: 'Built the web platform replacing manual spreadsheets and chat groups for the medical student association and its annual congress — workshop caps, Stripe payments, QR tickets, and entry check-in scanner.',
      ro: 'Am construit platforma web care a înlocuit tabelele și grupurile de chat pentru asociația studenților și congresul anual — locuri limitate la workshop-uri, plăți Stripe, bilete QR și scanner la intrare.',
    },
    tags: ['Student Association', 'Congress Platform', 'Next.js · Stripe'],
    projectSlug: 'asmm-mimesiss',
  },
  {
    id: 'ubb-merit-scholarship',
    year: '2024 – 2025',
    category: 'award',
    title: {
      en: 'Merit Scholarship for Academic Excellence',
      ro: 'Bursă de Merit pentru Excelență Academică',
    },
    role: {
      en: 'Babeș-Bolyai University · BSc AI',
      ro: 'Universitatea Babeș-Bolyai · Licență AI',
    },
    result: {
      en: 'Merit Scholar',
      ro: 'Bursă de merit',
    },
    scope: {
      en: 'Faculty of Math & CS',
      ro: 'Facultatea de Matematică & Info',
    },
    summary: {
      en: 'Awarded merit-based scholarship at the Faculty of Mathematics and Computer Science, Cluj-Napoca.',
      ro: 'Acordată pentru rezultate academice la Facultatea de Matematică și Informatică din Cluj-Napoca.',
    },
    tags: ['Academic Merit', 'UBB Cluj'],
  },
  {
    id: 'mol-talent',
    year: '2022',
    category: 'award',
    title: {
      en: 'MOL Romania Talent Promotion Program',
      ro: 'Programul MOL de Promovare a Talentelor',
    },
    role: {
      en: 'Youth Athletics Support Program',
      ro: 'Program de Susținere Sportivă',
    },
    result: {
      en: 'Awardee',
      ro: 'Bursier',
    },
    scope: {
      en: 'National junior selection',
      ro: 'Selecție națională juniori',
    },
    summary: {
      en: 'Selected among Romania’s high-performing junior athletes alongside national and Balkan U20 sprint results.',
      ro: 'Selectat între tinerii sportivi de performanță din România, alături de rezultatele naționale și balcanice U20.',
    },
    tags: ['Athletics', 'National Selection'],
  },
]

export const athletics = {
  worldAthleticsId: '14988725',
  headline: {
    en: 'More than a decade of competitive sprinting.',
    ro: 'Peste un deceniu de atletism de performanță.',
  },
  summary: {
    en: 'Sprinter formed at CSȘ Ploiești (coached by Maria and Florin Andrei), later competing for CSU Cluj-Napoca. Romanian U20 Indoor Champion over 60 m, Romanian U20 4×100 m Champion, Balkan U20 Relay Bronze medallist, and MOL Romania Talent Promotion Program awardee.',
    ro: 'Sprinter format la CSȘ Ploiești (antrenori Maria și Florin Andrei), ulterior legitimat la CSU Cluj-Napoca. Campion Național U20 în sală la 60 m, Campion Național U20 cu ștafeta 4×100 m, medaliat cu bronz la Balcaniada U20 și bursier al Programului MOL de promovare a talentelor.',
  },
  highlights: [
    { value: '6.91s', label: { en: '60 m · Romanian U20 Champion', ro: '60 m · Campion Național U20' } },
    { value: '41.92s', label: { en: '4×100 m · Balkan U20 Bronze', ro: '4×100 m · Bronz Balcanic U20' } },
    { value: '10.87s', label: { en: '100 m Personal Best', ro: '100 m Record Personal' } },
  ],
  clubs: [
    { name: 'CSȘ Ploiești', years: '2013 – 2023', note: { en: 'Coaches: Maria Andrei, Florin Andrei', ro: 'Antrenori: Maria Andrei, Florin Andrei' } },
    { name: 'CSU Cluj-Napoca', years: '2024', note: { en: 'Senior, U23 & National University Championships', ro: 'Naționale Seniori, U23 și Universitare' } },
  ],
  eras: [
    {
      id: 'css-ploiesti',
      period: '2013 – 2023',
      image: '/about/era-css-ploiesti.jpg',
      org: { en: 'CSȘ Ploiești', ro: 'CSȘ Ploiești' },
      note: {
        en: 'Formed under coaches Maria and Florin Andrei; national youth/U20 titles in 60 m indoor (6.91 s) and 4×100 m (43.02 s), plus MOL Romania Talent award.',
        ro: 'Format sub îndrumarea antrenorilor Maria și Florin Andrei; titluri naționale U20 la 60 m sală (6,91 s) și 4×100 m (43,02 s), plus bursa MOL pentru talente.',
      },
    },
    {
      id: 'romania-u20',
      period: '2022',
      image: '/about/era-romania-u20.jpg',
      org: { en: 'Romania U20 National Team', ro: 'Lotul Național U20' },
      note: {
        en: 'Selected for the Balkan U20 Championships in Denizli (Türkiye); bronze medal in the 4×100 m relay (41.92 s) with Alexandru Sendrea, Denis Gabriel Neacșu, and Silviu-Daniel Munteanu.',
        ro: 'Convocat la Campionatele Balcanice U20 de la Denizli (Turcia); medalie de bronz la ștafeta 4×100 m (41,92 s) alături de Alexandru Sendrea, Denis Gabriel Neacșu și Silviu-Daniel Munteanu.',
      },
    },
    {
      id: 'csu-cluj',
      period: '2024',
      image: '/about/era-cluj.jpg',
      org: { en: 'CSU Cluj-Napoca', ro: 'CSU Cluj-Napoca' },
      note: {
        en: 'Competed in National University Indoor (6th in 60 m, Bacău), Romanian Senior Championships at Cluj Arena (22.41 s over 200 m; 4th in 4×100 m at 42.26 s), and Romanian U23 Championships (Craiova).',
        ro: 'A concurat la Naționalele Universitare în sală (locul 6 la 60 m, Bacău), Naționalele de Seniori de la Cluj Arena (22,41 s la 200 m; locul 4 la 4×100 m, 42,26 s) și Naționalele U23 (Craiova).',
      },
    },
  ],
  personalBests: [
    {
      event: '60 m',
      setting: { en: 'indoor', ro: 'în sală' },
      mark: '6.91',
      date: '4 Mar 2023',
      where: { en: 'Romanian U20 Indoor Championships, București', ro: 'Campionatele Naționale U20 în sală, București' },
      tag: { en: 'National U20 Title', ro: 'Titlu Național U20' },
      detail: {
        en: 'Short-track personal best and gold medal performance at the Romanian U20 Indoor Championships in Bucharest.',
        ro: 'Record personal în sală și medalie de aur la Campionatele Naționale U20 de la București.',
      },
    },
    {
      event: '100 m',
      mark: '10.87',
      date: '23 Jul 2022',
      where: {
        en: 'National Schools Championships & Romanian Senior Cup, București',
        ro: 'Campionatul Național Școlar & Cupa României de Seniori, București',
      },
      tag: { en: 'Outdoor PB', ro: 'Record personal' },
      detail: {
        en: 'Career best over 100 m recorded on World Athletics during the 2022 outdoor season, alongside U20 national silver (10.99 s).',
        ro: 'Cel mai bun timp din carieră la 100 m înregistrat în baza World Athletics în sezonul 2022, completat de argintul național U20 (10,99 s).',
      },
    },
    {
      event: '200 m',
      mark: '22.38',
      date: '24 Jul 2022',
      where: {
        en: 'National Schools Championships & Romanian Senior Cup, București',
        ro: 'Campionatul Național Școlar & Cupa României de Seniori, București',
      },
      tag: { en: 'Outdoor PB', ro: 'Record personal' },
      detail: {
        en: 'First in my final. I also ran 22.24 in May 2023, but with a +2.2 m/s tailwind, over the limit for records.',
        ro: 'Primul în finala mea. Am alergat și 22,24 în mai 2023, dar cu vânt din spate de +2,2 m/s, peste limita pentru recorduri.',
      },
    },
    {
      event: '4×100 m',
      mark: '41.92',
      date: '16 Jul 2022',
      where: { en: 'Balkan U20 Championships, Denizli (Türkiye)', ro: 'Campionatele Balcanice U20, Denizli (Turcia)' },
      tag: { en: 'Balkan Bronze', ro: 'Bronz Balcanic' },
      detail: {
        en: 'Bronze medal with Romania’s U20 relay alongside Alexandru Sendrea, Denis Gabriel Neacșu, and Silviu-Daniel Munteanu.',
        ro: 'Medalie de bronz cu ștafeta României U20 alături de Alexandru Sendrea, Denis Gabriel Neacșu și Silviu-Daniel Munteanu.',
      },
    },
    {
      event: '4×400 m',
      mark: '3:21.24',
      date: '9 Jul 2023',
      where: { en: 'Craiova', ro: 'Craiova' },
      tag: { en: 'Long Relay PB', ro: 'Record personal, ștafetă lungă' },
      detail: {
        en: 'Fastest 4×400 m relay result recorded in Craiova, following the 2022 U20 national silver medal (3:21.65).',
        ro: 'Cel mai rapid rezultat la ștafeta 4×400 m înregistrat la Craiova, după argintul național U20 din 2022 (3:21,65).',
      },
    },
  ],
  honours: [
    {
      year: '2024',
      place: '4th',
      event: '4×100 m',
      mark: '42.26',
      competition: { en: 'Romanian Senior Championships, Cluj-Napoca (CSU Cluj)', ro: 'Campionatele Naționale de Seniori, Cluj-Napoca (CSU Cluj)' },
      category: 'senior',
      scopes: ['intl-senior'] as HonourScope[],
    },
    {
      year: '2024',
      place: '6th',
      event: '60 m',
      competition: { en: 'Romanian National University Indoor Championships, Bacău (CSU Cluj)', ro: 'Campionatele Naționale Universitare în sală, Bacău (CSU Cluj)' },
      category: 'senior',
      scopes: ['intl-senior'] as HonourScope[],
    },
    {
      year: '2023',
      place: '3rd',
      event: '4×400 m',
      mark: '3:21.24',
      competition: { en: 'Romanian Senior Championships, Craiova', ro: 'Campionatele Naționale de Seniori, Craiova' },
      category: 'podium',
      scopes: ['podium', 'intl-senior'] as HonourScope[],
    },
    {
      year: '2023',
      place: '1st',
      event: '60 m',
      mark: '6.91',
      competition: { en: 'Romanian U20 Indoor Championships, București', ro: 'Campionatele Naționale U20 în sală, București' },
      category: 'podium',
      scopes: ['podium'] as HonourScope[],
    },
    {
      year: '2022',
      place: '3rd',
      event: '4×100 m',
      mark: '41.92',
      competition: { en: 'Balkan U20 Championships, Denizli (Romania National Team)', ro: 'Campionatele Balcanice U20, Denizli (lotul național al României)' },
      category: 'international',
      scopes: ['podium', 'intl-senior'] as HonourScope[],
    },
    {
      year: '2022',
      place: '1st',
      event: '4×100 m',
      mark: '43.02',
      competition: { en: 'Romanian U20 Championships, Cluj-Napoca', ro: 'Campionatele Naționale U20, Cluj-Napoca' },
      category: 'podium',
      scopes: ['podium'] as HonourScope[],
    },
    {
      year: '2022',
      place: '2nd',
      event: '100 m',
      mark: '10.99',
      competition: { en: 'Romanian U20 Championships, Cluj-Napoca', ro: 'Campionatele Naționale U20, Cluj-Napoca' },
      category: 'podium',
      scopes: ['podium'] as HonourScope[],
    },
    {
      year: '2022',
      place: '2nd',
      event: '4×400 m',
      mark: '3:21.65',
      competition: { en: 'Romanian U20 Championships, Cluj-Napoca', ro: 'Campionatele Naționale U20, Cluj-Napoca' },
      category: 'podium',
      scopes: ['podium'] as HonourScope[],
    },
    {
      year: '2022',
      place: 'Award',
      event: 'Talent',
      competition: { en: 'MOL Romania Talent Promotion Program', ro: 'Programul MOL România de Promovare a Talentelor' },
      category: 'award',
      scopes: ['award'] as HonourScope[],
    },
  ],
  sources: [
    { label: { en: 'World Athletics Profile', ro: 'Profil World Athletics' }, href: 'https://worldathletics.org/athletes/romania/darius-constantin-cornescu-14988725' },
    { label: { en: 'Jurnalist Sportiv (4×100m U20)', ro: 'Jurnalist Sportiv (4×100m U20)' }, href: 'https://jurnalistsportiv.ro/stafeta-de-4x100m-a-clubului-sportiv-scolar-ploiesti-campioana-a-romaniei-la-u20/' },
    { label: { en: 'Prahova Business (CSȘ Ploiești)', ro: 'Prahova Business (CSȘ Ploiești)' }, href: 'https://www.prahovabusiness.ro/css-ploiesti-campioana-a-romaniei-la-stafeta-4x100-metri-baieti/' },
    { label: { en: 'CS Universitatea Cluj (2024)', ro: 'CS Universitatea Cluj (2024)' }, href: 'https://u-cluj.ro/concursul-atletic-memorial-cluj-napoca-ajuns-la-editia-28/' },
  ],
}
