'use client'

import { upload } from '@vercel/blob/client'
import { Fragment, createContext, useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import type { MediaFrame, Project, ProjectCategory, ProjectMediaItem, ReelArtName, ReelCard, ReelEntry, ReelGroup } from '@/content'
import { isVisible } from '@/content/ring'
import type { Localized } from '@/i18n/types'
import {
  MAX_RING_CARDS, MIN_RING_CARDS, SNIFF_BYTES, slugify, uploadName, uploadProblem, uploadTypes, type MediaKind,
} from '@/lib/admin/validate'
import styles from './Admin.module.css'

type Session = { auth: 'github' | 'local' | 'off'; login: string | null; store?: 'github' | 'files' | 'off'; uploads?: 'blob' | 'files' | 'off' }
type BuiltIn = { slug: string; name: string }
type Tab = 'reel' | 'projects'
type Notice = { tone: 'ok' | 'error'; text: string; undo?: () => void; signIn?: boolean } | null
type Content = { reel: ReelEntry[]; projects: Project[] }
// Rows keep a key of their own, so an upload that ends after the list was reordered still lands on its card.
type Keyed<T> = { key: string; value: T }
type Work = { reel: Keyed<ReelEntry>[]; projects: Keyed<Project>[] }

const GROUPS: { value: ReelGroup; label: string }[] = [
  { value: 'work', label: 'Work' }, { value: 'next', label: 'Next' }, { value: 'about', label: 'About' },
]
const CATEGORIES: { value: ProjectCategory; label: string }[] = [
  { value: 'production', label: 'Production' }, { value: 'ai', label: 'AI' }, { value: 'product', label: 'Product' },
]
const FRAMES: { value: MediaFrame; label: string }[] = [
  { value: 'browser', label: 'Browser window' }, { value: 'phone', label: 'Phone' }, { value: 'figure', label: 'Plain figure' },
]
const ARTS: ReelArtName[] = ['medos', 'asmm', 'listmanager', 'dermalens', 'intent']
const TABS: { id: Tab; label: string }[] = [{ id: 'reel', label: 'Homepage ring' }, { id: 'projects', label: 'Projects' }]
const accepts = (kind: MediaKind) => uploadTypes.filter((type) => type.startsWith(`${kind}/`)).join(',')
const MULTIPART_FROM = 8 * 1024 * 1024
const DRAFT = 'admin-draft'

const both = (en = '', ro = ''): Localized<string> => ({ en, ro })
const stamp = () => Date.now().toString(36)
const keyed = <T,>(values: T[]): Keyed<T>[] => values.map((value) => ({ key: crypto.randomUUID(), value }))
const plain = <T,>(rows: Keyed<T>[]): T[] => rows.map((row) => row.value)
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const words = (problem: unknown, fallback: string) => (problem instanceof Error ? problem.message : fallback)
// After the next paint, because the element may not be on the page yet.
const focusSoon = (selector: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus())

class RefusedError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init).catch(() => {
    throw new Error('The server did not answer. Check the connection and try again.')
  })
  const body = (await response.json().catch(() => ({}))) as T & { error?: string }
  if (!response.ok) throw new RefusedError(body.error ?? `The server answered ${response.status}`, response.status)
  return body
}

async function sendFile(file: File, mode: Session['uploads'], onProgress: (percent: number) => void): Promise<string> {
  const named = uploadName(file.name, file.type, stamp())
  if (!named.ok) throw new Error(named.error)
  const problem = uploadProblem(file.type, file.size, new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer()))
  if (problem) throw new Error(problem.error)

  if (mode === 'blob') {
    try {
      const blob = await upload(`uploads/${named.value}`, file, {
        access: 'public', handleUploadUrl: '/api/admin/upload', multipart: file.size > MULTIPART_FROM,
        onUploadProgress: ({ percentage }) => onProgress(Math.round(percentage)),
      })
      return blob.url
    } catch {
      // The store's client hides why it was refused.
      throw new Error('The upload did not go through. Check the connection and that you are still signed in, then try again.')
    }
  }
  if (mode !== 'files') throw new Error('Uploads are not set up. See docs/ADMIN.md.')
  const { url } = await api<{ url: string }>(`/api/admin/upload?name=${encodeURIComponent(file.name)}`, {
    method: 'PUT', headers: { 'Content-Type': file.type }, body: file,
  })
  return url
}

function readDraft(): (Content & { base: Content }) | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT) ?? 'null')
    return Array.isArray(draft?.reel) && Array.isArray(draft?.projects) ? draft : null
  } catch {
    return null
  }
}

function keepDraft(draft: (Content & { base: Content }) | null) {
  try {
    if (draft) sessionStorage.setItem(DRAFT, JSON.stringify(draft))
    else sessionStorage.removeItem(DRAFT)
  } catch {
    // Storage can be blocked or full. Leaving with unsaved changes still asks first.
  }
}

