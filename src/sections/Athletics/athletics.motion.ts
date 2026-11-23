import { gsap, MOTION } from '@/motion/gsap'

// The stage pins; each moment of the athletics career takes over the screen
// and its time counts up like a clock. Then the personal bests rise in.
export function athleticsMotion(root: HTMLElement) {
  const mm = gsap.matchMedia()
  mm.add(MOTION, () => {
    const slides = gsap.utils.toArray<HTMLElement>('[data-moment]')
    const stats = gsap.utils.toArray<HTMLElement>('[data-stat]')
    const ticks = gsap.utils.toArray<HTMLElement>('[data-tick]')
    gsap.set(slides.slice(1), { autoAlpha: 0, yPercent: 12 })

    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: {
        trigger: '[data-stage]',
        start: 'top top',
        end: () => `+=${window.innerHeight * slides.length}`,
        pin: true,
        scrub: 0.6,
        snap: { snapTo: 'labelsDirectional', duration: { min: 0.2, max: 0.6 }, ease: 'power1.inOut' },
      },
    })

    tl.addLabel('m0')
    tl.to('[data-progress]', { scaleX: 1, ease: 'none', duration: slides.length }, 0)
    slides.forEach((slide, i) => {
      // Count the time up from zero when its moment arrives.
      const stat = stats[i]
      const target = parseFloat(stat.dataset.value ?? '0')
      const decimals = (stat.dataset.value ?? '').split('.')[1]?.length ?? 0
      const counter = { v: 0 }
      tl.fromTo(counter, { v: 0 }, {
        v: target, duration: 0.5, ease: 'power3.out',
        onUpdate: () => { stat.textContent = counter.v.toFixed(decimals) },
      }, i)
      tl.to(ticks[i], { color: 'var(--signal)', duration: 0.1 }, i)
      if (i < slides.length - 1) {
        tl.to(slide, { autoAlpha: 0, yPercent: -12, duration: 0.4 }, i + 0.6)
          .to(slides[i + 1], { autoAlpha: 1, yPercent: 0, duration: 0.4 }, i + 0.6)
          .to(ticks[i], { color: 'var(--muted)', duration: 0.1 }, i + 0.9)
          .addLabel(`m${i + 1}`, i + 1)
      }
    })

    gsap.from('[data-pb]', {
      yPercent: 40, autoAlpha: 0, stagger: 0.07, duration: 0.9, ease: 'expo.out',
      scrollTrigger: { trigger: '[data-board]', start: 'top 80%' },
    })
  }, root)
  return () => mm.revert()
}
