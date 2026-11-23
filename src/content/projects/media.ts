import 'server-only'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { Media, PlacedMedia, Project, ProjectWithMedia } from './types'

// Checks, at build time, which of a project's images are actually in public/.
// Missing ones render as placeholders, so the site can ship before every
// screenshot exists. Only call this from server code (pages, layouts).
const place = (media: Media): PlacedMedia => ({ ...media, exists: existsSync(join(process.cwd(), 'public', media.src)) })

export function withMediaStatus(project: Project): ProjectWithMedia {
  return { ...project, cover: place(project.cover), gallery: project.gallery.map(place) }
}
