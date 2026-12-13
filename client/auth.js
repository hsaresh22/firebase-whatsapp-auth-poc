import { initializeApp } from 'firebase/app'
import { browserSessionPersistence, connectAuthEmulator, initializeAuth } from 'firebase/auth'

const app = initializeApp({
  projectId: 'demo-localsurfari',
  apiKey: 'demo-local-only'
})

export const auth = initializeAuth(app, { persistence: browserSessionPersistence })
connectAuthEmulator(auth, 'http://127.0.0.1:9099')
