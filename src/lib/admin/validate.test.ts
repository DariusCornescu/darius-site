import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  fileTypeOf, isMediaSrc, maxUploadBytes, slugify, uploadName, uploadProblem, uploadTypeForPath, validateProjects, validateReel,
} from './validate.ts'

const text = (en: string) => ({ en, ro: '' })
const slots = (count: number) => Array.from({ length: count }, (_, i) => ({ slot: `slot-${i}` }))
const card = (extra: object = {}) => ({
  id: 'clip-1', group: 'about', kicker: text('Clip'), title: text('Run'), label: text('Morning run'), pill: text('0:30'), ...extra,
})
const cards = (count: number) => Array.from({ length: count }, (_, i) => card({ id: `card-${i}`, href: '/about' }))
const project = (extra: object = {}) => ({
  slug: 'new-thing', name: 'New thing', category: 'product', year: '2027', status: text('Live'), role: text('Builder'),
  kicker: text('A tool'), pitch: text('It does a thing.'), headlineMetric: '10x', headlineMetricLabel: text('Faster'),
  stack: ['Next.js'], cover: { src: '/uploads/a.png', frame: 'browser', alt: text('Home') }, gallery: [],
  metrics: [{ label: text('Speed'), value: '10x' }], ...extra,
})

test('a ring of slots, projects and cards is accepted and Romanian falls back to English', () => {
  const result = validateReel([...slots(2), ...cards(7), { project: 'medos', title: 'MedOS', group: 'work' }, card()], ['medos'])
  assert.ok(result.ok)
  const last = result.value.at(-1)
  assert.ok(last && 'id' in last)
  assert.equal(last.title.ro, 'Run')
})

test('the ring refuses too few cards, repeated ids and unknown projects', () => {
  assert.equal(validateReel(cards(3), []).ok, false)
  assert.equal(validateReel(cards(17), []).ok, false)
  assert.equal(validateReel([...cards(8), ...slots(1), ...slots(1)], []).ok, false)
  assert.equal(validateReel([...cards(8), { project: 'ghost', title: 'Ghost', group: 'work' }], ['medos']).ok, false)
})

test('only cards a visitor can see count towards a full ring', () => {
  assert.equal(validateReel(slots(8), []).ok, false)
  assert.equal(validateReel([...cards(7), ...slots(3), card()], []).ok, false, 'a card with no picture and no link is hidden')
  assert.equal(validateReel([...cards(8), ...slots(3)], []).ok, true)
})

test('a project cannot repeat a tool, a number label or a picture', () => {
  const ok = (extra: object) => validateProjects([project(extra)], []).ok
  assert.equal(ok({ stack: ['React', 'React'] }), false)
  assert.equal(ok({ metrics: [{ label: text('Speed'), value: '1' }, { label: text('Speed'), value: '2' }] }), false)
  assert.equal(ok({ gallery: [{ src: '/uploads/a.png', frame: 'browser', alt: text('Again') }] }), false)
  assert.equal(ok({ stack: ['React', 'Next.js'] }), true)
})

test('card links and media are limited to this site, https and the blob store', () => {
  const bad = (extra: object) => validateReel([...cards(8), card(extra)], []).ok
  assert.equal(bad({ href: 'javascript:alert(1)' }), false)
  assert.equal(bad({ href: '//evil.example' }), false)
  assert.equal(bad({ image: 'https://evil.example/a.png' }), false)
  assert.equal(bad({ video: '/uploads/a.mp4' }), false, 'a clip needs a cover image')
  assert.equal(bad({ href: 'https://www.tiktok.com/@x/video/1', image: '/uploads/a.jpg', video: '/uploads/a.mp4' }), true)
  assert.equal(isMediaSrc('/uploads/../secret'), false)
  assert.equal(isMediaSrc('https://abc.public.blob.vercel-storage.com/a.mp4'), true)
})

test('an added project is rebuilt from the template and cannot take a built-in slug', () => {
  const result = validateProjects([project({ admin: true, exists: false })], ['medos'])
  assert.ok(result.ok)
  assert.equal(result.value[0].cover.exists, true)
  assert.equal('admin' in result.value[0], false)
  assert.equal(validateProjects([project({ slug: 'medos' })], ['medos']).ok, false)
  assert.equal(validateProjects([project({ stack: ['a', 'b', 'c', 'd', 'e'] })], []).ok, false)
  assert.equal(validateProjects([project({ repoUrl: { href: 'http://github.com/x' } })], []).ok, false)
})

test('the owner’s part in an added project is optional, and complete when present', () => {
  const part = { area: text('Voice'), text: text('You say it, the app finds it') }
  const check = (mine: unknown) => validateProjects([project({ mine })], [])
  const kept = check({ line: text('Built on my own.'), parts: [{ ...part, extra: 1 }] })
  assert.ok(kept.ok)
  assert.deepEqual(kept.value[0].mine, {
    line: { en: 'Built on my own.', ro: 'Built on my own.' },
    parts: [{ area: { en: 'Voice', ro: 'Voice' }, text: { en: part.text.en, ro: part.text.en } }],
  })
  const empty = check({ line: text(''), parts: [] })
  assert.ok(empty.ok)
  assert.equal('mine' in empty.value[0], false)
  assert.equal(check({ line: text('Built on my own.'), parts: [] }).ok, false)
  assert.equal(check({ line: text(''), parts: [part] }).ok, false)
  assert.equal(check({ line: text('Built on my own.'), parts: [part, part] }).ok, false)
})

