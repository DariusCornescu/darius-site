'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { useLocale } from '@/i18n/LocaleContext'
import styles from './JourneyClip.module.css'

type Props = { src: string; poster: string; width: number; height: number; label: string }

const WORDS = {
  en: { play: 'Play the clip', pause: 'Pause the clip' },
  ro: { play: 'Pornește clipul', pause: 'Oprește clipul' },
} as const

// A short silent clip in the journey. The poster is a lazy picture; the film itself is only
// fetched when it first plays. It plays while on screen and stops when it leaves, and once the
// visitor pauses it, it stays paused. With reduced motion or data saver it waits for the button.
export default function JourneyClip({ src, poster, width, height, label }: Props) {
  const { locale } = useLocale()
  const video = useRef<HTMLVideoElement>(null)
  const held = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)

  useEffect(() => {
    const el = video.current
    if (!el) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    held.current = reduced.matches || Boolean(saveData)
    const onMotionChange = () => {
      if (!reduced.matches) return
      held.current = true
      el.pause()
    }
    const watcher = new IntersectionObserver(
      (entries) => {
        const visible = entries[entries.length - 1].isIntersecting
        if (!visible) el.pause()
        else if (!held.current) el.play().catch(() => {})
      },
      { threshold: 0.5 },
    )
    watcher.observe(el)
    reduced.addEventListener('change', onMotionChange)
    return () => {
      watcher.disconnect()
      reduced.removeEventListener('change', onMotionChange)
    }
  }, [])

  const toggle = () => {
    const el = video.current
    if (!el) return
    held.current = !el.paused
    if (el.paused) el.play().catch(() => {})
    else el.pause()
  }

  return (
    <div className={styles.clip}>
      <Image className={styles.poster} src={poster} alt="" width={width} height={height} sizes="(max-width: 900px) 160px, 240px" />
      <video
        ref={video}
        className={styles.film}
        src={src}
        width={width}
        height={height}
        aria-label={label}
        muted
        loop
        playsInline
        preload="none"
        data-started={started || undefined}
        onPlay={() => setPlaying(true)}
        onPlaying={() => setStarted(true)}
        onPause={() => setPlaying(false)}
      />
      <button type="button" className={styles.toggle} onClick={toggle} aria-label={WORDS[locale][playing ? 'pause' : 'play']}>
        <span aria-hidden="true">
          <svg viewBox="0 0 12 12">
            <path d={playing ? 'M2 1h3v10H2zM7 1h3v10H7z' : 'M2.5 1v10l8-5z'} />
          </svg>
        </span>
      </button>
    </div>
  )
}