const Uploads = createContext<{ mode: Session['uploads']; running: number; track: (by: 1 | -1) => void; report: (problem: string) => void }>({
  mode: 'off', running: 0, track: () => {}, report: () => {},
})
const RowName = createContext('')

function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string, hintId?: string) => ReactNode }) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {children(id, hintId)}
      {hint && <small id={hintId}>{hint}</small>}
    </div>
  )
}

// `code` marks addresses and ids, which a phone keyboard must not capitalise or correct.
function Text({ label, hint, value, onChange, max, area, code, placeholder }: {
  label: string; hint?: string; value: string; onChange: (value: string) => void; max?: number; area?: boolean; code?: boolean; placeholder?: string
}) {
  return (
    <Field label={label} hint={hint}>
      {(id, hintId) => {
        const shared = { id, value, placeholder, maxLength: max, 'aria-describedby': hintId }
        return area
          ? <textarea {...shared} rows={3} onChange={(e) => onChange(e.target.value)} />
          : (
            <input
              {...shared} type="text" onChange={(e) => onChange(e.target.value)}
              {...(code ? { autoCapitalize: 'none', autoCorrect: 'off', autoComplete: 'off', spellCheck: false } : {})}
            />
          )
      }}
    </Field>
  )
}

// One text in both languages. Romanian left empty is saved as the English text, shown here as the placeholder.
function Pair({ label, value, onChange, max, area }: {
  label: string; value: Localized<string>; onChange: (value: Localized<string>) => void; max?: number; area?: boolean
}) {
  return (
    <div className={styles.pair}>
      <Text label={`${label} (EN)`} value={value.en} max={max} area={area} onChange={(en) => onChange({ ...value, en })} />
      <Text label={`${label} (RO)`} value={value.ro} max={max} area={area} placeholder={value.en} onChange={(ro) => onChange({ ...value, ro })} />
    </div>
  )
}

function Choice<T extends string>({ label, hint, value, options, onChange }: {
  label: string; hint?: string; value: T; options: readonly { value: T; label: string; disabled?: boolean }[]; onChange: (value: T) => void
}) {
  return (
    <Field label={label} hint={hint}>
      {(id, hintId) => (
        <select id={id} value={value} aria-describedby={hintId} onChange={(e) => onChange(e.target.value as T)}>
          {options.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
        </select>
      )}
    </Field>
  )
}

// Keeps what was typed: rebuilding the text from the list would put a deleted comma straight back.
function Tools({ stack, onChange }: { stack: string[]; onChange: (stack: string[]) => void }) {
  const [text, setText] = useState(stack.join(', '))
  return (
    <Text
      label="Tools" hint="One to four, separated by commas. They sit in one row on the card." value={text}
      onChange={(next) => { setText(next); onChange(next.split(',').map((tool) => tool.trim()).filter(Boolean)) }}
    />
  )
}

function Preview({ src, kind }: { src: string; kind: MediaKind }) {
  const [broken, setBroken] = useState(false)
  if (broken) return <p className={styles.error}>Nothing could be loaded from this address.</p>
  // Plain elements: a preview must also work for a file that the image optimizer has not seen yet.
  return kind === 'image'
    // eslint-disable-next-line @next/next/no-img-element
    ? <img className={styles.preview} src={src} alt="" onError={() => setBroken(true)} />
    : <video className={styles.preview} src={src} muted controls playsInline preload="metadata" onError={() => setBroken(true)} />
}

// A file of the site: paste its address or upload it.
function MediaField({ label, hint, value, onChange, kind }: {
  label: string; hint?: string; value: string; onChange: (value: string) => void; kind: MediaKind
}) {
  const { mode, track, report } = useContext(Uploads)
  const row = useContext(RowName)
  const shown = useRef(false)
  const [busy, setBusy] = useState(false)
  const [percent, setPercent] = useState(0)
  const [error, setError] = useState('')
  useEffect(() => {
    shown.current = true
    return () => { shown.current = false }
  }, [])
  const pickFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setPercent(0)
    setError('')
    track(1)
    try {
      onChange(await sendFile(file, mode, setPercent))
    } catch (problem) {
      const text = words(problem, 'The upload failed')
      setError(text)
      // The row may have been closed in the meantime, and this field with it.
      if (!shown.current) report(`${row}, ${label.toLowerCase()}: ${text}`)
    } finally {
      setBusy(false)
      track(-1)
    }
  }
  return (
    <Field label={label} hint={hint}>
      {(id, hintId) => (
        <>
          <div className={styles.media}>
            <input
              id={id} type="text" value={value} placeholder="/uploads/file" aria-describedby={hintId}
              autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} onChange={(e) => onChange(e.target.value)}
            />
            {mode !== 'off' && (
              <label className={styles.button} aria-disabled={busy}>
                {busy ? `Uploading${percent ? ` ${percent}%` : '…'}` : 'Upload'}
                <input
                  type="file"
                  className={styles.file}
                  aria-label={`Upload: ${label}`}
                  accept={accepts(kind)}
                  disabled={busy}
                  onChange={(e) => { void pickFile(e.target.files?.[0]); e.target.value = '' }}
                />
              </label>
            )}
          </div>
          {value && <Preview key={value} src={value} kind={kind} />}
          {error && <p className={styles.error} role="alert">{error}</p>}
        </>
      )}
    </Field>
  )
}

