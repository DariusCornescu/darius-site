import type { Localized } from '@/i18n/types'
import addedProjects from './data/projects.json'

export type ProjectCategory = 'production' | 'ai' | 'product'
export type DemoId = 'intent' | 'dermalens'
export type MediaFrame = 'browser' | 'phone' | 'figure'

export type ProjectMetric = {
  label: Localized<string>
  value: string
  /** Only for values that contain words. */
  valueRo?: string
  note?: Localized<string>
}

export type ProjectMediaItem = {
  src: string
  exists: boolean
  frame: MediaFrame
  alt: Localized<string>
  caption?: Localized<string>
  wide?: boolean
  /** Width and height of the file, so the page keeps its height while the picture loads. */
  size?: [number, number]
}

export type ProjectChapter = {
  title: Localized<string>
  body: Localized<string>
}

/** What the owner did in the project: one sentence, then the areas they covered. */
export type ProjectPart = { area: Localized<string>; text: Localized<string> }
export type ProjectContribution = { line: Localized<string>; parts: ProjectPart[] }

export type Project = {
  slug: string
  name: string
  category: ProjectCategory
  year: string
  yearRo?: string
  status: Localized<string>
  role: Localized<string>
  /** Shown on the Work card. Without it the card shows the pitch and two numbers. */
  mine?: ProjectContribution
  kicker: Localized<string>
  pitch: Localized<string>
  headlineMetric: string
  headlineMetricRo?: string
  headlineMetricLabel: Localized<string>
  stack: string[]
  demoId?: DemoId
  liveUrl?: { label: string; href: string }
  repoUrl?: { label: string; href: string }
  /** Where the repository holds less than the page tells. */
  repoNote?: Localized<string>
  cover: ProjectMediaItem
  gallery: ProjectMediaItem[]
  metrics: ProjectMetric[]
  chapters: ProjectChapter[]
}

export type Milestone = {
  id: string
  year: string
  yearRo?: string
  category: ProjectCategory
  title: string
  titleRo?: string
  role: Localized<string>
  metric: string
  metricRo?: string
  summary: Localized<string>
  tags: string[]
}

