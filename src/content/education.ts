// Education, newest first. Shown on the About page as a results-style timeline.

export type Degree = {
  years: string
  degree: string
  field: string
  institution: string
  faculty: string
  city: string
  current?: boolean
  thesis?: { title: string; summary: string; project?: string } // project = slug of the related project page
}

export const education: Degree[] = [
  {
    years: '2026 – 2028',
    degree: 'MSc',
    field: 'Artificial Intelligence',
    institution: 'University of Bucharest',
    faculty: 'Faculty of Mathematics and Computer Science',
    city: 'București',
    current: true,
    thesis: {
      title: 'DermaLens 2.0', // TODO the official thesis title, once registered
      summary: 'Combines several segmentation and classification methods into one system, so that skin-lesion triage is more reliable than any single model on its own.',
      project: 'dermalens',
    },
  },
  {
    years: '2023 – 2026',
    degree: 'BSc',
    field: 'Artificial Intelligence',
    institution: 'Babeș-Bolyai University',
    faculty: 'Faculty of Mathematics and Computer Science',
    city: 'Cluj-Napoca',
    thesis: {
      title: 'DermaLens', // TODO the exact title of the bachelor thesis
      summary: 'An end-to-end, explainable deep-learning platform for skin-lesion classification and transparent AI-assisted triage.',
    },
  },
]
