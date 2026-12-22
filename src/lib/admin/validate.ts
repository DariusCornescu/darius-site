// Checks everything the admin panel sends before it is written to the content files.
// The browser form is only a convenience: the server rebuilds each record from scratch here.
import type { Project, ProjectContribution, ProjectMediaItem, ProjectMetric, ReelCard, ReelEntry } from '@/content'
import type { Localized } from '@/i18n/types'
import { isVisible } from '../../content/ring.ts'

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

const GROUPS = ['work', 'next', 'about'] as const
const ARTS = ['medos', 'asmm', 'listmanager', 'dermalens', 'intent'] as const
const CATEGORIES = ['production', 'ai', 'product'] as const
const FRAMES = ['browser', 'phone', 'figure'] as const
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

// The fewest cards a visitor may see, and the most entries the list may hold.
export const MIN_RING_CARDS = 8
export const MAX_RING_CARDS = 16

class Invalid extends Error {}
const fail = (message: string): never => {
  throw new Invalid(message)
}

function text(value: unknown, field: string, max: number, required = true): string {
  if (value === undefined || value === null || value === '') {
    if (required) fail(`${field} is required`)
    return ''
  }
  if (typeof value !== 'string') fail(`${field} must be text`)
  // Control characters have no place in these texts, and a line break would only show as a space.
  const trimmed = (value as string).replace(/\p{Cc}+/gu, ' ').trim()
  if (required && !trimmed) fail(`${field} is required`)
  if (trimmed.length > max) fail(`${field} is longer than ${max} characters`)
  return trimmed
}

function localized(value: unknown, field: string, max: number): Localized<string> {
  const record = (value ?? {}) as Record<string, unknown>
  const en = text(record.en, `${field} (EN)`, max)
  // Romanian falls back to English so a card can be published before it is translated.
  const ro = text(record.ro, `${field} (RO)`, max, false) || en
  return { en, ro }
}

function oneOf<T extends string>(value: unknown, options: readonly T[], field: string): T {
  if (!options.includes(value as T)) fail(`${field} must be one of: ${options.join(', ')}`)
  return value as T
}

function slug(value: unknown, field: string): string {
  const id = text(value, field, 48)
  if (!SLUG.test(id)) fail(`${field} may only use lowercase letters, digits and dashes`)
  return id
}

// Browsers read "/\\host" and "/<tab>/host" as another site, so a page address must be plain.
const isSitePath = (value: string) => /^\/(?![/\\])[^\s\\]*$/.test(value)

const MEDIA_FILES = {
  image: { ending: /\.(?:jpe?g|png|webp|avif)$/i, hint: 'a JPEG, PNG, WebP or AVIF picture' },
  video: { ending: /\.(?:mp4|webm)$/i, hint: 'an MP4 or WebM clip' },
}
export type MediaKind = keyof typeof MEDIA_FILES