test('upload names are cleaned and the type must match the extension', () => {
  assert.deepEqual(uploadName('My Clip (1).MP4', 'video/mp4', 'k1'), { ok: true, value: 'my-clip-1-k1.mp4' })
  assert.equal(uploadName('page.html', 'text/html', 'k1').ok, false)
  assert.equal(uploadName('photo.png', 'image/jpeg', 'k1').ok, false)
  assert.equal(uploadName('../../etc/passwd.png', 'image/png', 'k1').ok && true, true)
})

test('upload tokens are only issued for cleaned names under uploads/', () => {
  assert.equal(uploadTypeForPath('uploads/my-clip-1-k1.mp4'), 'video/mp4')
  assert.equal(uploadTypeForPath('uploads/photo.jpeg'), 'image/jpeg')
  assert.equal(uploadTypeForPath('uploads/page.html'), null)
  assert.equal(uploadTypeForPath('uploads/../index.png'), null)
  assert.equal(uploadTypeForPath('other/photo.png'), null)
})

test('addresses a browser would read as another site are refused', () => {
  const ok = (href: string) => validateReel([...cards(8), card({ href })], []).ok
  for (const href of ['/\\evil.example', '/\t/evil.example', 'https://good.example@evil.example', 'https:evil.example', 'http://evil.example', 'data:text/html,x']) {
    assert.equal(ok(href), false, JSON.stringify(href))
  }
  assert.equal(ok('/about#track-log'), true)
  assert.equal(ok('/'), true)
})

test('media must be a plain address of the right kind of file', () => {
  assert.equal(isMediaSrc('/uploads/a.png', 'image'), true)
  assert.equal(isMediaSrc('/uploads/a.mp4', 'image'), false)
  assert.equal(isMediaSrc('/uploads/a.png', 'video'), false)
  assert.equal(isMediaSrc('/uploads/a.svg', 'image'), false)
  assert.equal(isMediaSrc('/uploads/a.png?v=2', 'image'), false, 'the image component throws on a query')
  assert.equal(isMediaSrc('/api/x?file=.png', 'image'), false)
  assert.equal(isMediaSrc('https://public.blob.vercel-storage.com.evil.example/a.png', 'image'), false)
})

test('line breaks and control characters do not reach the content files', () => {
  const result = validateReel([...cards(8), card({ title: { en: 'Morning\r\nrun\u0000', ro: '' } })], [])
  assert.ok(result.ok)
  const last = result.value.at(-1)
  assert.ok(last && 'id' in last)
  assert.equal(last.title.en, 'Morning run')
})

test('a name becomes an address, diacritics included', () => {
  assert.equal(slugify('Rețetă  de Weekend!'), 'reteta-de-weekend')
  assert.equal(slugify('a'.repeat(47) + ' b'), 'a'.repeat(47))
  assert.equal(slugify('***'), '')
})

test('a file is known by its first bytes, not by its name', () => {
  const bytes = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0))
  const container = (brands: string) => bytes(`\0\0\0${String.fromCharCode(8 + brands.length)}ftyp${brands}`)
  assert.equal(fileTypeOf(bytes('\xff\xd8\xff\xe0')), 'image/jpeg')
  assert.equal(fileTypeOf(bytes('\x89PNG\r\n\x1a\n')), 'image/png')
  assert.equal(fileTypeOf(bytes('RIFF\0\0\0\0WEBPVP8 ')), 'image/webp')
  assert.equal(fileTypeOf(bytes('\x1aE\xdf\xa3\x9fB\x86\x81\x01B\x82\x84webm')), 'video/webm')
  assert.equal(fileTypeOf(container('avif\0\0\0\0avifmif1miaf')), 'image/avif')
  assert.equal(fileTypeOf(container('isom\0\0\x02\0isomiso2avc1mp41')), 'video/mp4')
  assert.equal(fileTypeOf(container('heic\0\0\0\0mif1heic')), null)
  assert.equal(fileTypeOf(container('qt  \0\0\0\0qt  ')), null)
  assert.equal(fileTypeOf(bytes('<svg onload="alert(1)">')), null)
  assert.equal(fileTypeOf(new Uint8Array()), null)

  const png = bytes('\x89PNG\r\n\x1a\n')
  assert.equal(uploadProblem('image/png', 100, png), null)
  assert.equal(uploadProblem('image/png', 0, png)?.status, 400)
  assert.equal(uploadProblem('image/png', maxUploadBytes('image/png') + 1, png)?.status, 413)
  assert.equal(uploadProblem('image/jpeg', 100, png)?.status, 415)
})
