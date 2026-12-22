// How the journey camera follows the scroll and how often, and how sharply, the scene is drawn.
// Only numbers here, so it can be tested without a GPU.

export type Follow = { at: number; speed: number }

const FOLLOW_TIME = 0.34
const FOLLOW_MAX_SPEED = 6

// Critically damped spring solved exactly for each step, so 30 and 165 fps give the same move.
// The pull is capped: a jump across the page becomes a fast glide instead of a cut.
export function follow(state: Follow, wanted: number, dt: number) {
  const reach = FOLLOW_MAX_SPEED * FOLLOW_TIME
  const offset = Math.min(reach, Math.max(-reach, state.at - wanted))
  const target = state.at - offset
  const omega = 2 / FOLLOW_TIME
  const drift = (state.speed + omega * offset) * dt
  const decay = Math.exp(-omega * dt)
  state.at = target + (offset + drift) * decay
  state.speed = (state.speed - omega * drift) * decay
  if (Math.abs(state.at - wanted) < 0.0002 && Math.abs(state.speed) < 0.002) {
    state.at = wanted
    state.speed = 0
  }
}

// Draws on every n-th screen refresh, so a fast screen gets an even rhythm near 60 fps.
export function createPacer() {
  let refresh = 1000 / 60
  let lastTick = 0
  let lastDraw = 0
  return {
    // Time between two drawn frames, in ms.
    interval(calm: boolean) {
      const every = Math.max(1, Math.floor(1000 / refresh / 54))
      return refresh * every * (calm ? 2 : 1)
    },
    // Called on every screen refresh. True when this one should be drawn.
    due(now: number, calm: boolean) {
      const gap = now - lastTick
      lastTick = now
      // Quick to believe short gaps and slow to believe long ones: a long gap is a late frame.
      if (gap > 2 && gap < 60) refresh += (gap - refresh) * (gap < refresh ? 0.12 : 0.01)
      if (now - lastDraw < this.interval(calm) - refresh * 0.5) return false
      lastDraw = now
      return true
    },
    rest() {
      lastTick = 0
      lastDraw = 0
    },
  }
}

const WINDOW = 45
const WINDOW_TIME = 1500
const STEP_DOWN = 0.85
export const LOWEST = 0.6
const GOOD_WINDOWS = 5
// Slower than this on average, at the lowest resolution, the page itself stops responding well.
const HOPELESS_GAP = 80
const HOPELESS_WINDOWS = 6
const PAUSE = 250

// Lowers the drawing resolution when frames come late and tries a higher one after a good
// stretch. A level that proved too heavy is not tried again, so the picture never pumps.
// Moving and resting keep a level each: at rest only half the frames are drawn, so a device that
// needs fewer pixels while scrolling can still show a sharp picture to someone who is reading.
export function createResolutionScaler(lowest = LOWEST) {
  const level = () => ({ scale: 1, ceiling: 1, good: 0, sinceRaise: Infinity })
  const moving = level()
  const resting = level()
  let now = moving
  let sum = 0
  let busy = 0
  let count = 0
  let pauses = 0
  let hopeless = 0
  const clear = () => {
    sum = 0
    busy = 0
    count = 0
  }
  return {
    get scale() {
      return now.scale
    },
    // True once the scene has proved far too heavy for this device.
    get hopeless() {
      return hopeless >= HOPELESS_WINDOWS
    },
    // Feeds the time since the previous drawn frame and how much of it went into preparing that
    // frame on the processor. True when the scale changed.
    sample(gap: number, interval: number, work = 0, calm = false) {
      const before = now.scale
      if (calm !== (now === resting)) {
        now = calm ? resting : moving
        clear()
        return now.scale !== before
      }
      // One long gap is a pause, several in a row are a device that cannot keep up.
      pauses = gap > PAUSE ? pauses + 1 : 0
      if (pauses === 1 || pauses === 2) return false
      sum += gap
      busy += work
      count++
      if (count < WINDOW && (count < 3 || sum < WINDOW_TIME)) return false
      const mean = sum / count
      // Fewer pixels only help a busy graphics chip. When preparing the frame alone takes this
      // much of the gap, the processor is the slow part: the rest of the page slows down with it.
      const processor = busy > sum * 0.22
      clear()
      now.sinceRaise++
      hopeless = mean > HOPELESS_GAP && (processor || now.scale <= lowest) ? hopeless + (mean > PAUSE ? 2 : 1) : 0
      if (mean > interval * 1.28) {
        now.good = 0
        if (now.scale <= lowest || processor) return false
        const lower = mean > HOPELESS_GAP * 2 ? lowest : Math.max(lowest, now.scale * STEP_DOWN)
        if (now.sinceRaise <= 4) now.ceiling = lower
        now.scale = lower
        return true
      }
      now.good = mean < interval * 1.1 ? now.good + 1 : 0
      if (now.good < GOOD_WINDOWS || now.scale >= now.ceiling) return false
      now.good = 0
      now.sinceRaise = 0
      now.scale = Math.min(now.ceiling, now.scale / STEP_DOWN)
      return true
    },
    reset() {
      clear()
      pauses = 0
      hopeless = 0
      for (const one of [moving, resting]) {
        one.good = 0
        one.ceiling = 1
      }
    },
  }
}