// A file of this site, or a file uploaded to the site's blob store. The ending is checked too:
// the image component stops the whole page on an address with a query, and shows no SVG.
export function isMediaSrc(value: string, kind?: MediaKind): boolean {
  const known = kind ? MEDIA_FILES[kind].ending.test(value) : Object.values(MEDIA_FILES).some(({ ending }) => ending.test(value))
  if (!known || /[?#]/.test(value)) return false
  if (value.startsWith('/')) return isSitePath(value) && !value.includes('..')
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname.endsWith('.public.blob.vercel-storage.com')
  } catch {
    return false
  }
}

function media(value: unknown, field: string, kind: MediaKind, required = true): string {
  const src = text(value, field, 400, required)
  if (src && !isMediaSrc(src, kind)) fail(`${field} must be ${MEDIA_FILES[kind].hint} of this site or an uploaded one`)
  return src
}

// A page of this site, or a full https address.
function link(value: unknown, field: string, required = true): string {
  const href = text(value, field, 400, required)
  if (!href) return ''
  if (isSitePath(href)) return href
  try {
    const url = new URL(href)
    if (href.startsWith('https://') && !/[\s\\]/.test(href) && !url.username && !url.password) return href
  } catch {
    /* handled below */
  }
  return fail(`${field} must start with / or https://`)
}

function reelEntry(raw: unknown, index: number, projectSlugs: string[]): ReelEntry {
  const at = `Card ${index + 1}`
  if (!raw || typeof raw !== 'object') fail(`${at} is not a card`)
  const entry = raw as Record<string, unknown>

  if ('slot' in entry) return { slot: slug(entry.slot, `${at} id`) }

  if ('project' in entry) {
    const project = slug(entry.project, `${at} project`)
    if (!projectSlugs.includes(project)) fail(`${at} points to a project that does not exist: ${project}`)
    const art = entry.art ? oneOf(entry.art, ARTS, `${at} drawing`) : undefined
    return { project, title: text(entry.title, `${at} title`, 28), ...(art ? { art } : {}), group: oneOf(entry.group, GROUPS, `${at} group`) }
  }

  const card: ReelCard = {
    id: slug(entry.id, `${at} id`),
    group: oneOf(entry.group, GROUPS, `${at} group`),
    kicker: localized(entry.kicker, `${at} kicker`, 24),
    title: localized(entry.title, `${at} title`, 28),
    label: localized(entry.label, `${at} label`, 70),
    pill: localized(entry.pill, `${at} pill`, 28),
  }
  const href = link(entry.href, `${at} link`, false)
  const image = media(entry.image, `${at} image`, 'image', false)
  const video = media(entry.video, `${at} clip`, 'video', false)
  if (href) card.href = href
  if (image) card.image = image
  if (video) {
    if (!image) fail(`${at} needs a cover image for its clip`)
    card.video = video
  }
  return card
}

export function validateReel(raw: unknown, projectSlugs: string[]): Result<ReelEntry[]> {
  try {
    if (!Array.isArray(raw)) fail('The ring must be a list of cards')
    const list = raw as unknown[]
    if (list.length > MAX_RING_CARDS) fail(`The ring holds at most ${MAX_RING_CARDS} cards`)
    const entries = list.map((entry, index) => reelEntry(entry, index, projectSlugs))
    const ids = entries.map((entry) => ('slot' in entry ? entry.slot : 'project' in entry ? entry.project : entry.id))
    const repeated = ids.find((id, index) => ids.indexOf(id) !== index)
    if (repeated) fail(`Two cards share the id "${repeated}"`)
    const seen = entries.filter(isVisible).length
    if (seen < MIN_RING_CARDS) {
      fail(`Visitors would see ${seen} cards and the ring needs ${MIN_RING_CARDS}. Empty slots and cards with no picture and no link are hidden`)
    }
    return { ok: true, value: entries }
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, error: error.message }
    throw error
  }
}

// The pages tell these apart by their text, so a repeated one would confuse the list.
function noRepeats(values: string[], what: string) {
  const repeated = values.find((value, index) => values.indexOf(value) !== index)
  if (repeated) fail(`${what} "${repeated}" appears twice`)
}

function mediaItem(raw: unknown, field: string): ProjectMediaItem {
  const item = (raw ?? {}) as Record<string, unknown>
  const caption = item.caption ? localized(item.caption, `${field} caption`, 160) : undefined
  return {
    src: media(item.src, `${field} file`, 'image'),
    exists: true,
    frame: oneOf(item.frame, FRAMES, `${field} frame`),
    alt: localized(item.alt, `${field} description`, 200),
    ...(caption ? { caption } : {}),
  }
}

function namedLink(raw: unknown, field: string): { label: string; href: string } | undefined {
  const value = (raw ?? {}) as Record<string, unknown>
  if (!value.href) return undefined
  const href = link(value.href, field)
  if (!href.startsWith('https://')) fail(`${field} must start with https://`)
  return { label: text(value.label, `${field} label`, 40, false) || new URL(href).hostname, href }
}