type RowControls = { open: boolean; onToggle: () => void; onMove?: (by: number) => void; onRemove: () => void }

function Row({ id, index, count, kind, title, open, onToggle, onMove, onRemove, children }: RowControls & {
  id: string; index: number; count: number; kind: string; title: string; children: ReactNode
}) {
  const name = title.trim() || 'Untitled'
  // Marked as unavailable rather than disabled, so the keyboard stays on the button at either end.
  const move = (by: number, label: string, arrow: string) => {
    const stuck = index + by < 0 || index + by >= count
    return <button type="button" aria-disabled={stuck} onClick={() => { if (!stuck) onMove?.(by) }} aria-label={`Move ${name} ${label}`}>{arrow}</button>
  }
  return (
    <li className={styles.row}>
      <div className={styles.rowHead}>
        <span className={styles.position}>{String(index + 1).padStart(2, '0')}</span>
        <strong>{name}</strong>
        <span className={styles.kind}>{kind}</span>
        <span className={styles.rowActions}>
          {onMove && count > 1 && move(-1, 'earlier', '↑')}
          {onMove && count > 1 && move(1, 'later', '↓')}
          <button type="button" id={`edit-${id}`} aria-expanded={open} aria-label={`${open ? 'Close' : 'Edit'} ${name}`} onClick={onToggle}>{open ? 'Close' : 'Edit'}</button>
          <button type="button" onClick={onRemove} aria-label={`Remove ${name}`}>Remove</button>
        </span>
      </div>
      {open && <div id={`form-${id}`} className={styles.form}><RowName.Provider value={name}>{children}</RowName.Provider></div>}
    </li>
  )
}

const cardTitle = (entry: ReelEntry) => ('slot' in entry ? 'Empty slot' : 'project' in entry ? entry.title : entry.title.en)

type EditorProps<T> = {
  rows: Keyed<T>[]
  controls: (row: Keyed<T>, title: string) => RowControls
  patch: (key: string, change: (value: T) => T) => void
  add: (value: T) => void
}

