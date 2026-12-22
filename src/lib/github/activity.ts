import { FALLBACK_GITHUB_ACTIVITY, GITHUB_USERNAME } from './fallback'
import {
  aggregateLanguages,
  assignContributionLevels,
  contributionLevel,
  keepComplete,
  parseContributionsHtml,
  selectRecentRepos,
  type GitHubActivityPayload,
  type GitHubContributionDay,
  type RawGitHubRepo,
} from './parse'

const TTL_LIVE_MS = 60 * 60 * 1000
// One refresh without a token costs up to 13 of the 60 requests an address may make in an hour.
const TTL_DEGRADED_MS = 15 * 60 * 1000
const DAYS_WINDOW = 154

let cache: { data: GitHubActivityPayload; expiresAt: number } | null = null
let inFlight: Promise<GitHubActivityPayload> | null = null

function timeoutSignal(ms: number): AbortSignal {
  return AbortSignal.timeout(ms)
}

interface GraphQLResponse {
  data?: {
    user?: {
      contributionsCollection?: {
        contributionCalendar?: {
          totalContributions?: number
          weeks?: {
            contributionDays?: { date: string; contributionCount: number }[]
          }[]
        }
      }
      repositories?: {
        totalCount?: number
        nodes?: {
          name: string
          url: string
          pushedAt: string
          isFork: boolean
          primaryLanguage?: { name: string } | null
          languages?: {
            edges?: { size: number; node?: { name: string } | null }[]
          }
        }[]
      }
    } | null
  }
}

async function fetchViaGraphQL(token: string): Promise<GitHubActivityPayload | null> {
  const query = `
    query ($login: String!) {
      user(login: $login) {
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
        repositories(
          first: 30
          ownerAffiliations: OWNER
          isFork: false
          privacy: PUBLIC
          orderBy: { field: PUSHED_AT, direction: DESC }
        ) {
          totalCount
          nodes {
            name
            url
            pushedAt
            isFork
            primaryLanguage { name }
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node { name }
              }
            }
          }
        }
      }
    }
  `

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'darius-site-telemetry',
    },
    body: JSON.stringify({ query, variables: { login: GITHUB_USERNAME } }),
    signal: timeoutSignal(6000),
    cache: 'no-store',
  })

  if (!res.ok) return null
  const json = (await res.json()) as GraphQLResponse
  const user = json.data?.user
  const cal = user?.contributionsCollection?.contributionCalendar
  const repos = user?.repositories
  if (!cal || !repos?.nodes?.length) return null

  const rawDays: GitHubContributionDay[] = (cal.weeks ?? [])
    .flatMap((w) => w.contributionDays ?? [])
    .map((d) => ({
      date: d.date,
      count: d.contributionCount,
      level: contributionLevel(d.contributionCount),
    }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-DAYS_WINDOW)

  if (rawDays.length === 0) return null
  const days = assignContributionLevels(rawDays)

  const langMaps: Record<string, number>[] = repos.nodes.map((node) => {
    const map: Record<string, number> = {}
    for (const edge of node.languages?.edges ?? []) {
      if (edge.node?.name && edge.size > 0) {
        map[edge.node.name] = edge.size
      }
    }
    return map
  })

  const rawRepos: RawGitHubRepo[] = repos.nodes.map((node) => ({
    name: node.name,
    html_url: node.url,
    language: node.primaryLanguage?.name ?? null,
    pushed_at: node.pushedAt,
    fork: node.isFork,
  }))

  const languages = aggregateLanguages(langMaps)
  const recentRepos = selectRecentRepos(rawRepos, GITHUB_USERNAME, 3)

  return {
    username: GITHUB_USERNAME,
    profileUrl: `https://github.com/${GITHUB_USERNAME}`,
    publicRepos: repos.totalCount ?? rawRepos.length,
    totalContributions: cal.totalContributions ?? days.reduce((s, d) => s + d.count, 0),
    days,
    languages: languages.length > 0 ? languages : FALLBACK_GITHUB_ACTIVITY.languages,
    recentRepos: recentRepos.length > 0 ? recentRepos : FALLBACK_GITHUB_ACTIVITY.recentRepos,
    source: languages.length > 0 && recentRepos.length > 0 ? 'live' : 'partial',
    updatedAt: new Date().toISOString(),
  }
}

