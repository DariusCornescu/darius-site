import { gsap, MOTION } from '@/motion/gsap'

// The title and intro rise in on load; chapters and screenshots rise in as
// they reach the lower part of the screen. Nothing is pinned.
export function projectStoryMotion(root: HTMLElement) {
  const mm = gsap.matchMedia()
  mm.add(MOTION, () => {
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .from('[data-title-line]', { yPercent: 110, duration: 1.1, stagger: 0.08 })
      .from('[data-intro-fade]', { autoAlpha: 0, y: 18, duration: 0.8, stagger: 0.08 }, 0.4)

    gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach(el => {
      gsap.from(el, { y: 50, autoAlpha: 0, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } })
    })
  }, root)
  return () => mm.revert()
}
