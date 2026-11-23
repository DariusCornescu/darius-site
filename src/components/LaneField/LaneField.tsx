'use client'

import { useEffect, useRef } from 'react'
import { createField } from './field'
import styles from './LaneField.module.css'

// Track lanes that ripple and bend around the pointer. It fills its parent,
// which must be positioned. The line colour is the element's CSS `color`.
// It only animates while on screen, and stays still under reduced motion.
export default function LaneField({ className = '', ...rest }: React.ComponentProps<'canvas'>) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const field = createField()
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let color = ''
    let onScreen = true
    let frame = 0

    const tick = (time: number) => {
      field.step(time)
      field.draw(ctx, color)
      frame = requestAnimationFrame(tick)
    }
    const update = () => {
      cancelAnimationFrame(frame)
      frame = 0
      if (reducedMotion.matches) field.draw(ctx, color, true)
      else if (onScreen) frame = requestAnimationFrame(tick)
    }
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      color = getComputedStyle(canvas).color
      field.resize(width, height)
      update()
    }
    // The canvas sits behind the content, so the pointer is read from the window.
    const onPointerMove = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect()
      field.movePointer(event.clientX - box.left, event.clientY - box.top)
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
    const visibility = new IntersectionObserver(entries => {
      onScreen = entries[0].isIntersecting
      update()
    })
    visibility.observe(canvas)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    reducedMotion.addEventListener('change', update)

    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      visibility.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
      reducedMotion.removeEventListener('change', update)
    }
  }, [])

  return <canvas ref={ref} className={`${styles.field} ${className}`} aria-hidden="true" {...rest} />
}
