import { gsap, MOTION, MOTION_WIDE } from '@/motion/gsap'

// The title and the results sheet rise in on load. On wide screens the stage
// then pins and the chapters cross-fade one by one as you scroll.
export function projectStoryMotion(root: HTMLElement) {
  const mm = gsap.matchMedia()
  mm.add(MOTION, () => {
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .from('[data-title-line]', { yPercent: 110, duration: 1.1, stagger: 0.08 })
      .from('[data-intro-fade]', { autoAlpha: 0, y: 18, duration: 0.8, stagger: 0.08 }, 0.4)
  }, root)
  mm.add(MOTION_WIDE, () => {
    const chapters = gsap.utils.toArray<HTMLElement>('[data-chapter]')
    const dots = gsap.utils.toArray<HTMLElement>('[data-dot]')
    const count = chapters.length
    gsap.set(chapters.slice(1), { autoAlpha: 0, y: 40 })
    gsap.set(dots[0], { backgroundColor: 'var(--accent)' })

    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: {
        trigger: '[data-stage]',
        start: 'top top',
        end: () => `+=${window.innerHeight * count}`,
        pin: true,
        scrub: 0.6,
        snap: { snapTo: 'labelsDirectional', duration: { min: 0.2, max: 0.6 } },
      },
    })
    tl.addLabel('c0')
    tl.to('[data-panel]', { rotate: -3, scale: 0.92, ease: 'none', duration: count }, 0)
    tl.to('[data-panel-stripes]', { yPercent: -40, ease: 'none', duration: count }, 0)
    chapters.forEach((chapter, i) => {
      if (i === count - 1) return
      tl.to(chapter, { autoAlpha: 0, y: -40, duration: 0.4 }, i + 0.6)
        .to(chapters[i + 1], { autoAlpha: 1, y: 0, duration: 0.4 }, i + 0.6)
        .to(dots[i], { backgroundColor: 'transparent', duration: 0.1 }, i + 0.8)
        .to(dots[i + 1], { backgroundColor: 'var(--accent)', duration: 0.1 }, i + 0.8)
        .addLabel(`c${i + 1}`, i + 1)
    })
    tl.to({}, { duration: 0.3 })
  }, root)
  return () => mm.revert()
}