// Optional: a project without it shows its pitch and numbers on the Work card.
function contribution(raw: unknown, at: string): ProjectContribution | undefined {
  const value = (raw ?? {}) as Record<string, unknown>
  const line = (value.line ?? {}) as Record<string, unknown>
  const list = Array.isArray(value.parts) ? (value.parts as unknown[]) : []
  if (!line.en && !line.ro && list.length === 0) return undefined
  if (list.length < 1 || list.length > 4) fail(`${at} needs one to four areas under "My part"`)
  const parts = list.map((rawPart, i) => {
    const part = (rawPart ?? {}) as Record<string, unknown>
    return {
      area: localized(part.area, `${at} area ${i + 1}`, 20),
      text: localized(part.text, `${at} area ${i + 1} text`, 80),
    }
  })
  noRepeats(parts.map((part) => part.area.en), `${at}: the area`)
  return { line: localized(line, `${at} "My part" sentence`, 110), parts }
}

function project(raw: unknown, index: number): Project {
  const at = `Project ${index + 1}`
  if (!raw || typeof raw !== 'object') fail(`${at} is not a project`)
  const value = raw as Record<string, unknown>

  if (!Array.isArray(value.stack) || value.stack.length < 1 || value.stack.length > 4) fail(`${at} needs one to four tools`)
  const gallery = Array.isArray(value.gallery) ? value.gallery : []
  if (gallery.length > 6) fail(`${at} can show at most six more screens`)
  if (!Array.isArray(value.metrics) || value.metrics.length < 1 || value.metrics.length > 3) fail(`${at} needs one to three numbers`)

  const metrics: ProjectMetric[] = (value.metrics as unknown[]).map((rawMetric, i) => {
    const metric = (rawMetric ?? {}) as Record<string, unknown>
    const note = metric.note ? localized(metric.note, `${at} number ${i + 1} note`, 120) : undefined
    return {
      label: localized(metric.label, `${at} number ${i + 1} label`, 50),
      value: text(metric.value, `${at} number ${i + 1}`, 24),
      ...(note ? { note } : {}),
    }
  })
  const stack = (value.stack as unknown[]).map((tool, i) => text(tool, `${at} tool ${i + 1}`, 24))
  const cover = mediaItem(value.cover, `${at} cover`)
  const screens = gallery.map((item, i) => mediaItem(item, `${at} screen ${i + 2}`))
  noRepeats(stack, `${at}: the tool`)
  noRepeats(metrics.map((metric) => metric.label.en), `${at}: the number label`)
  noRepeats([cover, ...screens].map((shot) => shot.src), `${at}: the picture`)
  const mine = contribution(value.mine, at)
  const liveUrl = namedLink(value.liveUrl, `${at} live link`)
  const repoUrl = namedLink(value.repoUrl, `${at} GitHub link`)

  return {
    slug: slug(value.slug, `${at} slug`),
    name: text(value.name, `${at} name`, 40),
    category: oneOf(value.category, CATEGORIES, `${at} category`),
    year: text(value.year, `${at} year`, 24),
    status: localized(value.status, `${at} status`, 40),
    role: localized(value.role, `${at} role`, 60),
    ...(mine ? { mine } : {}),
    kicker: localized(value.kicker, `${at} kicker`, 80),
    pitch: localized(value.pitch, `${at} pitch`, 320),
    headlineMetric: text(value.headlineMetric, `${at} headline number`, 24),
    headlineMetricLabel: localized(value.headlineMetricLabel, `${at} headline label`, 80),
    stack,
    ...(liveUrl ? { liveUrl } : {}),
    ...(repoUrl ? { repoUrl } : {}),
    cover,
    gallery: screens,
    metrics,
    chapters: [],
  }
}

export function validateProjects(raw: unknown, reservedSlugs: string[]): Result<Project[]> {
  try {
    if (!Array.isArray(raw)) fail('Projects must be a list')
    const list = raw as unknown[]
    if (list.length > 30) fail('At most 30 added projects')
    const added = list.map(project)
    for (const [index, item] of added.entries()) {
      if (reservedSlugs.includes(item.slug)) fail(`The slug "${item.slug}" belongs to a built-in project`)
      if (added.findIndex((other) => other.slug === item.slug) !== index) fail(`Two projects share the slug "${item.slug}"`)
    }
    return { ok: true, value: added }
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, error: error.message }
    throw error
  }
}

