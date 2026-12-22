'use client'

import { useLocale } from '@/i18n/LocaleContext'

// Named in the language it leads to, for the reader who cannot follow the current one.
export default function LangSwitch({ className, codeClass, nameClass }: { className?: string; codeClass?: string; nameClass?: string }) {
  const { locale, toggleLocale } = useLocale()
  const toRo = locale === 'en'

  return (
    <button
      type="button"
      lang={toRo ? 'ro' : 'en'}
      aria-label={toRo ? 'Schimbă limba în română (RO)' : 'Switch the language to English (EN)'}
      onClick={toggleLocale}
      className={className}
    >
      <span className={nameClass}>{toRo ? 'Română' : 'English'}</span>
      {codeClass && <span className={codeClass}>{toRo ? 'RO' : 'EN'}</span>}
    </button>
  )
}
