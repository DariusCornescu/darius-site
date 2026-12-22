export type ContributionLevel = 0 | 1 | 2 | 3 | 4

export interface GitHubContributionDay {
  date: string
  count: number
  level: ContributionLevel
}

export interface GitHubLanguageShare {
  name: string
  short: string
  pct: number
  bytes: number
  color: string
}

export interface GitHubRepoItem {
  name: string
  shortName: string
  url: string
  lang: string
  pushedAt: string
}

export interface GitHubActivityPayload {
  username: string
  profileUrl: string
  publicRepos: number
  totalContributions: number
  days: GitHubContributionDay[]
  languages: GitHubLanguageShare[]
  recentRepos: GitHubRepoItem[]
  source: 'live' | 'partial' | 'snapshot'
  updatedAt: string
}

export interface RawGitHubRepo {
  name: string
  html_url?: string
  url?: string
  language?: string | null
  pushed_at?: string | null
  fork?: boolean
}

const LANG_COLORS = ['#ff7146', '#f3efe5', '#d99a79', '#8faab7', '#5b6d75'] as const

const SHORT_LANG_MAP: Record<string, string> = {
  TypeScript: 'TS',
  JavaScript: 'JS',
  Python: 'PY',
  Kotlin: 'KT',
  'Jupyter Notebook': 'PY/NB',
  Java: 'JAVA',
  HTML: 'HTML',
  CSS: 'CSS',
  'HTML / CSS': 'HTML/CSS',
  Dart: 'DART',
  'C++': 'C++',
  C: 'C',
  Shell: 'SH',
  Swift: 'SWIFT',
  Other: 'OTHER',
}

const MONTHS_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const
const MONTHS_RO = ['IAN', 'FEB', 'MAR', 'APR', 'MAI', 'IUN', 'IUL', 'AUG', 'SEP', 'OCT', 'NOI', 'DEC'] as const

export function contributionLevel(count: number): ContributionLevel {
  if (count <= 0) return 0
  if (count <= 3) return 1
  if (count <= 12) return 2
  if (count <= 35) return 3
  return 4
}

export function assignContributionLevels(days: GitHubContributionDay[]): GitHubContributionDay[] {
  const nonZero = days
    .map((d) => d.count)
    .filter((c) => c > 0)
    .sort((a, b) => a - b)

  if (nonZero.length < 4) {
    return days.map((d) => ({ ...d, level: contributionLevel(d.count) }))
  }

  const q1 = nonZero[Math.floor(nonZero.length * 0.25)]
  const q2 = nonZero[Math.floor(nonZero.length * 0.5)]
  const q3 = nonZero[Math.floor(nonZero.length * 0.75)]

  return days.map((d) => {
    let level: ContributionLevel = 0
    if (d.count <= 0) level = 0
    else if (d.count <= q1) level = 1
    else if (d.count <= q2) level = 2
    else if (d.count <= q3) level = 3
    else level = 4
    return { ...d, level }
  })
}

export function shortLanguageTag(language?: string | null): string {
  if (!language) return 'CODE'
  return SHORT_LANG_MAP[language] ?? language.slice(0, 6).toUpperCase()
}

export function compactRepoName(name: string): string {
  if (name.length <= 16) return name
  const cleaned = name.replace(/-Verdion$/i, '')
  if (cleaned.length <= 16) return cleaned
  return `${cleaned.slice(0, 15).trimEnd()}…`
}

