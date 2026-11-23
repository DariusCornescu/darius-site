import type { Project } from './types'

export const dermalens: Project = {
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
}