function RingEditor({ rows, controls, patch, add, projects }: EditorProps<ReelEntry> & { projects: (BuiltIn & { saved: boolean })[] }) {
  const { running } = useContext(Uploads)
  const card = (prefix: string, kicker: Localized<string>): ReelCard => ({
    id: `${prefix}-${stamp()}`, group: 'about', kicker, title: both(), label: both(), pill: both(), href: '', image: '', video: '',
  })
  const projectCard = ({ slug, name }: BuiltIn): ReelEntry => {
    const art = ARTS.find((drawing) => slug.startsWith(drawing))
    return { project: slug, title: name.slice(0, 28), ...(art ? { art } : {}), group: 'work' }
  }
  const full = rows.length >= MAX_RING_CARDS
  const visible = rows.filter(({ value }) => isVisible(value)).length
  const missing = MIN_RING_CARDS - visible
  const onRing = rows.flatMap(({ value }) => ('project' in value ? value.project : []))
  const unused = projects.find((project) => !onRing.includes(project.slug))

  return (
    <>
      <p className={styles.note}>
        The ring holds up to {MAX_RING_CARDS} cards, in this order. Visitors see {visible} of the {rows.length} here
        {missing > 0 ? `, so it needs ${missing} more before it can be saved` : ''}. An empty slot, or a card with no picture and no link, stays hidden.
        A clip is an uploaded video over a cover image; a link to TikTok, YouTube or an article opens in a new tab.
      </p>
      <ol className={styles.list}>
        {rows.map((row, index) => {
          const { key, value: entry } = row
          const shared = { ...controls(row, cardTitle(entry)), id: key, index, count: rows.length, title: cardTitle(entry) }
          if ('slot' in entry) {
            return (
              <Row key={key} {...shared} kind="Hidden">
                <Text label="Id" code hint="Hidden from visitors until you replace it with a clip or a photo. Lowercase letters, digits and dashes." max={48} value={entry.slot} onChange={(slot) => patch(key, () => ({ slot }))} />
              </Row>
            )
          }
          if ('project' in entry) {
            const set = (change: Partial<typeof entry>) => patch(key, (old) => ({ ...old, ...change }) as ReelEntry)
            const known = projects.some((project) => project.slug === entry.project)
            return (
              <Row key={key} {...shared} kind="Project">
                <div className={styles.pair}>
                  <Choice
                    label="Project"
                    value={entry.project}
                    options={[
                      ...(known ? [] : [{ value: entry.project, label: `${entry.project} (removed)` }]),
                      ...projects.map(({ slug, name, saved }) => ({
                        value: slug, label: saved ? name : `${name} (save the project first)`,
                        disabled: slug !== entry.project && (!saved || onRing.includes(slug)),
                      })),
                    ]}
                    onChange={(slug) => {
                      const next = projects.find((project) => project.slug === slug)
                      // The title and the drawing belong to the project that was picked before.
                      if (next) patch(key, () => ({ ...projectCard(next), group: entry.group }) as ReelEntry)
                    }}
                  />
                  <Text label="Title on the card" max={28} value={entry.title} onChange={(title) => set({ title })} />
                </div>
                <div className={styles.pair}>
                  <Choice label="Highlighted with" hint="The homepage link that lights this card up" value={entry.group} options={GROUPS} onChange={(group) => set({ group })} />
                  <Choice
                    label="Picture"
                    value={entry.art ?? ''}
                    options={[{ value: '', label: 'Project cover' }, ...ARTS.map((art) => ({ value: art, label: `Drawing: ${art}` }))]}
                    onChange={(art) => patch(key, () => ({ project: entry.project, title: entry.title, ...(art ? { art: art as ReelArtName } : {}), group: entry.group }))}
                  />
                </div>
              </Row>
            )
          }
          const set = (change: Partial<ReelCard>) => patch(key, (old) => ({ ...old, ...change }) as ReelEntry)
          return (
            <Row key={key} {...shared} kind={entry.video ? 'Clip' : entry.kicker.en || 'Card'}>
              <Pair label="Kicker" max={24} value={entry.kicker} onChange={(kicker) => set({ kicker })} />
              <Pair label="Title" max={28} value={entry.title} onChange={(title) => set({ title })} />
              <Pair label="Line shown on hover" max={70} value={entry.label} onChange={(label) => set({ label })} />
              <Pair label="Pill" max={28} value={entry.pill} onChange={(pill) => set({ pill })} />
              <Text label="Link" code hint="A page of this site (/about) or a full https:// address. Leave empty for no link." max={400} value={entry.href ?? ''} onChange={(href) => set({ href })} />
              <MediaField label="Cover image" hint="JPEG, PNG, WebP or AVIF, up to 8 MB. A clip needs one." kind="image" value={entry.image ?? ''} onChange={(image) => set({ image })} />
              <MediaField label="Clip" hint="MP4 or WebM, up to 80 MB. Plays muted while the card is hovered." kind="video" value={entry.video ?? ''} onChange={(video) => set({ video })} />
              <div className={styles.pair}>
                <Choice label="Highlighted with" hint="The homepage link that lights this card up" value={entry.group} options={GROUPS} onChange={(group) => set({ group })} />
                <Text label="Id" code hint="Lowercase letters, digits and dashes" max={48} value={entry.id} onChange={(id) => set({ id })} />
              </div>
            </Row>
          )
        })}
      </ol>
      <div className={styles.adders}>
        <span>Add</span>
        <button type="button" disabled={full} onClick={() => add(card('clip', both('Clip', 'Clip')))}>Clip</button>
        <button type="button" disabled={full} onClick={() => add(card('article', both('Article', 'Articol')))}>Article</button>
        <button type="button" disabled={full} onClick={() => add(card('photo', both('Photo', 'Foto')))}>Photo</button>
        <button type="button" disabled={full || !unused?.saved} onClick={() => { if (unused) add(projectCard(unused)) }}>Project</button>
        <button type="button" disabled={full} onClick={() => add({ slot: `slot-${stamp()}` })}>Empty slot</button>
        <small>
          {full ? 'The ring is full. Remove a card to add another.' : !unused ? 'Every project is already on the ring.' : !unused.saved ? 'Save the new project before adding it here.' : ''}
          {running > 0 && ' An upload is running.'}
        </small>
      </div>
    </>
  )
}

const blankShot = (): ProjectMediaItem => ({ src: '', exists: true, frame: 'browser', alt: both() })
const blankProject = (): Project => ({
  slug: '', name: '', category: 'product', year: String(new Date().getFullYear()), status: both(), role: both(), kicker: both(), pitch: both(),
  headlineMetric: '', headlineMetricLabel: both(), stack: [], liveUrl: { label: '', href: '' }, repoUrl: { label: 'GitHub', href: '' },
  cover: blankShot(), gallery: [], metrics: [{ label: both(), value: '' }], chapters: [],
})

function ShotFields({ label, shot, onChange }: { label: string; shot: ProjectMediaItem; onChange: (change: Partial<ProjectMediaItem>) => void }) {
  return (
    <>
      <MediaField label={label} kind="image" value={shot.src} onChange={(src) => onChange({ src })} />
      <Choice label="Frame" value={shot.frame} options={FRAMES} onChange={(frame) => onChange({ frame })} />
      <Pair label="What the picture shows" max={200} value={shot.alt} onChange={(alt) => onChange({ alt })} />
    </>
  )
}

