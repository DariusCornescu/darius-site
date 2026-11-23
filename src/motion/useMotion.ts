import { useLayoutEffect, useRef } from 'react'

// A motion function animates everything inside `root` and returns its cleanup.
// Each section keeps its own in a `*.motion.ts` file next to the markup.
export type Motion = (root: HTMLElement) => () => void

// Attach the returned ref to the section's root element.
export function useMotion<T extends HTMLElement>(motion: Motion) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => (ref.current ? motion(ref.current) : undefined), [motion])
  return ref
}
