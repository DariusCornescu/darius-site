import type { Localized } from '@/i18n/types'

export type RoadmapStage = 'done' | 'next' | 'goal'

export type RoadmapStep = {
  stage?: RoadmapStage
  text: Localized<string>
}

export type RoadmapTrack = {
  id: string
  horizon: string
  status: Localized<string>
  title: Localized<string>
  summary: Localized<string>
  milestones: RoadmapStep[]
  /** Slug of the project on /work this direction grows out of. */
  project?: string
}

export const roadmapTracks: RoadmapTrack[] = [
  {
    id: 'dermalens-2',
    horizon: '2026 – 2028',
    status: { en: 'Active MSc research', ro: 'Cercetare activă de master' },
    title: {
      en: 'DermaLens 2.0 and my MSc thesis',
      ro: 'DermaLens 2.0 și disertația',
    },
    summary: {
      en: 'Building on my BSc thesis (73.5% accuracy across 60 controlled runs) toward a segmentation-aware, calibrated dermatology triage system targeting ≥85% accuracy on a strictly leakage-free lesion-level split.',
      ro: 'Pornesc de la lucrarea de licență (acuratețe de 73,5%, 60 de rulări controlate) și construiesc un sistem calibrat de triaj dermatologic, ghidat de segmentare. Ținta: cel puțin 85% acuratețe, cu împărțire pe leziuni, fără data leakage.',
    },
    milestones: [
      {
        stage: 'done',
        text: {
          en: '3-network segmentation ensemble (U-Net + SegFormer-B2 + DeepLabV3+ with TTA) reaching 0.904 internal IoU and 0.777 thresholded Jaccard on ISIC 2018 at native resolution',
          ro: 'Ansamblu de segmentare din 3 rețele (U-Net + SegFormer-B2 + DeepLabV3+ cu TTA), cu 0,904 IoU intern și 0,777 thresholded Jaccard pe ISIC 2018, la rezoluție nativă',
        },
      },
      {
        stage: 'next',
        text: {
          en: 'Mask-guided lesion cropping to eliminate border and ruler shortcuts and shrink the HAM10000 → BCN20000 domain gap',
          ro: 'Crop ghidat de măști, pentru a elimina artefactele (margini, rigle) și a reduce diferența de domeniu HAM10000 → BCN20000',
        },
      },
      {
        stage: 'next',
        text: {
          en: 'ConvNeXt + Swin / DINOv2 + clinical metadata fusion, mask-guided Curriculum by Masking (CBM) and LeRaC',
          ro: 'Fuziune ConvNeXt + Swin / DINOv2 + metadate clinice, Curriculum by Masking (CBM) ghidat de mască și LeRaC',
        },
      },
      {
        stage: 'goal',
        text: {
          en: 'Distill the ensemble into one fast serving model and publish the results alongside the MSc thesis',
          ro: 'Distilarea ansamblului într-un singur model rapid pentru producție și publicarea rezultatelor odată cu disertația',
        },
      },
    ],
    project: 'dermalens',
  },
  {
    id: 'agentic-systems',
    horizon: '2026 →',
    status: { en: 'Production direction', ro: 'Direcție de producție' },
    title: {
      en: 'AI decisions people can check',
      ro: 'Decizii AI pe care le putem verifica',
    },
    summary: {
      en: 'Moving beyond chatbots toward software where AI agents handle structured execution, humans own high-stakes decisions, and every action leaves an auditable trail.',
      ro: 'Dincolo de chatbot-uri simple: software în care agenții AI execută sarcini structurate, oamenii iau deciziile critice, iar fiecare pas rămâne auditabil.',
    },
    milestones: [
      {
        text: {
          en: 'Deterministic guardrails around probabilistic models in regulated domains (healthcare, legal, operations)',
          ro: 'Reguli deterministe în jurul modelelor probabilistice în domenii reglementate (medicină, juridic, operațiuni)',
        },
      },
      {
        text: {
          en: 'Clear human decision checkpoints instead of silent automation failures',
          ro: 'Puncte explicite de decizie umană, în locul automatizărilor care greșesc tăcut',
        },
      },
      {
        text: {
          en: 'Measuring real system outcomes: accuracy, latency, cost per query and rework',
          ro: 'Măsurare pe rezultate reale: acuratețe, latență, cost per interogare și rată de corecție',
        },
      },
    ],
  },
  {
    id: 'open-directions',
    // Language-neutral on purpose: the horizon is not translated.
    horizon: '2026 →',
    status: { en: 'Open to exploring', ro: 'Deschis la explorare' },
    title: {
      en: 'My next team',
      ro: 'Următoarea mea echipă',
    },
    summary: {
      en: 'I’m still early in my career and intentionally exploring what fits best. What matters most to me is the quality of the problem and the people I build with.',
      ro: 'Sunt la început de drum și explorez intenționat ce mi se potrivește cel mai bine. Cel mai mult contează calitatea problemei și echipa cu care construiesc.',
    },
    milestones: [
      {
        text: {
          en: 'AI / Applied ML Engineering roles working alongside senior engineers on production retrieval, agents or vision',
          ro: 'Roluri de AI / Applied ML Engineer, alături de ingineri seniori, pe RAG, sisteme agentice sau computer vision în producție',
        },
      },
      {
        text: {
          en: 'High-ownership product builds where speed and correctness both matter',
          ro: 'Construcție de produse cu ownership real, unde contează și viteza, și corectitudinea',
        },
      },
      {
        text: {
          en: 'Applied research collaborations in medical imaging, trustworthy AI or evaluation benchmarks',
          ro: 'Colaborări de cercetare aplicată în imagistică medicală, AI de încredere sau benchmark-uri de evaluare',
        },
      },
    ],
  },
]
