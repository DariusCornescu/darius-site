'use client'

import Image from 'next/image'
import { ui, type MediaFrame, type ProjectMediaItem } from '@/content'
import { useLocale } from '@/i18n/LocaleContext'
import { pick } from '@/i18n/types'
import styles from './ProjectMedia.module.css'

type Props = {
  item: ProjectMediaItem
  address?: string
  /** The first picture of the page. */
  priority?: boolean
  /** On the first screen, but not first in line. */
  eager?: boolean
  compact?: boolean
}

// Holds the place of a picture saved without its size. Once loaded it takes its own proportions.
const placeholder: Record<MediaFrame, [number, number]> = {
  browser: [1600, 1000],
  figure: [1600, 900],
  phone: [1050, 2048],
}

export default function ProjectMedia({ item, priority, eager = priority, compact }: Props) {
  const { locale } = useLocale()
  const alt = pick(item.alt, locale)
  const caption = item.caption ? pick(item.caption, locale) : undefined
  const [width, height] = item.size ?? placeholder[item.frame]

  return (
    <figure className={`${styles.figure} ${styles[item.frame] ?? ''} ${compact ? styles.compact : ''}`}>
      <div className={styles.frameBox}>
        {item.exists ? (
          <Image
            src={item.src}
            alt={alt}
            width={width}
            height={height}
            loading={eager ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            sizes={
              item.frame === 'phone'
                ? '(max-width: 740px) 45vw, 340px'
                : (item.wide ?? priority)
                  ? '(max-width: 1640px) 88vw, 1430px'
                  : '(max-width: 740px) 88vw, (max-width: 1640px) 44vw, 710px'
            }
            className={styles.img}
          />
        ) : (
          <div className={styles.placeholder}>
            <span className={`mono ${styles.phTag}`}>{pick(ui.common.screenshotSoon, locale)}</span>
            <p>{alt}</p>
          </div>
        )}
      </div>
      {caption && <figcaption className={styles.caption}>{caption}</figcaption>}
    </figure>
  )
}
