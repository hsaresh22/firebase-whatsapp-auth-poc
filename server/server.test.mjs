import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import { auth } from './auth.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { simulator } from './server.mjs'

async function setup(t, createAccount, phone = '+60123456789') {
  let time = 0
  let code
  const server = simulator({ createAccount, now: () => time, deliver(number, otp) {
    assert.equal(number, phone)
    code = otp
  } })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  async function post(path, data, status) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/otp/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    })
    if (Array.isArray(status)) assert.ok(status.includes(response.status))
    else assert.equal(response.status, status)
    return response.json()
  }
  const request = () => post('request', { phone }, 200)
  const result = await request()
  assert.match(code, /^\d{6}$/)
  assert.deepEqual(result, { challengeId: result.challengeId, expiresInSeconds: 300 })
  const original = { phone, code, challengeId: result.challengeId }
  return {
    request, post, expire: () => time += 300000,
    wrong: code === '000000' ? '000001' : '000000',
    register: (fields, status) => post('register', { ...original, ...fields }, status),
    verify: (changes = {}, status = 400) => post('verify', { ...original, ...changes }, status)
  }
}

test('wrong code and mismatched number fail, correct code works once', async t => {
  const { verify, wrong } = await setup(t)
  assert.equal((await verify({ code: wrong })).error, 'invalid_code')
  await verify({ phone: '+60123456788' })
  assert.deepEqual(await verify({}, 200), { verified: true })
  await verify()
})

test('expires at five minutes', async t => {
  const { expire, verify } = await setup(t)
  expire()
  await verify()
})

test('five failures consume the challenge', async t => {
  const { verify, wrong } = await setup(t)
  for (let i = 0; i < 5; i++) assert.equal((await verify({ code: wrong })).error, 'invalid_code')
  await verify()
})

test('resend invalidates previous challenge', async t => {
  const { request, verify } = await setup(t)
  await request()
  await verify()
})

test('rejects malformed phone', async t => {
  const { post } = await setup(t)
  await post('request', { phone: '123' }, 400)
})

test('only one concurrent submission can create an account', async t => {
  const create = t.mock.fn(async () => 'test-uid')
  const { register, wrong } = await setup(t, create)
  const fields = { email: 'test@example.com', password: randomBytes(16).toString('hex') }
  await register({ ...fields, code: wrong, verified: true }, 400)
  assert.equal(create.mock.callCount(), 0)
  const submit = () => register(fields, [201, 400])
  const results = await Promise.all([submit(), submit()])
  assert.equal(results.filter(result => result.uid === 'test-uid').length, 1)
  assert.equal(results.filter(result => result.error === 'invalid_challenge').length, 1)
  assert.equal(create.mock.callCount(), 1)
})

test('missing credentials and Firebase failure never report success', async t => {
  const { register } = await setup(t)
  await register({}, 400)
  const failing = await setup(t, async () => { throw Object.assign(new Error(), { code: 'test/offline' }) })
  const fields = { email: 'test@example.com', password: randomBytes(16).toString('hex') }
  assert.equal((await failing.register(fields, 503)).error, 'registration_failed')
  await failing.register(fields, 400)
})

test('emulator creates one enabled account with the verified phone and claim',
  { skip: process.env.TEST_AUTH !== '1' }, async t => {
    const phone = '+6012' + randomInt(1000000, 10000000)
    const email = randomUUID() + '@example.com'
    const fields = { email, password: randomBytes(16).toString('hex') }
    const { register, wrong } = await setup(t, undefined, phone)
    await register({ ...fields, code: wrong }, 400)
    await assert.rejects(auth.getUserByEmail(email), { code: 'auth/user-not-found' })
    const { uid } = await register(fields, 201)
    t.after(() => auth.deleteUser(uid))
    const account = await auth.getUser(uid)
    assert.equal(account.email, email)
    assert.equal(account.phoneNumber, phone)
    assert.equal(account.customClaims.whatsappVerified, true)
    assert.equal(account.disabled, false)
    assert.equal(account.emailVerified, false)
    await register(fields, 400)
    const duplicate = await setup(t, undefined, phone)
    await duplicate.register(fields, 409)
    assert.equal((await auth.getUserByEmail(email)).uid, uid)
  })
