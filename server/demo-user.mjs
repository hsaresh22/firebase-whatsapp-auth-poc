import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { auth } from './auth.mjs'

const email = 'surfer@example.com'

let account
try {
  account = await auth.createUser({
    email,
    displayName: 'Demo Surfer',
    password: randomBytes(24).toString('base64url')
  })
  console.log('Created demo account.')
} catch (error) {
  if (error.code !== 'auth/email-already-exists') throw error
  console.log('Account already exists. Leaving it unchanged.')
}

const user = await auth.getUserByEmail(email)
assert.equal(user.email, email)
if (account) assert.equal(user.uid, account.uid)
console.log('Read back from Auth Emulator:', user.email, user.uid)
