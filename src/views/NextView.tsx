'use client'

import { ui } from '@/content'
import ContactBand from '@/components/ContactBand/ContactBand'
import RoadBook from '@/components/Reactive/RoadBook'
import { useLocale } from '@/i18n/LocaleContext'
import { pick } from '@/i18n/types'

export default function NextView() {
  const { locale } = useLocale()
  // Word joiners keep the year range on one line.
  const title = pick(ui.pillars.nextTitle, locale).replace('–', '\u2060–\u2060')

  return (
    <>
      <div className="container">
        <RoadBook>
          <h1>{title}</h1>
          <p>{pick(ui.pillars.nextSubtitle, locale)}</p>
        </RoadBook>
      </div>
      <ContactBand />
    </>
  )
}
