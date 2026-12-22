'use client'

import { useEffect, useRef, useState } from 'react'
import { journey } from '@/content'
import { LAST_STOP, elevationAt } from './journeyTerrain'
import type { CinemaController } from './journeyCinema'

// The scene is only built once the section is this close to the screen.
const BUILD_MARGIN = '100% 0px'

// Opening a WebGL context freezes the page until the GPU has painted everything queued before
// it, about a second on a cold load. So the page loads first, then a worker opens a throwaway
// context and does that waiting; by the time it answers, ours opens at once.
async function gpuFree() {
  if (document.readyState !== 'complete') {
    // A slow photo must not hold the scene back.
    await Promise.race([
      new Promise((resolve) => addEventListener('load', resolve, { once: true })),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ])
  }
  const code = `const gl = new OffscreenCanvas(1, 1).getContext('webgl2')
if (gl) { gl.finish(); gl.getExtension('WEBGL_lose_context')?.loseContext() }
postMessage(0)`
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
  let worker: Worker | null = null
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 3000)
    try {
      worker = new Worker(url)
      worker.onmessage = worker.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
  ;(worker as Worker | null)?.terminate()
  URL.revokeObjectURL(url)
}

const write = (node: HTMLElement | null, text: string) => {
  if (node && node.textContent !== text) node.textContent = text
}

