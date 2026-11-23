// The one place GSAP is set up. Every `*.motion.ts` file imports from here.
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

// Media queries for gsap.matchMedia(). Animation only ever runs when the
// visitor has not asked for reduced motion; pinned, scroll-driven layouts
// additionally need a wide screen.
export const MOTION = '(prefers-reduced-motion: no-preference)'
export const MOTION_WIDE = `${MOTION} and (min-width: 800px)`
export const MOTION_NARROW = `${MOTION} and (max-width: 799px)`

export { gsap, ScrollTrigger }
