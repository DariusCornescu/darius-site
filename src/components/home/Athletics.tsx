'use client'

import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { athletics } from '@/lib/content'
import styles from './home.module.css'

// Chapter 30 m: the drive phase. The stage pins; each moment of the
// athletics career takes over the screen, and its time counts up like a clock.
export default function Athletics() {
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const { moments } = athletics

  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const slides = gsap.utils.toArray<HTMLElement>('[data-moment]')
      const stats = gsap.utils.toArray<HTMLElement>('[data-stat]')
      const ticks = gsap.utils.toArray<HTMLElement>('[data-tick]')
      gsap.set(slides.slice(1), { autoAlpha: 0, yPercent: 12 })

      const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: {
          trigger: stage.current,
          start: 'top top',
          end: () => `+=${window.innerHeight * moments.length}`,
          pin: true,
          scrub: 0.6,
          snap: { snapTo: 'labelsDirectional', duration: { min: 0.2, max: 0.6 }, ease: 'power1.inOut' },
        },
      })

      tl.addLabel('m0')
      tl.to('[data-progress]', { scaleX: 1, ease: 'none', duration: moments.length }, 0)
      slides.forEach((slide, i) => {
        // Count the time up from zero when its moment arrives.
        const stat = stats[i]
        const target = parseFloat(stat.dataset.value ?? '0')
        const decimals = (stat.dataset.value ?? '').split('.')[1]?.length ?? 0
        const counter = { v: 0 }
        const at = i === 0 ? 0 : i
        tl.fromTo(counter, { v: 0 }, {
          v: target, duration: 0.5, ease: 'power3.out',
          onUpdate: () => { stat.textContent = counter.v.toFixed(decimals) },
        }, at)
        tl.to(ticks[i], { color: 'var(--track)', duration: 0.1 }, at)
        if (i < slides.length - 1) {
          tl.to(slide, { autoAlpha: 0, yPercent: -12, duration: 0.4 }, i + 0.6)
            .to(slides[i + 1], { autoAlpha: 1, yPercent: 0, duration: 0.4 }, i + 0.6)
            .to(ticks[i], { color: 'var(--muted)', duration: 0.1 }, i + 0.9)
            .addLabel(`m${i + 1}`, i + 1)
        }
      })

      gsap.from('[data-pb]', {
        yPercent: 40, autoAlpha: 0, stagger: 0.07, duration: 0.9, ease: 'expo.out',
        scrollTrigger: { trigger: '[data-board]', start: 'top 80%' },
      })
    }, root)
    return () => mm.revert()
  }, [moments.length])

  return (
    <section ref={root} id="track" className={styles.athletics} aria-labelledby="track-title">
      <div ref={stage} className={styles.athStage}>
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