const changeAt = <T,>(list: T[], at: number, change: Partial<T>) => list.map((item, i) => (i === at ? { ...item, ...change } : item))

function ProjectsEditor({ rows, controls, patch, add, builtIn, savedSlugs }: EditorProps<Project> & { builtIn: BuiltIn[]; savedSlugs: string[] }) {
  const { running } = useContext(Uploads)
  return (
    <>
      <p className={styles.note}>
        Projects added here follow the same template as the built-in ones ({builtIn.map((p) => p.name).join(', ')}), which are edited in code.
        A saved project gets its own page and appears on the Work page; put it on the homepage from the ring tab.
      </p>
      {rows.length ? (
        <ol className={styles.list}>
          {rows.map((row, index) => {
            const { key, value: project } = row
            const set = (change: Partial<Project>) => patch(key, (old) => ({ ...old, ...change }))
            const isSaved = savedSlugs.includes(project.slug)
            const mine = project.mine ?? { line: both(), parts: [] }
            const setMine = (change: Partial<typeof mine>) => set({ mine: { ...mine, ...change } })
            return (
              <Row
                key={key} {...controls(row, project.name)} id={key} index={index} count={rows.length} title={project.name}
                kind={CATEGORIES.find((category) => category.value === project.category)?.label ?? project.category}
              >
                <div className={styles.pair}>
                  <Text
                    label="Name" max={40} value={project.name}
                    // The address follows the name until it is changed by hand or the page exists.
                    onChange={(name) => set({ name, ...(!isSaved && project.slug === slugify(project.name) ? { slug: slugify(name) } : {}) })}
                  />
                  <Text
                    label="Slug" code max={48} value={project.slug} onChange={(slug) => set({ slug })}
                    hint={isSaved ? `The page address: /work/${project.slug}. Changing it breaks links to the page.` : `The page address: /work/${project.slug || 'slug'}`}
                  />
                </div>
                <div className={styles.pair}>
                  <Choice label="Category" hint="Production and Product go under Projects on the Work page, AI under Research." value={project.category} options={CATEGORIES} onChange={(category) => set({ category })} />
                  <Text label="Year" max={24} value={project.year} onChange={(year) => set({ year })} />
                </div>
                <Pair label="Status" max={40} value={project.status} onChange={(status) => set({ status })} />
                <Pair label="Role" max={60} value={project.role} onChange={(role) => set({ role })} />
                <fieldset className={styles.group}>
                  <legend>My part</legend>
                  <p className={styles.note}>Shown on the Work card. Leave it empty to show the pitch and the first two numbers instead.</p>
                  <Pair label="What I did, in one sentence" max={110} value={mine.line} onChange={(line) => setMine({ line })} />
                  {mine.parts.map((part, at) => (
                    <Fragment key={at}>
                      <Pair label={`Area ${at + 1}`} max={20} value={part.area} onChange={(area) => setMine({ parts: changeAt(mine.parts, at, { area }) })} />
                      <Pair label={`Area ${at + 1} text`} max={80} value={part.text} onChange={(value) => setMine({ parts: changeAt(mine.parts, at, { text: value }) })} />
                      <button type="button" className={styles.button} onClick={() => setMine({ parts: mine.parts.filter((_, i) => i !== at) })}>Remove area {at + 1}</button>
                    </Fragment>
                  ))}
                  {mine.parts.length < 4 && (
                    <button type="button" className={styles.button} onClick={() => setMine({ parts: [...mine.parts, { area: both(), text: both() }] })}>Add an area</button>
                  )}
                </fieldset>
                <Pair label="Kicker" max={80} value={project.kicker} onChange={(kicker) => set({ kicker })} />
                <Pair label="Pitch" max={320} area value={project.pitch} onChange={(pitch) => set({ pitch })} />
                <Text label="Headline number" max={24} value={project.headlineMetric} onChange={(headlineMetric) => set({ headlineMetric })} />
                <Pair label="Headline number label" max={80} value={project.headlineMetricLabel} onChange={(headlineMetricLabel) => set({ headlineMetricLabel })} />
                <Tools stack={project.stack} onChange={(stack) => set({ stack })} />
                <Text label="GitHub link" code hint="Starts with https://. Leave empty for none." max={400} value={project.repoUrl?.href ?? ''} onChange={(href) => set({ repoUrl: { label: project.repoUrl?.label || 'GitHub', href } })} />
                <div className={styles.pair}>
                  <Text label="Live link" code hint="Starts with https://. Leave empty for none." max={400} value={project.liveUrl?.href ?? ''} onChange={(href) => set({ liveUrl: { label: project.liveUrl?.label ?? '', href } })} />
                  <Text label="Live link label" hint="Shown on the button, for example medosapp.eu" max={40} value={project.liveUrl?.label ?? ''} onChange={(label) => set({ liveUrl: { label, href: project.liveUrl?.href ?? '' } })} />
                </div>

                <fieldset className={styles.group}>
                  <legend>Cover</legend>
                  <ShotFields label="Cover picture" shot={project.cover} onChange={(change) => patch(key, (old) => ({ ...old, cover: { ...old.cover, ...change } }))} />
                </fieldset>
                {project.gallery.map((shot, at) => (
                  <fieldset key={at} className={styles.group}>
                    <legend>Screen {at + 2}</legend>
                    <ShotFields label="Picture" shot={shot} onChange={(change) => patch(key, (old) => ({ ...old, gallery: changeAt(old.gallery, at, change) }))} />
                    {/* Screens are known by their position, which must not shift under a running upload. */}
                    <button type="button" className={styles.button} disabled={running > 0} onClick={() => set({ gallery: project.gallery.filter((_, i) => i !== at) })}>Remove this screen</button>
                  </fieldset>
                ))}
                {project.gallery.length < 6 && (
                  <button type="button" className={styles.button} onClick={() => patch(key, (old) => ({ ...old, gallery: [...old.gallery, blankShot()] }))}>Add a screen</button>
                )}

                {project.metrics.map((metric, at) => {
                  const setMetric = (change: Partial<typeof metric>) => set({ metrics: changeAt(project.metrics, at, change) })
                  return (
                    <fieldset key={at} className={styles.group}>
                      <legend>Number {at + 1}</legend>
                      <Text label="Value" max={24} value={metric.value} onChange={(value) => setMetric({ value })} />
                      <Pair label="Label" max={50} value={metric.label} onChange={(label) => setMetric({ label })} />
                      {project.metrics.length > 1 && (
                        <button type="button" className={styles.button} onClick={() => set({ metrics: project.metrics.filter((_, i) => i !== at) })}>Remove this number</button>
                      )}
                    </fieldset>
                  )
                })}
                {project.metrics.length < 3 && (
                  <button type="button" className={styles.button} onClick={() => set({ metrics: [...project.metrics, { label: both(), value: '' }] })}>Add a number</button>
                )}
              </Row>
            )
          })}
        </ol>
      ) : <p className={styles.empty}>No added projects yet.</p>}
      <div className={styles.adders}>
        <button type="button" onClick={() => add(blankProject())}>Add a project</button>
      </div>
    </>
  )
}

