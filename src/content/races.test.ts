import assert from 'node:assert/strict'
import { test } from 'node:test'
import { athletics } from './about.ts'
import { races, recordRaces, seconds, windAided } from './races.ts'

test('races are listed newest first, each one once', () => {
  assert.equal(races.length, 52)
  const dates = races.map((race) => race.date)
  assert.deepEqual(dates, [...dates].sort().reverse())
  assert.equal(new Set(races.map((race) => `${race.date} ${race.event} ${race.round}`)).size, races.length)
})

test('each personal best is the fastest legal time on record', () => {
  for (const best of athletics.personalBests) {
    const legal = races.filter((race) => race.event === best.event && !windAided(race))
    const fastest = legal.reduce((a, b) => (seconds(b.mark) < seconds(a.mark) ? b : a))
    assert.equal(best.mark, fastest.mark, best.event)
    assert.equal(Date.parse(`${best.date} UTC`), Date.parse(fastest.date), best.event)
  }
})

test('record races only get faster and end on the personal best', () => {
  for (const event of ['60 m', '100 m', '200 m']) {
    const times = recordRaces(event).map((race) => seconds(race.mark))
    assert.ok(times.length > 1)
    times.slice(1).forEach((time, i) => assert.ok(time < times[i]))
    assert.equal(times.at(-1), seconds(athletics.personalBests.find((best) => best.event === event)!.mark))
  }
})
