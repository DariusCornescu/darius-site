'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { projects, roadmapTracks, type RoadmapStage } from '@/content'
import { pick, type Localized } from '@/i18n/types'
import { useLocale } from '@/i18n/LocaleContext'
import styles from './RoadBook.module.css'

const LAST = roadmapTracks.length - 1
const SWIPE = 48

const stages: Record<RoadmapStage, Localized<string>> = {
  done: { en: 'Done', ro: 'Gata' },
  next: { en: 'Next', ro: 'Urmează' },
  goal: { en: 'Goal', ro: 'Obiectiv' },
}

// The open page lives in the address, so a reload, a shared link or Back lands on the same one.
const subscribeHash = (callback: () => void) => {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}
const readHash = () => Math.max(0, roadmapTracks.findIndex((track) => `#${track.id}` === window.location.hash))
const readServer = () => 0

function Plate({ index }: { index: number }) {
  const { locale } = useLocale()
  return (
    <div className={styles.plate}>
      <span>0{index + 1} / 0{roadmapTracks.length}</span>
      <svg viewBox="-200 -200 400 400" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
        {Array.from({ length: 65 }, (_, i) => {
          const t = i / 64
          if (index === 0) return <ellipse key={i} cx={t * 58 - 29} cy="0" rx={165 - t * 88} ry={62 + t * 32} transform={`rotate(${i * 3.8})`} />
          if (index === 1) return <rect key={i} x={-150 + t * 105} y={-110 + t * 80} width={300 - t * 210} height={220 - t * 160} transform={`rotate(${i * 1.65})`} />
          return <ellipse key={i} cx="0" cy="-79" rx="43" ry="97" transform={`rotate(${i * 360 / 65})`} />
        })}
      </svg>
      <span>{pick(roadmapTracks[index].status, locale)}</span>
    </div>
  )
}

function Page({ index, open = true }: { index: number; open?: boolean }) {
  const { locale } = useLocale()
  const track = roadmapTracks[index]
  const project = projects.find((p) => p.slug === track.project)
  return (
    <article className={`${styles.page} ${open ? '' : styles.closed}`}>
      <h2>{pick(track.title, locale)}</h2>
      <p>{pick(track.summary, locale)}</p>
      <ul>
        {track.milestones.map(({ stage, text }) => (
          <li key={text.en}>
            {stage && <b>{pick(stages[stage], locale)}</b>}
            <span>{pick(text, locale)}</span>
          </li>
        ))}
      </ul>
      {project && (
        <Link href={`/work/${project.slug}`}>{locale === 'en' ? 'See the work so far' : 'Vezi ce am făcut până acum'} →</Link>
      )}
    </article>
  )
}

/** The roadmap as one book: the introduction beside its contents list, then a page per direction. */
export default function RoadBook({ children }: { children: ReactNode }) {
  const { locale } = useLocale()
  const en = locale === 'en'
  const linked = useSyncExternalStore(subscribeHash, readHash, readServer)
  const [chosen, setChosen] = useState<number | null>(null)
  const [leaf, setLeaf] = useState<{ from: number; to: number } | null>(null)
  const spread = useRef<HTMLDivElement>(null)
  const press = useRef<{ x: number; y: number } | null>(null)
  const index = chosen ?? linked
  // During a turn the contents and the announcement already name the page being opened.
  const heading = leaf?.to ?? index

  // An address changed by hand wins over the page chosen earlier.
  useEffect(() => subscribeHash(() => { setLeaf(null); setChosen(null) }), [])

  const turnTo = (to: number, reveal = false) => {
    if (to < 0 || to > LAST) return
    if (to !== heading) {
      window.history.replaceState(null, '', `#${roadmapTracks[to].id}`)
      // A turn still running ends at once, so quick clicks are not lost.
      if (leaf) setChosen(leaf.to)
      setLeaf({ from: heading, to })
    }
    const box = spread.current
    if (!box) return
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    // A new page is read from its top, which is out of sight after a page longer than the screen.
    if (box.getBoundingClientRect().top < -40) box.scrollIntoView({ block: 'start', behavior })
    else if (reveal) box.scrollIntoView({ block: 'nearest', behavior })
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const to = { ArrowLeft: heading - 1, ArrowRight: heading + 1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    turnTo(to)
  }

  const onPointerUp = (event: PointerEvent) => {
    const start = press.current
    press.current = null
    if (!start) return
    const dx = event.clientX - start.x
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > 1.5 * Math.abs(event.clientY - start.y)) turnTo(heading + (dx < 0 ? 1 : -1))
  }

  const forward = leaf !== null && leaf.to > leaf.from
  const left = leaf ? Math.min(leaf.from, leaf.to) : index
  const right = leaf ? Math.max(leaf.from, leaf.to) : index

  return (
    <section className={styles.book} onKeyDown={onKeyDown}>
      <div className={styles.top}>
        <div className={styles.intro}>{children}</div>
        <nav aria-label={en ? 'Roadmap contents' : 'Cuprinsul planului'}>
          <ol className={styles.contents}>
            {roadmapTracks.map((track, i) => (
              <li key={track.id}>
                <button type="button" aria-current={i === heading ? 'page' : undefined} onClick={() => turnTo(i, true)}>
                  <span className={styles.num}>0{i + 1}</span>
                  <span>{pick(track.title, locale)}</span>
                  <span className={styles.when}>{track.horizon}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <div
        ref={spread}
        className={styles.spread}
        onPointerDown={(event) => { press.current = event.pointerType === 'touch' ? { x: event.clientX, y: event.clientY } : null }}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { press.current = null }}
      >
        {roadmapTracks.map((track) => <span key={track.id} id={track.id} className={styles.anchor} />)}
        <Plate index={left} />
        {/* Every page is in the document, so the spread is always as tall as its longest page. */}
        {roadmapTracks.map((track, i) => <Page key={track.id} index={i} open={i === right} />)}
        {leaf && (
          <div
            key={`${leaf.from}-${leaf.to}`}
            className={`${styles.sheet} ${forward ? '' : styles.backwards}`}
            aria-hidden="true"
            inert
            onAnimationEnd={() => { setChosen(leaf.to); setLeaf(null) }}
          >
            <Page index={left} />
            <Plate index={right} />
          </div>
        )}
      </div>

      {/* aria-disabled, not disabled: the button keeps keyboard focus on the first and last page. */}
      <div className={styles.controls}>
        <button type="button" aria-disabled={heading === 0} onClick={() => turnTo(heading - 1)}>← {en ? 'Previous page' : 'Pagina anterioară'}</button>
        <button type="button" aria-disabled={heading === LAST} onClick={() => turnTo(heading + 1)}>{en ? 'Next page' : 'Pagina următoare'} →</button>
      </div>
      <p className={styles.sr} aria-live="polite">
        {en ? 'Page' : 'Pagina'} {heading + 1} / {roadmapTracks.length}: {pick(roadmapTracks[heading].title, locale)}
      </p>
    </section>
  )
}