async function fetchPublicActivity(): Promise<GitHubActivityPayload> {
  const headers = { 'User-Agent': 'darius-site-telemetry' }

  const [contribRes, reposRes] = await Promise.allSettled([
    fetch(`https://github.com/users/${GITHUB_USERNAME}/contributions`, {
      headers,
      signal: timeoutSignal(5000),
      cache: 'no-store',
    }).then(async (r) => (r.ok ? r.text() : '')),
    fetch(`https://api.github.com/users/${GITHUB_USERNAME}/repos?per_page=100&sort=pushed`, {
      headers: { ...headers, Accept: 'application/vnd.github+json' },
      signal: timeoutSignal(5000),
      cache: 'no-store',
    }).then(async (r) => (r.ok ? ((await r.json()) as (RawGitHubRepo & { languages_url?: string })[]) : null)),
  ])

  let hasContrib = false
  let totalContributions = FALLBACK_GITHUB_ACTIVITY.totalContributions
  let days = FALLBACK_GITHUB_ACTIVITY.days

  if (contribRes.status === 'fulfilled' && contribRes.value) {
    const parsed = parseContributionsHtml(contribRes.value)
    if (parsed.days.length >= 28) {
      hasContrib = true
      totalContributions = parsed.totalContributions
      days = assignContributionLevels(parsed.days.slice(-DAYS_WINDOW))
    }
  }

  let hasRepos = false
  let hasLangs = false
  let publicRepos = FALLBACK_GITHUB_ACTIVITY.publicRepos
  let recentRepos = FALLBACK_GITHUB_ACTIVITY.recentRepos
  let languages = FALLBACK_GITHUB_ACTIVITY.languages

  if (reposRes.status === 'fulfilled' && Array.isArray(reposRes.value) && reposRes.value.length > 0) {
    const repoList = reposRes.value
    publicRepos = repoList.length
    const selected = selectRecentRepos(repoList, GITHUB_USERNAME, 3)
    if (selected.length > 0) {
      hasRepos = true
      recentRepos = selected
    }

    const targets = repoList.filter((r) => !r.fork && r.languages_url).slice(0, 12)
    const langResults = await Promise.allSettled(
      targets.map(async (r) => {
        const res = await fetch(r.languages_url as string, {
          headers: { ...headers, Accept: 'application/vnd.github+json' },
          signal: timeoutSignal(4500),
          cache: 'no-store',
        })
        return res.ok ? ((await res.json()) as Record<string, number>) : null
      }),
    )

    const validMaps = langResults
      .filter((item): item is PromiseFulfilledResult<Record<string, number> | null> => item.status === 'fulfilled')
      .map((item) => item.value)
      .filter((map): map is Record<string, number> => Boolean(map && typeof map === 'object'))

    if (targets.length > 0 && validMaps.length === targets.length) {
      const aggregated = aggregateLanguages(validMaps)
      if (aggregated.length > 0) {
        hasLangs = true
        languages = aggregated
      }
    }
  }

  const source: GitHubActivityPayload['source'] =
    hasContrib && hasRepos && hasLangs
      ? 'live'
      : hasContrib || hasRepos || hasLangs
        ? 'partial'
        : 'snapshot'

  return {
    username: GITHUB_USERNAME,
    profileUrl: `https://github.com/${GITHUB_USERNAME}`,
    publicRepos,
    totalContributions,
    days,
    languages,
    recentRepos,
    source,
    // The snapshot keeps the day it was taken: nothing in it is fresh.
    updatedAt: source === 'snapshot' ? FALLBACK_GITHUB_ACTIVITY.updatedAt : new Date().toISOString(),
  }
}

async function loadFreshActivity(): Promise<GitHubActivityPayload> {
  const token = process.env.GITHUB_TOKEN?.trim()
  if (token) {
    try {
      const gql = await fetchViaGraphQL(token)
      if (gql) return gql
    } catch {
      // Fall through to zero-token public path.
    }
  }

  try {
    return await fetchPublicActivity()
  } catch {
    return FALLBACK_GITHUB_ACTIVITY
  }
}

export async function getGitHubActivity(): Promise<GitHubActivityPayload> {
  const now = Date.now()
  if (cache && now < cache.expiresAt) return cache.data
  if (inFlight) return inFlight

  inFlight = loadFreshActivity()
    .then((fresh) => {
      const ttl = fresh.source === 'live' ? TTL_LIVE_MS : TTL_DEGRADED_MS
      const data = keepComplete(cache?.data, fresh)
      cache = { data, expiresAt: Date.now() + ttl }
      return data
    })
    .finally(() => {
      inFlight = null
    })

  return inFlight
}
