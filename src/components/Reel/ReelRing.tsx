'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import { reelCards, ui, type ReelCard, type ReelGroup } from '@/content'
import { ReelArt } from '@/components/Scenes/Scenes'
import { useLocale } from '@/i18n/LocaleContext'
import { pick, type Locale } from '@/i18n/types'
import styles from './ReelRing.module.css'

const COUNT = reelCards.length
const STEP = 360 / Math.max(COUNT, 1)
// The ring has a radius of 560 units whatever the number of cards: a longer list gets
// smaller cards, so neighbours keep a gap, and a short one stops before it hits the top edge.
const CARD_SCALE = Math.min(0.92, (560 * 2 * Math.sin(Math.PI / Math.max(COUNT, 1))) / (270 * 1.25)).toFixed(3)
const START = -8 // degrees, so the first card opens just off centre
const DRIFT = 2.4 // degrees per second while idle
const DRAG_START = 6 // pixels before a press becomes a drag
const DEG_PER_PX = 0.15 // keeps the front card under the pointer at one pixel per unit
const FADE_FROM = 90 // degrees from the front where a card starts to fade out
const FADE_OVER = 16
const HELD = 90 // ms without movement before a release counts as a stop, not a throw

type Motion = {
  angle: number
  velocity: number
  target: number | null
  drag: { x: number; time: number; id: number; unit: number; active: boolean } | null
  // Reasons to hold the drift: the pointer or keyboard is on a card, or a phrase points at a group.
  hover: boolean
  inside: boolean
  focus: boolean
  playing: boolean
}

// Pixels per drawing unit; the same formula as --unit in the stylesheet.
const unitOf = (stage: HTMLElement) =>
  Math.max(0.6, Math.min(stage.clientHeight / 500, stage.clientWidth / 350, 2.2))

// Degrees between a card and the front of the ring, 0 to 180.
const away = (index: number, angle: number) => Math.abs(((((index * STEP - angle) % 360) + 540) % 360) - 180)
// Past the side a card turns edge-on and would cross a wide stage as a tall sliver.
const opacityOf = (index: number, angle: number) =>
  Math.min(1, Math.max(0, 1 - (away(index, angle) - FADE_FROM) / FADE_OVER)).toFixed(2)

const cardAt = (target: EventTarget) => (target as HTMLElement).closest<HTMLElement>('[data-index]')

function Card({ card, index, locale }: { card: ReelCard; index: number; locale: Locale }) {
  const face = (
    <>
      <span className={styles.face}>
        {card.image && (
          <>
            {/* The tall face crops a landscape photo to under half its width, hence a size well above the card's. */}
            <Image src={card.image} alt="" fill sizes="640px" loading="eager" draggable={false} />
            {card.video && <video src={card.video} muted loop playsInline preload="none" />}
            <span className={styles.scrim} />
          </>
        )}
        {card.art && <span className={styles.art}><ReelArt name={card.art} /></span>}
        <span className={styles.kicker}>{pick(card.kicker, locale)}</span>
        <span className={styles.title}>{pick(card.title, locale)}</span>
        <span className={styles.pill}><span>{pick(card.pill, locale)}</span></span>
        <span className={styles.label}>
          <span>{pick(card.label, locale)}</span>
          {card.href && <i aria-hidden="true">↗</i>}
        </span>
      </span>
      <span className={styles.frame} />
    </>
  )
  const shared = {
    className: styles.card,
    'data-group': card.group,
    'data-index': index,
    style: { '--i': index, opacity: opacityOf(index, START) } as CSSProperties,
  }
  if (!card.href) return <div {...shared}>{face}</div>
  const label = `${pick(card.kicker, locale)}: ${pick(card.title, locale)}. ${pick(card.label, locale)}. ${pick(card.pill, locale)}`
  // A clip or an article hosted elsewhere opens in a new tab.
  if (card.href.startsWith('https://')) {
    return (
      <a href={card.href} target="_blank" rel="noopener noreferrer" draggable={false} aria-label={label} {...shared}>
        {face}
      </a>
    )
  }
  return (
    <Link href={card.href} draggable={false} aria-label={label} {...shared}>
      {face}
    </Link>
  )
}

