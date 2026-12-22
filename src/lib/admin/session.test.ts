import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cookieOptions, isAllowedLogin, readSession, SESSION_SECONDS, signSession } from './session.ts'

const secret = 'a-test-secret-that-is-long-enough-000'

test('a signed session reads back until it expires', () => {
  const token = signSession('octocat', secret, 1000)
  assert.equal(readSession(token, secret, 2000), 'octocat')
  assert.equal(readSession(token, secret, 1000 + SESSION_SECONDS * 1000), null)
})

test('a session signed with another secret or edited by hand is refused', () => {
  const token = signSession('octocat', secret)
  assert.equal(readSession(token, 'another-secret-that-is-long-enough-00'), null)
  const forged = Buffer.from(JSON.stringify({ login: 'admin', exp: Date.now() + 60_000 })).toString('base64url')
  assert.equal(readSession(`${forged}.${token.split('.')[1]}`, secret), null)
  assert.equal(readSession('', secret), null)
  assert.equal(readSession('a.b.c', secret), null)
})

test('only listed GitHub logins are allowed, whatever their case', () => {
  assert.equal(isAllowedLogin('OctoCat', 'someone, octocat'), true)
  assert.equal(isAllowedLogin('octo', 'someone, octocat'), false)
  assert.equal(isAllowedLogin('anyone', ''), false)
})

test('both cookies stay away from scripts, other pages and, for the session, other sites', () => {
  const session = cookieOptions('admin_session', 60)
  assert.deepEqual([session.httpOnly, session.sameSite, session.path, session.maxAge], [true, 'strict', '/api/admin', 60])
  // GitHub sends the visitor back from its own site, which a strict cookie would not survive.
  assert.equal(cookieOptions('admin_oauth_state', 60).sameSite, 'lax')
})