const UPLOADS: Record<string, { extensions: string[]; maxBytes: number }> = {
  'image/jpeg': { extensions: ['jpg', 'jpeg'], maxBytes: 8 * 1024 * 1024 },
  'image/png': { extensions: ['png'], maxBytes: 8 * 1024 * 1024 },
  'image/webp': { extensions: ['webp'], maxBytes: 8 * 1024 * 1024 },
  'image/avif': { extensions: ['avif'], maxBytes: 8 * 1024 * 1024 },
  'video/mp4': { extensions: ['mp4'], maxBytes: 80 * 1024 * 1024 },
  'video/webm': { extensions: ['webm'], maxBytes: 80 * 1024 * 1024 },
}
export const uploadTypes = Object.keys(UPLOADS)
export const maxUploadBytes = (type: string) => UPLOADS[type]?.maxBytes ?? 0

// Lowercase letters, digits and single dashes: the only form an id, a page address or a file name takes.
export const slugify = (name: string, max = 48) =>
  name.normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, max).replace(/^-+|-+$/g, '')

// How many bytes from the start of a file `fileTypeOf` needs.
export const SNIFF_BYTES = 64

// The media type a file really has, read from its first bytes. A name and a declared type prove
// nothing: a page saved as .png, or a phone photo (HEIC) renamed to .jpg, is caught here.
export function fileTypeOf(head: Uint8Array): string | null {
  const ascii = String.fromCharCode(...head.subarray(0, SNIFF_BYTES))
  if (ascii.startsWith('\xff\xd8\xff')) return 'image/jpeg'
  if (ascii.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png'
  if (ascii.startsWith('RIFF') && ascii.startsWith('WEBP', 8)) return 'image/webp'
  if (ascii.startsWith('\x1aE\xdf\xa3')) return ascii.includes('webm') ? 'video/webm' : null
  if (!ascii.startsWith('ftyp', 4)) return null
  // MP4, AVIF, HEIC and QuickTime share one container and differ in the brands listed first.
  const size = (head[2] << 8) | head[3]
  const brands = ascii.slice(8, Math.min(size, SNIFF_BYTES))
  if (/avi[fs]/.test(brands)) return 'image/avif'
  return /^(?:qt  |hei|hev|mif1|msf1)/.test(brands) ? null : 'video/mp4'
}

// Why a file may not be uploaded, or null when its size and content are fine.
export function uploadProblem(type: string, size: number, head: Uint8Array): { status: 400 | 413 | 415; error: string } | null {
  const limit = maxUploadBytes(type)
  if (!size) return { status: 400, error: 'The file is empty' }
  if (size > limit) return { status: 413, error: `The file is larger than ${limit / 1024 / 1024} MB` }
  if (fileTypeOf(head) !== type) return { status: 415, error: `The file is not really ${type.split('/')[1].toUpperCase()}. Export it again in that format.` }
  return null
}

// Turns a file name chosen by the visitor into a safe one, or rejects it.
export function uploadName(name: string, type: string, stamp: string): Result<string> {
  const rule = UPLOADS[type]
  if (!rule) return { ok: false, error: 'Only JPEG, PNG, WebP, AVIF, MP4 and WebM files can be uploaded' }
  const dot = name.lastIndexOf('.')
  const extension = dot < 0 ? '' : name.slice(dot + 1).toLowerCase()
  if (!rule.extensions.includes(extension)) return { ok: false, error: `The file name must end in .${rule.extensions[0]}` }
  const base = slugify(name.slice(0, dot), 40) || 'file'
  return { ok: true, value: `${base}-${stamp}.${extension}` }
}

// The media type of a path the upload route may issue a token for, or null.
export function uploadTypeForPath(pathname: string): string | null {
  const match = /^uploads\/[a-z0-9]+(?:-[a-z0-9]+)*\.([a-z0-9]+)$/.exec(pathname)
  if (!match) return null
  return uploadTypes.find((type) => UPLOADS[type].extensions.includes(match[1])) ?? null
}