const SIGN_IN_ERRORS: Record<string, string> = {
  denied: 'That GitHub account may not edit this site. Switch accounts on github.com, then sign in again.',
  failed: 'The sign-in did not complete. Try again.',
}

export default function AdminView() {
  const [session, setSession] = useState<Session | null>(null)
  const [tab, setTab] = useState<Tab>('reel')
  const [work, setWork] = useState<Work | null>(null)
  const [saved, setSaved] = useState<Content>({ reel: [], projects: [] })
  const [builtIn, setBuiltIn] = useState<BuiltIn[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const [running, setRunning] = useState(0)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const [spoken, setSpoken] = useState('')
  const leaving = useRef(false)
  // Work this page must not replace with the stored version: unsaved, or waiting for an upload.
  const busy = useRef(false)

  const content = useMemo<Content | null>(() => work && { reel: plain(work.reel), projects: plain(work.projects) }, [work])
  const dirty = useMemo(
    () => ({ reel: !!content && !same(content.reel, saved.reel), projects: !!content && !same(content.projects, saved.projects) }),
    [content, saved],
  )
  const unsaved = dirty.reel || dirty.projects
  useEffect(() => { busy.current = unsaved || running > 0 }, [unsaved, running])

  useEffect(() => {
    let alive = true
    const address = new URL(location.href)
    const refused = address.searchParams.get('error')
    if (refused) {
      // Kept in the address, the message would come back on every reload.
      address.searchParams.delete('error')
      history.replaceState(history.state, '', address)
    }
    const load = async () => {
      const current = await api<Session>('/api/admin/session')
      if (!alive) return
      setSession(current)
      if (refused) setNotice({ tone: 'error', text: SIGN_IN_ERRORS[refused] ?? SIGN_IN_ERRORS.failed })
      if (!current.login) return
      const stored = await api<Content & { builtIn: BuiltIn[] }>('/api/admin/content')
      if (!alive) return
      const fresh = { reel: stored.reel, projects: stored.projects }
      const draft = readDraft()
      setSaved(fresh)
      setBuiltIn(stored.builtIn)
      // Back from another page of the site: the rows in memory keep their keys, which an upload still needs.
      if (busy.current) return
      setWork({ reel: keyed(draft?.reel ?? fresh.reel), projects: keyed(draft?.projects ?? fresh.projects) })
      if (draft && !(same(draft.reel, fresh.reel) && same(draft.projects, fresh.projects))) {
        setNotice({
          tone: 'ok',
          text: `Your unsaved changes are back.${same(draft.base, fresh) ? '' : ' The saved version has changed in the meantime: saving replaces it.'}`,
        })
      }
    }
    load().catch((problem) => {
      if (alive) setNotice({ tone: 'error', text: words(problem, 'Something went wrong') })
    })
    return () => { alive = false }
  }, [])

  // A reload, the Back button or a new sign-in must not cost the work done so far.
  useEffect(() => {
    if (content) keepDraft(unsaved ? { ...content, base: saved } : null)
  }, [content, unsaved, saved])

  useEffect(() => {
    if (!unsaved && !running) return
    const ask = (event: BeforeUnloadEvent) => { if (!leaving.current) event.preventDefault() }
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [unsaved, running])

  // Every edit goes through here, on the latest state: uploads finish long after the row was drawn.
  const editor = <T extends ReelEntry | Project>(which: Tab): Omit<EditorProps<T>, 'rows'> => {
    const change = (edit: (rows: Keyed<T>[]) => Keyed<T>[]) => {
      setNotice(null)
      setWork((old) => old && { ...old, [which]: edit(old[which] as Keyed<T>[]) })
    }
    return {
      patch: (key, edit) => change((rows) => rows.map((row) => (row.key === key ? { key, value: edit(row.value) } : row))),
      add: (value) => {
        const [row] = keyed([value])
        change((rows) => [...rows, row])
        setOpen(row.key)
        focusSoon(`[id="form-${row.key}"] :is(input, select)`)
      },
      controls: (row, title) => ({
        open: open === row.key,
        onToggle: () => setOpen(open === row.key ? null : row.key),
        onMove: (by) => {
          const from = (work?.[which] ?? []).findIndex(({ key }) => key === row.key)
          change((rows) => {
            const at = rows.findIndex(({ key }) => key === row.key)
            const next = [...rows]
            next.splice(at + by, 0, ...next.splice(at, 1))
            return next
          })
          setSpoken(`${title || 'Untitled'} is now number ${from + by + 1}`)
        },
        onRemove: () => {
          const at = (work?.[which] ?? []).findIndex(({ key }) => key === row.key)
          change((rows) => rows.filter(({ key }) => key !== row.key))
          setNotice({
            tone: 'ok',
            text: `Removed ${title || 'Untitled'}.`,
            undo: () => {
              change((rows) => [...rows.slice(0, at), row, ...rows.slice(at)])
              focusSoon(`[id="edit-${row.key}"]`)
            },
          })
        },
      }),
    }
  }

  const discard = () => {
    if (!work) return
    const dropped = work[tab]
    setWork({ ...work, [tab]: keyed<ReelEntry | Project>(saved[tab]) })
    setNotice({ tone: 'ok', text: 'Back to the saved version.', undo: () => { setWork((old) => old && { ...old, [tab]: dropped }); setNotice(null) } })
  }

  const save = async () => {
    if (!work || !content) return
    const sent = work[tab]
    setSaving(true)
    setNotice(null)
    try {
      const { value } = await api<{ value: (ReelEntry | Project)[] }>('/api/admin/content', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: tab, value: content[tab] }),
      })
      setSaved((old) => ({ ...old, [tab]: value }))
      // Whatever was typed while the save was on its way stays, as an unsaved change.
      setWork((old) => (old && old[tab] === sent ? { ...old, [tab]: sent.map(({ key }, i) => ({ key, value: value[i] })) } : old))
      setNotice({
        tone: 'ok',
        text: session?.store === 'github'
          ? 'Saved. The site rebuilds itself and shows the change in a minute or two.'
          : 'Saved to the local content files.',
      })
    } catch (problem) {
      const text = words(problem, 'Could not save')
      const signIn = session?.auth === 'github' && problem instanceof RefusedError && problem.status === 401
      setNotice({ tone: 'error', text: signIn ? 'Your session has ended. Your changes are kept.' : text, signIn })
      // The server names the row it stopped at.
      const row = sent[Number(/^(?:Card|Project) (\d+)\b/.exec(text)?.[1]) - 1]
      if (row) {
        setOpen(row.key)
        focusSoon(`[id="edit-${row.key}"]`)
      }
    } finally {
      setSaving(false)
    }
  }

  const signOut = async () => {
    if (unsaved && !confirm('Sign out and lose the unsaved changes?')) return
    try {
      await api('/api/admin/session', { method: 'DELETE' })
      leaving.current = true
      keepDraft(null)
      location.reload()
    } catch (problem) {
      setNotice({ tone: 'error', text: words(problem, 'Could not sign out') })
    }
  }

  const pickTab = (next: Tab) => {
    setTab(next)
    setNotice(null)
  }
  const onTabKey = (event: KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const at = TABS.findIndex(({ id }) => id === tab)
    const step = event.key === 'ArrowLeft' ? at - 1 : event.key === 'ArrowRight' ? at + 1 : event.key === 'Home' ? 0 : TABS.length - 1
    const next = TABS[(step + TABS.length) % TABS.length].id
    pickTab(next)
    document.getElementById(`tab-${next}`)?.focus()
  }

  const retry = <button type="button" className="button" onClick={() => location.reload()}>Try again</button>
  // The region is always on the page: screen readers only announce changes inside one they already know.
  const message = (
    <div role="status" className={styles.message}>
      {notice && (
        <p className={notice.tone === 'ok' ? styles.ok : styles.error}>
          <span>{notice.text}</span>
          {notice.undo && <button type="button" autoFocus onClick={notice.undo}>Undo</button>}
          {notice.signIn && <a href="/api/admin/login" onClick={() => { leaving.current = true }}>Sign in</a>}
        </p>
      )}
    </div>
  )

  if (!session?.login) {
    return (
      // The panel is in English whatever language the site is shown in.
      <div lang="en" className={`container ${styles.page} ${styles.closed}`}>
        <h1 className={styles.title}>Admin</h1>
        {message}
        {!session ? (notice ? retry : <p className={styles.note}>Loading…</p>) : session.auth === 'github' ? (
          <>
            <p className={styles.note}>The homepage ring and the projects are edited here. Only the owner&apos;s GitHub account gets in.</p>
            <a className="buttonPrimary" href="/api/admin/login">Sign in with GitHub</a>
          </>
        ) : (
          <p className={styles.note}>
            The sign-in for this page is not set up, so it stays closed. The steps are in docs/ADMIN.md.
            In development it opens without a sign-in, but only at localhost on the same machine.
          </p>
        )}
      </div>
    )
  }

  const savedSlugs = saved.projects.map((project) => project.slug)
  const ringProjects = [
    ...builtIn.map((project) => ({ ...project, saved: true })),
    ...(content?.projects ?? []).filter((p) => p.slug && p.name).map(({ slug, name }) => ({ slug, name, saved: savedSlugs.includes(slug) })),
  ]
  const noStore = session.store === 'off'
  return (
    <Uploads.Provider value={{ mode: session.uploads, running, track: (by) => setRunning((count) => count + by), report: (text) => setNotice({ tone: 'error', text }) }}>
      <div lang="en" className={`container ${styles.page}`}>
        <header className={styles.header}>
          <h1 className={styles.title}>Admin</h1>
          <p className={styles.who}>
            {session.auth === 'local' ? 'Local mode, no sign-in' : `Signed in as ${session.login}`}
            {session.auth === 'github' && <button type="button" onClick={() => void signOut()}>Sign out</button>}
          </p>
        </header>
        {noStore && <p className={styles.error}>Content storage is not set up, so nothing can be read or saved. See docs/ADMIN.md.</p>}
        {session.uploads === 'off' && <p className={styles.error}>The blob store is not set up, so files cannot be uploaded. See docs/ADMIN.md.</p>}

        {!work ? (
          <>
            {message}
            {notice ? !noStore && retry : <p className={styles.note}>Loading…</p>}
          </>
        ) : (
          <>
            <div className={styles.tabs} role="tablist" aria-label="What to edit" onKeyDown={onTabKey}>
              {TABS.map(({ id, label }) => (
                <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls="admin-panel" aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={() => pickTab(id)}>
                  {label}{dirty[id] && <span className={styles.dot}><span className={styles.hidden}> (unsaved changes)</span></span>}
                </button>
              ))}
            </div>
            <div className={styles.desk}>
              <section id="admin-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
                {tab === 'reel'
                  ? <RingEditor rows={work.reel} projects={ringProjects} {...editor<ReelEntry>('reel')} />
                  : <ProjectsEditor rows={work.projects} builtIn={builtIn} savedSlugs={savedSlugs} {...editor<Project>('projects')} />}
              </section>
              <aside className={styles.saveBar} aria-label="Save">
                <p className={styles.state}>
                  {running > 0 ? 'Waiting for the upload to finish' : dirty[tab] ? 'Unsaved changes' : 'Everything here is saved'}
                </p>
                <div className={styles.saveActions}>
                  <button type="button" className="buttonPrimary" disabled={saving || running > 0 || !dirty[tab] || noStore} onClick={() => void save()}>
                    {saving ? 'Saving…' : tab === 'reel' ? 'Save the ring' : 'Save the projects'}
                  </button>
                  {dirty[tab] && !saving && running === 0 && <button type="button" className={styles.button} onClick={discard}>Discard</button>}
                </div>
                {message}
                <p className={styles.where}>
                  {session.store === 'github'
                    ? 'A save is one commit in the repository. The site then rebuilds itself.'
                    : 'A save writes the content files on this machine. Nothing is published until they are committed.'}
                </p>
              </aside>
            </div>
          </>
        )}
        <p role="status" className={styles.hidden}>{spoken}</p>
      </div>
    </Uploads.Provider>
  )
}
