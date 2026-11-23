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
