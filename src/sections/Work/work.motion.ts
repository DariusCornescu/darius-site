import { gsap, MOTION_NARROW, MOTION_WIDE } from '@/motion/gsap'

// Wide screens: the section pins and the cards run past from right to left,
// each one tilting into place as it enters, like a lane passing by.
// Narrow screens: the cards are stacked and simply rise in.
export function workMotion(root: HTMLElement) {
  const mm = gsap.matchMedia()
  mm.add(MOTION_WIDE, () => {
    const rail = root.querySelector<HTMLElement>('[data-rail]')!
    const distance = () => rail.scrollWidth - window.innerWidth
    const run = gsap.to(rail, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: root,
        start: 'top top',
        end: () => `+=${distance()}`,
        pin: true,
        scrub: 0.8,
        invalidateOnRefresh: true,
      },
    })
    gsap.utils.toArray<HTMLElement>('[data-card]').forEach(card => {
      gsap.from(card, {
        rotate: 3, yPercent: 6, opacity: 0.35, ease: 'power2.out',
        scrollTrigger: { trigger: card, containerAnimation: run, start: 'left 95%', end: 'left 55%', scrub: true },
      })
    })
  }, root)
  mm.add(MOTION_NARROW, () => {
    gsap.utils.toArray<HTMLElement>('[data-card]').forEach(card => {
      gsap.from(card, { y: 60, autoAlpha: 0, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: card, start: 'top 85%' } })
    })
  }, root)
  return () => mm.revert()
}
