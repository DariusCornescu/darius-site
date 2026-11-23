'use client'

import { useEffect, useRef } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import styles from './RaceProgress.module.css'

// A 100 m race as the page's progress bar: the top of the page is the start
// line, the bottom is the finish, and the readout shows how far you've run.
export default function RaceProgress() {
  const runner = useRef<HTMLSpanElement>(null)
  const readout = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const trigger = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: self => {
        const metres = Math.round(self.progress * 100)
        runner.current?.style.setProperty('--p', String(self.progress))
        if (readout.current) readout.current.textContent = `${String(metres).padStart(3, '0')} m`
      },
    })
    return () => trigger.kill()
  }, [])

  return (
    <div className={styles.race} aria-hidden="true">
      <span className={styles.lane}>
        {[0, 25, 50, 75, 100].map(m => <i key={m} style={{ left: `${m}%` }} />)}
        <span ref={runner} className={styles.runner} />
      </span>
      <span ref={readout} className={`mono ${styles.readout}`}>000 m</span>
    </div>
  )
}
