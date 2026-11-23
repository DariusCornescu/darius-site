import { gsap, MOTION } from '@/motion/gsap'

// Words light up one by one as you read.
export function bridgeMotion(root: HTMLElement) {
  const mm = gsap.matchMedia()
  mm.add(MOTION, () => {
    gsap.fromTo('[data-word]', { opacity: 0.14 }, {
      opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: root, start: 'top 75%', end: 'bottom 60%', scrub: true },
    })
  }, root)
  return () => mm.revert()
}
