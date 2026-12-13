import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

const errors = {
  account_exists: 'Email or number already registered. Use new test details and request another code.',
  invalid_credentials: 'Check your email and password, then request another code.',
  registration_failed: 'Check the Auth emulator and user list before requesting another code.',
  invalid_phone: 'Enter a Malaysian mobile number, e.g. 012 345 6789.',
  invalid_code: 'Incorrect code. Try again or request a new code.',
  invalid_challenge: 'This code is no longer active. Request a new code.'
}

function Registration() {
  const [number, setNumber] = useState('')
  const [challengeId, setChallengeId] = useState('')
  const [code, setCode] = useState('')
  const [uid, setUid] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const digits = number.replace(/[\s()-]/g, '')
  const phone = digits.startsWith('+') ? digits : '+60' + digits.replace(/^(60|0)/, '')

  async function submit(action, credentials) {
    if (!/^\+601\d{8,9}$/.test(phone)) return setMessage(errors.invalid_phone)
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch('/otp/' + action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'request' ? { phone } : { phone, challengeId, code, ...credentials })
      })
      const data = await response.json()
      if (!response.ok) {
        setMessage(errors[data.error] || 'Request failed. Please try again.')
      } else if (action === 'request' && data.challengeId) {
        if (challengeId) setMessage('New code ready. Use the latest terminal entry.')
        setChallengeId(data.challengeId)
        setCode('')
      } else if (action === 'register' && data.uid) {
        setUid(data.uid)
        setCode('')
      } else {
        setMessage('Unexpected response. Please try again.')
      }
    } catch {
      setMessage('Cannot reach the simulator. Check that the Node server is running.')
    } finally {
      setBusy(false)
    }
  }

  function reset() {
    if (uid) setNumber('')
    setChallengeId('')
    setCode('')
    setMessage('')
    setUid('')
  }

  return <>
    <header>LocalSurfari</header>
    <section>
      <img src="/coast.svg" alt="" />
      <form onSubmit={event => {
        event.preventDefault()
        if (busy || uid) return
        if (!challengeId) return submit('request')
        const fields = new FormData(event.currentTarget)
        submit('register', { email: fields.get('email'), password: fields.get('password') })
      }}>
        <small>REGISTRATION · LOCAL DEMO</small>
        {uid ? <>
          <h1>Account created</h1>
          <p>Registered {phone} in the Auth emulator. You’re not signed in yet.</p>
          <button type="button" onClick={reset}>Register another account</button>
        </> : <>
          <h1>{challengeId ? 'Finish registration' : 'Join LocalSurfari'}</h1>
          {challengeId ? <>
            <p>Use test details and the code for {phone} from the server terminal. It expires in 5 minutes.</p>
            <label>Email
              <input type="email" name="email" autoComplete="email" required disabled={busy} />
            </label>
            <label>Password (6+ characters)
              <input type="password" name="password" autoComplete="new-password" required minLength={6} disabled={busy} />
            </label>
            <label>Verification code
              <input key="code" inputMode="numeric" autoComplete="one-time-code"
                placeholder="6 digits" required pattern="[0-9]{6}" maxLength={6}
                value={code} disabled={busy} onChange={e => setCode(e.target.value)} />
            </label>
          </> : <>
            <p>Verify your Malaysian mobile number to get started with the surf community.</p>
            <label>Mobile number
              <input type="tel" autoComplete="tel" placeholder="012 345 6789" required
                value={number} disabled={busy} onChange={e => setNumber(e.target.value)} />
            </label>
          </>}
          <div role="status">{message}</div>
          <button type="submit" disabled={busy}>
            {busy ? 'Please wait…' : challengeId ? 'Create account' : 'Request code'} →
          </button>
          {challengeId && <footer>
            <button type="button" disabled={busy} onClick={reset}>Edit number</button>
            <button type="button" disabled={busy} onClick={() => submit('request')}>Resend code</button>
          </footer>}
        </>}
      </form>
    </section>
    <aside>Simulated OTP · No WhatsApp message will be sent</aside>
  </>
}

createRoot(document.getElementById('root')).render(<Registration />)
