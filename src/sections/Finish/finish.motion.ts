import { gsap, MOTION } from '@/motion/gsap'

// The word breaks the tape, then the contact block develops left to right,
// the way a photo-finish image is read.
export function finishMotion(root: HTMLElement) {
  const mm = gsap.matchMedia()
  mm.add(MOTION, () => {
    gsap.timeline({ scrollTrigger: { trigger: root, start: 'top 85%', end: 'top 20%', scrub: true } })
      .from('[data-tape]', { scaleX: 0, transformOrigin: 'left', ease: 'none' })
      .from('[data-finish]', { xPercent: -30, opacity: 0, ease: 'none' }, 0)
    gsap.from('[data-develop]', {
      clipPath: 'inset(0 100% 0 0)', duration: 1.4, ease: 'power2.inOut',
      scrollTrigger: { trigger: root, start: 'top 55%' },
    })
  }, root)
  return () => mm.revert()
}
