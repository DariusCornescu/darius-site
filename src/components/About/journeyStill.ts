import { getImageProps } from 'next/image'
import { CINEMA_PLATES } from './journeyCinemaMath'

// Attributes of one still of the journey, in its wide and tall version. The page and the version
// without motion both use this, so the browser reuses the file it already has.
export function stillProps(index: number) {
  const plate = CINEMA_PLATES[index]
  const common = { alt: '', fill: true, sizes: '100vw' } as const
  const { props: wide } = getImageProps({ ...common, src: plate.src })
  const { props: tall } = getImageProps({ ...common, src: plate.tall })
  return { src: wide.src, sizes: '100vw', wide: wide.srcSet ?? '', tall: tall.srcSet ?? '' }
}