export default function ReelRing({ focus }: { focus?: ReelGroup }) {
  const { locale } = useLocale()
  const stage = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const motion = useRef<Motion>({
    angle: START, velocity: 0, target: null, drag: null, hover: false, inside: false, focus: false, playing: true,
  })
  // Starts the frame loop, which ends by itself as soon as nothing moves.
  const wake = useRef(() => {})
  const [playing, setPlaying] = useState(true)

  useEffect(() => {
    const el = stage.current
    const wheel = ring.current
    if (!el || !wheel) return
    const m = motion.current
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const cards = [...wheel.children] as HTMLElement[]
    let raf = 0
    let last = 0
    let visible = true

    const moving = () =>
      m.target !== null || Math.abs(m.velocity) > 1 ||
      (m.playing && !m.hover && !m.inside && !m.focus && !reduce.matches)
    const tick = (now: number) => {
      const dt = Math.min(50, now - last) / 1000
      last = now
      if (!m.drag?.active) {
        if (m.target !== null) {
          const gap = m.target - m.angle
          if (reduce.matches || Math.abs(gap) < 0.05) {
            m.angle = m.target
            m.target = null
          } else m.angle += gap * Math.min(1, dt * 7)
        } else if (Math.abs(m.velocity) > 1) {
          m.angle += m.velocity * dt
          m.velocity *= Math.pow(0.04, dt)
        } else if (moving()) {
          m.angle += DRIFT * dt
        }
      }
      wheel.style.transform = `rotateY(${m.angle.toFixed(3)}deg)`
      cards.forEach((card, index) => {
        const opacity = opacityOf(index, m.angle)
        if (card.style.opacity !== String(Number(opacity))) card.style.opacity = opacity
      })
      raf = !m.drag?.active && moving() ? requestAnimationFrame(tick) : 0
    }
    const run = () => {
      if (!visible || document.hidden) {
        cancelAnimationFrame(raf)
        raf = 0
      } else if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }

    // Opening a card hides this page without a leave or blur event, so coming back starts clean.
    m.drag = null
    m.hover = false
    m.inside = false
    m.velocity = 0
    delete el.dataset.dragging
    wake.current = run
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      run()
    })
    watch.observe(el)
    document.addEventListener('visibilitychange', run)
    reduce.addEventListener('change', run)
    run()
    return () => {
      cancelAnimationFrame(raf)
      wake.current = () => {}
      watch.disconnect()
      document.removeEventListener('visibilitychange', run)
      reduce.removeEventListener('change', run)
    }
  }, [])

  // Turn the ring the short way round until the given card faces the visitor.
  const bringToFront = useCallback((index: number) => {
    const m = motion.current
    const want = index * STEP
    m.target = want + Math.round((m.angle - want) / 360) * 360
    m.velocity = 0
    wake.current()
  }, [])

  // The group a phrase points at may be behind the visitor: turn to its nearest card.
  useEffect(() => {
    const m = motion.current
    m.focus = Boolean(focus)
    const nearest = reelCards
      .flatMap((card, index) => (card.group === focus ? index : []))
      .sort((a, b) => away(a, m.angle) - away(b, m.angle))[0]
    if (nearest !== undefined) bringToFront(nearest)
    wake.current()
  }, [focus, bringToFront])

  const turn = (by: 1 | -1) => {
    const m = motion.current
    m.target = (Math.round((m.target ?? m.angle) / STEP) + by) * STEP
    m.velocity = 0
    wake.current()
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
    const m = motion.current
    m.drag = { x: e.clientX, time: e.timeStamp, id: e.pointerId, unit: unitOf(e.currentTarget), active: false }
    m.velocity = 0
    m.target = null
  }
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const m = motion.current
    const drag = m.drag
    if (drag?.id !== e.pointerId) return
    if (e.timeStamp - drag.time > HELD || matchMedia('(prefers-reduced-motion: reduce)').matches) m.velocity = 0
    m.drag = null
    delete e.currentTarget.dataset.dragging
    wake.current()
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const m = motion.current
    const drag = m.drag
    if (!drag || drag.id !== e.pointerId) return
    // The button was let go outside the stage before the drag had started.
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) return onPointerEnd(e)
    const dx = e.clientX - drag.x
    if (!drag.active) {
      if (Math.abs(dx) < DRAG_START) return
      // Capturing only once a drag starts keeps a plain click on a card working.
      drag.active = true
      e.currentTarget.setPointerCapture(e.pointerId)
      e.currentTarget.dataset.dragging = ''
    }
    const by = (-dx * DEG_PER_PX) / drag.unit
    const elapsed = Math.max(8, e.timeStamp - drag.time)
    m.angle += by
    // Averaged with the moves before it: one uneven frame should not decide the throw.
    m.velocity = m.velocity * 0.5 + (by / elapsed) * 1000 * 0.5
    drag.x = e.clientX
    drag.time = e.timeStamp
    wake.current()
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    const by = e.key === 'ArrowRight' ? 1 : -1
    const card = cardAt(e.target)
    if (!card) return turn(by)
    // Focus travels with the ring, otherwise it stays on a card that has left the view.
    const next = (Number(card.dataset.index) + by + COUNT) % COUNT
    bringToFront(next)
    e.currentTarget.querySelector<HTMLElement>(`[data-index='${next}']`)?.focus({ preventScroll: true })
  }
  const toggle = () => {
    motion.current.playing = !playing
    setPlaying(!playing)
    wake.current()
  }

  return (
    <div
      ref={stage}
      className={styles.stage}
      data-focus={focus}
      role="region"
      aria-label={pick(ui.reel.region, locale)}
      tabIndex={-1}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onPointerLeave={() => {
        motion.current.hover = false
        wake.current()
      }}
      onFocus={(e) => {
        const card = cardAt(e.target)
        motion.current.inside = Boolean(card?.matches(':focus-visible'))
        if (card && motion.current.inside) bringToFront(Number(card.dataset.index))
      }}
      onBlur={() => {
        motion.current.inside = false
        wake.current()
      }}
      onDragStart={(e) => e.preventDefault()}
      onPointerOver={(e) => {
        const card = cardAt(e.target)
        motion.current.hover = e.pointerType === 'mouse' && Boolean(card)
        wake.current()
        void card?.querySelector('video')?.play().catch(() => {})
      }}
      onPointerOut={(e) => cardAt(e.target)?.querySelector('video')?.pause()}
      onKeyDown={onKeyDown}
    >
      <Image
        className={styles.sky}
        src="/home/dusk-sky.webp"
        alt=""
        fill
        // On narrow screens the cover crop shows the painting at over twice the viewport width.
        // It is soft enough that phones do not need every device pixel of that.
        sizes="(max-width: 900px) 140vw, 100vw"
        loading="eager"
        fetchPriority="high"
      />
      <div className={styles.lens} style={{ '--step': `${STEP}deg`, '--card-scale': CARD_SCALE } as CSSProperties}>
        <div ref={ring} className={styles.ring} style={{ transform: `rotateY(${START}deg)` }}>
          {reelCards.map((card, index) => (
            <Card key={card.id} card={card} index={index} locale={locale} />
          ))}
        </div>
      </div>
      <div className={styles.controls} hidden={COUNT < 2} onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" aria-label={pick(ui.reel.previous, locale)} onClick={() => turn(-1)}>
          <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M15 9H3m5-5L3 9l5 5" /></svg>
        </button>
        <button type="button" className={styles.toggle} onClick={toggle}>
          {pick(playing ? ui.reel.pause : ui.reel.play, locale)}
        </button>
        <button type="button" aria-label={pick(ui.reel.next, locale)} onClick={() => turn(1)}>
          <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h12m-5-5 5 5-5 5" /></svg>
        </button>
      </div>
    </div>
  )
}