export function parseContributionsHtml(html: string): {
  totalContributions: number
  days: GitHubContributionDay[]
} {
  const tipCounts = new Map<string, number>()
  const tipPattern = /<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g
  let tipMatch: RegExpExecArray | null
  while ((tipMatch = tipPattern.exec(html)) !== null) {
    const id = tipMatch[1]
    const text = tipMatch[2].trim()
    const numMatch = text.match(/^([\d,]+)\s+contribution/i)
    tipCounts.set(id, numMatch ? Number(numMatch[1].replace(/,/g, '')) : 0)
  }

  const days: GitHubContributionDay[] = []
  const tdPattern = /<td\b[^>]*\bContributionCalendar-day\b[^>]*>/g
  let tdMatch: RegExpExecArray | null
  while ((tdMatch = tdPattern.exec(html)) !== null) {
    const tag = tdMatch[0]
    const dateMatch = tag.match(/\bdata-date="(\d{4}-\d{2}-\d{2})"/)
    if (!dateMatch) continue
    const idMatch = tag.match(/\bid="([^"]+)"/)
    const levelMatch = tag.match(/\bdata-level="([0-4])"/)
    const date = dateMatch[1]
    const hasTip = idMatch ? tipCounts.has(idMatch[1]) : false
    const count = idMatch && hasTip ? (tipCounts.get(idMatch[1]) ?? 0) : 0
    const rawLevel = levelMatch ? (Number(levelMatch[1]) as ContributionLevel) : 0
    const level = hasTip ? contributionLevel(count) : rawLevel
    days.push({ date, count, level })
  }

  days.sort((a, b) => a.date.localeCompare(b.date))

  const headingMatch = html.match(/([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i)
  const summed = days.reduce((acc, day) => acc + day.count, 0)
  const totalContributions = headingMatch
    ? Number(headingMatch[1].replace(/,/g, ''))
    : summed

  return { totalContributions, days }
}

export function aggregateLanguages(langMaps: Record<string, number>[]): GitHubLanguageShare[] {
  const totals = new Map<string, number>()

  for (const map of langMaps) {
    for (const [rawName, rawBytes] of Object.entries(map)) {
      if (rawName === 'Jupyter Notebook') continue
      if (!Number.isFinite(rawBytes) || rawBytes <= 0) continue
      const name = rawName === 'HTML' || rawName === 'CSS' ? 'HTML / CSS' : rawName
      totals.set(name, (totals.get(name) ?? 0) + rawBytes)
    }
  }

  const sorted = Array.from(totals.entries()).sort((a, b) => b[1] - a[1])
  if (sorted.length === 0) return []

  const totalBytes = sorted.reduce((acc, [, bytes]) => acc + bytes, 0)
  if (totalBytes <= 0) return []

  const buckets: { name: string; bytes: number }[] = sorted.slice(0, 4).map(([name, bytes]) => ({ name, bytes }))
  const otherBytes = sorted.slice(4).reduce((acc, [, bytes]) => acc + bytes, 0)
  if (otherBytes > 0) {
    buckets.push({ name: 'Other', bytes: otherBytes })
  }

  const rawPcts = buckets.map((b) => (b.bytes / totalBytes) * 100)
  const floored = rawPcts.map((p) => Math.floor(p))
  let remainder = 100 - floored.reduce((acc, p) => acc + p, 0)

  const order = rawPcts
    .map((p, idx) => ({ idx, frac: p - Math.floor(p) }))
    .sort((a, b) => b.frac - a.frac)

  for (let i = 0; i < order.length && remainder > 0; i++) {
    floored[order[i].idx] += 1
    remainder -= 1
  }

  return buckets
    .map((bucket, idx) => ({
      name: bucket.name,
      short: shortLanguageTag(bucket.name),
      pct: floored[idx],
      bytes: bucket.bytes,
      color: LANG_COLORS[idx % LANG_COLORS.length],
    }))
    .filter((entry) => entry.pct > 0)
}

export function selectRecentRepos(
  repos: RawGitHubRepo[],
  username: string,
  limit = 3,
): GitHubRepoItem[] {
  const nonForks = repos.filter((r) => !r.fork && typeof r.name === 'string' && r.name.length > 0)
  const nonProfile = nonForks.filter((r) => r.name.toLowerCase() !== username.toLowerCase())
  const pool = nonProfile.length >= limit ? nonProfile : nonForks

  return pool
    .slice()
    .sort((a, b) => (b.pushed_at ?? '').localeCompare(a.pushed_at ?? ''))
    .slice(0, limit)
    .map((r) => ({
      name: r.name,
      shortName: compactRepoName(r.name),
      url: r.html_url ?? r.url ?? `https://github.com/${username}/${encodeURIComponent(r.name)}`,
      lang: shortLanguageTag(r.language),
      pushedAt: r.pushed_at ?? '',
    }))
}

// While GitHub is unreachable or over its limit, the last complete answer is better than one
// patched up from the saved snapshot.
export function keepComplete(previous: GitHubActivityPayload | undefined, fresh: GitHubActivityPayload): GitHubActivityPayload {
  return previous?.source === 'live' && fresh.source !== 'live' ? previous : fresh
}

export function formatDateStamp(isoDate: string, locale: 'en' | 'ro'): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return isoDate.toUpperCase()
  const monthIdx = Number(match[2]) - 1
  const day = Number(match[3])
  const months = locale === 'ro' ? MONTHS_RO : MONTHS_EN
  const month = months[monthIdx]
  if (!month || !Number.isFinite(day)) return isoDate.toUpperCase()
  return `${month} ${String(day).padStart(2, '0')}`
}
