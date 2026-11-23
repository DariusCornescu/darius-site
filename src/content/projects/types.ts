export type ProjectChapter = { title: string; body: string }

// A measured result, written like a line on a results sheet: say what was
// measured, the number, what it was before, and how it was measured.
export type ProjectMetric = { label: string; value: string; baseline?: string; method?: string }

// How a project's images are framed: web apps in a browser window, mobile
// apps in a phone, research in a plain figure with a caption.
export type Medium = 'web' | 'mobile' | 'research'
export type Frame = 'browser' | 'phone' | 'figure'

// One image. `src` is a path under public/, e.g. '/projects/listmanager/cover.png'.
// Until the file exists the site shows a labelled placeholder in its place,
// so `alt` doubles as the note of what the screenshot should show.
export type Media = {
  src: string
  alt: string
  caption?: string
  frame?: Frame // defaults to the project's medium
  wide?: boolean // takes the full width of the gallery instead of half
}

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
  medium: Medium
  cover: Media // the large image on the homepage card and at the top of the story
  gallery: Media[] // shown between the chapters, in order, then the rest at the end
  chapters: ProjectChapter[]
  link?: { label: string; href: string }
  result?: string // the one headline number, shown on the project card
  metrics?: ProjectMetric[] // TODO add real, sourced numbers for the projects that have none yet
}

// What a page receives: the same project, with each image marked as present
// in public/ or still missing. Filled in on the server by `withMediaStatus`.
export type PlacedMedia = Media & { exists: boolean }
export type ProjectWithMedia = Omit<Project, 'cover' | 'gallery'> & { cover: PlacedMedia; gallery: PlacedMedia[] }
