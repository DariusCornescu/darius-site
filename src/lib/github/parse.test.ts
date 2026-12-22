import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  aggregateLanguages,
  assignContributionLevels,
  contributionLevel,
  formatDateStamp,
  keepComplete,
  parseContributionsHtml,
  selectRecentRepos,
} from './parse.ts'

test('parseContributionsHtml maps shuffled td attributes, tooltips, order, and levels', () => {
  const html = `
    <h2>1,131 contributions in the last year</h2>
    <table>
      <tr>
        <td class="ContributionCalendar-day" data-level="1" id="c-2" data-date="2026-12-19"></td>
        <td data-date="2026-12-17" class="ContributionCalendar-day" data-level="4" id="c-0"></td>
        <td id="c-1" data-date="2026-12-18" data-level="0" class="ContributionCalendar-day"></td>
      </tr>
    </table>
    <tool-tip for="c-0">42 contributions on December 17th.</tool-tip>
    <tool-tip for="c-1">No contributions on December 18th.</tool-tip>
    <tool-tip for="c-2">12 contributions on December 19th.</tool-tip>
  `
  const parsed = parseContributionsHtml(html)
  assert.equal(parsed.totalContributions, 1131)
  assert.deepEqual(parsed.days, [
    { date: '2026-12-17', count: 42, level: 4 },
    { date: '2026-12-18', count: 0, level: 0 },
    { date: '2026-12-19', count: 12, level: 2 },
  ])
  assert.equal(contributionLevel(0), 0)
  assert.equal(contributionLevel(3), 1)
  assert.equal(contributionLevel(12), 2)
  assert.equal(contributionLevel(35), 3)
  assert.equal(contributionLevel(36), 4)
})

test('aggregateLanguages excludes Jupyter Notebook, merges HTML/CSS, and sums to 100%', () => {
  const result = aggregateLanguages([
    { 'Jupyter Notebook': 26_000_000, TypeScript: 1986, Python: 1672, HTML: 700 },
    { CSS: 281, Kotlin: 1389, Java: 373, JavaScript: 387, Dart: 102 },
  ])
  assert.equal(result.some((l) => l.name.includes('Jupyter')), false)
  const htmlCss = result.find((l) => l.name === 'HTML / CSS')
  assert.ok(htmlCss)
  assert.equal(htmlCss.bytes, 981)
  assert.equal(result.length, 5)
  assert.equal(result.at(-1)?.name, 'Other')
  assert.equal(result.reduce((sum, item) => sum + item.pct, 0), 100)
  assert.deepEqual(aggregateLanguages([]), [])
})

test('selectRecentRepos filters forks, skips profile README repo, sorts by pushed_at, and maps tags', () => {
  const repos = selectRecentRepos(
    [
      { name: 'forked-repo', fork: true, pushed_at: '2026-12-20T00:00:00Z', language: 'Python' },
      { name: 'DariusCornescu', fork: false, pushed_at: '2026-12-19T23:00:00Z', language: null },
      { name: 'ListManagerApp', fork: false, pushed_at: '2026-12-18T10:00:00Z', language: 'Kotlin' },
      { name: 'WS-Mimesiss', fork: false, pushed_at: '2026-12-19T13:59:18Z', language: 'TypeScript' },
      { name: 'Intent-Qualification-Verdion', fork: false, pushed_at: '2026-12-19T13:24:36Z', language: 'Jupyter Notebook' },
      { name: 'older-repo', fork: false, pushed_at: '2026-01-01T00:00:00Z', language: 'Java' },
    ],
    'DariusCornescu',
    3,
  )
  assert.deepEqual(
    repos.map((r) => [r.name, r.lang]),
    [
      ['WS-Mimesiss', 'TS'],
      ['Intent-Qualification-Verdion', 'PY/NB'],
      ['ListManagerApp', 'KT'],
    ],
  )
  assert.ok(repos[1].shortName.length <= 16)
})

test('formatDateStamp produces deterministic EN and RO labels', () => {
  assert.equal(formatDateStamp('2026-12-19', 'en'), 'DEC 19')
  assert.equal(formatDateStamp('2026-01-05', 'ro'), 'IAN 05')
  assert.equal(formatDateStamp('2026-05-03', 'ro'), 'MAI 03')
  assert.equal(formatDateStamp('2026-11-21', 'ro'), 'NOI 21')
})

test('assignContributionLevels distributes high-volume calendars across levels 0..4', () => {
  const days = [
    { date: '2026-12-01', count: 0, level: 0 as const },
    { date: '2026-12-02', count: 5, level: 0 as const },
    { date: '2026-12-03', count: 10, level: 0 as const },
    { date: '2026-12-04', count: 18, level: 0 as const },
    { date: '2026-12-05', count: 26, level: 0 as const },
    { date: '2026-12-06', count: 38, level: 0 as const },
    { date: '2026-12-07', count: 45, level: 0 as const },
    { date: '2026-12-08', count: 72, level: 0 as const },
    { date: '2026-12-09', count: 160, level: 0 as const },
  ]
  const leveled = assignContributionLevels(days)
  const countsByLevel = [0, 0, 0, 0, 0]
  for (const d of leveled) countsByLevel[d.level] += 1
  assert.equal(countsByLevel[0], 1)
  assert.ok(countsByLevel[1] >= 1)
  assert.ok(countsByLevel[2] >= 1)
  assert.ok(countsByLevel[3] >= 1)
  assert.equal(countsByLevel[4] >= 1, true)
})

test('aggregateLanguages omits trailing buckets that round to 0% while keeping sum at 100%', () => {
  const result = aggregateLanguages([
    { TypeScript: 9000, Python: 800, Kotlin: 150, Java: 48, C: 1, Shell: 1 },
  ])
  assert.equal(result.some((l) => l.pct === 0), false)
  assert.equal(result.some((l) => l.name === 'Other'), false)
  assert.equal(result.reduce((sum, item) => sum + item.pct, 0), 100)
})

test('an incomplete answer never replaces a complete one', () => {
  const answer = (source: 'live' | 'partial' | 'snapshot') => ({
    username: 'x', profileUrl: '', publicRepos: 0, totalContributions: 0, days: [], languages: [], recentRepos: [], source, updatedAt: '',
  })
  const live = answer('live')
  const partial = answer('partial')
  assert.equal(keepComplete(live, partial), live)
  assert.equal(keepComplete(undefined, partial), partial)
  assert.equal(keepComplete(answer('snapshot'), partial), partial)
  const newer = answer('live')
  assert.equal(keepComplete(live, newer), newer)
})
