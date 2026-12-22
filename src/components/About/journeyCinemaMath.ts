// Which picture of the trail the still version of the journey shows, and how each one is framed.
// Kept free of the DOM so it can be tested directly with `node --test`.

// The pictures are frames of the 3D scene itself, so waiting for it, or doing without it, shows the
// same mountain. Take them again when the scene changes.
export type CinemaPlateSpec = {
  index: number
  id: string
  /** 16:9 frame, for screens wider than PORTRAIT. */
  src: string
  /** 9:16 frame, for the others. */
  tall: string
}

export const PORTRAIT = '(max-aspect-ratio: 1/1)'

const IDS = ['opening', 'born', 'start', 'balkan', 'champion', 'university', 'lighter', 'next']

export const CINEMA_PLATES: readonly CinemaPlateSpec[] = IDS.map((id, index) => ({
  index,
  id,
  src: `/about/stills/stop-0${index}.webp`,
  tall: `/about/stills/stop-0${index}-tall.webp`,
}))

// How far past the halfway point the page must go before the picture changes, so that
// resting right on it does not flicker between two.
const HOLD = 0.04

export function plateAt(progress: number, current = -1): number {
  const last = CINEMA_PLATES.length - 1
  const at = Number.isFinite(progress) ? Math.min(last, Math.max(0, progress)) : 0
  if (current >= 0 && current <= last && Math.abs(at - current) <= 0.5 + HOLD) return current
  return Math.round(at)
}

/** The pictures on either side, the one ahead first. */
export function neighbours(index: number): number[] {
  return [index + 1, index - 1].filter((i) => i >= 0 && i < CINEMA_PLATES.length)
}
