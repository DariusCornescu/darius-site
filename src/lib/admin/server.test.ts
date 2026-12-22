import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import type { NextRequest } from 'next/server'
import {
  authMode, currentAdmin, guardWrite, readContent, refuseFailure, sameOrigin, storeMode, StoreError, storeProblem, uploadMode, writeContent,
} from './server.ts'
import { SESSION_COOKIE, signSession } from './session.ts'

const secret = 'a-test-secret-that-is-long-enough-000'
const names = [
  'NODE_ENV', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'ADMIN_GITHUB_LOGINS', 'ADMIN_SESSION_SECRET',
  'GITHUB_CONTENT_TOKEN', 'GITHUB_REPO', 'GITHUB_BRANCH', 'BLOB_READ_WRITE_TOKEN',
]
const before = { ...process.env }
const realFetch = globalThis.fetch
// NODE_ENV is typed as read-only.
const vars = process.env as Record<string, string | undefined>

beforeEach(() => names.forEach((name) => delete vars[name]))
afterEach(() => {
  names.forEach((name) => (before[name] === undefined ? delete vars[name] : (vars[name] = before[name])))
  globalThis.fetch = realFetch
})

const request = (headers: Record<string, string> = {}, session?: string) =>
  ({
    headers: new Headers({ host: 'localhost:3000', ...headers }),
    cookies: { get: (name: string) => (session && name === SESSION_COOKIE ? { name, value: session } : undefined) },
  }) as unknown as NextRequest

const signInSetUp = () =>
  Object.assign(vars, {
    NODE_ENV: 'production', GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 'secret', ADMIN_GITHUB_LOGINS: 'octocat', ADMIN_SESSION_SECRET: secret,
  })

test('with no keys the panel opens on this machine in development and nowhere else', () => {
  vars.NODE_ENV = 'development'
  assert.equal(authMode(request()), 'local')
  assert.equal(authMode(request({ 'x-forwarded-for': '::1' })), 'local')
  assert.equal(authMode(request({ 'x-forwarded-for': '::ffff:127.0.0.1' })), 'local')
  assert.equal(authMode(request({ 'x-forwarded-for': '192.168.1.20' })), 'off')
  assert.equal(authMode(request({ host: '192.168.1.10:3000' })), 'off')
  assert.equal(authMode(request({ host: 'localhost.evil.example' })), 'off')
  vars.NODE_ENV = 'production'
  assert.equal(authMode(request()), 'off')
  assert.equal(currentAdmin(request()), null)
  assert.equal(storeMode(), 'off')
  assert.equal(uploadMode(), 'off')
})

test('a missing or short session secret keeps the deployed panel closed', () => {
  signInSetUp()
  assert.equal(authMode(request()), 'github')
  vars.ADMIN_SESSION_SECRET = 'short'
  assert.equal(authMode(request()), 'off')
  assert.equal(currentAdmin(request({}, signSession('octocat', 'short'))), null)
})

test('a session stops working as soon as its login leaves the list', () => {
  signInSetUp()
  const session = signSession('octocat', secret)
  assert.equal(currentAdmin(request({}, session)), 'octocat')
  assert.equal(currentAdmin(request()), null)
  vars.ADMIN_GITHUB_LOGINS = 'someone-else'
  assert.equal(currentAdmin(request({}, session)), null)
})

test('a write needs both a page of this site and a signed-in admin', () => {
  signInSetUp()
  const session = signSession('octocat', secret)
  const own = { host: 'site.example', origin: 'https://site.example' }
  assert.equal(guardWrite(request(own, session)), null)
  assert.equal(guardWrite(request(own))?.status, 401)
  assert.equal(guardWrite(request({ ...own, origin: 'https://evil.example' }, session))?.status, 403)
  assert.equal(guardWrite(request({ ...own, origin: 'null' }, session))?.status, 403)
  assert.equal(sameOrigin(request({ host: 'site.example' })), false)
})

test('GitHub problems are explained and unexpected errors stay on the server', async () => {
  assert.match(storeProblem(401), /GITHUB_CONTENT_TOKEN/)
  assert.match(storeProblem(404), /GITHUB_REPO/)
  const log = console.error
  console.error = () => {}
  try {
    const response = refuseFailure(new Error("ENOENT: open 'C:/secret/path'"), 'Could not save the content')
    assert.deepEqual(await response.json(), { error: 'Could not save the content' })
  } finally {
    console.error = log
  }
  assert.deepEqual(await refuseFailure(new StoreError('Clear words'), 'x').json(), { error: 'Clear words' })
})

test('a save on the deployed site is one commit on the configured branch', async () => {
  Object.assign(vars, { NODE_ENV: 'production', GITHUB_CONTENT_TOKEN: 'token', GITHUB_REPO: 'owner/site', GITHUB_BRANCH: 'live' })
  const calls: { url: string; init?: RequestInit }[] = []
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    return Response.json({ content: Buffer.from('[]').toString('base64'), sha: 'abc' })
  }) as typeof fetch
  await writeContent('reel.json', [{ slot: 'șlot' }], 'chore(content): update homepage ring')
  assert.equal(calls.length, 2)
  assert.match(calls[0].url, /^https:\/\/api\.github\.com\/repos\/owner\/site\/contents\/src\/content\/data\/reel\.json\?ref=live$/)
  const sent = JSON.parse(String(calls[1].init?.body))
  assert.equal(calls[1].init?.method, 'PUT')
  assert.equal(sent.sha, 'abc')
  assert.equal(sent.branch, 'live')
  assert.deepEqual(JSON.parse(Buffer.from(sent.content, 'base64').toString('utf8')), [{ slot: 'șlot' }])

  globalThis.fetch = (async () => new Response('{}', { status: 401 })) as typeof fetch
  await assert.rejects(readContent('reel.json'), (error) => error instanceof StoreError && /expired/.test(error.message))
  globalThis.fetch = (async () => { throw new TypeError('fetch failed: token') }) as typeof fetch
  await assert.rejects(readContent('reel.json'), (error) => error instanceof StoreError && !/token/.test(error.message))
})
