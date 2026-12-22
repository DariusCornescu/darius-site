// The part of the Intent Qualification pipeline that can run in a browser:
// query parsing, hard filters and BM25 ranking over the real company profiles.
// The full pipeline (Python) parses with an LLM, fuses BM25 with embeddings and lets
// an LLM qualify the shortlist; none of that runs here, and the demo says so.
import type { Locale } from '@/i18n/types'
import { COUNTRIES_RO, fromRomanian, plain } from './romanian.ts'

export type Company = {
  name: string
  country: string
  code: string
  town: string
  region: string
  lat: number | null
  lng: number | null
  year: number | null
  staff: number | null
  revenue: number | null
  public: boolean | null
  naics: string[]
  industry: string
  text: string
}

type RecordedParse = {
  locations: string[]
  geo: { lat: number; lng: number; km: number; place?: string } | null
  staffMin: number | null
  staffMax: number | null
  revenueMin: number | null
  revenueMax: number | null
  yearMin: number | null
  yearMax: number | null
  public: boolean | null
  keywords: string[]
  naics: string[]
  complexity: string
}

export type Parse = RecordedParse & {
  excluded: string[]
  // NAICS prefixes of industries the query rules out ("not in construction").
  excludedNaics: string[]
  // Industries of the taxonomy that the rules recognised in the query.
  industries: string[]
  // 'recorded': what the pipeline's LLM returned for this exact query. 'rules': parsed here.
  source: 'recorded' | 'rules'
  // How a Romanian question was read before the rules ran.
  translated: string | null
}

export type Dataset = {
  companies: Company[]
  aliases: Record<string, string>
  regions: Record<string, string[]>
  // The project's own industry taxonomy: NAICS prefixes and related terms per industry.
  industries: Record<string, { naics: string[]; keywords: string[] }>
  recorded: Record<string, RecordedParse>
  examples: string[]
}

export type Ranked = { company: Company; score: number }

const STOP = new Set(
  ('a an and are as at be but by for from in into is it its of on or that the their to with within without which who whose can could would ' +
    'company companies firm firms business businesses startup startups provider providers near around close outside excluding except not other ' +
    'more less fewer greater than over under above below least most up between after before since founded established revenue annual employees employee staff people ' +
    'million billion thousand bn km public publicly traded listed private privately held based located focused using similar help make makes making provide provides providing offer offers offering ' +
    'show me my find list give all any some please us want need looking search get where what have has i we you your they there').split(' '),
)

const SHORT_PLACES = new Set(['uk', 'usa', 'uae', 'eu', 'g7'])

