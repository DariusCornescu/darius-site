import Image from 'next/image'
import type { Frame, PlacedMedia } from '@/content'
import styles from './Media.module.css'

type Props = {
  media: PlacedMedia
  frame: Frame
  address?: string // shown in the browser frame's address bar
  sizes?: string
  priority?: boolean
  className?: string
} & Omit<React.ComponentProps<'figure'>, 'className'>

// One project image in the frame that suits it: a browser window for web
// apps, a phone for mobile apps, a plain figure for research. If the file is
// not in public/ yet, it shows a hatched placeholder that says what to capture
// and where to put it.
export default function Media({ media, frame, address, sizes = '(max-width: 800px) 100vw, 60vw', priority, className = '', ...rest }: Props) {
  return (
    <figure className={`${styles.media} ${styles[frame]} ${className}`} {...rest}>
      <div className={styles.device}>
        {frame === 'browser' && (
          <div className={styles.chrome} aria-hidden="true">
            <i /><i /><i />
            {address && <span className="mono">{address}</span>}
          </div>
        )}
        <div className={styles.screen}>
          {media.exists ? (
            <Image src={media.src} alt={media.alt} fill sizes={sizes} priority={priority} className={styles.image} />
          ) : (
            <div className={styles.placeholder} role="img" aria-label={`Screenshot to come: ${media.alt}`}>
              <span className="mono">Screenshot to come</span>
              <p>{media.alt}</p>
              <code className="mono">public{media.src}</code>
            </div>
          )}
        </div>
      </div>
      {media.caption && <figcaption className="mono">{media.caption}</figcaption>}
    </figure>
  )
}
