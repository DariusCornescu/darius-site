import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { site } from './site.ts'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('the palette outside CSS matches the design tokens', () => {
  const tokens = read('../design/tokens.css')
  const names = { bg: '--bg', fg: '--fg', fgSoft: '--fg-soft', signal: '--signal' }
  for (const [key, token] of Object.entries(names)) {
    const value = tokens.match(new RegExp(`${token}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1]
    assert.equal(site.palette[key as keyof typeof names], value, token)
  }
})

test('the site icon uses the palette', () => {
  const colours = new Set(read('../app/icon.svg').match(/#[0-9a-f]{6}/gi))
  assert.deepEqual(colours, new Set([site.palette.bg, site.palette.fg, site.palette.signal]))
})

test('the site address has no trailing slash', () => {
  assert.doesNotMatch(site.url, /\/$/)
})
