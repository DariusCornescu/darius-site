'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import Media from '@/components/Media/Media'
import ResultsSheet from '@/components/ResultsSheet/ResultsSheet'
import StatusBar from '@/components/StatusBar/StatusBar'
import { frameFor, type PlacedMedia, type ProjectWithMedia } from '@/content'
import { useMotion } from '@/motion/useMotion'
import { projectStoryMotion } from './projectStory.motion'
import styles from './ProjectStory.module.css'

type Props = { project: ProjectWithMedia; index: number; next: Pick<ProjectWithMedia, 'slug' | 'name' | 'accent'> }

// One project page: the cover, the results sheet, then the story told in
// chapters with the screenshots between them. Images are framed by the
// project's medium (browser, phone or figure).
export default function ProjectStory({ project, index, next }: Props) {
  const root = useMotion<HTMLDivElement>(projectStoryMotion)
  const address = project.link?.label ?? `${project.slug}.app`
  const shot = (media: PlacedMedia, sizes: string) => (
    <Media media={media} frame={frameFor(media, project.medium)} address={address} sizes={sizes} />
  )

  // One image after each chapter, in order; whatever is left goes in the gallery at the end.
  const between = project.gallery.slice(0, project.chapters.length)
  const rest = project.gallery.slice(project.chapters.length)
  // Phone screens are narrow, so they sit in pairs.
  const isPhone = (media: PlacedMedia) => frameFor(media, project.medium) === 'phone'

  return (
    <div ref={root} className={styles.page} style={{ '--accent': project.accent } as CSSProperties}>
      <header className={styles.top}>
        <Link href="/#work" className="mono">← All work</Link>
        <span className="mono">{String(index + 1).padStart(2, '0')} / {project.status}</span>
      </header>

      <section className={styles.intro}>
        <span className="mono" data-intro-fade>{project.kicker} · {project.year}</span>
        <h1>{project.name.split(' ').map((word, i) => <span key={i} className={styles.line}><span data-title-line>{word}</span></span>)}</h1>
        <p data-intro-fade>{project.pitch}</p>
      </section>

      <div className={styles.cover} data-intro-fade>
        <Media media={project.cover} frame={frameFor(project.cover, project.medium)} address={address} sizes="100vw" priority />
      </div>

      <section className={styles.sheet}>
        <ResultsSheet project={project} entry={index + 1} />
      </section>

      <section className={styles.story} aria-label={`${project.name} story`}>
        {project.chapters.map((chapter, i) => (
          <div key={chapter.title} className={styles.step}>
            <article className={styles.chapter} data-reveal>
              <span className={`timing ${styles.number}`}>{String(i + 1).padStart(2, '0')}</span>
              <h2>{chapter.title}</h2>
              <p>{chapter.body}</p>
            </article>
            {between[i] && (
              <div className={`${styles.shot} ${between[i].wide ? styles.wide : ''} ${isPhone(between[i]) ? styles.narrow : ''}`} data-reveal>
                {shot(between[i], between[i].wide ? '100vw' : '(max-width: 900px) 100vw, 55vw')}
              </div>
            )}
          </div>
        ))}
      </section>

      {rest.length > 0 && (
        <section className={styles.gallery} aria-label="More screens">
          <span className="mono">More screens</span>
          <div className={styles.grid}>
            {rest.map(media => (
              <div key={media.src} className={`${media.wide ? styles.wide : ''} ${isPhone(media) ? styles.narrow : ''}`} data-reveal>
                {shot(media, media.wide ? '100vw' : '(max-width: 900px) 100vw, 50vw')}
              </div>
            ))}
          </div>
        </section>
      )}

      <Link href={`/projects/${next.slug}`} className={styles.next} style={{ '--next': next.accent } as CSSProperties}>
        <span className="mono">Next project</span>
        <strong>{next.name} →</strong>
      </Link>
      <StatusBar path={`work/${project.slug}`} />
    </div>
  )
}
