// The journey without motion: one still picture per chapter, as plain images.
// No WebGL, no canvas and no frame loop, so it costs nothing while the page rests.

import { PORTRAIT, neighbours, plateAt } from './journeyCinemaMath'
import { stillProps } from './journeyStill'

export type CinemaOptions = {
  background: string
  signal: string
  light: boolean
  reducedMotion?: boolean
  onReady?: () => void
}

export type CinemaController = {
  setProgress: (progress: number) => void
  setPointer: (x: number, y: number) => void
  setActive: (active: boolean) => void
  resize: () => void
  dispose: () => void
}

const FADE_MS = 220

export function createCinema(canvas: HTMLCanvasElement, options: CinemaOptions): CinemaController {
  // The pictures lie under the canvas, which stays empty and clear.
  const layer = document.createElement('div')
  layer.className = 'journey-plates'
  layer.style.cssText = 'position:absolute;inset:0;isolation:isolate'
  canvas.before(layer)

  const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)
  const pictures: (HTMLImageElement | undefined)[] = []
  let wanted = -1
  let shown = -1
  let top = 0
  let disposed = false

  const load = (index: number) => {
    const known = pictures[index]
    if (known) return known
    const still = stillProps(index)
    const frame = document.createElement('picture')
    const tall = document.createElement('source')
    tall.media = PORTRAIT
    tall.sizes = still.sizes
    tall.srcset = still.tall
    const img = document.createElement('img')
    img.alt = ''
    img.decoding = 'async'
    img.style.cssText = `position:absolute;inset:0;width:100%;height:100%;object-fit:cover;visibility:hidden`
    // `sizes` before `srcset`, or the browser may pick a file for the wrong width.
    img.sizes = still.sizes
    img.srcset = still.wide
    // Into the picture before `src`, or a tall screen would also ask for the wide file.
    frame.append(tall, img)
    img.src = still.src
    layer.append(frame)
    pictures[index] = img
    return img
  }

  const show = (index: number) => {
    const img = load(index)
    img.fetchPriority = 'high'
    img.decode().then(
      () => {
        if (disposed || wanted !== index || shown === index) return
        const first = shown < 0
        shown = index
        img.style.zIndex = String(++top)
        img.style.visibility = 'visible'
        const settle = () => {
          if (shown !== index) return
          for (const other of pictures) if (other && other !== img) other.style.visibility = 'hidden'
        }
        if (first) {
          options.onReady?.()
        } else {
          img.animate({ opacity: [0, 1] }, { duration: FADE_MS, easing: 'ease-out' }).onfinish = settle
        }
        if (!saveData) neighbours(index).forEach(load)
      },
      () => {
        // The picture did not arrive: keep the previous one and ask again on the next visit.
        if (pictures[index] !== img) return
        img.parentElement?.remove()
        pictures[index] = undefined
        if (wanted === index) wanted = -1
      },
    )
  }

  return {
    setProgress(progress) {
      const next = plateAt(progress, wanted)
      if (next === wanted) return
      wanted = next
      // Scrolling back before the new picture arrived leaves the right one already on screen.
      if (next !== shown) show(next)
    },
    setPointer() {},
    setActive() {},
    resize() {},
    dispose() {
      disposed = true
      layer.remove()
    },
  }
}
