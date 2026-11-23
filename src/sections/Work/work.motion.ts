import { gsap, MOTION } from '@/motion/gsap'

// Each project rises in as it reaches the lower part of the screen.
export function workMotion(root: HTMLElement) {
  const mm = gsap.matchMedia()
  mm.add(MOTION, () => {
    gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach(item => {
      gsap.from(item, { y: 60, autoAlpha: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: item, start: 'top 85%' } })
    })
  }, root)
  return () => mm.revert()
}