const builtIn: Project[] = [
  {
    slug: 'medos',
    name: 'MedOS',
    category: 'production',
    year: '2026 – present',
    yearRo: '2026 – prezent',
    status: { en: 'Production · KlusAI', ro: 'Producție · KlusAI' },
    role: { en: 'Junior Agentic AI Engineer, leading the MedOS team', ro: 'Junior Agentic AI Engineer, conduc echipa MedOS' },
    mine: {
      line: {
        en: 'I lead the team. I built MedShield, its consent module, on my own.',
        ro: 'Conduc echipa. Modulul de consimțământ, MedShield, l-am construit singur.',
      },
      parts: [
        { area: { en: 'Product', ro: 'Produs' }, text: { en: 'The doctor’s path, from consultation to signature', ro: 'Fluxul medicului, de la consultație la semnătură' } },
        { area: { en: 'AI', ro: 'AI' }, text: { en: 'Transcribing the conversation and checking it against the law', ro: 'Transcrierea discuției și verificarea ei după lege' } },
        { area: { en: 'Documents', ro: 'Documente' }, text: { en: 'Forms for three specialties, in several languages', ro: 'Formulare pentru trei specialități, în mai multe limbi' } },
        { area: { en: 'People', ro: 'Oameni' }, text: { en: 'Working directly with doctors and lawyers', ro: 'Lucru direct cu medici și juriști' } },
      ],
    },
    kicker: { en: 'MedShield, the informed-consent module of MedOS', ro: 'MedShield, modulul de consimțământ informat din MedOS' },
    pitch: {
      en: 'Consent forms filled in a hurry leave out details the law requires. I lead the MedOS team and built MedShield on my own: it checks the consultation against the law, fills in the right form and records the signature.',
      ro: 'Formularele de consimțământ completate în grabă omit detalii cerute de lege. Conduc echipa MedOS, iar MedShield l-am construit singur: compară consultația cu cerințele legii, completează formularul potrivit și înregistrează semnătura.',
    },
    headlineMetric: 'In production',
    headlineMetricRo: 'În producție',
    headlineMetricLabel: { en: 'MedShield, built solo', ro: 'MedShield, construit singur' },
    stack: ['LLM Workflows', 'Audio Transcription', 'Clinical UX', 'Compliance Flows'],
    liveUrl: { label: 'medosapp.eu', href: 'https://medosapp.eu' },
    cover: {
      src: '/projects/medos/consent-check.webp',
      size: [2400, 1350],
      exists: true,
      frame: 'browser',
      alt: {
        en: 'MedOS patient record on a demo clinic: MedShield marks each legally required topic of the consultation as discussed before the consent documents are generated',
        ro: 'Fișa pacientului în MedOS, pe o clinică demo: MedShield marchează fiecare temă cerută de lege ca discutată înainte de generarea documentelor de consimțământ',
      },
      caption: {
        en: 'MedShield checks the consultation topic by topic before any document is generated. Demo clinic, synthetic patient.',
        ro: 'MedShield verifică discuția temă cu temă înainte de generarea documentelor. Clinică demo, pacient sintetic.',
      },
    },
    gallery: [
      {
        src: '/projects/medos/assistant.webp',
        size: [2400, 1350],
        exists: true,
        frame: 'browser',
        alt: {
          en: 'MedOS assistant preparing a clinician for a consultation, citing the clinic documents it used',
          ro: 'Asistentul MedOS pregătește medicul pentru o consultație și citează documentele clinicii pe care le-a folosit',
        },
        caption: {
          en: 'The assistant answers from the clinic’s own records and cites its sources.',
          ro: 'Asistentul răspunde din evidențele clinicii și își citează sursele.',
        },
      },
      {
        src: '/projects/medos/site.webp',
        size: [2400, 1500],
        exists: true,
        frame: 'browser',
        alt: {
          en: 'medosapp.eu, the public MedOS website',
          ro: 'medosapp.eu, site-ul public MedOS',
        },
        caption: { en: 'The public product site, medosapp.eu.', ro: 'Site-ul public al produsului, medosapp.eu.' },
      },
    ],
    metrics: [
      {
        label: { en: 'Checked before anyone signs', ro: 'Verificate înainte de semnare' },
        value: '4 legal topics',
        valueRo: '4 teme cerute de lege',
        note: { en: 'Purpose, risks, alternatives, and what happens without treatment.', ro: 'Scopul, riscurile, alternativele și ce se întâmplă fără tratament.' },
      },
      {
        label: { en: 'Where it applies', ro: 'Unde se aplică' },
        value: '3 specialties',
        valueRo: '3 specialități',
        note: { en: 'General medicine, dentistry and psychiatry.', ro: 'Medicină generală, stomatologie și psihiatrie.' },
      },
      {
        label: { en: 'Reliability principle', ro: 'Principiu de fiabilitate' },
        value: 'Human-verified',
        valueRo: 'Verificat de om',
        note: { en: 'The doctor confirms the medical facts and the mandatory checks before anyone signs.', ro: 'Medicul confirmă informația medicală și verificările obligatorii înainte de semnare.' },
      },
    ],
    chapters: [
      {
        title: { en: 'The problem in clinics', ro: 'Problema reală din clinici' },
        body: {
          en: 'Informed consent in medical, dental, and psychiatric practices is often handled through rushed paper forms. Missing details create real legal exposure, while manual paperwork pulls clinicians away from their patients.',
          ro: 'Consimțământul informat din clinici (medicină generală, stomatologie, psihiatrie) ajunge des la formulare pe hârtie completate în grabă. Omisiunile creează risc juridic real, iar birocrația răpește timpul medicului cu pacientul.',
        },
      },
      {
        title: { en: 'What the product does', ro: 'Ce face aplicația' },
        body: {
          en: 'Clinicians dictate or record the consultation context, review structured medical fields with explicit alerts for anything missing, and walk the patient through a clear, guided consent ceremony before generating the signed document pack.',
          ro: 'Medicii dictează sau înregistrează contextul consultației, verifică datele structurate cu avertismente clare pentru orice câmp lipsă și parcurg împreună cu pacientul o ceremonie ghidată de consimțământ înainte de generarea documentelor semnate.',
        },
      },
      {
        title: { en: 'My role & product lessons', ro: 'Rolul meu & lecții de produs' },
        body: {
          en: 'I built the module on my own, then worked on witness signatures, bilingual forms and patient privacy with clinical and legal reviewers.',
          ro: 'Am construit modulul singur, apoi am lucrat cu medici și juriști la semnăturile martorilor, formularele bilingve și confidențialitatea pacienților.',
        },
      },
    ],
  },
  {
    slug: 'dermalens',
    name: 'DermaLens v1 → v2',
    category: 'ai',
    year: '2026 – 2028',
    status: { en: 'BSc Thesis → Active MSc Research', ro: 'Licență UBB → Cercetare Master UniBuc' },
    role: { en: 'Researcher & ML Engineer', ro: 'Cercetător & Inginer ML' },
    mine: {
      line: {
        en: 'My research on skin lesions, from the BSc thesis to the MSc.',
        ro: 'Cercetarea mea despre leziunile de piele, de la licență la master.',
      },
      parts: [
        { area: { en: 'Data', ro: 'Date' }, text: { en: 'Finding hidden duplicates and keeping training and test apart', ro: 'Duplicate ascunse găsite, antrenare și test separate' } },
        { area: { en: 'Models', ro: 'Modele' }, text: { en: 'Outlining the lesion, then classifying it', ro: 'Conturul leziunii, apoi clasificarea ei' } },
        { area: { en: 'App', ro: 'Aplicație' }, text: { en: 'A web page that shows where the model looked', ro: 'O pagină web care arată unde s-a uitat modelul' } },
      ],
    },
    kicker: { en: 'Explainable skin-lesion segmentation & triage', ro: 'Segmentare și triaj dermatologic explicabil' },
    pitch: {
      en: 'It began as my BSc thesis: 60 controlled training runs on ISIC 2019, 73.5% accuracy and a web app that shows where the model looked. In my MSc research, DermaLens 2.0 outlines the lesion first and aims for at least 85% accuracy, with no overlap between training and test images.',
      ro: 'A început ca lucrare de licență: 60 de antrenări controlate pe ISIC 2019, acuratețe de 73,5% și o aplicație web care arată unde s-a uitat modelul. În cercetarea de master, DermaLens 2.0 conturează întâi leziunea și țintește cel puțin 85% acuratețe, fără suprapuneri între imaginile de antrenare și cele de test.',
    },
    headlineMetric: '0.904 IoU',
    headlineMetricRo: '0,904 IoU',
    headlineMetricLabel: { en: 'v2 segmentation · 73.5% v1 baseline → ≥85% target', ro: 'segmentare v2 · 73,5% v1 → țintă ≥85%' },
    stack: ['PyTorch', 'TensorFlow', 'timm', 'SegFormer / U-Net / DeepLabV3+', 'ConvNeXt / Swin', 'Grad-CAM', 'Next.js', 'FastAPI'],
    demoId: 'dermalens',
    repoUrl: { label: 'GitHub · DermaLens', href: 'https://github.com/DariusCornescu/DermaLens' },
    repoNote: { en: 'v1 code on GitHub', ro: 'Codul v1 pe GitHub' },
    cover: {
      src: '/projects/dermalens/mask-check.png',
      size: [1336, 754],
      exists: true,
      frame: 'figure',
      alt: {
        en: 'Grid of twelve dermoscopy images, each with its lesion mask drawn over it in red',
        ro: 'Grilă cu douăsprezece imagini dermoscopice, fiecare cu masca leziunii desenată peste ea în roșu',
      },
      caption: {
        en: 'Checking the masks, in red, on images flagged as having a lesion in several parts.',
        ro: 'Verificarea măștilor, în roșu, pe imagini marcate ca având leziunea din mai multe părți.',
      },
      wide: false,
    },
    gallery: [
      {
        src: '/projects/dermalens/mask-check-light.png',
        size: [1336, 754],
        exists: true,
        frame: 'figure',
        alt: {
          en: 'Grid of twelve images of light, low-contrast lesions, each with its mask drawn over it in red',
          ro: 'Grilă cu douăsprezece imagini de leziuni deschise la culoare, cu contrast scăzut, fiecare cu masca desenată în roșu',
        },
        caption: {
          en: 'The same check on light, low-contrast lesions, the kind that classical Otsu thresholding misses.',
          ro: 'Aceeași verificare pe leziuni deschise la culoare, cu contrast scăzut, de felul celor pe care pragul clasic Otsu le ratează.',
        },
      },
      {
        src: '/projects/dermalens/mask-stats.png',
        size: [2220, 660],
        exists: true,
        frame: 'figure',
        alt: {
          en: 'Three histograms over the HAM10000 masks: share of the image covered, contrast with the skin around, and number of separate parts',
          ro: 'Trei histograme pe măștile HAM10000: cât din imagine acoperă, contrastul cu pielea din jur și numărul de părți separate',
        },
        caption: {
          en: 'What the reference masks look like as a whole: how much of the image they cover, how much they stand out from the skin around them, and how many separate parts they have.',
          ro: 'Cum arată măștile de referință în ansamblu: cât din imagine acoperă, cât de mult se disting de pielea din jur și câte părți separate au.',
        },
        wide: true,
      },
    ],
    metrics: [
      {
        label: { en: 'Lesion outline, internal test (v2)', ro: 'Conturul leziunii, test intern (v2)' },
        value: '0.904 IoU',
        valueRo: '0,904 IoU',
        note: {
          en: 'Overlap with the reference mask, where 1 is a perfect match. Three networks combined: U-Net/R34, SegFormer-B2 and DeepLabV3+/R50, with 4× test-time augmentation.',
          ro: 'Suprapunerea cu masca de referință, unde 1 înseamnă potrivire perfectă. Trei rețele combinate: U-Net/R34, SegFormer-B2 și DeepLabV3+/R50, cu 4× test-time augmentation.',
        },
      },
      {
        label: { en: 'Lesion outline, external test (ISIC 2018)', ro: 'Conturul leziunii, test extern (ISIC 2018)' },
        value: '0.777 Jaccard',
        valueRo: '0,777 Jaccard',
        note: {
          en: 'Thresholded score at native resolution. The outline fails (IoU under 0.65) on 8.2% of the images, down from 44.1% with classical Otsu thresholding.',
          ro: 'Scor cu prag, la rezoluție nativă. Conturul eșuează (IoU sub 0,65) pe 8,2% din imagini, față de 44,1% cu pragul clasic Otsu.',
        },
      },
      {
        label: { en: 'Classification, BSc thesis (v1, ISIC 2019)', ro: 'Clasificare, lucrarea de licență (v1, ISIC 2019)' },
        value: '73.5% accuracy',
        valueRo: '73,5% acuratețe',
        note: {
          en: 'Best of 60 controlled runs. The best balanced accuracy, from another model, was 61.9%.',
          ro: 'Cea mai bună dintre 60 de antrenări controlate. Cea mai bună acuratețe echilibrată, a altui model, a fost 61,9%.',
        },
      },
      {
        label: { en: 'Hidden duplicates found in the data', ro: 'Duplicate ascunse găsite în date' },
        value: '29 pairs',
        valueRo: '29 de perechi',
        note: {
          en: 'Nearly identical images filed under different lesion IDs, now merged (dHash + NCC ≥ 0.96) so they cannot leak from training into the test.',
          ro: 'Imagini aproape identice, cu ID-uri de leziune diferite, acum unite (dHash + NCC ≥ 0,96) ca să nu ajungă și la antrenare, și la test.',
        },
      },
    ],
    chapters: [
      {
        title: { en: 'v1 · BSc Thesis (UBB Cluj, 2026)', ro: 'v1 · Lucrarea de Licență (UBB Cluj, 2026)' },
        body: {
          en: 'Under Prof. Univ. Dr. Camelia Chira, I ran a 60-experiment controlled study across 4 CNN backbones, 3 training protocols, and 5 data tiers on ISIC 2019 (25,331 images). Moving to TFRecords cut epoch time from 12 minutes to under 2 minutes (GPU utilization 25% → >90%). The main finding was honest: data scale and leakage-free splits mattered far more than swapping architectures. Grad-CAM exposed models attending to borders, hair, and rulers.',
          ro: 'Sub îndrumarea Prof. Univ. Dr. Camelia Chira, am rulat un studiu controlat cu 60 de experimente (4 arhitecturi CNN × 3 protocoale × 5 niveluri de date) pe ISIC 2019 (25.331 imagini). Trecerea la TFRecords a scăzut epoca de la 12 minute la sub 2 minute (GPU 25% → >90%). Concluzia cheie: calitatea datelor și split-ul fără leakage contează mai mult decât arhitectura. Grad-CAM a arătat modelele privind la rame, păr și rigle.',
        },
      },
      {
        title: { en: 'v2 · Segmentation & Pseudo-Labeling (Completed)', ro: 'v2 · Segmentare & Pseudo-Labeling (Finalizat)' },
        body: {
          en: 'To remove those shortcuts in DermaLens 2.0, I built a leakage-free segmentation pipeline first: near-duplicate deduplication (catching 29 cross-ID duplicates), domain-shift stress tests for BCN20000 circular frames, and a 3-model ensemble (U-Net/ResNet34 + SegFormer-B2 + DeepLabV3+/ResNet50) with TTA reaching 0.904 IoU internally and 0.777 thresholded Jaccard on ISIC 2018 external test.',
          ro: 'Pentru a elimina aceste scurtături în DermaLens 2.0, am construit întâi un pipeline de segmentare fără leakage: deduplicare (29 perechi duplicate cross-ID), teste de robustețe pentru ramele circulare BCN20000 și un ansamblu de 3 rețele (U-Net/ResNet34 + SegFormer-B2 + DeepLabV3+/ResNet50) cu TTA care atinge 0,904 IoU intern și 0,777 Thresholded Jaccard pe testul extern ISIC 2018.',
        },
      },
      {
        title: { en: 'v2 · Classification & Distillation (In progress)', ro: 'v2 · Clasificare & Distilare (În lucru)' },
        body: {
          en: 'Using the pseudo-masks for lesion-centered cropping, I am scaling to 384–448 px with ConvNeXt, Swin, and DINOv2/EVA-02 plus patient metadata, testing mask-guided Curriculum by Masking (CBM) and LeRaC, targeting ≥85% accuracy before distilling the ensemble into a single serving model.',
          ro: 'Folosind pseudo-măștile pentru crop centrat pe leziune, trec la rezoluție 384–448 px cu ConvNeXt, Swin și DINOv2/EVA-02 plus metadate clinice, testând Curriculum by Masking (CBM) ghidat de mască și LeRaC, cu ținta ≥85% acuratețe și distilare într-un singur model rapid.',
        },
      },
    ],
  },
  {
    slug: 'intent-qualification',
    name: 'Intent Qualification Pipeline',
    category: 'ai',
    year: '2026',
    status: { en: 'Completed · Open Source', ro: 'Finalizat · Open Source' },
    role: { en: 'ML / NLP Engineer (Veridion Challenge)', ro: 'Inginer ML / NLP (Veridion Challenge)' },
    mine: {
      line: {
        en: 'A search engine for companies, built on my own for a Veridion challenge.',
        ro: 'Un motor de căutare pentru companii, construit singur pentru o provocare Veridion.',
      },
      parts: [
        { area: { en: 'Question', ro: 'Întrebare' }, text: { en: 'Plain language becomes filters, checked by rules', ro: 'Limbajul natural devine filtre, verificate cu reguli' } },
        { area: { en: 'Search', ro: 'Căutare' }, text: { en: 'Matching by keywords and by meaning, combined', ro: 'Potrivire după cuvinte și după sens, combinate' } },
        { area: { en: 'Interface', ro: 'Interfață' }, text: { en: 'Every step is shown beside the results', ro: 'Fiecare pas se vede lângă rezultate' } },
      ],
    },
    kicker: { en: 'Cost-aware 4-stage company search & qualification', ro: 'Pipeline de căutare și calificare companii în 4 etape' },
    pitch: {
      en: 'Search 477 companies in plain language. The pipeline turns the question into filters, ranks what is left with BM25 and semantic embeddings, and asks an LLM to judge the best matches only when the question is complex.',
      ro: 'Căutare în limbaj natural printre 477 de companii. Pipeline-ul transformă întrebarea în filtre, ordonează ce rămâne cu BM25 și embeddings semantice și cere unui LLM să judece cele mai bune potriviri doar când întrebarea e complexă.',
    },
    headlineMetric: '477 → 15',
    headlineMetricLabel: { en: 'Companies left after the four stages, in one recorded search', ro: 'Companii rămase după cele patru etape, într-o căutare înregistrată' },
    stack: ['Python', 'LLMs', 'BM25', 'all-MiniLM-L6-v2', 'RRF Fusion', 'FastAPI', 'Docker'],
    demoId: 'intent',
    repoUrl: { label: 'GitHub · Intent-Qualification', href: 'https://github.com/DariusCornescu/Intent-Qualification-Verdion' },
    cover: {
      src: '/projects/intent-qualification/cover.png',
      size: [3838, 2300],
      exists: true,
      frame: 'browser',
      alt: {
        en: 'Company Qualifier web interface showing live 4-stage pipeline trace and 15 qualified EV battery suppliers',
        ro: 'Interfața Company Qualifier, cu parcursul prin cele 4 etape și 15 furnizori calificați pentru baterii EV',
      },
      caption: {
        en: 'One question, step by step on the left: it understands “outside of China”, rules out 92.5% of the companies, ranks the rest and lets the LLM pick the 15 listed on the right.',
        ro: 'O întrebare, pas cu pas în stânga: înțelege „outside of China”, elimină 92,5% dintre companii, le ordonează pe celelalte, iar LLM-ul alege cele 15 din dreapta.',
      },
    },
    gallery: [
      {
        src: '/projects/intent-qualification/batch.png',
        size: [3839, 2306],
        exists: true,
        frame: 'browser',
        alt: {
          en: 'Batch mode evaluating all 12 benchmark queries with per-query latency and result counts',
          ro: 'Modul batch cu toate cele 12 interogări de benchmark, fiecare cu durata și numărul de rezultate',
        },
        caption: {
          en: 'Twelve benchmark questions in one run. Simple ones stay fast, and the LLM reasoning runs only where it is needed.',
          ro: 'Douăsprezece întrebări de benchmark într-o singură rulare. Cele simple rămân rapide, iar raționamentul cu LLM rulează doar unde e nevoie.',
        },
        wide: true,
      },
    ],
    metrics: [
      {
        label: { en: 'Stage 0 · Query parsing', ro: 'Etapa 0 · Analiză interogare' },
        value: '~$0.0004 / ~3\u00a0s',
        valueRo: '~0,0004 $ / ~3\u00a0s',
        note: { en: 'Cost and time per query. The question becomes structured JSON, checked with regex and a taxonomy.', ro: 'Cost și timp pe interogare. Întrebarea devine JSON structurat, verificat cu regex și o taxonomie.' },
      },
      {
        label: { en: 'Stage 1 · Hard filters', ro: 'Etapa 1 · Filtre stricte' },
        value: '< 1 ms',
        note: { en: 'Rules out companies by location, exclusions, revenue, headcount and NAICS industry code.', ro: 'Elimină companii după locație, excluderi, venituri, număr de angajați și codul de industrie NAICS.' },
      },
      {
        label: { en: 'Stage 2 · Hybrid ranking', ro: 'Etapa 2 · Ordonare hibridă' },
        value: '5 signals',
        valueRo: '5 semnale',
        note: { en: 'Free to run. BM25 and dense embeddings, combined with Reciprocal Rank Fusion.', ro: 'Fără cost de rulare. BM25 și embeddings, combinate prin Reciprocal Rank Fusion.' },
      },
      {
        label: { en: 'Stage 3 · Deep qualification', ro: 'Etapa 3 · Calificare LLM' },
        value: '~30\u00a0s',
        note: { en: 'An LLM reads at most the 30 best candidates, for complex queries only. It is the slow step.', ro: 'Un LLM citește cel mult cei mai buni 30 de candidați, doar la interogările complexe. E pasul lent.' },
      },
    ],
    chapters: [
      {
        title: { en: 'Why a complexity router', ro: 'De ce un router de complexitate' },
        body: {
          en: 'Sending every company to an LLM is slow and expensive, while keyword search alone misses supply-chain intent (“companies that could supply packaging for a D2C cosmetics brand”). A router decides how deep each query needs to go.',
          ro: 'Să trimiți fiecare companie la un LLM e lent și scump, iar căutarea pe cuvinte cheie ratează intențiile nuanțate. Routerul decide automat cât de adânc trebuie să meargă fiecare interogare.',
        },
      },
      {
        title: { en: 'Four progressive stages', ro: 'Patru etape progresive' },
        body: {
          en: 'Stage 0 parses structured constraints and negations (“outside of China”) validated by regex and taxonomy. Stage 1 eliminates non-matching rows deterministically in under a millisecond. Stage 2 fuses 5 BM25 + semantic signals via RRF. Only complex queries reach Stage 3 batch LLM reasoning with per-company explanations.',
          ro: 'Etapa 0 extrage filtrele structurate și negațiile, validate determinist. Etapa 1 elimină non-potrivirile în sub o milisecundă. Etapa 2 combină 5 semnale BM25 + semantice prin RRF. Doar interogările complexe ajung la Etapa 3 pentru raționament și explicații.',
        },
      },
      {
        title: { en: 'Inspectable UI & reproducibility', ro: 'Interfață inspectabilă și reproductibilitate' },
        body: {
          en: 'Shipped with both a CLI and a two-panel Dockerized web UI displaying the exact pipeline trace on the left and ranked results with LLM justifications on the right.',
          ro: 'Livrat atât ca CLI, cât și ca aplicație web în Docker cu două panouri: trace-ul exact al pipeline-ului în stânga și rezultatele ordonate cu justificări în dreapta.',
        },
      },
    ],
  },
  {
    slug: 'asmm-mimesiss',
    name: 'ASMM × MIMESISS',
    category: 'product',
    year: '2026',
    status: { en: 'Live · asmm.ro', ro: 'Live · asmm.ro' },
    role: { en: 'Full-Stack Engineer & Performance Lead', ro: 'Inginer Full-Stack & Performanță' },
    mine: {
      line: {
        en: 'The only developer of the congress platform, from the first page to the scanner at the door.',
        ro: 'Singurul dezvoltator al platformei congresului, de la prima pagină la scannerul de la intrare.',
      },
      parts: [
        { area: { en: 'Website', ro: 'Site' }, text: { en: 'The association, the congress and a page for each project', ro: 'Asociația, congresul și o pagină pentru fiecare proiect' } },
        { area: { en: 'Payments', ro: 'Plăți' }, text: { en: 'Card payments for tickets, and refunds', ro: 'Bilete cu cardul și rambursări' } },
        { area: { en: 'Event', ro: 'Eveniment' }, text: { en: 'Workshop sign-up and QR scanning', ro: 'Înscrieri la workshopuri și scanare QR' } },
        { area: { en: 'Admin', ro: 'Administrare' }, text: { en: 'The team changes content and settings by itself', ro: 'Echipa schimbă singură conținutul și setările' } },
      ],
    },
    kicker: { en: 'Medical student association & congress platform', ro: 'Platformă de asociație și congres medical' },
    pitch: {
      en: 'The association ran its congress from spreadsheets and chat threads. I built the site that replaced them: workshop sign-up with seat limits, card payments, QR tickets and a scanner at the door.',
      ro: 'Asociația își organiza congresul din tabele și grupuri de chat. Am construit site-ul care le-a înlocuit: înscriere la workshop-uri cu locuri limitate, plată cu cardul, bilete QR și scanner la intrare.',
    },
    headlineMetric: 'QR tickets',
    headlineMetricRo: 'Bilete QR',
    headlineMetricLabel: { en: 'Workshop sign-up, card payments and a scanner at the door', ro: 'Înscriere la workshop-uri, plată cu cardul și scanner la intrare' },
    stack: ['Next.js', 'MongoDB', 'Stripe', 'Playwright'],
    liveUrl: { label: 'asmm.ro', href: 'https://asmm.ro' },
    cover: {
      src: '/projects/asmm-mimesiss/home.webp',
      size: [2400, 1500],
      exists: true,
      frame: 'browser',
      alt: {
        en: 'asmm.ro homepage with a group photo of the association and the line “Together, beyond the lecture hall”',
        ro: 'Pagina principală asmm.ro, cu o fotografie de grup a asociației și mesajul „Împreună, dincolo de amfiteatru”',
      },
      caption: { en: 'The association homepage, live at asmm.ro.', ro: 'Pagina principală a asociației, live pe asmm.ro.' },
    },
    gallery: [
      {
        src: '/projects/asmm-mimesiss/congress.webp',
        size: [2400, 1500],
        exists: true,
        frame: 'browser',
        alt: { en: 'MIMESISS congress landing page', ro: 'Pagina congresului MIMESISS' },
        caption: { en: 'The MIMESISS congress has its own section.', ro: 'Congresul MIMESISS are propria secțiune.' },
      },
      {
        src: '/projects/asmm-mimesiss/program.webp',
        size: [2400, 1500],
        exists: true,
        frame: 'browser',
        alt: { en: 'Congress programme shown as a timeline of talks', ro: 'Programul congresului, afișat ca o cronologie a prezentărilor' },
        caption: { en: 'The programme as a timeline.', ro: 'Programul, ca o cronologie.' },
      },
      {
        src: '/projects/asmm-mimesiss/projects.webp',
        size: [2400, 1500],
        exists: true,
        frame: 'browser',
        alt: { en: 'Projects and announcements page with cards for each event', ro: 'Pagina de proiecte și anunțuri, cu un card pentru fiecare eveniment' },
        caption: { en: 'Each project of the association gets a page.', ro: 'Fiecare proiect al asociației are o pagină.' },
      },
      {
        src: '/projects/asmm-mimesiss/activities.webp',
        size: [2400, 1500],
        exists: true,
        frame: 'browser',
        alt: { en: 'Homepage section with three photo cards: hands-on training, research and community', ro: 'Secțiune din pagina principală cu trei carduri foto: formare practică, cercetare și comunitate' },
        caption: { en: 'What the association does: hands-on training, research and community.', ro: 'Ce face asociația: formare practică, cercetare și comunitate.' },
      },
    ],
    metrics: [
      {
        label: { en: 'Main content on screen (LCP)', ro: 'Conținutul principal pe ecran (LCP)' },
        value: '< 4 s',
        note: { en: 'Down from about 8 s, on two media-heavy story pages in a lab test.', ro: 'Față de aproximativ 8 s înainte, pe două pagini de poveste bogate în media, într-un test de laborator.' },
      },
      {
        label: { en: 'Layout shift while loading (CLS)', ro: 'Deplasări la încărcare (CLS)' },
        value: '0',
        note: { en: 'Nothing moves around as the page loads, checked in Lighthouse CI.', ro: 'Nimic nu se mișcă în pagină la încărcare, verificat în Lighthouse CI.' },
      },
      {
        label: { en: 'Automated tests', ro: 'Teste automate' },
        value: 'Unit, E2E, stress',
        valueRo: 'Unit, E2E, sarcină',
        note: { en: 'Vitest and Playwright, accessibility checks with axe-core, and local stress scripts.', ro: 'Vitest și Playwright, verificări de accesibilitate cu axe-core și scripturi locale de sarcină.' },
      },
    ],
    chapters: [
      {
        title: { en: 'Replacing spreadsheets at event scale', ro: 'Înlocuirea spreadsheet-urilor la scară de congres' },
        body: {
          en: 'Workshop sign-ups, payment tracking, and door check-in used to live across disconnected spreadsheets and chat threads. Organisers needed strict capacity limits and reliable check-in on phones.',
          ro: 'Înscrierile la workshop-uri, plățile și prezența la intrare trăiau în tabele separate și grupuri de chat. Organizatorii aveau nevoie de limite stricte de locuri și check-in rapid pe telefon.',
        },
      },
      {
        title: { en: 'Registration, payments & door check-in', ro: 'Înscriere, plăți și check-in cu QR' },
        body: {
          en: 'Built account onboarding with Clerk, workshop registration enforcing seat limits and time windows before Stripe checkout, personal QR codes per attendee, and a staff scanner with manual lookup fallback on browsers without BarcodeDetector.',
          ro: 'Am implementat autentificare cu Clerk, înscriere cu validarea locurilor și a ferestrelor de timp înainte de plata Stripe, cod QR personal per participant și scanner pentru staff cu fallback manual.',
        },
      },
      {
        title: { en: 'Craft with performance budgets', ro: 'Design interactiv cu bugete de performanță' },
        body: {
          en: 'Each ASMM project page became a visual story, including a Three.js 3D neuron scene offloaded for smooth mobile playback. Strict Lighthouse budgets, security checks, and stress tests brought LCP from ~8 s to under 4 s with zero layout shift.',
          ro: 'Fiecare proiect ASMM a devenit o poveste vizuală, inclusiv o scenă 3D Three.js optimizată pentru mobil. Bugetele Lighthouse, verificările de securitate și testele de sarcină au redus LCP de la ~8 s la sub 4 s cu CLS 0.',
        },
      },
    ],
  },
  {
    slug: 'listmanager',
    name: 'ListManager',
    category: 'product',
    year: '2025 – 2026',
    status: { en: 'Shipped · Android + Backend', ro: 'Livrat · Android + Backend' },
    role: { en: 'Mobile & Backend Developer', ro: 'Dezvoltator Mobile & Backend' },
    mine: {
      line: {
        en: 'The only developer of a voice restocking app, from the phone to the server.',
        ro: 'Singurul dezvoltator al unei aplicații de aprovizionare prin voce, de la telefon la server.',
      },
      parts: [
        { area: { en: 'App', ro: 'Aplicație' }, text: { en: 'Native Android, written in Kotlin', ro: 'Android nativ, scris în Kotlin' } },
        { area: { en: 'Voice', ro: 'Voce' }, text: { en: 'You say the product in Romanian, the app finds it', ro: 'Spui produsul în română, iar aplicația îl găsește' } },
        { area: { en: 'Sync', ro: 'Sincronizare' }, text: { en: 'Changes made offline reach the team’s phones later', ro: 'Modificările făcute offline ajung mai târziu pe telefoanele echipei' } },
        { area: { en: 'Orders', ro: 'Comenzi' }, text: { en: 'One PDF for each supplier', ro: 'Câte un PDF pentru fiecare furnizor' } },
      ],
    },
    kicker: { en: 'Voice-driven, offline-first inventory app', ro: 'Aplicație vocală, offline-first, pentru inventar' },
    pitch: {
      en: 'Restocking a warehouse meant writing lists by hand. I built an Android app where you say what is missing and get one order PDF per supplier. The list keeps working with no signal.',
      ro: 'Aprovizionarea unui depozit însemna liste scrise de mână. Am construit o aplicație Android în care spui ce lipsește și primești câte un PDF de comandă pentru fiecare furnizor. Lista merge și fără semnal.',
    },
    headlineMetric: 'Offline-first',
    headlineMetricRo: 'Merge și offline',
    headlineMetricLabel: { en: 'On-device voice matching · 1 PDF per supplier', ro: 'Potrivire vocală locală · 1 PDF per furnizor' },
    stack: ['Kotlin', 'FastAPI', 'Offline Sync', 'Voice Matching'],
    repoUrl: { label: 'GitHub · ListManagerApp', href: 'https://github.com/DariusCornescu/ListManagerApp' },
    cover: {
      src: '/projects/listmanager/suggestion.webp',
      size: [1050, 2332],
      exists: true,
      frame: 'phone',
      alt: {
        en: 'Home screen of ListManager after hearing “ciment”, asking “Did you mean?” with two products from the catalog',
        ro: 'Ecranul principal ListManager după ce a auzit „ciment”: întreabă „Ai vrut să zici?” și propune două produse din catalog',
      },
      caption: {
        en: 'When it is not sure which product you mean, it asks.',
        ro: 'Când nu e sigur la ce produs te referi, te întreabă.',
      },
    },
    gallery: [
      {
        src: '/projects/listmanager/list.webp',
        size: [1050, 2332],
        exists: true,
        frame: 'phone',
        alt: {
          en: 'Current list with three products grouped by distributor, quantity buttons and the Generate PDFs button',
          ro: 'Lista curentă, cu trei produse grupate pe distribuitori, butoane pentru cantitate și butonul Generează PDF-uri',
        },
        caption: {
          en: 'The current list, already grouped by distributor.',
          ro: 'Lista curentă, grupată deja pe distribuitori.',
        },
      },
      {
        src: '/projects/listmanager/pdfs.webp',
        size: [1050, 2332],
        exists: true,
        frame: 'phone',
        alt: {
          en: 'Screen saying that the PDFs are ready, one for each of the two distributors, with a Share button',
          ro: 'Ecran care anunță că PDF-urile sunt gata, câte unul pentru fiecare dintre cei doi distribuitori, cu butonul Distribuie',
        },
        caption: {
          en: 'One order PDF for each distributor, ready to share.',
          ro: 'Câte un PDF de comandă pentru fiecare distribuitor, gata de trimis.',
        },
      },
      {
        src: '/projects/listmanager/catalog.webp',
        size: [1050, 2332],
        exists: true,
        frame: 'phone',
        alt: {
          en: 'Product catalog with search, grouped by distributor, where a product also lists its synonyms',
          ro: 'Catalogul de produse, cu căutare, grupat pe distribuitori; un produs își arată și sinonimele',
        },
        caption: {
          en: 'The catalog by distributor, with other ways to say each product.',
          ro: 'Catalogul pe distribuitori, cu alte feluri de a rosti fiecare produs.',
        },
      },
    ],
    metrics: [
      {
        label: { en: 'Without a signal', ro: 'Fără semnal' },
        value: 'Offline-first',
        valueRo: 'Merge și offline',
        note: { en: 'Matching, the list and the PDFs work on the phone. Changes sync later, with conflicts handled and guards against lost data.', ro: 'Potrivirea, lista și PDF-urile merg pe telefon. Modificările se sincronizează mai târziu, cu gestionarea conflictelor și protecții împotriva pierderii datelor.' },
      },
      {
        label: { en: 'Adding a product', ro: 'Adăugarea unui produs' },
        value: 'Voice-first',
        valueRo: 'Prin voce',
        note: { en: 'Say it in Romanian and the app finds the closest product, using custom aliases.', ro: 'Îl spui în română, iar aplicația găsește cel mai apropiat produs, cu aliasuri personalizate.' },
      },
      {
        label: { en: 'The finished order', ro: 'Comanda finală' },
        value: '1 PDF per supplier',
        valueRo: '1 PDF per furnizor',
        note: { en: 'No more rewriting lists by hand from a paper notebook.', ro: 'Fără liste rescrise de mână din caiet.' },
      },
    ],
    chapters: [
      {
        title: { en: 'Built for real store floors', ro: 'Construit pentru magazine și depozite reale' },
        body: {
          en: 'Small retail teams were scribbling missing products on paper, then manually sorting them per supplier at the end of the day, losing items and wasting hours in warehouses with patchy signal.',
          ro: 'Echipele din magazine scriau produsele lipsă pe hârtie și le rescriau seara pe fiecare distribuitor, pierzând produse și timp, în depozite unde semnalul cade des.',
        },
      },
      {
        title: { en: 'Speak, match, and keep walking', ro: 'Spui produsul și mergi mai departe' },
        body: {
          en: 'Staff speak product names while walking the aisles. Local speech recognition and fuzzy alias matching resolve pronunciation variations on the spot, and new items can be assigned to a supplier without breaking flow.',
          ro: 'Angajații rostesc produsele în timp ce parcurg rafturile. Recunoașterea vocală locală și potrivirea pe aliasuri rezolvă variațiile de pronunție pe loc, iar produsele noi pot fi adăugate instant.',
        },
      },
      {
        title: { en: 'Engineered against data loss', ro: 'Proiectat împotriva pierderii datelor' },
        body: {
          en: 'Hardened with offline queuing, real-time multi-device sync, P1 data-loss protections, and a CrashLoopGuard so a bad network or restart never wipes an active stock round.',
          ro: 'Întărit cu coadă offline, sincronizare multi-device în timp real, protecții critice împotriva pierderii datelor și un CrashLoopGuard, astfel încât o lipsă de semnal să nu șteargă niciodată inventarul.',
        },
      },
    ],
  },
  {
    slug: 'farmacia-lumen',
    name: 'Farmacia Lumen',
    category: 'product',
    year: '2026',
    status: { en: 'Simulation · Fictional chain', ro: 'Simulare · Rețea fictivă' },
    role: { en: 'Full-Stack & Optimization Developer', ro: 'Dezvoltator Full-Stack & Optimizare' },
    mine: {
      line: {
        en: 'A dashboard and a delivery simulator for a pharmacy chain, built on my own.',
        ro: 'Un dashboard și un simulator de livrări pentru o rețea de farmacii, construite singur.',
      },
      parts: [
        { area: { en: 'Dashboard', ro: 'Dashboard' }, text: { en: 'Sales by county, by pharmacy and by product', ro: 'Vânzări pe județe, pe farmacii și pe produse' } },
        { area: { en: 'Assistant', ro: 'Asistent' }, text: { en: 'Answers questions from the figures on the page', ro: 'Răspunde la întrebări din cifrele de pe pagină' } },
        { area: { en: 'Stock', ro: 'Stocuri' }, text: { en: 'Goods go first where they are about to run out', ro: 'Marfa pleacă întâi unde e pe terminate' } },
        { area: { en: 'Routes', ro: 'Trasee' }, text: { en: 'Pharmacies close to each other share a truck', ro: 'Farmaciile apropiate împart același camion' } },
      ],
    },
    kicker: { en: 'Business dashboard and delivery simulator', ro: 'Dashboard de business și simulator de livrări' },
    pitch: {
      en: 'Two tools for a fictional pharmacy chain. The dashboard shows how each county and pharmacy is doing. The simulator decides, day by day, what leaves the warehouse, for which pharmacy and on which route.',
      ro: 'Două unelte pentru o rețea fictivă de farmacii. Dashboardul arată cum merge fiecare județ și fiecare farmacie. Simulatorul decide, zi de zi, ce pleacă din depozit, spre ce farmacie și pe ce traseu.',
    },
    headlineMetric: '−95%',
    headlineMetricLabel: { en: 'Stock-outs against the baseline, in simulation', ro: 'Lipsuri de stoc față de metoda de bază, în simulare' },
    stack: ['Python', 'FastAPI', 'React', 'TypeScript', 'SQLite'],
    cover: {
      src: '/projects/farmacia-lumen/map.webp',
      size: [2400, 1500],
      exists: true,
      frame: 'browser',
      alt: {
        en: 'Dashboard with a map of Romania coloured by revenue per county, beside the totals for the whole country and the top five counties',
        ro: 'Dashboard cu harta României colorată după venitul fiecărui județ, lângă totalurile pe țară și primele cinci județe',
      },
      caption: {
        en: 'The whole network on one map. A click on a county opens its pharmacies. All data is synthetic.',
        ro: 'Toată rețeaua pe o hartă. Un clic pe un județ îi deschide farmaciile. Toate datele sunt sintetice.',
      },
    },
    gallery: [
      {
        src: '/projects/farmacia-lumen/charts.webp',
        size: [2400, 1500],
        exists: true,
        frame: 'browser',
        alt: {
          en: 'Charts page with revenue, profit, target and receipts, then revenue and margin month by month',
          ro: 'Pagina de grafice, cu venit, profit, target și bonuri, apoi venitul și marja lună de lună',
        },
        caption: {
          en: 'Every month against its target, for the country, a county or a single pharmacy.',
          ro: 'Fiecare lună față de target, pe toată țara, pe un județ sau pe o singură farmacie.',
        },
      },
      {
        src: '/projects/farmacia-lumen/stock.webp',
        size: [2400, 1500],
        exists: true,
        frame: 'browser',
        alt: {
          en: 'Analysis page listing, for each pharmacy, products that are missing, low, fine or overstocked, and how many days the stock lasts',
          ro: 'Pagina de analize, cu produsele lipsă, puține, suficiente sau în exces din fiecare farmacie și câte zile ține stocul',
        },
        caption: {
          en: 'Where goods are missing, where there are too many, and how long the stock lasts.',
          ro: 'Unde lipsește marfa, unde e prea multă și câte zile ține stocul.',
        },
      },
    ],
    metrics: [
      {
        label: { en: 'Empty shelves', ro: 'Rafturi goale' },
        value: '−95%',
        note: {
          en: '3,534 stock-outs instead of 70,994 with the baseline method, over 301 simulated days. The settings were tuned on the same days.',
          ro: '3.534 de lipsuri de stoc, față de 70.994 cu metoda de bază, în 301 zile simulate. Parametrii au fost reglați pe aceleași zile.',
        },
      },
      {
        label: { en: 'Distance driven', ro: 'Kilometri parcurși' },
        value: '−67%',
        note: { en: 'With no route longer than 1,050 km.', ro: 'Cu niciun traseu mai lung de 1.050 km.' },
      },
      {
        label: { en: 'Expired products', ro: 'Produse expirate' },
        value: '−90%',
        note: { en: 'The batches that expire first leave the warehouse first.', ro: 'Loturile care expiră primele pleacă primele din depozit.' },
      },
    ],
    chapters: [],
  },
]

