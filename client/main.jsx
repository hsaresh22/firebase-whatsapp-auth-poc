import { auth } from './auth.js'
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import React, { useEffect, useState } from 'react'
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

function Registration({ showLogin }) {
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

  return (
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
        <button type="button" onClick={showLogin}>Sign in</button>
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
            <input key="phone" type="tel" autoComplete="tel" placeholder="012 345 6789" required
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
      {!uid && <footer>
        <button type="button" disabled={busy} onClick={showLogin}>Already registered? Sign in</button>
      </footer>}
    </form>
  )
}

function Login({ showRegistration }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function login(event) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setMessage('')
    try {
      await signInWithEmailAndPassword(auth, fields.get('email').trim(), fields.get('password'))
    } catch (error) {
      setMessage(error.code === 'auth/network-request-failed'
        ? 'Cannot reach the Auth emulator. Check port 9099.'
        : 'Sign-in failed. Check your email and password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={login}>
      <small>SIGN IN · LOCAL DEMO</small>
      <h1>Welcome back</h1>
      <p>Use your local test account. No OTP needed.</p>
      <label>Email
        <input type="email" name="email" autoComplete="username" required disabled={busy} />
      </label>
      <label>Password
        <input type="password" name="password" autoComplete="current-password" required disabled={busy} />
      </label>
      <div role="status">{message}</div>
      <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <footer>
        <button type="button" disabled={busy} onClick={showRegistration}>Create an account</button>
      </footer>
    </form>
  )
}

function App() {
  // undefined while Firebase restores the session, null when signed out.
  const [user, setUser] = useState(undefined)
  const [login, setLogin] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, setUser)
    return unsubscribe
  }, [])

  async function logout() {
    setError('')
    setLogin(true)
    try {
      await signOut(auth)
    } catch {
      setError('Could not sign out. Please retry.')
    }
  }

  let content
  if (user === undefined) {
    content = <div className="session" role="status">Checking session…</div>
  } else if (user) {
    content = <div className="session">
      <small>FIREBASE AUTH · LOCAL DEMO</small>
      <h1>Signed in</h1>
      <p>{user.email}</p>
      <div role="status">{error}</div>
      <button onClick={logout}>Sign out</button>
    </div>
  } else if (login) {
    content = <Login showRegistration={() => setLogin(false)} />
  } else {
    content = <Registration showLogin={() => setLogin(true)} />
  }

  return <>
    <header>LocalSurfari</header>
    <section>
      <img src="/coast.svg" alt="" />
      {content}
    </section>
    <aside>Local emulator · Use test credentials only</aside>
  </>
}

createRoot(document.getElementById('root')).render(<App />)
