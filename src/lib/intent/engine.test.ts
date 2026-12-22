import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { activeFilters, hardFilter, parseQuery, rank, runQuery, type Dataset } from './engine.ts'

const data = JSON.parse(readFileSync('public/demos/intent/data.json', 'utf8')) as Dataset

test('a typed query is parsed into places, numbers and ranking words', () => {
  const parse = parseQuery('Private biotech firms in Germany or France founded after 2010 with fewer than 500 employees and revenue over $2 million', data)
  assert.equal(parse.source, 'rules')
  assert.deepEqual(parse.locations.sort(), ['france', 'germany'])
  assert.equal(parse.yearMin, 2011)
  assert.equal(parse.staffMax, 500)
  assert.equal(parse.revenueMin, 2_000_000)
  assert.equal(parse.public, false)
  assert.equal(parse.keywords[0], 'biotech')
  assert.deepEqual(parseQuery('Firms that make wine in France', data).keywords, ['wine'])
  const known = parseQuery('Logistics firms with fintech partners', data)
  assert.deepEqual(known.industries.sort(), ['fintech', 'logistics'])
  assert.ok(known.naics.includes('523') && known.keywords.includes('digital payments'))
})

test('negated places are excluded, and the negation carries over "and"', () => {
  const parse = parseQuery('Robotics makers in Asia excluding China and Japan', data)
  assert.deepEqual(parse.excluded.sort(), ['china', 'japan'])
  assert.ok(parse.locations.includes('south korea'))
  assert.ok(!parse.locations.includes('china'))
  assert.deepEqual(parseQuery('Shipping firms outside of Germany', data).excluded, ['germany'])
})

test('a query the pipeline has logged replays its recorded parse', () => {
  const parse = parseQuery('Logistic companies in Romania', data)
  assert.equal(parse.source, 'recorded')
  assert.deepEqual(parse.locations, ['romania'])
  assert.ok(parse.naics.length > 0)
})

test('hard filters keep only matching countries and never reject a missing value', () => {
  const parse = parseQuery('Shipping firms in Romania with more than 100 employees', data)
  const { kept } = hardFilter(data.companies, parse)
  assert.ok(kept.length > 0 && kept.length < data.companies.length)
  assert.ok(kept.every((company) => company.country === 'romania'))
  assert.ok(kept.every((company) => company.staff === null || company.staff >= 100))
  assert.ok(kept.some((company) => company.staff === null))
})

test('ranking puts companies that mention the words first and drops the rest', () => {
  const ranked = rank(data.companies, ['pharmaceutical'])
  assert.ok(ranked.length > 0 && ranked.length < data.companies.length)
  assert.match(`${ranked[0].company.industry} ${ranked[0].company.text}`.toLowerCase(), /pharmaceutical/)
  assert.ok(ranked[0].score >= ranked.at(-1)!.score)
  assert.deepEqual(rank(data.companies, []), [])
})

test('a whole run reports its counts, and a query with no ranking words lists the filtered set', () => {
  const run = runQuery('Companies in Switzerland', data, () => 0)
  assert.equal(run.total, 477)
  assert.equal(run.ranked, false)
  assert.equal(run.results.length, run.kept)
  assert.ok(run.results.every((item) => item.company.country === 'switzerland'))
})

test('words that no profile has find nothing, and a query without a subject says so', () => {
  const nonsense = runQuery('asdfgh qwerty', data, () => 0)
  assert.equal(nonsense.outcome, 'unmatched')
  assert.deepEqual(nonsense.results, [])
  assert.equal(runQuery('Hotels in Spain', data, () => 0).outcome, 'unmatched')
  assert.equal(runQuery('...', data, () => 0).outcome, 'unread')
  assert.equal(runQuery('Companies in Norway', data, () => 0).outcome, 'listed')
})

test('names that every JavaScript object has are ordinary words', () => {
  for (const word of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) assert.equal(parseQuery(word, data).source, 'rules')
})

test('a place is found whatever it is called, down to a town or a circle around it', () => {
  const countries = (query: string) => [...new Set(runQuery(query, data, () => 0).results.map((item) => item.company.code))]
  assert.deepEqual(countries('Companies in South Korea'), ['KR'])
  assert.deepEqual(countries('Companies in Turkey'), ['TR'])
  assert.deepEqual(countries('Companies in the US'), ['US'])
  assert.deepEqual(countries('Companies in Zürich'), ['CH'])
  assert.deepEqual(parseQuery('give us software', data).locations, [])
  assert.deepEqual(parseQuery('Banks reading the news', data).locations, [])
  assert.equal(parseQuery('Software companies within 80 km of Oslo', data).geo?.km, 80)
})

test('numbers are read with short units, plus signs and European separators', () => {
  assert.equal(parseQuery('Companies with revenue over $1.2B', data).revenueMin, 1_200_000_000)
  assert.equal(parseQuery('Firms with over 1.000 employees', data).staffMin, 1000)
  assert.equal(parseQuery('Software firms with 100+ staff', data).staffMin, 100)
  const range = parseQuery('Firms with 50-200 employees founded in 2015', data)
  assert.deepEqual([range.staffMin, range.staffMax, range.yearMin, range.yearMax], [50, 200, 2015, 2015])
  assert.deepEqual(parseQuery('Firms with revenue greater than 5m', data).keywords, [])
})

test('an industry that is ruled out is not what the companies are ranked on', () => {
  const run = runQuery('Companies not in construction', data, () => 0)
  assert.deepEqual(run.parse.keywords, [])
  assert.ok(run.results.length > 0 && run.results.every((item) => !item.company.naics.some((code) => code.startsWith('23'))))
})

test('a Romanian question gives the same filters as the English one', () => {
  const pairs = [
    ['Companii farmaceutice din Elveția cu peste 1.000 de angajați', 'Pharmaceutical companies in Switzerland with over 1,000 employees'],
    ['Companii de software din Europa, cu excepția Regatului Unit', 'Software firms in Europe excluding the UK'],
    ['Firme private din afara Chinei cu venituri între 1,5 și 3 miliarde', 'Private firms outside of China with revenue between 1.5 and 3 billion'],
    ['Producatori de alimente si bauturi din Franta', 'Food and beverage manufacturers in France'],
  ]
  for (const [romanian, english] of pairs) {
    assert.deepEqual(activeFilters(parseQuery(romanian, data)), activeFilters(parseQuery(english, data)), romanian)
  }
  assert.equal(parseQuery('Software companies in Germany', data).translated, null)
  assert.deepEqual(activeFilters(parseQuery('Firme din Elveția', data), 'ro'), ['în Elveția'])
})