export const milestones: Milestone[] = [
  {
    id: 'unibuc-krr-pml',
    year: 'Dec 2026',
    yearRo: 'dec. 2026',
    category: 'ai',
    title: 'MSc AI Foundations · First-Order Resolution (Prolog) & Speech Mask ML',
    titleRo: 'Bazele AI la master · Rezoluție de ordinul I (Prolog) și ML pentru Speech Mask',
    role: { en: 'University of Bucharest · MSc AI', ro: 'Universitatea din București · Master AI' },
    metric: 'From scratch',
    metricRo: 'De la zero',
    summary: {
      en: 'Implemented a DCG parser, First-Order Logic Resolution prover (given-clause loop, factoring, subsumption), and Davis–Putnam solver in SWI-Prolog; trained CNN and residual networks from scratch, with k-NN and logistic regression as baselines, for the UniBuc Speech Mask Kaggle competition.',
      ro: 'Am implementat parser DCG, prover de rezoluție în logica de ordinul I și solver Davis–Putnam în SWI-Prolog, plus rețele CNN și reziduale antrenate de la zero, cu k-NN și regresie logistică drept referință, pentru competiția Kaggle UniBuc Speech Mask.',
    },
    tags: ['SWI-Prolog', 'FOL Resolution', 'PyTorch Audio', 'Kaggle'],
  },
  {
    id: 'this-site',
    year: '2026',
    category: 'product',
    title: 'This website',
    titleRo: 'Site-ul acesta',
    role: { en: 'Design & development', ro: 'Design și dezvoltare' },
    metric: '3D, in the browser',
    metricRo: '3D, în browser',
    summary: {
      en: 'The mountain trail on the About page is a 3D scene drawn live, with still pictures for devices that cannot run it. The company search in the lab above also runs entirely in your browser.',
      ro: 'Traseul montan din pagina Despre este o scenă 3D desenată pe loc, cu imagini statice pentru dispozitivele care nu o pot rula. Și căutarea de companii din laboratorul de mai sus rulează în întregime în browser.',
    },
    tags: ['Next.js', 'three.js'],
  },
  {
    id: 'infoworld',
    year: 'Oct – Dec 2025',
    yearRo: 'oct. – dec. 2025',
    category: 'ai',
    title: 'InfoWorld · Software Engineering Intern',
    role: { en: 'ML & Software Engineering Intern (Remote)', ro: 'Intern ML & Software Engineering (Remote)' },
    metric: 'Ensemble models',
    metricRo: 'Modele ensemble',
    summary: {
      en: 'Built ensemble ML models (Random Forest, Gradient Boosting, Stacking Regressors) for house price prediction, with systematic EDA and feature engineering.',
      ro: 'Am construit modele ensemble (Random Forest, Gradient Boosting, Stacking Regressors) pentru predicția prețurilor imobiliare, cu EDA și feature engineering sistematic.',
    },
    tags: ['Python', 'scikit-learn', 'Stacking Ensembles', 'EDA'],
  },
  {
    id: 'romania-fara-dosar',
    year: '2024',
    category: 'product',
    title: 'Hackathon „România fără dosar”',
    role: { en: 'Team Leader & UI Developer', ro: 'Team Leader & UI Developer' },
    metric: '5th place',
    metricRo: 'Locul 5',
    summary: {
      en: 'Led a student team to 5th place building an intelligent virtual assistant designed to help citizens navigate Romanian public-sector procedures without paperwork friction.',
      ro: 'Am coordonat echipa până pe locul 5 construind un asistent virtual inteligent care ajută cetățenii să se descurce cu procedurile administrative, fără birocrație.',
    },
    tags: ['Team Leadership', 'UI / UX', 'Public Services AI'],
  },
]

// Projects written in this file. The ones added from the admin panel are stored in
// data/projects.json and follow the same template.
export const builtInProjects = builtIn.map(({ slug, name }) => ({ slug, name }))

export const projects: Project[] = [...builtIn, ...(addedProjects as Project[])]

export function getProjectBySlug(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug)
}