// The project's files spell a few countries in more than one way.
const SAME_COUNTRY: Record<string, string> = { 'korea, south': 'south korea', 'korea, north': 'north korea', tr: 'turkey', uae: 'united arab emirates' }
const country = (name: string) => SAME_COUNTRY[name] ?? name
const OTHER_NAMES: Record<string, string> = {
  turkish: 'turkey', turkiye: 'turkey', korean: 'south korea', holland: 'netherlands', uk: 'united kingdom', britain: 'united kingdom', 'great britain': 'united kingdom',
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function amount(digits: string, unit = ''): number {
  // Without a unit, 1.000 is a thousand written the European way.
  const number = !unit && /^\d{1,3}(\.\d{3})+$/.test(digits) ? digits.replace(/\./g, '') : digits.replace(/,/g, '')
  const scale = /^b/i.test(unit) ? 1e9 : /^m/i.test(unit) ? 1e6 : /^(k|thousand)/i.test(unit) ? 1e3 : 1
  return (Number.parseFloat(number) || 0) * scale
}

const NUMBER = String.raw`[$€£]?\s*(\d[\d,.]*)\s*(billion|million|thousand|bn|mn|b|m|k)?(?![a-z0-9])`
const MORE = '(?:more than|over|above|at least|greater than|exceeding)'
const LESS = '(?:fewer than|less than|under|below|at most|up to)'
const PEOPLE = '(?:employees|employee|people|staff|workers)'
const NOT = '(?:outside of|outside|excluding|except for|except|other than|not in|not from|but not|not)'

const NEGATED = new RegExp(`${NOT}\\s+(?:in\\s+|from\\s+)?(?:the\\s+)?$`)

type Index = { names: string[]; places: Map<string, string[]>; towns: Set<string> }
const indexes = new WeakMap<Dataset, Index>()

const spaced = (text: string) => ` ${plain(text).replace(/[^a-z0-9]+/g, ' ').trim()} `

// Every place name a query can use. Towns and regions are the ones the companies are in.
function indexOf(data: Dataset): Index {
  const known = indexes.get(data)
  if (known) return known
  const places = new Map<string, string[]>()
  // Three-letter country codes read as plain words ("and", "can", "per"), so only a few short names count.
  const add = (name: string, list: string[]) => {
    const key = plain(name)
    if (key.length > 3 || SHORT_PLACES.has(key)) places.set(key, list)
  }
  for (const [name, canonical] of Object.entries({ ...data.aliases, ...OTHER_NAMES })) add(name, [country(canonical)])
  for (const [name, list] of Object.entries(data.regions)) {
    for (const member of list) add(member, [country(member)])
    add(name, list.map(country))
  }
  const towns = new Set<string>()
  for (const company of data.companies) {
    for (const name of [company.town, company.region]) {
      const key = plain(name)
      if (key.length > 3 && !places.has(key)) towns.add(key)
    }
  }
  for (const town of towns) places.set(town, [town])
  // Longest names first, so "south africa" wins over "africa".
  const index = { names: [...places.keys()].sort((a, b) => b.length - a.length), places, towns }
  indexes.set(data, index)
  return index
}

type Place = { included: string[]; excluded: string[]; spans: [number, number][]; geo: RecordedParse['geo'] }

function locations(text: string, data: Dataset): Place {
  const { names, places, towns } = indexOf(data)
  const found: { start: number; end: number; name: string }[] = []
  for (const name of names) {
    if (!text.includes(name)) continue
    // "Reading" and "Mobile" are towns too, so a town counts only after a word like "in".
    const lead = towns.has(name) ? '(?<=\\b(?:in|from|near|around|of|to|outside|excluding|except|not|and|or|,)\\s+(?:the\\s+)?)' : '(?<![a-z])'
    for (const match of text.matchAll(new RegExp(`${lead}${escape(name)}(?![a-z])`, 'g'))) {
      const start = match.index
      const end = start + name.length
      if (!found.some((other) => start < other.end && end > other.start)) found.push({ start, end, name })
    }
  }
  found.sort((a, b) => a.start - b.start)

  const included: string[] = []
  const excluded: string[] = []
  let geo: Place['geo'] = null
  let previous: { end: number; negated: boolean } | null = null
  for (const item of found) {
    const before = text.slice(0, item.start)
    const joined: boolean = previous !== null && /^\s*(?:,|and|or|,\s*and|,\s*or)\s*(?:the\s+)?$/.test(text.slice(previous.end, item.start))
    const negated: boolean = NEGATED.test(before) || (joined && previous!.negated)
    ;(negated ? excluded : included).push(...places.get(item.name)!)
    previous = { end: item.end, negated }
    // "near Oslo", "within 100 km of Stockholm": a circle around the town, 50 km when no distance is given.
    const near = /(?:within\s+(\d+)\s*km\s+(?:of|from)|near|close to|around)\s+$/.exec(before)
    if (near && towns.has(item.name) && !negated) {
      const at = data.companies.find((company) => company.lat !== null && company.lng !== null && plain(company.town) === item.name)
      if (at) geo = { lat: at.lat!, lng: at.lng!, km: Number(near[1] ?? 50), place: item.name }
    }
  }
  return {
    included: [...new Set(included)].filter((place) => !excluded.includes(place)),
    excluded: [...new Set(excluded)],
    spans: found.map((item) => [item.start, item.end]),
    geo,
  }
}

const words = (text: string): string[] =>
  (plain(text).match(/[a-z0-9]+/g) ?? []).filter((word) => word.length > 1 && !STOP.has(word) && !/^\d+$/.test(word))

const stem = (word: string) =>
  word.length > 4 && word.endsWith('ies') ? `${word.slice(0, -3)}y` : word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word

export const tokens = (text: string): string[] => words(text).map(stem)

// "US" and "U.S." are the country, "us" in the middle of a sentence is not.
const normalize = (query: string): string =>
  plain(query.replace(/\bU\.\s?S\.(?:\s?A\.)?|\bUS\b/g, 'usa').replace(/\bU\.\s?K\./g, 'uk').replace(/\b(in|from|outside|across)\s+(the\s+)?us\b/gi, '$1 usa')).replace(/\s+/g, ' ').trim()

function parseWithRules(text: string, data: Dataset): Parse {
  const spans: [number, number][] = []
  // What a rule has read is cut out, so that "5m" or "greater" never becomes a ranking word.
  const find = (pattern: string) => {
    const match = new RegExp(pattern).exec(text)
    if (match) spans.push([match.index, match.index + match[0].length])
    return match
  }
  const parse: Parse = {
    locations: [], excluded: [], excludedNaics: [], industries: [], geo: null, staffMin: null, staffMax: null, revenueMin: null, revenueMax: null,
    yearMin: null, yearMax: null, public: null, keywords: [], naics: [], complexity: '', source: 'rules', translated: null,
  }

  const place = locations(text, data)
  parse.locations = place.included
  parse.excluded = place.excluded
  parse.geo = place.geo
  spans.push(...place.spans)

  let m = find(`(?:between\\s+)?${NUMBER}\\s*(?:and|to|-|–)\\s*${NUMBER}\\s+${PEOPLE}`)
  if (m) [parse.staffMin, parse.staffMax] = [amount(m[1], m[2]), amount(m[3], m[4])]
  else {
    if ((m = find(`${MORE}\\s+${NUMBER}\\s+${PEOPLE}`) ?? find(`(\\d[\\d,.]*)\\s*(k)?\\s*\\+\\s*${PEOPLE}`))) parse.staffMin = amount(m[1], m[2])
    if ((m = find(`${LESS}\\s+${NUMBER}\\s+${PEOPLE}`))) parse.staffMax = amount(m[1], m[2])
  }
  m = find(`revenue\\s+(?:of\\s+)?(?:between|from)\\s+${NUMBER}\\s+(?:and|to)\\s+${NUMBER}`)
  if (m) {
    // "from 10 to 50 million": the unit after the second number counts for both.
    const unit = m[2] ?? m[4]
    ;[parse.revenueMin, parse.revenueMax] = [amount(m[1], unit), amount(m[3], m[4])]
  } else {
    const after = '\\s+(?:in\\s+|of\\s+)?(?:annual\\s+)?revenue'
    if ((m = find(`revenue\\s+(?:of\\s+)?${MORE}\\s+${NUMBER}`) ?? find(`${MORE}\\s+${NUMBER}${after}`))) parse.revenueMin = amount(m[1], m[2])
    if ((m = find(`revenue\\s+(?:of\\s+)?${LESS}\\s+${NUMBER}`) ?? find(`${LESS}\\s+${NUMBER}${after}`))) parse.revenueMax = amount(m[1], m[2])
  }
  const founded = '(?:founded|established|started)'
  if ((m = find(`${founded}\\s+(?:between|from)\\s+(\\d{4})\\s+(?:and|to)\\s+(\\d{4})`))) [parse.yearMin, parse.yearMax] = [Number(m[1]), Number(m[2])]
  else if ((m = find(`${founded}\\s+in\\s+(\\d{4})`))) parse.yearMin = parse.yearMax = Number(m[1])
  else {
    if ((m = find(`${founded}\\s+(after|since|in or after)\\s+(\\d{4})`))) parse.yearMin = Number(m[2]) + (m[1] === 'after' ? 1 : 0)
    if ((m = find(`${founded}\\s+before\\s+(\\d{4})`))) parse.yearMax = Number(m[1]) - 1
  }
  // "Private equity" and "public transport" are industries, not ownership.
  if (/\b(publicly traded|public(?! (?:transport|sector|health|safety|relations|services?|administration))|listed)\b/.test(text)) parse.public = true
  if (/\bprivate(?:ly held)?\b(?! (?:equity|label|security|education|schools?|hospitals?))/.test(text)) parse.public = false

  // Whatever is left after places and numbers is what the companies are ranked on.
  const blank = [...text]
  for (const [start, end] of spans) blank.fill(' ', start, end)
  let rest = blank.join('')

  const phrase = (name: string) => words(name).map((word) => `${escape(stem(word).replace(/y$/, ''))}(?:s|es|y|ies)?`).join('[\\s-]+(?:and\\s+)?')
  const industries = Object.entries(data.industries).map(([name, industry]) => ({ name, industry, pattern: phrase(name) })).filter((item) => item.pattern)
  for (const { industry, pattern } of industries) {
    const ruledOut = new RegExp(`\\b${NOT}\\s+(?:in\\s+|from\\s+)?(?:the\\s+)?${pattern}\\b`)
    if (!ruledOut.test(rest)) continue
    rest = rest.replace(ruledOut, ' ')
    parse.excludedNaics.push(...industry.naics)
  }

  // Shown to the visitor as typed, and kept once when only the ending differs.
  const typed = words(rest)
  parse.keywords = typed.filter((word, i) => typed.findIndex((other) => stem(other) === stem(word)) === i)

  // An industry the taxonomy knows brings its NAICS prefixes and related terms, as it does in the pipeline.
  const sentence = ` ${typed.map(stem).join(' ')} `
  for (const { name, industry } of industries) {
    if (!sentence.includes(` ${tokens(name).join(' ')} `)) continue
    parse.industries.push(name)
    parse.naics.push(...industry.naics.filter((code) => !parse.naics.includes(code)))
    parse.keywords.push(...industry.keywords)
  }
  return parse
}

export function parseQuery(query: string, data: Dataset): Parse {
  const text = normalize(query)
  const asked = query.toLowerCase().replace(/\s+/g, ' ').trim()
  // hasOwn: "constructor" is a word someone can type, and every object has one.
  const recorded = [asked, asked.replace(/[.?!]+$/, '')].map((key) => (Object.hasOwn(data.recorded, key) ? data.recorded[key] : null)).find(Boolean)
  if (!recorded) {
    const translated = fromRomanian(query)
    return translated === null ? parseWithRules(text, data) : { ...parseWithRules(normalize(translated), data), translated }
  }
  // The logged parses predate exclusion support, so negated places still come from the rules.
  const { excluded, excludedNaics } = parseWithRules(text, data)
  const included = recorded.locations.map(country).filter((name) => !excluded.includes(name))
  return { ...recorded, locations: included, excluded, excludedNaics, industries: [], source: 'recorded', translated: null }
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function inPlaces(company: Company, places: string[], where: string): boolean {
  if (places.includes(country(company.country))) return true
  if (!where.trim() && !company.country) return true
  // Whole words only: "india" is not in "Indianapolis".
  return places.some((place) => where.includes(spaced(place)))
}

// Same rules as the pipeline's hard filters: a missing value never rejects a company.
function passes(company: Company, parse: Parse, useNaics: boolean): boolean {
  const where = spaced(`${company.region} ${company.town}`)
  if (parse.geo) {
    if (company.lat === null || company.lng === null) return false
    if (distanceKm(parse.geo.lat, parse.geo.lng, company.lat, company.lng) > parse.geo.km) return false
  } else if (parse.locations.length && !inPlaces(company, parse.locations, where)) return false
  if (parse.yearMin !== null && company.year !== null && company.year < parse.yearMin) return false
  if (parse.yearMax !== null && company.year !== null && company.year > parse.yearMax) return false
  if (parse.staffMin !== null && company.staff !== null && company.staff < parse.staffMin) return false
  if (parse.staffMax !== null && company.staff !== null && company.staff > parse.staffMax) return false
  if (parse.revenueMin !== null && company.revenue !== null && company.revenue < parse.revenueMin) return false
  if (parse.revenueMax !== null && company.revenue !== null && company.revenue > parse.revenueMax) return false
  if (parse.public !== null && company.public !== null && company.public !== parse.public) return false
  if (useNaics && parse.naics.length && company.naics.length && !company.naics.some((code) => parse.naics.some((prefix) => code.startsWith(prefix)))) return false
  if (parse.excluded.length && company.country && inPlaces(company, parse.excluded, where)) return false
  if (parse.excludedNaics.some((prefix) => company.naics.some((code) => code.startsWith(prefix)))) return false
  return true
}

const short = (value: number) =>
  value >= 1e9 ? `${+(value / 1e9).toFixed(1)}B` : value >= 1e6 ? `${+(value / 1e6).toFixed(1)}M` : value >= 1e3 ? `${+(value / 1e3).toFixed(1)}K` : String(value)

const titled = (name: string) => name.replace(/(^|[\s-])(?!and\b|of\b|the\b)([a-z])/g, (_, before: string, letter: string) => before + letter.toUpperCase())

// The hard filters of a query, in the words the page shows.
export function activeFilters(parse: Parse, locale: Locale = 'en'): string[] {
  const ro = locale === 'ro'
  const count = (value: number) => value.toLocaleString(ro ? 'ro-RO' : 'en-US')
  const names = (list: string[]) =>
    list.length > 3 ? (ro ? `${list.length} ${list.length >= 20 ? 'de ' : ''}țări` : `${list.length} countries`) : list.map((name) => (ro && COUNTRIES_RO[name]) || titled(name)).join(', ')
  const between = (min: number | null, max: number | null, show: (value: number) => string) => {
    if (min !== null && max !== null) return min === max ? show(min) : `${show(min)} – ${show(max)}`
    return min !== null ? `${ro ? 'minimum' : 'at least'} ${show(min)}` : `${ro ? 'maximum' : 'at most'} ${show(max!)}`
  }

  const active: string[] = []
  if (parse.geo) {
    const { km, lat, lng, place } = parse.geo
    const center = place ? titled(place) : `${lat.toFixed(2)}, ${lng.toFixed(2)}`
    active.push(ro ? `la cel mult ${Math.round(km)} km de ${center}` : `within ${Math.round(km)} km of ${center}`)
  } else if (parse.locations.length) active.push(`${ro ? 'în' : 'in'} ${names(parse.locations)}`)
  if (parse.excluded.length) active.push(`${ro ? 'nu în' : 'not in'} ${names(parse.excluded)}`)
  if (parse.staffMin !== null || parse.staffMax !== null) active.push(`${between(parse.staffMin, parse.staffMax, count)} ${ro ? 'angajați' : 'employees'}`)
  if (parse.revenueMin !== null || parse.revenueMax !== null) active.push(`${ro ? 'venituri' : 'revenue'}: ${between(parse.revenueMin, parse.revenueMax, (value) => `$${short(value)}`)}`)
  if (parse.yearMin !== null && parse.yearMax !== null) active.push(`${ro ? 'fondate în' : 'founded in'} ${between(parse.yearMin, parse.yearMax, String)}`)
  else if (parse.yearMin !== null) active.push(ro ? `fondate din ${parse.yearMin} încoace` : `founded in ${parse.yearMin} or later`)
  else if (parse.yearMax !== null) active.push(ro ? `fondate până în ${parse.yearMax}` : `founded in ${parse.yearMax} or earlier`)
  if (parse.public !== null) active.push(parse.public ? (ro ? 'listate la bursă' : 'publicly traded') : (ro ? 'private' : 'privately held'))
  const codes = (list: string[]) => `${ro ? 'coduri de industrie' : 'industry codes'} ${list.slice(0, 4).join(', ')}${list.length > 4 ? ` +${list.length - 4}` : ''}`
  if (parse.naics.length) active.push(codes(parse.naics))
  if (parse.excludedNaics.length) active.push(`${ro ? 'fără' : 'not'} ${codes(parse.excludedNaics)}`)
  return active
}

export function hardFilter(companies: Company[], parse: Parse): { kept: Company[]; naicsRelaxed: boolean } {
  const kept = companies.filter((company) => passes(company, parse, true))
  // As in the pipeline: when the industry codes leave almost nothing, they stop filtering and ranking decides.
  if (parse.naics.length && kept.length < Math.max(3, Math.floor(companies.length * 0.01))) {
    const relaxed = companies.filter((company) => passes(company, parse, false))
    if (relaxed.length > kept.length) return { kept: relaxed, naicsRelaxed: true }
  }
  return { kept, naicsRelaxed: false }
}

const K1 = 1.5
const B = 0.75

// BM25 over each company's name, industry label, description and offerings.
export function rank(companies: Company[], terms: string[]): Ranked[] {
  const wanted = [...new Set(terms.flatMap(tokens))]
  if (!wanted.length || !companies.length) return []
  const docs = companies.map((company) => tokens(`${company.name} ${company.industry} ${company.industry} ${company.text}`))
  const average = docs.reduce((sum, doc) => sum + doc.length, 0) / docs.length
  const scores = new Array<number>(companies.length).fill(0)
  for (const term of wanted) {
    const counts = docs.map((doc) => doc.reduce((n, word) => n + (word === term ? 1 : 0), 0))
    const containing = counts.filter(Boolean).length
    if (!containing) continue
    const idf = Math.log(1 + (docs.length - containing + 0.5) / (containing + 0.5))
    counts.forEach((count, i) => {
      if (count) scores[i] += (idf * count * (K1 + 1)) / (count + K1 * (1 - B + (B * docs[i].length) / average))
    })
  }
  return companies
    .map((company, i) => ({ company, score: scores[i] }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
}

export type Run = {
  parse: Parse
  filters: string[]
  total: number
  kept: number
  naicsRelaxed: boolean
  ranked: boolean
  // 'listed': the query had only filters. 'unmatched': no profile has its words. 'unread': the query names nothing to search for.
  outcome: 'ranked' | 'listed' | 'unmatched' | 'unread'
  results: Ranked[]
  ms: { parse: number; filter: number; rank: number }
}

export function runQuery(query: string, data: Dataset, now: () => number = () => performance.now()): Run {
  const t0 = now()
  const parse = parseQuery(query, data)
  const t1 = now()
  const { kept, naicsRelaxed } = hardFilter(data.companies, parse)
  const t2 = now()
  const scored = rank(kept, parse.keywords)
  const t3 = now()
  // A company with a missing number passes the filters, but the ones known to fit come first.
  const unknown = (company: Company) =>
    Number((parse.staffMin !== null || parse.staffMax !== null) && company.staff === null) +
    Number((parse.revenueMin !== null || parse.revenueMax !== null) && company.revenue === null) +
    Number((parse.yearMin !== null || parse.yearMax !== null) && company.year === null) +
    Number(parse.public !== null && company.public === null)
  const filters = activeFilters(parse)
  const outcome = scored.length ? 'ranked' : parse.keywords.length ? 'unmatched' : filters.length ? 'listed' : 'unread'
  return {
    parse,
    filters,
    total: data.companies.length,
    kept: kept.length,
    naicsRelaxed,
    ranked: scored.length > 0,
    outcome,
    // With only filters, the companies keep their stored order. Words that no profile has find nothing.
    results: outcome === 'listed' ? [...kept].sort((a, b) => unknown(a) - unknown(b)).map((company) => ({ company, score: 0 })) : scored,
    ms: { parse: t1 - t0, filter: t2 - t1, rank: t3 - t2 },
  }
}
