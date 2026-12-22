'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent, ReactNode } from 'react'
import { useLocale } from '@/i18n/LocaleContext'
import { pick, type Locale, type Localized } from '@/i18n/types'
import { activeFilters, runQuery, type Company, type Dataset, type Parse, type Run } from '@/lib/intent/engine'
import styles from './Terminal.module.css'

type View = { kind: 'home' } | { kind: 'error'; query: string } | { kind: 'result'; run: Run }

const FIRST_ROWS = 6
const MORE_ROWS = 20
const MAX_LENGTH = 240
const REPO = 'https://github.com/DariusCornescu/Intent-Qualification-Verdion'
// Questions from the project's own runs, and the same ones asked in Romanian.
const EXAMPLES: Localized<string[]> = {
  en: [
    'Pharmaceutical companies in Switzerland',
    'Food and beverage manufacturers in France',
    'Clean energy startups founded after 2018 with fewer than 200 employees',
    'Construction companies in the United States with revenue over $50 million',
    'Software companies in Europe excluding the United Kingdom',
    'Logistic companies in Romania',
  ],
  ro: [
    'Companii farmaceutice din Elveția',
    'Producători de alimente și băuturi din Franța',
    'Companii de energie curată fondate după 2018, cu mai puțin de 200 de angajați',
    'Companii de construcții din Statele Unite cu venituri de peste 50 de milioane de dolari',
    'Companii de software din Europa, cu excepția Regatului Unit',
    'Companii de logistică din România',
  ],
}
// Commands of the old terminal still work: they all lead back to the first screen.
const HOME_COMMANDS = new Set(['clear', 'cls', 'help', '?', 'examples', 'intent', 'intent examples', 'intent help'])

const speak = (locale: Locale) => (en: string, ro: string) => (locale === 'ro' ? ro : en)
const ms = (value: number, locale: Locale) => (value < 0.1 ? '< 0.1 ms' : `${value.toLocaleString(locale === 'ro' ? 'ro-RO' : 'en-US', { maximumFractionDigits: 1 })} ms`)

function counted(count: number, locale: Locale, one: string, many: string): string {
  if (count === 1) return `1 ${one}`
  // Romanian puts "de" from 20 on: 19 companii, 20 de companii, 101 companii.
  const last = count % 100
  const joint = locale === 'ro' && count > 0 && (last === 0 || last > 19) ? 'de ' : ''
  return `${count.toLocaleString(locale === 'ro' ? 'ro-RO' : 'en-US')} ${joint}${many}`
}
const companies = (count: number, locale: Locale) =>
  locale === 'ro' ? counted(count, locale, 'companie', 'companii') : counted(count, locale, 'company', 'companies')

let dataset: Promise<Dataset> | null = null
let loaded = false
function loadDataset(): Promise<Dataset> {
  dataset ??= fetch('/demos/intent/data.json', { signal: AbortSignal.timeout(20_000) })
    .then((response) => {
      if (!response.ok) throw new Error(String(response.status))
      return response.json() as Promise<Dataset>
    })
    .then((data) => {
      loaded = true
      return data
    })
    .catch((error) => {
      dataset = null
      throw error
    })
  return dataset
}

function headline(run: Run, locale: Locale): string {
  const t = speak(locale)
  if (run.outcome === 'unread') return t('Nothing to search for in that', 'Nu am găsit ce să caut')
  if (!run.results.length) return t('No company matches', 'Nicio companie nu se potrivește')
  const count = companies(run.results.length, locale)
  return run.results.length === 1 ? t(`${count} matches`, `${count} se potrivește`) : t(`${count} match`, `${count} se potrivesc`)
}

function explanation(run: Run, locale: Locale): string {
  const t = speak(locale)
  const words = run.parse.keywords.slice(0, 4).join(', ')
  if (run.outcome === 'unread') return t('Name a product, an industry, a place, a size or a year.', 'Numește un produs, o industrie, un loc, o mărime sau un an.')
  if (run.outcome === 'listed') {
    return run.kept
      ? t('Only filters in this question and no words to rank on, so the order means nothing.', 'Întrebarea are doar filtre, fără cuvinte după care să ordonez, așa că ordinea nu spune nimic.')
      : t('Nothing passes all the filters. Try a wider range.', 'Nimic nu trece de toate filtrele. Încearcă un interval mai larg.')
  }
  if (run.outcome === 'unmatched') {
    if (!run.kept) return t('Nothing passes all the filters. Try a wider range.', 'Nimic nu trece de toate filtrele. Încearcă un interval mai larg.')
    return run.kept < run.total
      ? t(`${companies(run.kept, locale)} passed the filters, but no profile mentions: ${words}.`, `${companies(run.kept, locale)} ${run.kept === 1 ? 'a' : 'au'} trecut de filtre, dar niciun profil nu conține: ${words}.`)
      : t(`No profile mentions: ${words}. The profiles are written in English.`, `Niciun profil nu conține: ${words}. Profilurile sunt scrise în engleză.`)
  }
  return run.results.length === 1
    ? t('The number is its BM25 score.', 'Numărul este scorul BM25.')
    : t('Best match first. The number is the BM25 score.', 'Cea mai bună potrivire e prima. Numărul este scorul BM25.')
}