// Runs the journey world behind the chapters: maps scroll to progress, writes the HUD and
// spine through refs, and owns the canvas lifecycle.
export function useJourneyWorld(en: boolean) {
  const scene = useRef<HTMLElement>(null)
  const chapters = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const world = useRef<CinemaController | null>(null)
  const hudAltRef = useRef<HTMLSpanElement>(null)
  const spineDotRef = useRef<HTMLSpanElement>(null)
  const tickRefs = useRef<(HTMLButtonElement | null)[]>([])
  const english = useRef(en)
  const refreshAltitude = useRef<() => void>(() => {})
  const [live, setLive] = useState(false)
  // Which stop the still picture should show while the scene is not on screen.
  const [still, setStill] = useState(0)

  useEffect(() => {
    const el = scene.current
    const list = chapters.current
    if (!el || !list) return
    let raf = 0
    let progress = 0

    // Page positions of the stops, read again only when the layout really changes.
    let stops: number[] = []
    const measure = () => {
      const top = list.getBoundingClientRect().top + scrollY
      stops = Array.from(list.children, (child) => {
        const box = child as HTMLElement
        return top + box.offsetTop + box.offsetHeight / 2
      })
    }

    const writeAltitude = () => {
      write(hudAltRef.current, `${elevationAt(progress).toLocaleString(english.current ? 'en-US' : 'ro-RO')} m`)
    }
    refreshAltitude.current = writeAltitude

    const sync = () => {
      raf = 0
      if (stops.length < 2) return
      const eye = innerHeight / 2 + scrollY
      let at = 0
      while (at < stops.length - 2 && eye > stops[at + 1]) at++
      const span = stops[at + 1] - stops[at]
      const part = span > 0 ? Math.min(1, Math.max(0, (eye - stops[at]) / span)) : 0
      progress = Math.min(LAST_STOP, Math.max(0, at + part))
      world.current?.setProgress(progress)

      // Imperative DOM ref updates for zero React re-renders during scroll
      const activeIdx = Math.min(journey.chapters.length - 1, Math.max(0, Math.round(progress) - 1))
      writeAltitude()
      if (spineDotRef.current) spineDotRef.current.style.transform = `translateY(${((progress / LAST_STOP) * -100).toFixed(1)}%)`
      tickRefs.current.forEach((tick, i) => {
        if (!tick) return
        const active = i === activeIdx && progress >= 0.45
        if (active === (tick.dataset.active === 'true')) return
        if (active) {
          tick.dataset.active = 'true'
          tick.setAttribute('aria-current', 'step')
        } else {
          delete tick.dataset.active
          tick.removeAttribute('aria-current')
        }
      })
    }

    const onScroll = () => {
      raf ||= requestAnimationFrame(sync)
    }
    const onLayout = () => {
      measure()
      onScroll()
    }
    const onResize = () => {
      world.current?.resize()
      onLayout()
    }
    measure()
    sync()
    // Fonts, photos, a language change or anything above the section can move the stops.
    const layoutObserver = new ResizeObserver(onLayout)
    layoutObserver.observe(document.body)
    for (const child of list.children) layoutObserver.observe(child)

    let gone = false
    let started = false
    let visible = false
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const template = canvas.current
    let target: HTMLCanvasElement | null = null

    // Every world gets a canvas of its own in the place of the rendered one, so leaving the page
    // can close its graphics context for good and coming back never shows an old frame.
    const openCanvas = (place: HTMLCanvasElement) => {
      if (target) return target
      target = place.cloneNode() as HTMLCanvasElement
      target.addEventListener('webglcontextlost', onContextLost)
      target.addEventListener('webglcontextrestored', onContextRestored)
      place.replaceWith(target)
      return target
    }
    const closeWorld = () => {
      // First, because closing the context on purpose also reports it as lost.
      target?.removeEventListener('webglcontextlost', onContextLost)
      target?.removeEventListener('webglcontextrestored', onContextRestored)
      world.current?.dispose()
      world.current = null
      if (target && template) target.replaceWith(template)
      target = null
    }

    const show = () => {
      if (!gone) setLive(true)
    }
    const adopt = (created: CinemaController) => {
      world.current = created
      created.setActive(visible)
      created.setProgress(progress)
    }
    // No WebGL here, a scene that could not be built, or a device it is far too heavy for: one
    // still picture per chapter instead.
    const showPictures = () => {
      if (gone || !template) return
      closeWorld()
      started = false
      setStill(Math.round(progress))
      setLive(false)
      import('./journeyCinema')
        .then(({ createCinema }) => {
          if (!gone && !world.current) adopt(createCinema(template, { background: '', signal: '', light: true, reducedMotion: true, onReady: show }))
        })
        .catch(() => {
          // The first still picture stays.
        })
    }
    const start = () => {
      if (gone || !template) return
      started = true
      setStill(Math.round(progress))
      const tokens = getComputedStyle(el)
      const options = {
        background: tokens.getPropertyValue('--bg').trim(),
        signal: tokens.getPropertyValue('--signal').trim(),
        light: innerWidth < 800,
        onReady: show,
        onFail: showPictures,
      }
      const loading = reducedMotion
        ? import('./journeyCinema').then(({ createCinema }) => () => createCinema(template, { ...options, reducedMotion: true }))
        : import('./journeyWorld').then(({ createWorld }) => () => createWorld(openCanvas(template), options))
      Promise.all([loading, gpuFree()])
        .then(([create]) => {
          if (!gone && !world.current) adopt(create())
        })
        .catch(showPictures)
    }

    // Draw only while the section is on screen, and build it only when it comes near.
    const visibilityObserver = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        world.current?.setActive(visible)
      },
      { rootMargin: '120px 0px' },
    )
    visibilityObserver.observe(el)
    const buildObserver = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        buildObserver.disconnect()
        start()
      },
      { rootMargin: BUILD_MARGIN },
    )
    buildObserver.observe(el)

    // The graphics driver can drop the scene at any time (sleep, driver reset, too many tabs).
    // Show the still picture, then build again once the browser gives the context back.
    const onContextLost = (event: Event) => {
      event.preventDefault()
      setStill(Math.round(progress))
      setLive(false)
      world.current?.dispose()
      world.current = null
    }
    const onContextRestored = () => {
      if (started) start()
    }

    const finePointer = matchMedia('(pointer: fine)').matches && !reducedMotion
    const onPointerMove = (e: PointerEvent) => {
      world.current?.setPointer((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
    }
    const onPointerLeave = () => {
      world.current?.setPointer(0, 0)
    }

    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onResize)
    if (finePointer) {
      addEventListener('pointermove', onPointerMove, { passive: true })
      document.addEventListener('pointerleave', onPointerLeave)
    }
    return () => {
      gone = true
      layoutObserver.disconnect()
      visibilityObserver.disconnect()
      buildObserver.disconnect()
      closeWorld()
      // The page can stay mounted but hidden between visits; the next one starts on the still.
      setLive(false)
      setStill(0)
      cancelAnimationFrame(raf)
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onResize)
      removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [])

  // A new language only changes the words; the scene keeps running.
  useEffect(() => {
    english.current = en
    refreshAltitude.current()
  }, [en])

  return { scene, chapters, canvas, hudAltRef, spineDotRef, tickRefs, live, still }
}
