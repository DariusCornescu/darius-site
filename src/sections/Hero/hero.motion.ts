import { gsap, MOTION } from '@/motion/gsap'

// Letters drive out of the blocks on load. On scroll the name lifts away and
// the lanes and the small print fade.
export function heroMotion(root: HTMLElement) {
  const mm = gsap.matchMedia()
  mm.add(MOTION, () => {
    gsap.from('[data-char]', { yPercent: 110, duration: 1.1, stagger: 0.03, delay: 0.15, ease: 'expo.out' })

    gsap.timeline({ scrollTrigger: { trigger: root, start: 'top top', end: 'bottom top', scrub: true } })
      .to('[data-name]', { yPercent: -35, ease: 'none' }, 0)
      .to('[data-lanes]', { opacity: 0, ease: 'none' }, 0)
      .to('[data-fade]', { autoAlpha: 0, ease: 'none' }, 0)
  }, root)
  return () => mm.revert()
}