// The numbers a query filtered on, so a company kept only because its number is missing says so.
function facts(company: Company, parse: Parse, locale: Locale): string {
  const t = speak(locale)
  const money = (value: number) => `$${value.toLocaleString(locale === 'ro' ? 'ro-RO' : 'en-US', { notation: value >= 1e6 ? 'compact' : 'standard', maximumFractionDigits: 1 })}`
  const list: string[] = []
  if (parse.staffMin !== null || parse.staffMax !== null) list.push(company.staff === null ? t('size unknown', 'mărime necunoscută') : counted(company.staff, locale, t('employee', 'angajat'), t('employees', 'angajați')))
  if (parse.revenueMin !== null || parse.revenueMax !== null) list.push(company.revenue === null ? t('revenue unknown', 'venituri necunoscute') : money(company.revenue))
  if (parse.yearMin !== null || parse.yearMax !== null) list.push(company.year === null ? t('year unknown', 'an necunoscut') : t(`since ${company.year}`, `din ${company.year}`))
  if (parse.public !== null && company.public === null) list.push(t('ownership unknown', 'acționariat necunoscut'))
  return list.join(' · ')
}

function Examples({ locale, onRun }: { locale: Locale; onRun: (query: string) => void }) {
  return (
    <ul className={styles.examples}>
      {pick(EXAMPLES, locale).map((query) => (
        <li key={query}>
          <button type="button" onClick={() => onRun(query)}>
            {query}
            <span aria-hidden="true">→</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Stages({ run, locale }: { run: Run | null; locale: Locale }) {
  const t = speak(locale)
  let bodies: ReactNode[]
  if (run) {
    const { parse } = run
    const filters = activeFilters(parse, locale)
    const words = parse.keywords.slice(0, 4).join(', ') + (parse.keywords.length > 4 ? ` +${parse.keywords.length - 4}` : '')
    bodies = [
      <>
        <p>
          {parse.source === 'recorded'
            ? t('A replay: this is what the full pipeline’s LLM returned for this question.', 'O reluare: asta a returnat LLM-ul din pipeline-ul complet pentru întrebarea asta.')
            : t(`Read by rules in ${ms(run.ms.parse, locale)}. The full pipeline uses an LLM here.`, `Citită cu reguli în ${ms(run.ms.parse, locale)}. Pipeline-ul complet folosește aici un LLM.`)}
        </p>
        {parse.translated && <p>{t('Put into English word by word: ', 'Trecută în engleză cuvânt cu cuvânt: ')}<q lang="en">{parse.translated}</q></p>}
        {filters.length > 0 && <ul className={styles.filters}>{filters.map((filter) => <li key={filter}>{filter}</li>)}</ul>}
        {words && <p>{t('Ranks on: ', 'Ordonează după: ')}<span lang="en">{words}</span></p>}
      </>,
      <p key="filter">
        {`${run.total} → ${companies(run.kept, locale)}, ${ms(run.ms.filter, locale)}.`}
        {run.naicsRelaxed && ` ${t('The industry codes left too few, so they were dropped.', 'Codurile de industrie lăsau prea puține, așa că au fost scoase.')}`}
      </p>,
      <p key="rank">
        {run.parse.keywords.length
          ? t(`${run.kept} → ${run.ranked ? run.results.length : 0} with a match, ${ms(run.ms.rank, locale)}.`, `${run.kept} → ${run.ranked ? run.results.length : 0} cu potrivire, ${ms(run.ms.rank, locale)}.`)
          : t('Skipped: no words to rank on.', 'Sărit: niciun cuvânt după care să ordoneze.')}
        {' '}{t('The full pipeline adds sentence embeddings.', 'Pipeline-ul complet adaugă embeddings de propoziții.')}
      </p>,
    ]
  } else {
    bodies = [
      <p key="parse">{t('Rules pick out places, sizes, years and industries. The full pipeline uses an LLM here.', 'Regulile extrag locuri, mărimi, ani și industrii. Pipeline-ul complet folosește aici un LLM.')}</p>,
      <p key="filter">{t('Country, headcount, revenue, year and industry code. A missing number never rejects a company.', 'Țară, angajați, venituri, an și cod de industrie. O cifră lipsă nu elimină o companie.')}</p>,
      <p key="rank">{t('BM25 scores the words of each profile. The full pipeline adds sentence embeddings.', 'BM25 punctează cuvintele din fiecare profil. Pipeline-ul complet adaugă embeddings de propoziții.')}</p>,
    ]
  }
  const names = [t('Read the question', 'Citește întrebarea'), t('Filter on facts', 'Filtrează pe criterii'), t('Rank by words', 'Ordonează după cuvinte'), t('Check with an LLM', 'Verifică cu un LLM')]
  bodies.push(<p key="llm">{t('Not run here. The full pipeline does this only for complex questions.', 'Nu rulează aici. Pipeline-ul complet face asta doar la întrebările complexe.')}</p>)

  return (
    <ol className={styles.stages}>
      {names.map((name, index) => (
        <li key={name} className={index === 3 ? styles.off : undefined}>
          <span className={styles.number} aria-hidden="true">{index}</span>
          <div>
            <h4>{name}</h4>
            {bodies[index]}
          </div>
        </li>
      ))}
    </ol>
  )
}

export default function Terminal() {
  const { locale } = useLocale()
  const t = speak(locale)
  const [view, setView] = useState<View>({ kind: 'home' })
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [blank, setBlank] = useState(false)
  const [shown, setShown] = useState(FIRST_ROWS)
  // Read out only when the focus stays in the field; otherwise it moves to the heading that says the same.
  const [announce, setAnnounce] = useState(false)
  const history = useRef<{ items: string[]; at: number; draft: string }>({ items: [], at: 0, draft: '' })
  const input = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const moveFocus = useRef(false)
  const id = useId()

  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    heading.current?.focus()
  }, [view])

  const goHome = () => {
    setView({ kind: 'home' })
    setValue('')
    setAnnounce(true)
    input.current?.focus({ preventScroll: true })
    // A long list closing below can leave the field above the screen.
    input.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }

  const run = async (typed: string, fromField = false) => {
    if (busy) return
    const text = typed.trim()
    // intent "…" was the command of the old terminal.
    const query = text.replace(/^intent\s+(?=["'“„])/i, '').replace(/^["'“”„]+|["'“”]+$/g, '').trim()
    if (!query) {
      setBlank(true)
      input.current?.focus()
      return
    }
    setBlank(false)
    const { items } = history.current
    const past = [...items.filter((item) => item !== query), query]
    if (HOME_COMMANDS.has(query.toLowerCase())) {
      history.current.at = items.length
      goHome()
      return
    }
    // The question stays in the field, so the first press of the up arrow has to reach the one before it.
    history.current = { items: past, at: past.length - 1, draft: '' }
    setValue(query)
    if (!loaded) setBusy(true)
    // On a phone the keyboard covers the answer, so there the focus moves on and closes it.
    const stay = fromField && !window.matchMedia('(pointer: coarse)').matches
    try {
      const data = await loadDataset()
      setView({ kind: 'result', run: runQuery(query.slice(0, MAX_LENGTH), data) })
    } catch {
      setView({ kind: 'error', query })
    }
    moveFocus.current = !stay
    setAnnounce(stay)
    setShown(FIRST_ROWS)
    setBusy(false)
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void run(value, true)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    const past = history.current
    if (!past.items.length) return
    event.preventDefault()
    if (past.at === past.items.length) past.draft = value
    past.at = Math.max(0, Math.min(past.items.length, past.at + (event.key === 'ArrowUp' ? -1 : 1)))
    setValue(past.items[past.at] ?? past.draft)
  }
  const showMore = () => {
    const next = shown
    setShown(shown + MORE_ROWS)
    // The button moves down or goes away, so the reader continues on the first new row.
    requestAnimationFrame(() => (list.current?.children[next] as HTMLElement | undefined)?.focus({ preventScroll: true }))
  }

  const result = view.kind === 'result' ? view.run : null
  const rows = result?.results.slice(0, shown) ?? []
  const left = result ? result.results.length - rows.length : 0
  const title =
    view.kind === 'home' ? t('Questions to start from', 'Întrebări de început') : view.kind === 'error' ? t('The company data did not load', 'Datele despre companii nu s-au încărcat') : headline(view.run, locale)
  const note = view.kind === 'home' ? t('Pick one, or type your own above.', 'Alege una sau scrie-o pe a ta mai sus.') : view.kind === 'error' ? t('Check the connection and try again.', 'Verifică conexiunea și încearcă din nou.') : explanation(view.run, locale) + (view.run.results.length ? '' : t(' These questions work:', ' Întrebările acestea merg:'))
  const message = busy
    ? t('Loading the 477 company profiles…', 'Se încarcă cele 477 de profiluri…')
    : blank
      ? t('Type a question first.', 'Scrie întâi o întrebare.')
      : value.length >= MAX_LENGTH
        ? t(`A question can have ${MAX_LENGTH} characters at most.`, `O întrebare poate avea cel mult ${MAX_LENGTH} de caractere.`)
        : ''

  return (
    <div className={styles.search}>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <label htmlFor={`${id}-q`}>{t('Which companies are you looking for?', 'Ce companii cauți?')}</label>
        <div className={styles.field}>
          <input
            ref={input}
            id={`${id}-q`}
            type="text"
            value={value}
            maxLength={MAX_LENGTH}
            aria-describedby={`${id}-hint`}
            aria-invalid={blank || undefined}
            placeholder={t('Fintech companies in Germany', 'Companii fintech din Germania')}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            onFocus={() => void loadDataset().catch(() => {})}
            onChange={(event) => {
              setValue(event.target.value)
              setBlank(false)
              history.current.at = history.current.items.length
            }}
            onKeyDown={onKeyDown}
          />
          <button type="submit" className="buttonPrimary" aria-disabled={busy}>{t('Search', 'Caută')}</button>
        </div>
        <div className={styles.under}>
          <p id={`${id}-hint`} hidden={message !== ''}>
            {t('477 real company profiles, searched in your browser. What you type is not sent anywhere.', '477 de profiluri reale de companii, căutate în browserul tău. Ce scrii nu este trimis nicăieri.')}
            <span className={styles.keys}>
              {' '}{t('Earlier questions:', 'Întrebări anterioare:')} <kbd>↑</kbd> <kbd>↓</kbd>
            </span>
          </p>
          <p role="status">{message}{announce && !busy && !blank &&<span className={styles.srOnly}>{`${title}. ${note}`}</span>}</p>
        </div>
      </form>

      <div className={styles.body} aria-busy={busy}>
        <section className={styles.answer} aria-labelledby={`${id}-title`}>
          <div className={styles.answerHead}>
            <h3 ref={heading} id={`${id}-title`} tabIndex={-1}>{title}</h3>
            {view.kind !== 'home' && <button type="button" onClick={goHome}>{t('Clear', 'Golește')}</button>}
            <p>{note}</p>
          </div>
          {view.kind === 'error' && <button type="button" className={styles.more} onClick={() => void run(view.query)}>{t('Try again', 'Încearcă din nou')}</button>}
          {rows.length > 0 && result && (
            <ol className={styles.results} ref={list}>
              {rows.map(({ company, score }, index) => {
                const known = facts(company, result.parse, locale)
                return (
                  <li key={`${company.name}-${index}`} tabIndex={-1}>
                    <span className={styles.number} aria-hidden="true">{index + 1}</span>
                    <div className={styles.who}>
                      <b>{company.name}</b>
                      <span lang="en">{company.industry}</span>
                    </div>
                    <div className={styles.where}>
                      <span>{[company.town, company.code].filter(Boolean).join(', ')}</span>
                      {known && <span>{known}</span>}
                    </div>
                    {result.ranked && <span className={styles.score}><span className={styles.srOnly}>BM25 </span>{score.toFixed(2)}</span>}
                  </li>
                )
              })}
            </ol>
          )}
          {left > 0 && (
            <button type="button" className={styles.more} onClick={showMore}>
              {t(`Show ${Math.min(left, MORE_ROWS)} more`, `Arată încă ${Math.min(left, MORE_ROWS)}`)}
              <span>{t(`${left} left`, `${left} rămase`)}</span>
            </button>
          )}
          {(view.kind === 'home' || (result && !result.results.length)) && <Examples locale={locale} onRun={(query) => void run(query)} />}
        </section>

        <section className={styles.trace} aria-labelledby={`${id}-trace`}>
          <h3 id={`${id}-trace`}>{result ? t('What happened to this question', 'Ce s-a întâmplat cu întrebarea') : t('What happens to a question', 'Ce se întâmplă cu o întrebare')}</h3>
          <Stages run={result} locale={locale} />
          <p className={styles.links}>
            <Link href="/work/intent-qualification">{t('Case study', 'Studiu de caz')} →</Link>
            <a href={REPO} target="_blank" rel="noopener noreferrer">{t('Full pipeline on GitHub', 'Pipeline-ul complet pe GitHub')} ↗</a>
          </p>
        </section>
      </div>
    </div>
  )
}
