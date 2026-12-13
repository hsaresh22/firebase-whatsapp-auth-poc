import { register } from './auth.mjs'
import { createServer } from 'node:http'
import { randomInt, randomUUID } from 'node:crypto'

const lifetime = 5 * 60_000

export function simulator({ now = Date.now, deliver = console.log, createAccount = register } = {}) {
  const challenges = new Map()

  return createServer(async (req, res) => {
    function reply(status, body) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(body))
    }

    if (req.method !== 'POST' || !['/otp/request', '/otp/verify', '/otp/register'].includes(req.url))
      return reply(404, { error: 'not_found' })
    if (req.headers['content-type']?.split(';')[0] !== 'application/json')
      return reply(415, { error: 'expected_json' })

    let data
    try {
      let body = ''
      for await (const chunk of req.setEncoding('utf8')) {
        body += chunk
        if (body.length > 1024) return reply(413, { error: 'too_large' })
      }
      data = JSON.parse(body)
    } catch {
      return reply(400, { error: 'invalid_json' })
    }

    const { phone, challengeId, code } = data ?? {}
    if (typeof phone !== 'string' || !/^\+601\d{8,9}$/.test(phone))
      return reply(400, { error: 'invalid_phone' })

    const time = now()
    for (const [number, entry] of challenges) {
      if (time >= entry.expires) challenges.delete(number)
    }

    if (req.url === '/otp/request') {
      const id = randomUUID()
      const otp = String(randomInt(1_000_000)).padStart(6, '0')
      challenges.set(phone, { id, otp, expires: time + lifetime, attempts: 5 })
      deliver(phone, otp)
      return reply(200, { challengeId: id, expiresInSeconds: lifetime / 1000 })
    }

    const entry = challenges.get(phone)
    if (!entry || entry.id !== challengeId) return reply(400, { error: 'invalid_challenge' })
    if (entry.otp !== code) {
      if (--entry.attempts === 0) challenges.delete(phone)
      return reply(400, { error: 'invalid_code' })
    }

    // Consume before awaiting Firebase so two requests can't reuse the code.
    challenges.delete(phone)
    if (req.url === '/otp/verify') return reply(200, { verified: true })

    const { email, password } = data
    if (typeof email !== 'string' || !email.trim() ||
        typeof password !== 'string' || password.length < 6)
      return reply(400, { error: 'invalid_credentials' })

    try {
      const uid = await createAccount({ email: email.trim(), password, phoneNumber: phone })
      return reply(201, { uid })
    } catch (error) {
      if (['auth/email-already-exists', 'auth/phone-number-already-exists'].includes(error.code))
        return reply(409, { error: 'account_exists' })
      if (['auth/invalid-email', 'auth/invalid-password'].includes(error.code))
        return reply(400, { error: 'invalid_credentials' })
      console.error('Emulator registration failed:', error.code)
      return reply(503, { error: 'registration_failed' })
    }
  })
}

if (import.meta.main) {
  if (process.env.NODE_ENV !== 'development') throw Error('Development only')
  simulator().listen(3000, '127.0.0.1', () => console.log('OTP simulator on http://127.0.0.1:3000'))
}
