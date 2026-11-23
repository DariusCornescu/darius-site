'use client'

import { athletics } from '@/content'
import { useMotion } from '@/motion/useMotion'
import { athleticsMotion } from './athletics.motion'
import styles from './Athletics.module.css'

// Chapter 30 m: the drive phase. The moments of the athletics career, one per
// screen, then the board of personal bests.
export default function Athletics() {
  const root = useMotion<HTMLElement>(athleticsMotion)
  const { moments } = athletics

  return (
    <section ref={root} id="track" className={styles.athletics} aria-labelledby="track-title" data-status="track">
      <div className={styles.athStage} data-stage>
        <div className={styles.athHead}>
          <span className="mono">30 m · Drive phase</span>
          <h2 id="track-title">{athletics.headline}</h2>
          <p>{athletics.summary}</p>
        </div>

        <div className={styles.moments}>
          {moments.map(moment => (
            <article key={moment.title} className={styles.moment} data-moment>
              <div className={styles.momentStat}>
                <span className="mono">{moment.statLabel}</span>
                <strong data-stat data-value={moment.stat}>{moment.stat}</strong>
              </div>
              <div className={styles.momentCopy}>
                <span className="mono">{moment.year}</span>
                <h3>{moment.title}</h3>
                <p>{moment.body}</p>
              </div>
            </article>
          ))}
        </div>

        <ol className={styles.timeline} aria-label="Career timeline">
          {moments.map(moment => <li key={moment.title} className="mono" data-tick>{moment.year} · {moment.title}</li>)}
          <span className={styles.timelineBar} aria-hidden="true"><span data-progress /></span>
        </ol>
      </div>

      <div className={styles.board} data-board>
        <span className="mono">Personal bests</span>
        <ul>
          {athletics.personalBests.map(pb => (
            <li key={pb.event} data-pb>
              <span className={styles.pbEvent}>{pb.event}</span>
              <span className={styles.pbMark}>{pb.mark}</span>
              <span className={`mono ${styles.pbMeta}`}>{pb.date}{pb.where ? ` · ${pb.where}` : ''}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
